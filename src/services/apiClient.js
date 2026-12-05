const RETRYABLE_HTTP_STATUSES = /* @__PURE__ */ new Set([408, 425, 429, 500, 502, 503, 504]);
const NON_RETRYABLE_CODES = /* @__PURE__ */ new Set([
  "AI_NOT_CONFIGURED",
  "INVALID_API_KEY",
  "MODEL_UNAVAILABLE",
  "VALIDATION_ERROR",
  "METHOD_NOT_ALLOWED",
  "ABORTED",
  "AUTH_REQUIRED",
  "AUTH_EXPIRED",
  "INVALID_AUTH_TOKEN",
  "EMAIL_NOT_VERIFIED",
  "APP_CHECK_REQUIRED",
  "INVALID_APP_CHECK_TOKEN",
  "FORBIDDEN_ORIGIN",
  "PAYLOAD_TOO_LARGE",
  "DAILY_QUOTA_EXCEEDED"
]);

let registeredAuthHeaderProvider = null;

function registerAuthHeaderProvider(providerFn) {
  registeredAuthHeaderProvider = typeof providerFn === "function" ? providerFn : null;
}

class ApiError extends Error {
  status;
  code;
  retryable;
  retryAfterMs;
  constructor(message, options) {
    super(message);
    this.name = "ApiError";
    this.status = options?.status;
    this.code = options?.code;
    this.retryable = options?.retryable ?? false;
    this.retryAfterMs = options?.retryAfterMs;
  }
}

function isRetryableHttpStatus(status, code) {
  if (code && NON_RETRYABLE_CODES.has(code)) {
    return false;
  }
  if (status === 401 || status === 403 || status === 413) {
    return false;
  }
  return RETRYABLE_HTTP_STATUSES.has(status);
}

function isRetryableApiError(err) {
  if (err instanceof ApiError) {
    return err.retryable;
  }
  if (err instanceof DOMException && err.name === "AbortError") {
    return false;
  }
  if (err instanceof Error) {
    if (err.name === "AbortError") {
      return false;
    }
    const code = err.code;
    if (code && NON_RETRYABLE_CODES.has(code)) {
      return false;
    }
    if (err.name === "TypeError") {
      return true;
    }
    const msg = err.message.toLowerCase();
    return msg.includes("network") || msg.includes("fetch") || msg.includes("timed out") || msg.includes("timeout") || msg.includes("econnreset") || msg.includes("etimedout") || msg.includes("socket");
  }
  return false;
}

function parseRetryAfterMs(headerValue) {
  if (!headerValue) return void 0;
  const trimmed = headerValue.trim();
  const seconds = Number(trimmed);
  if (!Number.isNaN(seconds) && seconds >= 0) {
    return Math.round(seconds * 1e3);
  }
  const dateMs = Date.parse(trimmed);
  if (!Number.isNaN(dateMs)) {
    return Math.max(0, dateMs - Date.now());
  }
  return void 0;
}

function computeBackoffDelayMs(attempt, options) {
  const baseDelayMs = Math.max(10, options?.baseDelayMs ?? 600);
  const maxDelayMs = Math.max(baseDelayMs, options?.maxDelayMs ?? 8e3);
  const jitterRatio = Math.max(0, Math.min(1, options?.jitterRatio ?? 0.25));
  const rand = options?.randomFn ?? Math.random;
  const exponential = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, Math.max(0, attempt)));
  const jitterSpan = exponential * jitterRatio;
  const jittered = exponential + (rand() * 2 - 1) * jitterSpan;
  const bounded = Math.max(0, Math.min(maxDelayMs, Math.round(jittered)));
  if (options?.retryAfterMs !== void 0 && options.retryAfterMs > 0) {
    return Math.min(maxDelayMs, Math.max(bounded, Math.round(options.retryAfterMs)));
  }
  return bounded;
}

function defaultWaitForOnline(maxWaitMs, signal) {
  if (typeof window === "undefined" || typeof navigator === "undefined" || navigator.onLine !== false) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      globalThis.clearTimeout(timer);
      window.removeEventListener("online", onOnline);
      signal?.removeEventListener("abort", onAbort);
      resolve();
    };
    const onOnline = () => finish();
    const onAbort = () => finish();
    const timer = globalThis.setTimeout(finish, Math.min(maxWaitMs, 4e3));
    window.addEventListener("online", onOnline, { once: true });
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function createAbortError() {
  return new ApiError("Scenario request was cancelled.", {
    code: "ABORTED",
    retryable: false
  });
}

function createIdempotencyKey(prefix = "req") {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

class RetryQueue {
  concurrency;
  defaultMaxRetries;
  defaultBaseDelayMs;
  defaultMaxDelayMs;
  nowFn;
  randomFn;
  waitForOnline;
  queue = [];
  activeCount = 0;
  scheduledTimer = null;
  nextId = 1;
  constructor(config) {
    this.concurrency = Math.max(1, config?.concurrency ?? 1);
    this.defaultMaxRetries = Math.max(0, config?.defaultMaxRetries ?? 3);
    this.defaultBaseDelayMs = Math.max(10, config?.defaultBaseDelayMs ?? 600);
    this.defaultMaxDelayMs = Math.max(this.defaultBaseDelayMs, config?.defaultMaxDelayMs ?? 8e3);
    this.nowFn = config?.nowFn ?? (() => Date.now());
    this.randomFn = config?.randomFn ?? Math.random;
    this.waitForOnline = config?.waitForOnline ?? defaultWaitForOnline;
  }
  enqueue(task, options) {
    if (options?.signal?.aborted) {
      return Promise.reject(createAbortError());
    }
    return new Promise((resolve, reject) => {
      const id = `rq-${this.nextId++}`;
      const entry = {
        id,
        label: options?.label ?? id,
        idempotencyKey: options?.idempotencyKey || createIdempotencyKey("eve"),
        task,
        attempt: 0,
        maxRetries: Math.max(0, options?.maxRetries ?? this.defaultMaxRetries),
        baseDelayMs: Math.max(10, options?.baseDelayMs ?? this.defaultBaseDelayMs),
        maxDelayMs: Math.max(
          options?.baseDelayMs ?? this.defaultBaseDelayMs,
          options?.maxDelayMs ?? this.defaultMaxDelayMs
        ),
        status: "queued",
        nextAttemptAt: this.nowFn(),
        signal: options?.signal,
        isRetryable: options?.isRetryable ?? isRetryableApiError,
        resolve,
        reject
      };
      if (options?.signal) {
        const onAbort = () => {
          const idx = this.queue.indexOf(entry);
          if (idx !== -1) {
            this.queue.splice(idx, 1);
            entry.cleanupAbort?.();
            reject(createAbortError());
            this.schedulePump();
          }
        };
        options.signal.addEventListener("abort", onAbort, { once: true });
        entry.cleanupAbort = () => {
          options.signal?.removeEventListener("abort", onAbort);
        };
      }
      this.queue.push(entry);
      this.pump();
    });
  }
  getSnapshot() {
    const items = this.queue.map((e) => ({
      id: e.id,
      label: e.label,
      attempt: e.attempt,
      maxRetries: e.maxRetries,
      status: e.status,
      nextAttemptAt: e.nextAttemptAt
    }));
    const retrying = items.filter((i) => i.status === "retrying").length;
    return {
      pending: items.length,
      active: this.activeCount,
      retrying,
      items
    };
  }
  clearPending() {
    if (this.scheduledTimer !== null) {
      globalThis.clearTimeout(this.scheduledTimer);
      this.scheduledTimer = null;
    }
    const pendingEntries = this.queue.filter((e) => e.status !== "running");
    this.queue = this.queue.filter((e) => e.status === "running");
    for (const entry of pendingEntries) {
      entry.cleanupAbort?.();
      entry.reject(createAbortError());
    }
  }
  schedulePump() {
    if (this.scheduledTimer !== null) {
      globalThis.clearTimeout(this.scheduledTimer);
      this.scheduledTimer = null;
    }
    const waiting = this.queue.filter((e) => e.status !== "running");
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
  pump() {
    if (this.scheduledTimer !== null) {
      globalThis.clearTimeout(this.scheduledTimer);
      this.scheduledTimer = null;
    }
    while (this.activeCount < this.concurrency) {
      const now = this.nowFn();
      let readyIdx = -1;
      for (let i = 0; i < this.queue.length; i++) {
        const candidate = this.queue[i];
        if (candidate.status !== "running" && candidate.nextAttemptAt <= now) {
          readyIdx = i;
          break;
        }
      }
      if (readyIdx === -1) {
        break;
      }
      const entry = this.queue[readyIdx];
      entry.status = "running";
      this.activeCount += 1;
      void this.executeEntry(entry);
    }
    this.schedulePump();
  }
  async executeEntry(entry) {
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
      const result = await entry.task({
        attempt: entry.attempt,
        signal: entry.signal,
        idempotencyKey: entry.idempotencyKey
      });
      this.removeEntry(entry);
      entry.cleanupAbort?.();
      entry.resolve(result);
    } catch (err) {
      if (entry.signal?.aborted) {
        this.removeEntry(entry);
        entry.cleanupAbort?.();
        entry.reject(createAbortError());
      } else if (entry.attempt < entry.maxRetries && entry.isRetryable(err)) {
        const retryAfterMs = err instanceof ApiError ? err.retryAfterMs : void 0;
        const delayMs = computeBackoffDelayMs(entry.attempt, {
          baseDelayMs: entry.baseDelayMs,
          maxDelayMs: entry.maxDelayMs,
          retryAfterMs,
          randomFn: this.randomFn
        });
        entry.attempt += 1;
        entry.status = "retrying";
        entry.nextAttemptAt = this.nowFn() + delayMs;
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
  removeEntry(entry) {
    const idx = this.queue.indexOf(entry);
    if (idx !== -1) {
      this.queue.splice(idx, 1);
    }
  }
}

const scenarioRetryQueue = new RetryQueue({
  concurrency: 1,
  defaultMaxRetries: 2,
  defaultBaseDelayMs: 400,
  defaultMaxDelayMs: 4e3
});

function getScenarioQueueSnapshot() {
  return scenarioRetryQueue.getSnapshot();
}

async function resolveHeaders(options, forceRefresh = false) {
  const headers = { "Content-Type": "application/json" };
  if (options?.idempotencyKey) {
    headers["X-Idempotency-Key"] = options.idempotencyKey;
  }
  const provider = options?.getAuthHeaders || registeredAuthHeaderProvider;
  if (provider) {
    const authRes = await provider(forceRefresh);
    if (!authRes?.authenticated || !authRes?.headers?.Authorization) {
      throw new ApiError(
        "Sign in with a verified Google account to run live E.V.E. AI protocols, or load an offline calibration scenario.",
        {
          status: 401,
          code: "AUTH_REQUIRED",
          retryable: false
        }
      );
    }
    Object.assign(headers, authRes.headers);
  }
  return headers;
}

async function postJson(url, body, options) {
  const fetchImpl = options?.fetchFn ?? fetch;
  const externalSignal = options?.signal;

  const executeAttempt = async (forceRefresh) => {
    const controller = new AbortController();
    let timedOut = false;
    if (externalSignal?.aborted) {
      throw createAbortError();
    }
    const onExternalAbort = () => controller.abort();
    externalSignal?.addEventListener("abort", onExternalAbort, { once: true });
    const timeout = globalThis.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, options?.timeoutMs ?? 25e3);

    try {
      const headers = await resolveHeaders(options, forceRefresh);
      const res = await fetchImpl(url, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal
      });
      const rawText = await res.text();
      let parsedData = null;
      if (rawText.trim()) {
        try {
          parsedData = JSON.parse(rawText);
        } catch {
          parsedData = null;
        }
      }
      if (!res.ok) {
        const retryAfterMs = parseRetryAfterMs(res.headers.get("Retry-After"));
        const fallbackError = res.status === 404
          ? `API endpoint ${url} returned 404 Not Found. Verify backend /api routes are deployed.`
          : `Request to ${url} failed (${res.status})`;
        throw new ApiError(parsedData?.error || fallbackError, {
          status: res.status,
          code: parsedData?.code,
          retryable: isRetryableHttpStatus(res.status, parsedData?.code),
          retryAfterMs
        });
      }
      if (!parsedData || typeof parsedData !== "object") {
        throw new ApiError("Received invalid response payload from E.V.E. server.", {
          status: 502,
          code: "INVALID_RESPONSE",
          retryable: true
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
      if (timedOut || (err instanceof DOMException && err.name === "AbortError")) {
        throw new ApiError(
          "Request timed out while waiting for E.V.E. Please retry or use offline calibration.",
          {
            status: 408,
            code: "REQUEST_TIMEOUT",
            retryable: true
          }
        );
      }
      throw err;
    } finally {
      globalThis.clearTimeout(timeout);
      externalSignal?.removeEventListener("abort", onExternalAbort);
    }
  };

  try {
    return await executeAttempt(false);
  } catch (err) {
    const hasAuthProvider = Boolean(options?.getAuthHeaders || registeredAuthHeaderProvider);
    if (hasAuthProvider && err instanceof ApiError && err.code === "AUTH_EXPIRED") {
      return await executeAttempt(true);
    }
    throw err;
  }
}

async function checkApiHealth() {
  const controller = new AbortController();
  const timeout = globalThis.setTimeout(() => controller.abort(), 8e3);
  try {
    const res = await fetch("/api/health", { cache: "no-store", signal: controller.signal });
    const rawText = await res.text();
    let data = null;
    if (rawText.trim()) {
      try {
        data = JSON.parse(rawText);
      } catch {
        data = null;
      }
    }
    if (!res.ok || !data || typeof data.aiConfigured !== "boolean") {
      throw new Error("Server health check failed or returned non-JSON response");
    }
    return {
      ok: Boolean(data.ok),
      aiConfigured: data.aiConfigured,
      model: typeof data.model === "string" ? data.model : ""
    };
  } finally {
    globalThis.clearTimeout(timeout);
  }
}

async function generateExperimentScenario(params, options) {
  const queue = options?.queue ?? scenarioRetryQueue;
  return queue.enqueue(
    async ({ signal, idempotencyKey }) => {
      const data = await postJson("/api/experiment/generate", params, {
        signal,
        idempotencyKey,
        timeoutMs: options?.timeoutMs,
        fetchFn: options?.fetchFn,
        getAuthHeaders: options?.getAuthHeaders
      });
      if (!data || typeof data.experimentId !== "string" || !data.experimentId || !Array.isArray(data.choices) || data.choices.length < 2) {
        throw new ApiError("E.V.E. returned an incomplete scenario structure.", {
          status: 502,
          code: "INVALID_SCENARIO",
          retryable: true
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
      isRetryable: isRetryableApiError
    }
  );
}

async function generateStage2Twist(params) {
  return scenarioRetryQueue.enqueue(
    ({ signal, idempotencyKey }) => postJson("/api/experiment/stage2", params, { signal, idempotencyKey }),
    { label: "stage2", maxRetries: 2, baseDelayMs: 500, maxDelayMs: 4e3 }
  );
}

async function generateConsequences(params) {
  return scenarioRetryQueue.enqueue(
    ({ signal, idempotencyKey }) => postJson("/api/experiment/consequence", params, { signal, idempotencyKey }),
    { label: "consequence", maxRetries: 2, baseDelayMs: 500, maxDelayMs: 4e3 }
  );
}

async function sendInterrogationTurn(params) {
  return scenarioRetryQueue.enqueue(
    ({ signal, idempotencyKey }) => postJson("/api/experiment/interrogate", params, {
      signal,
      idempotencyKey
    }),
    { label: "interrogate", maxRetries: 2, baseDelayMs: 500, maxDelayMs: 4e3 }
  );
}

async function generateFinalAnalysis(params) {
  return scenarioRetryQueue.enqueue(
    ({ signal, idempotencyKey }) => postJson("/api/experiment/analyze", params, { signal, idempotencyKey }),
    { label: "analyze", maxRetries: 2, baseDelayMs: 500, maxDelayMs: 4e3 }
  );
}

export {
  ApiError,
  RetryQueue,
  checkApiHealth,
  computeBackoffDelayMs,
  generateConsequences,
  generateExperimentScenario,
  generateFinalAnalysis,
  generateStage2Twist,
  getScenarioQueueSnapshot,
  isRetryableApiError,
  isRetryableHttpStatus,
  parseRetryAfterMs,
  registerAuthHeaderProvider,
  scenarioRetryQueue,
  sendInterrogationTurn
};
