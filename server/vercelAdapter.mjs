import { ServiceHttpError, toHttpErrorPayload, ValidationError } from './eveService.mjs';
import { authenticateApiRequest, extractHeader } from './authMiddleware.mjs';
import { runWithRateLimitAndDedupe } from './rateLimiter.mjs';
import { logSecurityEvent, recordApiOutcome } from './monitoring.mjs';

export const MAX_API_JSON_BYTES = 64 * 1024;

function applySecurityHeaders(res) {
  if (!res || res.headersSent || typeof res.setHeader !== 'function') return;
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=()');
  res.setHeader('Cache-Control', 'no-store');
}

function getAllowedOrigins(req) {
  const allowed = new Set([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]);
  const host = extractHeader(req, 'host');
  const proto = extractHeader(req, 'x-forwarded-proto') || 'https';
  if (host) {
    allowed.add(`https://${host}`);
    allowed.add(`http://${host}`);
    allowed.add(`${proto}://${host}`);
  }
  const envUrls = [
    process.env.APP_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
    ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : []),
  ];
  for (const raw of envUrls) {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    if (!trimmed) continue;
    try {
      allowed.add(new URL(trimmed).origin);
    } catch {
      // ignore invalid URL
    }
  }
  return allowed;
}

export function isOriginAllowed(origin, req) {
  if (!origin) return true; // same-origin / server-to-server without Origin header
  let parsedOrigin;
  try {
    parsedOrigin = new URL(origin).origin;
  } catch {
    return false;
  }
  if (getAllowedOrigins(req).has(parsedOrigin)) {
    return true;
  }
  // Allow AI Studio Cloud Run preview & Vercel preview subdomains over HTTPS
  if (/^https:\/\/[a-z0-9-]+\.[a-z0-9.-]*run\.app$/i.test(parsedOrigin)) {
    return true;
  }
  if (/^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(parsedOrigin)) {
    return true;
  }
  return false;
}

function sendJson(res, status, payload) {
  if (res.headersSent || res.writableEnded) {
    return;
  }
  applySecurityHeaders(res);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    const nextRes = res.status(status);
    if (typeof nextRes?.json === 'function') {
      nextRes.json(payload);
      return;
    }
  }
  res.statusCode = status;
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf8') > MAX_API_JSON_BYTES) {
        throw new ServiceHttpError('Request payload exceeds 64KB limit.', 413, 'PAYLOAD_TOO_LARGE');
      }
      if (!req.body.trim()) return {};
      try {
        return JSON.parse(req.body);
      } catch {
        throw new ValidationError('Invalid JSON request body.');
      }
    }
    if (Buffer.isBuffer(req.body)) {
      if (req.body.length > MAX_API_JSON_BYTES) {
        throw new ServiceHttpError('Request payload exceeds 64KB limit.', 413, 'PAYLOAD_TOO_LARGE');
      }
      const text = req.body.toString('utf8');
      if (!text.trim()) return {};
      try {
        return JSON.parse(text);
      } catch {
        throw new ValidationError('Invalid JSON request body.');
      }
    }
    if (req.body && typeof req.body === 'object') {
      const serializedBytes = Buffer.byteLength(JSON.stringify(req.body), 'utf8');
      if (serializedBytes > MAX_API_JSON_BYTES) {
        throw new ServiceHttpError('Request payload exceeds 64KB limit.', 413, 'PAYLOAD_TOO_LARGE');
      }
      return req.body;
    }
    throw new ValidationError('Request body must be a JSON object.');
  }

  if (typeof req[Symbol.asyncIterator] !== 'function') {
    return {};
  }

  const chunks = [];
  let totalBytes = 0;
  try {
    for await (const chunk of req) {
      const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk;
      totalBytes += buf.length;
      if (totalBytes > MAX_API_JSON_BYTES) {
        throw new ServiceHttpError('Request payload exceeds 64KB limit.', 413, 'PAYLOAD_TOO_LARGE');
      }
      chunks.push(buf);
    }
  } catch (err) {
    if (err instanceof ValidationError || err instanceof ServiceHttpError) throw err;
    throw new ValidationError('Failed to read JSON request body.');
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new ValidationError('Invalid JSON request body.');
  }
}

export function createJsonEndpointHandler(options) {
  return async function endpointHandler(req, res) {
    const startedAt = Date.now();
    applySecurityHeaders(res);

    const origin = extractHeader(req, 'origin');
    if (origin) {
      if (!isOriginAllowed(origin, req)) {
        sendJson(res, 403, {
          error: 'Origin is not permitted for this API endpoint.',
          code: 'FORBIDDEN_ORIGIN',
        });
        recordApiOutcome({
          route: options.logLabel,
          status: 403,
          code: 'FORBIDDEN_ORIGIN',
          durationMs: Date.now() - startedAt,
        });
        return;
      }
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Firebase-AppCheck, X-Idempotency-Key',
      );
      res.setHeader('Access-Control-Allow-Methods', `${options.method}, OPTIONS`);
    }

    const method = (req.method || 'GET').toUpperCase();
    if (method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    if (method !== options.method) {
      if (!res.headersSent) {
        res.setHeader('Allow', options.method);
      }
      sendJson(res, 405, {
        error: `Method ${method} is not allowed on this endpoint. Use ${options.method}.`,
        code: 'METHOD_NOT_ALLOWED',
      });
      return;
    }

    let authContext = null;
    try {
      if (options.requireAuth) {
        authContext = await authenticateApiRequest(req, options.authOptions);
      }

      const body = options.method === 'POST' ? await readJsonBody(req) : undefined;
      const idempotencyKey = extractHeader(req, 'x-idempotency-key').slice(0, 64);

      const execute = () => options.handler(body, authContext);
      const result =
        options.requireAuth && authContext?.uid
          ? await runWithRateLimitAndDedupe({
              req,
              res,
              uid: authContext.uid,
              routeKey: options.routeKey || options.logLabel,
              body,
              idempotencyKey,
              fn: execute,
            })
          : await execute();

      sendJson(res, 200, result);
      recordApiOutcome({
        uid: authContext?.uid,
        route: options.logLabel,
        status: 200,
        durationMs: Date.now() - startedAt,
        aiAttempted: Boolean(options.requireAuth),
      });
    } catch (err) {
      const mapped = toHttpErrorPayload(err, options.fallbackErrorMessage);
      if (mapped.status >= 500 && mapped.body.code !== 'AI_NOT_CONFIGURED') {
        logSecurityEvent('error', 'endpoint_failure', {
          route: options.logLabel,
          status: mapped.status,
          code: mapped.body.code,
        });
      }
      if (!res.headersSent && mapped.retryAfter) {
        res.setHeader('Retry-After', mapped.retryAfter);
      }
      sendJson(res, mapped.status, mapped.body);
      recordApiOutcome({
        uid: authContext?.uid,
        route: options.logLabel,
        status: mapped.status,
        code: mapped.body.code,
        durationMs: Date.now() - startedAt,
        aiAttempted: Boolean(options.requireAuth && mapped.status >= 500),
      });
    }
  };
}
