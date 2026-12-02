import type {
  AnalysisReport,
  ConsequencePayload,
  DecisionRecord,
  ExperimentScenario,
  Intensity,
  InterrogationMessage,
  Stage2Twist,
  StandardCategory,
} from '../types/experiment';

export interface GenerateExperimentParams {
  category: StandardCategory | 'SECRET';
  intensity: Intensity;
  subjectId: string;
  historySummary: string[];
  secretId?: string;
  secretTitle?: string;
  secretPremise?: string;
}

export interface RetryableRequestOptions {
  signal?: AbortSignal;
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
}

const RETRYABLE_HTTP_STATUSES = new Set([408, 425, 429, 500, 502, 503, 504]);
const NON_RETRYABLE_CODES = new Set([
  'AI_NOT_CONFIGURED',
  'INVALID_API_KEY',
  'MODEL_UNAVAILABLE',
  'VALIDATION_ERROR',
  'METHOD_NOT_ALLOWED',
  'ABORTED',
]);

export class ApiError extends Error {
  readonly status?: number;
  readonly code?: string;
  readonly retryable: boolean;
  readonly retryAfterMs?: number;

  constructor(
    message: string,
    options?: {
      status?: number;
      code?: string;
      retryable?: boolean;
      retryAfterMs?: number;
    },
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = options?.status;
    this.code = options?.code;
    this.retryable = options?.retryable ?? false;
    this.retryAfterMs = options?.retryAfterMs;
  }
}

export function isRetryableHttpStatus(status: number, code?: string): boolean {
  if (code && NON_RETRYABLE_CODES.has(code)) {
    return false;
  }
  return RETRYABLE_HTTP_STATUSES.has(status);
}

export function isRetryableApiError(err: unknown): boolean {
  if (err instanceof ApiError) {
    return err.retryable;
  }
  if (err instanceof DOMException && err.name === 'AbortError') {
    return false;
  }
  if (err instanceof Error) {
    if (err.name === 'AbortError') {
      return false;
    }
    const code = (err as Error & { code?: string }).code;
    if (code && NON_RETRYABLE_CODES.has(code)) {
      return false;
    }
    // Fetch network errors typically throw TypeError (e.g. "Failed to fetch", "NetworkError")
    if (err.name === 'TypeError') {
      return true;
    }
    const msg = err.message.toLowerCase();
    return (
      msg.includes('network') ||
      msg.includes('fetch') ||
      msg.includes('timed out') ||
      msg.includes('timeout') ||
      msg.includes('econnreset') ||
      msg.includes('etimedout') ||
      msg.includes('socket')
    );
  }
  return false;
}

export function parseRetryAfterMs(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const trimmed = headerValue.trim();
  const seconds = Number(trimmed);
  if (!Number.isNaN(seconds) && seconds >= 0) {
    return Math.round(seconds * 1000);
  }
  const dateMs = Date.parse(trimmed);
  if (!Number.isNaN(dateMs)) {
    return Math.max(0, dateMs - Date.now());
  }
  return undefined;
}

export function computeBackoffDelayMs(
  attempt: number,
  options?: {
    baseDelayMs?: number;
    maxDelayMs?: number;
    jitterRatio?: number;
    retryAfterMs?: number;
    randomFn?: () => number;
  },
): number {
  const baseDelayMs = Math.max(10, options?.baseDelayMs ?? 600);
  const maxDelayMs = Math.max(baseDelayMs, options?.maxDelayMs ?? 8000);
  const jitterRatio = Math.max(0, Math.min(1, options?.jitterRatio ?? 0.25));
  const rand = options?.randomFn ?? Math.random;

  const exponential = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, Math.max(0, attempt)));
  const jitterSpan = exponential * jitterRatio;
  const jittered = exponential + (rand() * 2 - 1) * jitterSpan;
  const bounded = Math.max(0, Math.min(maxDelayMs, Math.round(jittered)));

  if (options?.retryAfterMs !== undefined && options.retryAfterMs > 0) {
    return Math.min(maxDelayMs, Math.max(bounded, Math.round(options.retryAfterMs)));
  }
  return bounded;
}

export type QueueItemStatus = 'queued' | 'running' | 'retrying';

export interface RetryQueueItemSnapshot {
  id: string;
  label: string;
  attempt: number;
  maxRetries: number;
  status: QueueItemStatus;
  nextAttemptAt: number;
}

export interface RetryQueueSnapshot {
  pending: number;
  active: number;
  retrying: number;
  items: RetryQueueItemSnapshot[];
}

interface InternalQueueEntry<T> {
  id: string;
  label: string;
  task: (ctx: { attempt: number; signal?: AbortSignal }) => Promise<T>;
  attempt: number;
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
  status: QueueItemStatus;
  nextAttemptAt: number;
  signal?: AbortSignal;
  isRetryable: (err: unknown) => boolean;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
  cleanupAbort?: () => void;
}

export interface RetryQueueConfig {
  concurrency?: number;
  defaultMaxRetries?: number;
  defaultBaseDelayMs?: number;
  defaultMaxDelayMs?: number;
  nowFn?: () => number;
  randomFn?: () => number;
  waitForOnline?: (maxWaitMs: number, signal?: AbortSignal) => Promise<void>;
}

function defaultWaitForOnline(maxWaitMs: number, signal?: AbortSignal): Promise<void> {
  if (
    typeof window === 'undefined' ||
    typeof navigator === 'undefined' ||
    navigator.onLine !== false
  ) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      globalThis.clearTimeout(timer);
      window.removeEventListener('online', onOnline);
      signal?.removeEventListener('abort', onAbort);
      resolve();
    };
    const onOnline = () => finish();
    const onAbort = () => finish();
    const timer = globalThis.setTimeout(finish, Math.min(maxWaitMs, 4000));
    window.addEventListener('online', onOnline, { once: true });
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function createAbortError(): ApiError {
  return new ApiError('Scenario request was cancelled.', {
    code: 'ABORTED',
    retryable: false,
  });
}

export class RetryQueue {
  private readonly concurrency: number;
  private readonly defaultMaxRetries: number;
  private readonly defaultBaseDelayMs: number;
  private readonly defaultMaxDelayMs: number;
  private readonly nowFn: () => number;
  private readonly randomFn: () => number;
  private readonly waitForOnline: (maxWaitMs: number, signal?: AbortSignal) => Promise<void>;

  private queue: InternalQueueEntry<unknown>[] = [];
  private activeCount = 0;
  private scheduledTimer: ReturnType<typeof setTimeout> | null = null;
  private nextId = 1;

  constructor(config?: RetryQueueConfig) {
    this.concurrency = Math.max(1, config?.concurrency ?? 1);
    this.defaultMaxRetries = Math.max(0, config?.defaultMaxRetries ?? 3);
    this.defaultBaseDelayMs = Math.max(10, config?.defaultBaseDelayMs ?? 600);
    this.defaultMaxDelayMs = Math.max(this.defaultBaseDelayMs, config?.defaultMaxDelayMs ?? 8000);
    this.nowFn = config?.nowFn ?? (() => Date.now());
    this.randomFn = config?.randomFn ?? Math.random;
    this.waitForOnline = config?.waitForOnline ?? defaultWaitForOnline;
  }

  enqueue<T>(
    task: (ctx: { attempt: number; signal?: AbortSignal }) => Promise<T>,
    options?: {
      label?: string;
      maxRetries?: number;
      baseDelayMs?: number;
      maxDelayMs?: number;
      signal?: AbortSignal;
      isRetryable?: (err: unknown) => boolean;
    },
  ): Promise<T> {
    if (options?.signal?.aborted) {
      return Promise.reject(createAbortError());
    }

    return new Promise<T>((resolve, reject) => {
      const id = `rq-${this.nextId++}`;
      const entry: InternalQueueEntry<T> = {
        id,
        label: options?.label ?? id,
        task,
        attempt: 0,
        maxRetries: Math.max(0, options?.maxRetries ?? this.defaultMaxRetries),
        baseDelayMs: Math.max(10, options?.baseDelayMs ?? this.defaultBaseDelayMs),
        maxDelayMs: Math.max(
          options?.baseDelayMs ?? this.defaultBaseDelayMs,
          options?.maxDelayMs ?? this.defaultMaxDelayMs,
        ),
        status: 'queued',
        nextAttemptAt: this.nowFn(),
        signal: options?.signal,
        isRetryable: options?.isRetryable ?? isRetryableApiError,
        resolve,
        reject,
      };

      if (options?.signal) {
        const onAbort = () => {
          const idx = this.queue.indexOf(entry as InternalQueueEntry<unknown>);
          if (idx !== -1) {
            this.queue.splice(idx, 1);
            entry.cleanupAbort?.();
            reject(createAbortError());
            this.schedulePump();
          }
        };
        options.signal.addEventListener('abort', onAbort, { once: true });
        entry.cleanupAbort = () => {
          options.signal?.removeEventListener('abort', onAbort);
        };
      }

      this.queue.push(entry as InternalQueueEntry<unknown>);
      this.pump();
    });
  }

  getSnapshot(): RetryQueueSnapshot {
    const items: RetryQueueItemSnapshot[] = this.queue.map((e) => ({
      id: e.id,
      label: e.label,
      attempt: e.attempt,
      maxRetries: e.maxRetries,
      status: e.status,
      nextAttemptAt: e.nextAttemptAt,
    }));
    const retrying = items.filter((i) => i.status === 'retrying').length;
    return {
      pending: items.length,
      active: this.activeCount,
      retrying,
      items,
    };
  }

  clearPending(): void {
    if (this.scheduledTimer !== null) {
      globalThis.clearTimeout(this.scheduledTimer);
      this.scheduledTimer = null;
    }
    const pendingEntries = this.queue.filter((e) => e.status !== 'running');
    this.queue = this.queue.filter((e) => e.status === 'running');
    for (const entry of pendingEntries) {
      entry.cleanupAbort?.();
      entry.reject(createAbortError());
    }
  }

  private schedulePump(): void {
    if (this.scheduledTimer !== null) {
      globalThis.clearTimeout(this.scheduledTimer);
      this.scheduledTimer = null;
    }
    const waiting = this.queue.filter((e) => e.status !== 'running');
    if (waiting.length === 0 || this.activeCount >= this.concurrency) {
      return;
    }
    const earliest = Math.min(...waiting.map((e) => e.nextAttemptAt));
    const delay = Math.max(0, earliest - this.nowFn());
    this.scheduledTimer = globalThis.setTimeout(() => {
      this.scheduledTimer = null;
      this.pump();
    }, delay);
  }

  private pump(): void {
    if (this.scheduledTimer !== null) {
      globalThis.clearTimeout(this.scheduledTimer);
      this.scheduledTimer = null;
    }

    while (this.activeCount < this.concurrency) {
      const now = this.nowFn();
      let readyIdx = -1;
      for (let i = 0; i < this.queue.length; i++) {
        const candidate = this.queue[i];
        if (candidate.status !== 'running' && candidate.nextAttemptAt <= now) {
          readyIdx = i;
          break;
        }
      }

      if (readyIdx === -1) {
        break;
      }

      const entry = this.queue[readyIdx];
      entry.status = 'running';
      this.activeCount += 1;
      void this.executeEntry(entry);
    }

    this.schedulePump();
  }

  private async executeEntry(entry: InternalQueueEntry<unknown>): Promise<void> {
    try {
      if (entry.signal?.aborted) {
        throw createAbortError();
      }

      if (entry.attempt > 0) {
        await this.waitForOnline(entry.maxDelayMs, entry.signal);
        if (entry.signal?.aborted) {
          throw createAbortError();
        }
      }

      const result = await entry.task({ attempt: entry.attempt, signal: entry.signal });
      this.removeEntry(entry);
      entry.cleanupAbort?.();
      entry.resolve(result);
    } catch (err) {
      if (entry.signal?.aborted) {
        this.removeEntry(entry);
        entry.cleanupAbort?.();
        entry.reject(createAbortError());
      } else if (entry.attempt < entry.maxRetries && entry.isRetryable(err)) {
        const retryAfterMs = err instanceof ApiError ? err.retryAfterMs : undefined;
        const delayMs = computeBackoffDelayMs(entry.attempt, {
          baseDelayMs: entry.baseDelayMs,
          maxDelayMs: entry.maxDelayMs,
          retryAfterMs,
          randomFn: this.randomFn,
        });
        entry.attempt += 1;
        entry.status = 'retrying';
        entry.nextAttemptAt = this.nowFn() + delayMs;
        // Move to back of queue so other ready tasks can execute while this one backs off
        this.removeEntry(entry);
        this.queue.push(entry);
      } else {
        this.removeEntry(entry);
        entry.cleanupAbort?.();
        entry.reject(err);
      }
    } finally {
      this.activeCount = Math.max(0, this.activeCount - 1);
      this.pump();
    }
  }

  private removeEntry(entry: InternalQueueEntry<unknown>): void {
    const idx = this.queue.indexOf(entry);
    if (idx !== -1) {
      this.queue.splice(idx, 1);
    }
  }
}

export const scenarioRetryQueue = new RetryQueue({
  concurrency: 1,
  defaultMaxRetries: 3,
  defaultBaseDelayMs: 600,
  defaultMaxDelayMs: 8000,
});

export function getScenarioQueueSnapshot(): RetryQueueSnapshot {
  return scenarioRetryQueue.getSnapshot();
}

async function postJson<T>(
  url: string,
  body: unknown,
  options?: {
    signal?: AbortSignal;
    timeoutMs?: number;
    fetchFn?: typeof fetch;
  },
): Promise<T> {
  const fetchImpl = options?.fetchFn ?? fetch;
  const controller = new AbortController();
  const externalSignal = options?.signal;
  let timedOut = false;

  if (externalSignal?.aborted) {
    throw createAbortError();
  }

  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  const timeout = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options?.timeoutMs ?? 28000);

  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const rawText = await res.text();
    let parsedData: ({ error?: string; code?: string } & T) | null = null;
    if (rawText.trim()) {
      try {
        parsedData = JSON.parse(rawText) as { error?: string; code?: string } & T;
      } catch {
        parsedData = null;
      }
    }

    if (!res.ok) {
      const retryAfterMs = parseRetryAfterMs(res.headers.get('Retry-After'));
      const fallbackError =
        res.status === 404
          ? `API endpoint ${url} returned 404 Not Found. Verify backend /api routes are deployed.`
          : `Request to ${url} failed (${res.status})`;
      throw new ApiError(parsedData?.error || fallbackError, {
        status: res.status,
        code: parsedData?.code,
        retryable: isRetryableHttpStatus(res.status, parsedData?.code),
        retryAfterMs,
      });
    }

    if (!parsedData || typeof parsedData !== 'object') {
      throw new ApiError('Received invalid response payload from E.V.E. server.', {
        status: 502,
        code: 'INVALID_RESPONSE',
        retryable: true,
      });
    }
    return parsedData;
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    if (externalSignal?.aborted) {
      throw createAbortError();
    }
    if (timedOut || (err instanceof DOMException && err.name === 'AbortError')) {
      throw new ApiError(
        'Request timed out while waiting for E.V.E. Please retry or use offline calibration.',
        {
          status: 408,
          code: 'REQUEST_TIMEOUT',
          retryable: true,
        },
      );
    }
    throw err;
  } finally {
    globalThis.clearTimeout(timeout);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

export async function checkApiHealth(): Promise<{ ok: boolean; aiConfigured: boolean; model: string }> {
  const res = await fetch('/api/health', { cache: 'no-store' });
  const rawText = await res.text();
  let data: { ok?: boolean; aiConfigured?: boolean; model?: string } | null = null;
  if (rawText.trim()) {
    try {
      data = JSON.parse(rawText) as { ok?: boolean; aiConfigured?: boolean; model?: string };
    } catch {
      data = null;
    }
  }
  if (!res.ok || !data || typeof data.aiConfigured !== 'boolean') {
    throw new Error('Server health check failed or returned non-JSON response');
  }
  return {
    ok: Boolean(data.ok),
    aiConfigured: data.aiConfigured,
    model: typeof data.model === 'string' ? data.model : '',
  };
}

export async function generateExperimentScenario(
  params: GenerateExperimentParams,
  options?: RetryableRequestOptions & {
    queue?: RetryQueue;
    fetchFn?: typeof fetch;
    timeoutMs?: number;
  },
): Promise<ExperimentScenario> {
  const queue = options?.queue ?? scenarioRetryQueue;
  return queue.enqueue(
    async ({ signal }) => {
      const data = await postJson<ExperimentScenario>('/api/experiment/generate', params, {
        signal,
        timeoutMs: options?.timeoutMs,
        fetchFn: options?.fetchFn,
      });
      if (
        !data ||
        typeof data.experimentId !== 'string' ||
        !data.experimentId ||
        !Array.isArray(data.choices) ||
        data.choices.length < 2
      ) {
        throw new ApiError('E.V.E. returned an incomplete scenario structure.', {
          status: 502,
          code: 'INVALID_SCENARIO',
          retryable: true,
        });
      }
      return data;
    },
    {
      label: `generate:${params.secretId || params.category}`,
      maxRetries: options?.maxRetries,
      baseDelayMs: options?.baseDelayMs,
      maxDelayMs: options?.maxDelayMs,
      signal: options?.signal,
      isRetryable: isRetryableApiError,
    },
  );
}

export async function generateStage2Twist(params: {
  scenario: ExperimentScenario;
  initialChoiceLabel: string;
  reasoning: string;
}): Promise<Stage2Twist> {
  return scenarioRetryQueue.enqueue(
    ({ signal }) => postJson<Stage2Twist>('/api/experiment/stage2', params, { signal }),
    { label: 'stage2', maxRetries: 2, baseDelayMs: 500, maxDelayMs: 4000 },
  );
}

export async function generateConsequences(params: {
  scenario: ExperimentScenario;
  initialChoiceLabel: string;
  finalChoiceLabel: string;
  revised: boolean;
  newInformation: string;
  reasoning: string;
  confidence: number;
}): Promise<ConsequencePayload> {
  return scenarioRetryQueue.enqueue(
    ({ signal }) => postJson<ConsequencePayload>('/api/experiment/consequence', params, { signal }),
    { label: 'consequence', maxRetries: 2, baseDelayMs: 500, maxDelayMs: 4000 },
  );
}

export async function sendInterrogationTurn(params: {
  scenarioTitle: string;
  finalChoiceLabel: string;
  reasoning: string;
  transcript: InterrogationMessage[];
  userMessage: string;
}): Promise<{ reply: string; readyForReport: boolean }> {
  return scenarioRetryQueue.enqueue(
    ({ signal }) =>
      postJson<{ reply: string; readyForReport: boolean }>('/api/experiment/interrogate', params, {
        signal,
      }),
    { label: 'interrogate', maxRetries: 2, baseDelayMs: 500, maxDelayMs: 4000 },
  );
}

export async function generateFinalAnalysis(params: {
  scenario: ExperimentScenario;
  decisions: DecisionRecord[];
  reasoning: string;
  confidence: number;
  revised: boolean;
  consequences: ConsequencePayload;
  interrogation: InterrogationMessage[];
}): Promise<AnalysisReport> {
  return scenarioRetryQueue.enqueue(
    ({ signal }) => postJson<AnalysisReport>('/api/experiment/analyze', params, { signal }),
    { label: 'analyze', maxRetries: 2, baseDelayMs: 500, maxDelayMs: 4000 },
  );
}
