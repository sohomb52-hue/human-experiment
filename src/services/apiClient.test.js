import test from "node:test";
import assert from "node:assert/strict";
import {
  ApiError,
  RetryQueue,
  computeBackoffDelayMs,
  generateExperimentScenario,
  isRetryableApiError,
  isRetryableHttpStatus
} from "./apiClient.js";
function makeScenario(title = "Test Dilemma") {
  return {
    experimentId: "exp-test-1",
    title,
    category: "MORALITY",
    difficulty: "STANDARD",
    scenario: "A dilemma inside the chamber.",
    objective: "Choose and justify.",
    choices: [
      { id: "A", label: "Option A", summary: "First path", tradeOffHint: "Cost A" },
      { id: "B", label: "Option B", summary: "Second path", tradeOffHint: "Cost B" }
    ],
    hiddenVariables: ["Hidden 1"],
    potentialConsequences: ["Ripple 1"],
    followUpSeed: "Why?",
    completionConditions: "Complete all stages",
    sourceMode: "ai"
  };
}
test("computeBackoffDelayMs scales exponentially with jitter and honors maxDelayMs and Retry-After", () => {
  const d0 = computeBackoffDelayMs(0, { baseDelayMs: 500, maxDelayMs: 5e3, jitterRatio: 0.25, randomFn: () => 0.5 });
  const d1 = computeBackoffDelayMs(1, { baseDelayMs: 500, maxDelayMs: 5e3, jitterRatio: 0.25, randomFn: () => 0.5 });
  const d2 = computeBackoffDelayMs(2, { baseDelayMs: 500, maxDelayMs: 5e3, jitterRatio: 0.25, randomFn: () => 0.5 });
  const d4 = computeBackoffDelayMs(4, { baseDelayMs: 500, maxDelayMs: 5e3, jitterRatio: 0.25, randomFn: () => 0.5 });
  assert.equal(d0, 500);
  assert.equal(d1, 1e3);
  assert.equal(d2, 2e3);
  assert.equal(d4, 5e3);
  const withRetryAfter = computeBackoffDelayMs(0, {
    baseDelayMs: 200,
    maxDelayMs: 5e3,
    jitterRatio: 0,
    retryAfterMs: 2500
  });
  assert.equal(withRetryAfter, 2500);
  const clampedRetryAfter = computeBackoffDelayMs(0, {
    baseDelayMs: 200,
    maxDelayMs: 3e3,
    jitterRatio: 0,
    retryAfterMs: 12e3
  });
  assert.equal(clampedRetryAfter, 3e3);
});
test("isRetryableApiError and isRetryableHttpStatus classify transient vs fatal errors accurately", () => {
  assert.equal(isRetryableHttpStatus(503), true);
  assert.equal(isRetryableHttpStatus(502), true);
  assert.equal(isRetryableHttpStatus(429), true);
  assert.equal(isRetryableHttpStatus(503, "AI_NOT_CONFIGURED"), false);
  assert.equal(isRetryableHttpStatus(502, "INVALID_API_KEY"), false);
  assert.equal(isRetryableHttpStatus(502, "MODEL_UNAVAILABLE"), false);
  assert.equal(isRetryableHttpStatus(400, "VALIDATION_ERROR"), false);
  assert.equal(isRetryableHttpStatus(400), false);
  assert.equal(isRetryableHttpStatus(404), false);
  assert.equal(isRetryableApiError(new TypeError("Failed to fetch")), true);
  assert.equal(
    isRetryableApiError(new ApiError("Unavailable", { status: 503, retryable: true })),
    true
  );
  assert.equal(
    isRetryableApiError(new ApiError("Bad Request", { status: 400, retryable: false })),
    false
  );
  assert.equal(isRetryableApiError(new DOMException("Aborted", "AbortError")), false);
});
test("generateExperimentScenario retries intermittent network and 503 failures with backoff and succeeds", async () => {
  const queue = new RetryQueue({ concurrency: 1, defaultBaseDelayMs: 15, defaultMaxDelayMs: 100 });
  const attempts = [];
  const expected = makeScenario("Recovered Trial");
  const fakeFetch = async () => {
    attempts.push(Date.now());
    if (attempts.length === 1) {
      throw new TypeError("Failed to fetch");
    }
    if (attempts.length === 2) {
      return new Response(JSON.stringify({ error: "Upstream busy" }), {
        status: 503,
        headers: { "Content-Type": "application/json", "Retry-After": "0" }
      });
    }
    return new Response(JSON.stringify(expected), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  };
  const result = await generateExperimentScenario(
    {
      category: "MORALITY",
      intensity: "standard",
      subjectId: "SUBJ-100",
      historySummary: []
    },
    { queue, fetchFn: fakeFetch, maxRetries: 3, baseDelayMs: 15, maxDelayMs: 100 }
  );
  assert.equal(attempts.length, 3);
  assert.equal(result.title, "Recovered Trial");
  assert.equal(queue.getSnapshot().pending, 0);
});
test("generateExperimentScenario fails fast on non-retryable errors like AI_NOT_CONFIGURED and 400", async () => {
  const queue = new RetryQueue({ concurrency: 1, defaultBaseDelayMs: 20, defaultMaxDelayMs: 100 });
  let calls = 0;
  const fakeFetchNotConfigured = async () => {
    calls += 1;
    return new Response(
      JSON.stringify({ error: "GEMINI_API_KEY is not configured.", code: "AI_NOT_CONFIGURED" }),
      { status: 503, headers: { "Content-Type": "application/json" } }
    );
  };
  await assert.rejects(
    () => generateExperimentScenario(
      { category: "TRUST", intensity: "standard", subjectId: "SUBJ-1", historySummary: [] },
      { queue, fetchFn: fakeFetchNotConfigured, maxRetries: 3, baseDelayMs: 20 }
    ),
    (err) => err instanceof ApiError && err.code === "AI_NOT_CONFIGURED"
  );
  assert.equal(calls, 1);
  calls = 0;
  const fakeFetchBadReq = async () => {
    calls += 1;
    return new Response(JSON.stringify({ error: "Invalid input" }), {
      status: 400,
      headers: { "Content-Type": "application/json" }
    });
  };
  await assert.rejects(
    () => generateExperimentScenario(
      { category: "POWER", intensity: "standard", subjectId: "SUBJ-1", historySummary: [] },
      { queue, fetchFn: fakeFetchBadReq, maxRetries: 3, baseDelayMs: 20 }
    ),
    (err) => err instanceof ApiError && err.status === 400
  );
  assert.equal(calls, 1);
});
test("RetryQueue serializes execution, re-queues retrying jobs behind ready jobs, and supports AbortSignal cancellation", async () => {
  const queue = new RetryQueue({ concurrency: 1, defaultBaseDelayMs: 40, defaultMaxDelayMs: 200 });
  const events = [];
  let firstJobAttempts = 0;
  const p1 = queue.enqueue(
    async ({ attempt }) => {
      firstJobAttempts += 1;
      events.push(`job1:attempt-${attempt}`);
      if (attempt === 0) {
        throw new ApiError("Transient 502", { status: 502, retryable: true });
      }
      return "job1-ok";
    },
    { label: "job1", maxRetries: 2, baseDelayMs: 40 }
  );
  const p2 = queue.enqueue(
    async ({ attempt }) => {
      events.push(`job2:attempt-${attempt}`);
      return "job2-ok";
    },
    { label: "job2", maxRetries: 2, baseDelayMs: 40 }
  );
  const controller = new AbortController();
  const p3 = queue.enqueue(
    async () => {
      events.push("job3:should-not-run");
      return "job3-ok";
    },
    { label: "job3", signal: controller.signal }
  );
  controller.abort();
  await assert.rejects(
    () => p3,
    (err) => err instanceof ApiError && err.code === "ABORTED"
  );
  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(r1, "job1-ok");
  assert.equal(r2, "job2-ok");
  assert.equal(firstJobAttempts, 2);
  assert.deepEqual(events, ["job1:attempt-0", "job2:attempt-0", "job1:attempt-1"]);
});
test("generateExperimentScenario rejects after exhausting maxRetries", async () => {
  const queue = new RetryQueue({ concurrency: 1, defaultBaseDelayMs: 10, defaultMaxDelayMs: 50 });
  let calls = 0;
  const alwaysFailFetch = async () => {
    calls += 1;
    throw new TypeError("Network disconnected");
  };
  await assert.rejects(
    () => generateExperimentScenario(
      { category: "IDENTITY", intensity: "extreme", subjectId: "SUBJ-9", historySummary: [] },
      { queue, fetchFn: alwaysFailFetch, maxRetries: 2, baseDelayMs: 10, maxDelayMs: 40 }
    ),
    (err) => err instanceof TypeError && err.message.includes("Network disconnected")
  );
  assert.equal(calls, 3);
  assert.equal(queue.getSnapshot().pending, 0);
});
test("generateExperimentScenario retries malformed or incomplete 200 OK payloads", async () => {
  const queue = new RetryQueue({ concurrency: 1, defaultBaseDelayMs: 10, defaultMaxDelayMs: 50 });
  let calls = 0;
  const expected = makeScenario("Valid After Retry");
  const malformedThenValidFetch = async () => {
    calls += 1;
    if (calls === 1) {
      return new Response("<html>gateway</html>", { status: 200 });
    }
    if (calls === 2) {
      return new Response(JSON.stringify({ title: "Missing experimentId" }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      });
    }
    return new Response(JSON.stringify(expected), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  };
  const result = await generateExperimentScenario(
    { category: "MORALITY", intensity: "standard", subjectId: "SUBJ-7", historySummary: [] },
    { queue, fetchFn: malformedThenValidFetch, maxRetries: 3, baseDelayMs: 10, maxDelayMs: 50 }
  );
  assert.equal(calls, 3);
  assert.equal(result.experimentId, "exp-test-1");
  assert.equal(result.title, "Valid After Retry");
});

test("generateExperimentScenario attaches Bearer token + idempotency key, refreshes once on AUTH_EXPIRED, and fails fast when unauthenticated", async () => {
  const queue = new RetryQueue({ concurrency: 1, defaultBaseDelayMs: 10, defaultMaxDelayMs: 50 });
  let fetchCalled = false;
  await assert.rejects(
    () =>
      generateExperimentScenario(
        { category: "MORALITY", intensity: "standard", subjectId: "SUBJ-A", historySummary: [] },
        {
          queue,
          getAuthHeaders: async () => ({ authenticated: false, headers: {} }),
          fetchFn: async () => {
            fetchCalled = true;
            return new Response("{}");
          }
        }
      ),
    (err) => err instanceof ApiError && err.status === 401 && err.code === "AUTH_REQUIRED"
  );
  assert.equal(fetchCalled, false);

  const seenAuthHeaders = [];
  const expected = makeScenario("Token Refreshed Trial");
  const res = await generateExperimentScenario(
    { category: "TRUST", intensity: "standard", subjectId: "SUBJ-B", historySummary: [] },
    {
      queue,
      getAuthHeaders: async (forceRefresh) => ({
        authenticated: true,
        headers: {
          Authorization: forceRefresh ? "Bearer fresh-token" : "Bearer stale-token",
          "X-Firebase-AppCheck": "appcheck-123"
        }
      }),
      fetchFn: async (_url, init) => {
        seenAuthHeaders.push(init.headers);
        if (init.headers.Authorization === "Bearer stale-token") {
          return new Response(JSON.stringify({ error: "Expired", code: "AUTH_EXPIRED" }), {
            status: 401,
            headers: { "Content-Type": "application/json" }
          });
        }
        return new Response(JSON.stringify(expected), {
          status: 200,
          headers: { "Content-Type": "application/json" }
        });
      }
    }
  );
  assert.equal(res.title, "Token Refreshed Trial");
  assert.equal(seenAuthHeaders.length, 2);
  assert.equal(seenAuthHeaders[0].Authorization, "Bearer stale-token");
  assert.equal(seenAuthHeaders[1].Authorization, "Bearer fresh-token");
  assert.equal(seenAuthHeaders[0]["X-Firebase-AppCheck"], "appcheck-123");
  assert.ok(seenAuthHeaders[0]["X-Idempotency-Key"]);
});

