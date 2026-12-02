import type { IncomingMessage } from 'node:http';
import { toHttpErrorPayload, ValidationError } from './eveService.ts';

export interface ServerlessRequest {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  [Symbol.asyncIterator]?: () => AsyncIterator<Buffer | string>;
}

export interface ServerlessResponse {
  statusCode?: number;
  setHeader: (name: string, value: string) => void;
  status?: (code: number) => ServerlessResponse;
  json?: (payload: unknown) => void;
  end: (chunk?: string) => void;
}

function sendJson(res: ServerlessResponse, status: number, payload: unknown): void {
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

async function readJsonBody(req: ServerlessRequest): Promise<unknown> {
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

  if (typeof (req as IncomingMessage)[Symbol.asyncIterator] !== 'function') {
    return {};
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req as AsyncIterable<Buffer | string>) {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk;
    totalBytes += buf.length;
    if (totalBytes > 1024 * 1024) {
      throw new ValidationError('Request payload exceeds 1MB limit.');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new ValidationError('Invalid JSON request body.');
  }
}

export function createJsonEndpointHandler(options: {
  method: 'GET' | 'POST';
  fallbackErrorMessage: string;
  logLabel: string;
  handler: (body: unknown) => Promise<unknown> | unknown;
}) {
  return async function endpointHandler(
    req: ServerlessRequest,
    res: ServerlessResponse,
  ): Promise<void> {
    const method = (req.method || 'GET').toUpperCase();
    if (method !== options.method) {
      res.setHeader('Allow', options.method);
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
      if (mapped.retryAfter) {
        res.setHeader('Retry-After', mapped.retryAfter);
      }
      if (mapped.status >= 500 && mapped.body.code !== 'AI_NOT_CONFIGURED') {
        console.error(`[${options.logLabel}]`, err instanceof Error ? err.message : err);
      }
      sendJson(res, mapped.status, mapped.body);
    }
  };
}
