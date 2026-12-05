import crypto from 'node:crypto';
import { ServiceHttpError } from './eveService.mjs';
import { extractHeader } from './authMiddleware.mjs';
import { anonymizeUid, recordCoalescedRequest } from './monitoring.mjs';

const DEFAULT_LIMITS_PER_MIN = {
  generate: 8,
  stage2: 14,
  consequence: 14,
  interrogate: 20,
  analyze: 8,
};

function readIntEnv(name, fallback, min = 1, max = 100000) {
  const raw = Number(process.env[name]);
  if (!Number.isFinite(raw) || raw < min) return fallback;
  return Math.min(max, Math.round(raw));
}

export function getRateLimitConfig(routeKey) {
  const envMap = {
    generate: 'RATE_LIMIT_GENERATE_PER_MIN',
    stage2: 'RATE_LIMIT_STAGE2_PER_MIN',
    consequence: 'RATE_LIMIT_CONSEQUENCE_PER_MIN',
    interrogate: 'RATE_LIMIT_INTERROGATE_PER_MIN',
    analyze: 'RATE_LIMIT_ANALYZE_PER_MIN',
  };
  const perMin = readIntEnv(
    envMap[routeKey] || 'RATE_LIMIT_DEFAULT_PER_MIN',
    DEFAULT_LIMITS_PER_MIN[routeKey] || 12,
    1,
    1000,
  );
  const dailyPerUid = readIntEnv('RATE_LIMIT_DAILY_AI_PER_UID', 150, 5, 50000);
  const maxConcurrent = readIntEnv('MAX_CONCURRENT_AI_PER_UID', 2, 1, 20);
  const cooldownMs =
    routeKey === 'generate' || routeKey === 'analyze'
      ? readIntEnv('AI_COOLDOWN_MS', 1200, 0, 30000)
      : readIntEnv('AI_FAST_COOLDOWN_MS', 350, 0, 15000);
  const duplicateWindowMs = readIntEnv('AI_DUPLICATE_WINDOW_MS', 8000, 0, 60000);
  return { perMin, dailyPerUid, maxConcurrent, cooldownMs, duplicateWindowMs };
}

// Ephemeral fallback ensures HMAC-signed cookies work securely even before explicit secret configuration,
// while RATE_LIMIT_SIGNING_SECRET persists verification across serverless cold starts.
const RUNTIME_SIGNING_SECRET = crypto.randomBytes(32);

function getSigningKey() {
  const configured = process.env.RATE_LIMIT_SIGNING_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return Buffer.from(configured, 'utf8');
  }
  return RUNTIME_SIGNING_SECRET;
}

const memoryWindows = new Map();
const memoryConcurrency = new Map();
const memoryCooldowns = new Map();
const inFlightRequests = new Map();
const recentDuplicates = new Map();

export function resetRateLimiterForTests() {
  memoryWindows.clear();
  memoryConcurrency.clear();
  memoryCooldowns.clear();
  inFlightRequests.clear();
  recentDuplicates.clear();
}

function stableJsonDigest(value) {
  const serialize = (v) => {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return `[${v.map(serialize).join(',')}]`;
    const keys = Object.keys(v).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${serialize(v[k])}`).join(',')}}`;
  };
  return crypto.createHash('sha256').update(serialize(value)).digest('hex').slice(0, 24);
}

function getKvConfig() {
  const url = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').trim();
  const token = (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ''), token };
}

async function incrementDistributedCounter(kv, key, windowSec) {
  try {
    const res = await fetch(`${kv.url}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${kv.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['INCR', key],
        ['EXPIRE', key, String(windowSec), 'NX'],
      ]),
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const count = Number(data?.[0]?.result);
    return Number.isFinite(count) ? count : null;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const raw = extractHeader(req, 'cookie');
  const out = {};
  if (!raw) return out;
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const name = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (name) out[name] = val;
  }
  return out;
}

function readSignedWindowCookie(req, uidHash, nowMs) {
  const cookieVal = parseCookies(req).eve_rl;
  if (!cookieVal) return null;
  const parts = cookieVal.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSigningKey())
    .update(payloadB64)
    .digest('base64url');
  const a = Buffer.from(sigB64);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!parsed || parsed.u !== uidHash) return null;
    if (typeof parsed.winStart !== 'number' || nowMs - parsed.winStart >= 60_000) {
      return { u: uidHash, winStart: nowMs, count: 0, lastAt: parsed.lastAt || 0 };
    }
    return {
      u: uidHash,
      winStart: parsed.winStart,
      count: Math.max(0, Number(parsed.count || 0)),
      lastAt: Number(parsed.lastAt || 0),
    };
  } catch {
    return null;
  }
}

function buildSignedWindowCookie(state) {
  const payloadB64 = Buffer.from(JSON.stringify(state), 'utf8').toString('base64url');
  const sigB64 = crypto
    .createHmac('sha256', getSigningKey())
    .update(payloadB64)
    .digest('base64url');
  return `eve_rl=${payloadB64}.${sigB64}; Path=/api; HttpOnly; SameSite=None; Secure; Max-Age=120`;
}

function appendSetCookieHeader(res, cookieStr) {
  if (!res || typeof res.setHeader !== 'function' || res.headersSent) return;
  const existing = typeof res.getHeader === 'function' ? res.getHeader('Set-Cookie') : undefined;
  if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookieStr]);
  } else if (typeof existing === 'string') {
    res.setHeader('Set-Cookie', [existing, cookieStr]);
  } else {
    res.setHeader('Set-Cookie', cookieStr);
  }
}

function bumpMemoryWindow(key, windowMs, nowMs) {
  if (memoryWindows.size > 4000) {
    memoryWindows.clear();
  }
  const existing = memoryWindows.get(key);
  if (!existing || nowMs - existing.start >= windowMs) {
    const next = { start: nowMs, count: 1 };
    memoryWindows.set(key, next);
    return 1;
  }
  existing.count += 1;
  return existing.count;
}

export async function runWithRateLimitAndDedupe({
  req,
  res,
  uid,
  routeKey,
  body,
  idempotencyKey = '',
  fn,
}) {
  const nowMs = Date.now();
  const uidHash = anonymizeUid(uid);
  const cfg = getRateLimitConfig(routeKey);
  const dedupeKey = `${uidHash}:${routeKey}:${idempotencyKey || stableJsonDigest(body || {})}`;

  // 1. Coalesce identical concurrent in-flight requests from the same UID
  const existingPromise = inFlightRequests.get(dedupeKey);
  if (existingPromise) {
    recordCoalescedRequest();
    return existingPromise;
  }

  // 2. Reject accidental rapid duplicate submissions within duplicateWindowMs (if explicit idempotencyKey matches completed cache)
  if (cfg.duplicateWindowMs > 0 && recentDuplicates.has(dedupeKey)) {
    const prev = recentDuplicates.get(dedupeKey);
    if (nowMs - prev.at < cfg.duplicateWindowMs) {
      recordCoalescedRequest();
      return prev.result;
    }
    recentDuplicates.delete(dedupeKey);
  }

  // 3. Per-UID concurrency guard
  const activeCount = memoryConcurrency.get(uidHash) || 0;
  if (activeCount >= cfg.maxConcurrent) {
    throw new ServiceHttpError(
      'Too many concurrent E.V.E. requests for this subject. Please wait for the current analysis to finish.',
      429,
      'CONCURRENT_LIMIT',
      '2',
    );
  }

  // 4. Per-UID short cooldown on expensive routes
  const cooldownKey = `${uidHash}:${routeKey}`;
  const lastAt = memoryCooldowns.get(cooldownKey) || 0;
  const cookieState = readSignedWindowCookie(req, uidHash, nowMs);
  const effectiveLastAt = Math.max(lastAt, cookieState?.lastAt || 0);
  if (cfg.cooldownMs > 0 && effectiveLastAt > 0 && nowMs - effectiveLastAt < cfg.cooldownMs) {
    const waitSec = Math.max(1, Math.ceil((cfg.cooldownMs - (nowMs - effectiveLastAt)) / 1000));
    throw new ServiceHttpError(
      'Please wait a moment before issuing another E.V.E. request.',
      429,
      'RATE_LIMITED',
      String(waitSec),
    );
  }

  // 5. Distributed KV counter (Vercel/Upstash) + HMAC signed cookie + memory sliding window
  const kv = getKvConfig();
  const minBucket = Math.floor(nowMs / 60_000);
  const dayBucket = new Date(nowMs).toISOString().slice(0, 10);

  let perMinCount = null;
  let dailyCount = null;

  if (kv) {
    const [kvMin, kvDay] = await Promise.all([
      incrementDistributedCounter(kv, `eve:rl:${uidHash}:${routeKey}:${minBucket}`, 120),
      incrementDistributedCounter(kv, `eve:rl:${uidHash}:day:${dayBucket}`, 90_000),
    ]);
    perMinCount = kvMin;
    dailyCount = kvDay;
  }

  const memMinCount = bumpMemoryWindow(`${uidHash}:${routeKey}:m`, 60_000, nowMs);
  const memDayCount = bumpMemoryWindow(`${uidHash}:d:${dayBucket}`, 86_400_000, nowMs);
  const cookieMinCount = (cookieState?.count || 0) + 1;

  const effectiveMinCount = Math.max(perMinCount ?? 0, memMinCount, cookieMinCount);
  const effectiveDayCount = Math.max(dailyCount ?? 0, memDayCount);

  if (effectiveMinCount > cfg.perMin) {
    throw new ServiceHttpError(
      `Subject rate limit reached (${cfg.perMin}/min for ${routeKey}). Please pause before retrying.`,
      429,
      'RATE_LIMITED',
      '15',
    );
  }
  if (effectiveDayCount > cfg.dailyPerUid) {
    throw new ServiceHttpError(
      'Daily AI protocol quota reached for this subject account. Try again tomorrow or use offline calibration.',
      429,
      'DAILY_QUOTA_EXCEEDED',
      '60',
    );
  }

  memoryCooldowns.set(cooldownKey, nowMs);
  if (memoryCooldowns.size > 4000) memoryCooldowns.clear();
  appendSetCookieHeader(
    res,
    buildSignedWindowCookie({
      u: uidHash,
      winStart: cookieState?.winStart || nowMs,
      count: cookieMinCount,
      lastAt: nowMs,
    }),
  );

  memoryConcurrency.set(uidHash, activeCount + 1);
  const promise = (async () => {
    try {
      const result = await fn();
      if (cfg.duplicateWindowMs > 0) {
        if (recentDuplicates.size > 500) recentDuplicates.clear();
        recentDuplicates.set(dedupeKey, { at: Date.now(), result });
      }
      return result;
    } finally {
      inFlightRequests.delete(dedupeKey);
      const cur = memoryConcurrency.get(uidHash) || 1;
      if (cur <= 1) memoryConcurrency.delete(uidHash);
      else memoryConcurrency.set(uidHash, cur - 1);
    }
  })();

  inFlightRequests.set(dedupeKey, promise);
  return promise;
}
