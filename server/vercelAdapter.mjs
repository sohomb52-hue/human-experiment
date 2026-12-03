import { toHttpErrorPayload, ValidationError } from './eveService.mjs';

function sendJson(res, status, payload) {
  if (res.headersSent || res.writableEnded) {
    return;
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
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
      if (!req.body.trim()) return {};
      try {
        return JSON.parse(req.body);
      } catch {
        throw new ValidationError('Invalid JSON request body.');
      }
    }
    if (Buffer.isBuffer(req.body)) {
      const text = req.body.toString('utf8');
      if (!text.trim()) return {};
      try {
        return JSON.parse(text);
      } catch {
        throw new ValidationError('Invalid JSON request body.');
      }
    }
    return req.body;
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
      if (totalBytes > 1024 * 1024) {
        throw new ValidationError('Request payload exceeds 1MB limit.');
      }
      chunks.push(buf);
    }
  } catch (err) {
    if (err instanceof ValidationError) throw err;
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
    const method = (req.method || 'GET').toUpperCase();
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

    try {
      const body = options.method === 'POST' ? await readJsonBody(req) : undefined;
      const result = await options.handler(body);
      sendJson(res, 200, result);
    } catch (err) {
      const mapped = toHttpErrorPayload(err, options.fallbackErrorMessage);
      if (mapped.status >= 500 && mapped.body.code !== 'AI_NOT_CONFIGURED') {
        console.error(`[${options.logLabel}]`, err instanceof Error ? err.message : err);
      }
      if (!res.headersSent && mapped.retryAfter) {
        res.setHeader('Retry-After', mapped.retryAfter);
      }
      sendJson(res, mapped.status, mapped.body);
    }
  };
}
