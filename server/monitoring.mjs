import crypto from 'node:crypto';

const REDACTED_KEYS = new Set([
  'authorization',
  'cookie',
  'set-cookie',
  'x-firebase-appcheck',
  'apikey',
  'api_key',
  'gemini_api_key',
  'google_api_key',
  'kv_rest_api_token',
  'upstash_redis_rest_token',
  'token',
  'idtoken',
  'secret',
  'password',
  'email',
  'reasoning',
  'revisedreasoning',
  'personalnotes',
  'usermessage',
  'transcript',
  'interrogation',
  'scenario',
  'contents',
  'prompt',
]);

const stats = {
  startedAt: new Date().toISOString(),
  totalApiRequests: 0,
  authRejections: 0,
  rateLimitRejections: 0,
  validationRejections: 0,
  geminiCalls: 0,
  geminiSuccesses: 0,
  geminiFailures: 0,
  coalescedRequests: 0,
  lastLatencyMs: 0,
};

const perUidTelemetry = new Map();

export function anonymizeUid(uid) {
  if (!uid || typeof uid !== 'string') return 'anon';
  return crypto.createHash('sha256').update(uid).digest('hex').slice(0, 12);
}

export function sanitizeLogMeta(value, depth = 0) {
  if (depth > 3) return '[redacted-depth]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    // Strip Bearer tokens or Google API keys if accidentally present in error messages
    return value
      .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
      .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_KEY]')
      .slice(0, 200);
  }
  if (Array.isArray(value)) {
    return value.slice(0, 10).map((item) => sanitizeLogMeta(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      if (REDACTED_KEYS.has(key.toLowerCase())) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = sanitizeLogMeta(val, depth + 1);
      }
    }
    return out;
  }
  return String(value).slice(0, 120);
}

export function logSecurityEvent(level, event, meta = {}) {
  const entry = {
    ts: new Date().toISOString(),
    level,
    event,
    ...sanitizeLogMeta(meta),
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else if (process.env.VERBOSE_SECURITY_LOGS === 'true') {
    console.info(line);
  }
}

export function recordApiOutcome({ uid, route, status, code, durationMs, aiAttempted = false }) {
  stats.totalApiRequests += 1;
  if (Number.isFinite(durationMs)) {
    stats.lastLatencyMs = Math.max(0, Math.round(durationMs));
  }
  if (status === 401 || status === 403) {
    stats.authRejections += 1;
  } else if (status === 429) {
    stats.rateLimitRejections += 1;
  } else if (status === 400 || status === 413) {
    stats.validationRejections += 1;
  }
  if (aiAttempted) {
    stats.geminiCalls += 1;
    if (status >= 200 && status < 300) {
      stats.geminiSuccesses += 1;
    } else {
      stats.geminiFailures += 1;
    }
  }

  if (uid) {
    const uidHash = anonymizeUid(uid);
    const dayKey = new Date().toISOString().slice(0, 10);
    if (perUidTelemetry.size > 1000) {
      perUidTelemetry.clear();
    }
    const existing = perUidTelemetry.get(uidHash);
    const record =
      existing && existing.dayKey === dayKey
        ? existing
        : { dayKey, requests: 0, failures: 0, routes: {} };
    record.requests += 1;
    if (status >= 400) record.failures += 1;
    record.routes[route] = (record.routes[route] || 0) + 1;
    perUidTelemetry.set(uidHash, record);
  }

  if (status >= 400 && code !== 'AI_NOT_CONFIGURED') {
    const level = status >= 500 ? 'error' : 'warn';
    logSecurityEvent(level, 'api_error', {
      uidHash: uid ? anonymizeUid(uid) : 'none',
      route,
      status,
      code: code || 'UNKNOWN',
      durationMs: Math.round(durationMs || 0),
    });
  }
}

export function recordCoalescedRequest() {
  stats.coalescedRequests += 1;
}

export function getMonitoringSummary() {
  return {
    startedAt: stats.startedAt,
    totalApiRequests: stats.totalApiRequests,
    authRejections: stats.authRejections,
    rateLimitRejections: stats.rateLimitRejections,
    validationRejections: stats.validationRejections,
    geminiCalls: stats.geminiCalls,
    geminiSuccesses: stats.geminiSuccesses,
    geminiFailures: stats.geminiFailures,
    coalescedRequests: stats.coalescedRequests,
    lastLatencyMs: stats.lastLatencyMs,
  };
}
