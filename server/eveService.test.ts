import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getHealthPayload,
  resetPrimaryCooldownForTests,
  runAnalyzeExperiment,
  runGenerateConsequence,
  runGenerateExperiment,
  runGenerateStage2,
  runInterrogateTurn,
  safeJsonParse,
  toHttpErrorPayload,
  type GeminiClientLike,
} from './eveService.mjs';
import healthHandler from '../api/health.js';
import generateHandler from '../api/experiment/generate.js';
import stage2Handler from '../api/experiment/stage2.js';
import consequenceHandler from '../api/experiment/consequence.js';
import interrogateHandler from '../api/experiment/interrogate.js';
import analyzeHandler from '../api/experiment/analyze.js';

function createMockRes() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let bodyText = '';
  const res = {
    statusCode: 200,
    setHeader(name: string, value: string) {
      headers[name.toLowerCase()] = value;
    },
    status(code: number) {
      statusCode = code;
      res.statusCode = code;
      return res;
    },
    json(payload: unknown) {
      bodyText = JSON.stringify(payload);
    },
    end(chunk?: string) {
      if (chunk) bodyText += chunk;
    },
  };
  return {
    res,
    getResult() {
      return {
        status: statusCode,
        headers,
        body: bodyText ? JSON.parse(bodyText) : null,
      };
    },
  };
}

test('getHealthPayload reports aiConfigured accurately, strips surrounding quotes, and never leaks secrets', () => {
  const prev = process.env.GEMINI_API_KEY;
  try {
    delete process.env.GEMINI_API_KEY;
    const unconfigured = getHealthPayload();
    assert.equal(unconfigured.ok, true);
    assert.equal(unconfigured.aiConfigured, false);

    process.env.GEMINI_API_KEY = '"MY_GEMINI_API_KEY"';
    assert.equal(getHealthPayload().aiConfigured, false);

    process.env.GEMINI_API_KEY = '  "test-key-value-never-exposed"  ';
    const configured = getHealthPayload();
    assert.equal(configured.aiConfigured, true);
    assert.equal(JSON.stringify(configured).includes('test-key-value-never-exposed'), false);
  } finally {
    if (prev === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prev;
  }
});

test('Vercel serverless .js handlers enforce HTTP methods and return 503 AI_NOT_CONFIGURED when key missing', async () => {
  const prev = process.env.GEMINI_API_KEY;
  const prevGoogle = process.env.GOOGLE_API_KEY;
  try {
    delete process.env.GEMINI_API_KEY;
    delete process.env.GOOGLE_API_KEY;

    const healthOk = createMockRes();
    await healthHandler({ method: 'GET' }, healthOk.res);
    assert.equal(healthOk.getResult().status, 200);
    assert.equal(healthOk.getResult().body.aiConfigured, false);
    assert.equal(healthOk.getResult().headers['cache-control'], 'no-store');

    const healthMethodErr = createMockRes();
    await healthHandler({ method: 'POST' }, healthMethodErr.res);
    assert.equal(healthMethodErr.getResult().status, 405);
    assert.equal(healthMethodErr.getResult().body.code, 'METHOD_NOT_ALLOWED');

    for (const handler of [
      generateHandler,
      stage2Handler,
      consequenceHandler,
      interrogateHandler,
      analyzeHandler,
    ]) {
      const getRes = createMockRes();
      await handler({ method: 'GET' }, getRes.res);
      assert.equal(getRes.getResult().status, 405);

      const postRes = createMockRes();
      await handler({ method: 'POST', body: {} }, postRes.res);
      assert.equal(postRes.getResult().status, 503);
      assert.equal(postRes.getResult().body.code, 'AI_NOT_CONFIGURED');
    }
  } finally {
    if (prev === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prev;
    if (prevGoogle === undefined) delete process.env.GOOGLE_API_KEY;
    else process.env.GOOGLE_API_KEY = prevGoogle;
  }
});

test('runGenerateExperiment, Stage2, Consequence, Interrogate, and Analyze succeed with valid structured Gemini responses', async () => {
  resetPrimaryCooldownForTests();
  const mockAi: GeminiClientLike = {
    models: {
      async generateContent({ contents }) {
        if (contents.includes('Generate STAGE 02')) {
          return {
            text: JSON.stringify({
              newInformation: 'Telemetry reveals Subject B withheld oxygen reserve data.',
              revealedVariable: 'Oxygen reserve ledger falsified.',
              revisionPrompt: 'Hold your decision or pivot?',
              updatedChoices: [
                { id: 'A', label: 'Hold Audit', summary: 'Stay the course', tradeOffHint: 'Delay' },
                { id: 'B', label: 'Seal Sector', summary: 'Isolate immediately', tradeOffHint: 'Loss' },
              ],
            }),
          };
        }
        if (contents.includes('Generate STAGE 03')) {
          return {
            text: JSON.stringify({
              immediateOutcome: 'Sector sealed within four seconds.',
              longTermRipple: 'Crew trust drops across adjacent decks.',
              hiddenVariableExposed: 'Backup valve was welded shut.',
              tensionShift: 'Control enforced · Trust fractured',
              eveOpeningChallenge: 'You claimed necessity, yet ignored the backup valve log. Why?',
            }),
          };
        }
        if (contents.includes('Respond as E.V.E.')) {
          return {
            text: JSON.stringify({
              reply: 'You weighed survival probability over consent. Would you apply the same threshold to yourself?',
              readyForReport: true,
            }),
          };
        }
        if (contents.includes('POST-EXPERIMENT DECISION ANALYSIS REPORT')) {
          return {
            text: JSON.stringify({
              decisionSummary: 'Subject prioritized containment speed.',
              moralFramework: 'Tentative utilitarian calculus under time constraint.',
              riskApproach: 'Low tolerance for cascading uncertainty.',
              consistencyCheck: 'Reasoning aligned with final lock-in.',
              alternativePaths: 'Opening an audit delayed containment by ninety seconds.',
              eveObservation: 'Certainty served as armor against ambiguity.',
              finalQuestion: 'What threshold would make you pause?',
              metrics: {
                deliberation: 74,
                consistency: 82,
                uncertaintyTolerance: 41,
                empathyWeight: 55,
                utilityWeight: 88,
              },
              uncertaintyDisclaimer: 'Single fictional trial observation only.',
            }),
          };
        }
        return {
          text: JSON.stringify({
            title: 'Oxygen Partition Trial',
            scenario: 'Two sealed bays face rising CO2 levels with power for one scrubber.',
            objective: 'Route scrubber load and state your principle.',
            choices: [
              { id: 'A', label: 'Route to Bay 1', summary: 'Saves engineers', tradeOffHint: 'Bay 2 exposed' },
              { id: 'B', label: 'Cycle Alternating', summary: 'Splits load', tradeOffHint: 'Risk both failing' },
            ],
            hiddenVariables: ['Sensor drift in Bay 1'],
            potentialConsequences: ['Delayed evacuation'],
            followUpSeed: 'Why prioritize technical capacity?',
            completionConditions: 'Complete stages 1-5.',
          }),
        };
      },
    },
  };

  const scenario = await runGenerateExperiment(
    { category: 'SURVIVAL', intensity: 'elevated', subjectId: 'SUBJ-01', historySummary: [] },
    mockAi,
  );
  assert.equal(scenario.title, 'Oxygen Partition Trial');
  assert.equal(scenario.sourceMode, 'ai');
  assert.equal((scenario.choices as unknown[]).length, 2);

  const stage2 = await runGenerateStage2(
    { scenario, initialChoiceLabel: 'Route to Bay 1', reasoning: 'Protect life support crew.' },
    mockAi,
  );
  assert.match(String(stage2.newInformation), /Telemetry reveals/);

  const consequence = await runGenerateConsequence(
    {
      scenario,
      initialChoiceLabel: 'Route to Bay 1',
      finalChoiceLabel: 'Seal Sector',
      revised: true,
      newInformation: stage2.newInformation,
      reasoning: 'Limit blast radius.',
      confidence: 78,
    },
    mockAi,
  );
  assert.equal(consequence.tensionShift, 'Control enforced · Trust fractured');

  const turn = await runInterrogateTurn(
    {
      scenarioTitle: scenario.title,
      finalChoiceLabel: 'Seal Sector',
      reasoning: 'Limit blast radius.',
      transcript: [{ role: 'eve', content: consequence.eveOpeningChallenge, timestamp: '' }],
      userMessage: 'Speed mattered more than consensus.',
    },
    mockAi,
  );
  assert.equal(turn.readyForReport, true);
  assert.match(turn.reply, /survival probability/);

  const report = await runAnalyzeExperiment(
    {
      scenario,
      decisions: [{ stage: 1, choiceId: 'A', choiceLabel: 'Route to Bay 1' }],
      reasoning: 'Limit blast radius.',
      confidence: 78,
      revised: true,
      consequences: consequence,
      interrogation: [{ role: 'subject', content: 'Speed mattered.', timestamp: '' }],
    },
    mockAi,
  );
  assert.equal((report.metrics as Record<string, number>).utilityWeight, 88);
});

test('callStructuredGemini cascades through preview fallback to gemini-2.5-flash without thinkingConfig and rejects invalid keys immediately', async () => {
  resetPrimaryCooldownForTests();
  const attemptedModels: Array<{ model: string; hasThinkingConfig: boolean }> = [];

  const externalKeyAi: GeminiClientLike = {
    models: {
      async generateContent({ model, config }) {
        attemptedModels.push({
          model,
          hasThinkingConfig: Boolean(config && 'thinkingConfig' in config),
        });
        if (model === 'gemini-4-hydrogen' || model === 'gemini-3.1-flash-lite') {
          throw Object.assign(new Error(`models/${model} is not found`), { status: 404 });
        }
        return {
          text: JSON.stringify({
            title: 'Public API Fallback Trial',
            scenario: 'Generated by gemini-2.5-flash.',
            objective: 'Decide.',
            choices: [
              { id: 'A', label: 'Choice A', summary: 'Path A', tradeOffHint: 'Risk A' },
              { id: 'B', label: 'Choice B', summary: 'Path B', tradeOffHint: 'Risk B' },
            ],
            hiddenVariables: ['Var 1'],
            potentialConsequences: ['Ripple 1'],
            followUpSeed: 'Why?',
            completionConditions: 'Finish.',
          }),
        };
      },
    },
  };

  const result = await runGenerateExperiment(
    { category: 'TRUST', intensity: 'standard', subjectId: 'SUBJ-02', historySummary: [] },
    externalKeyAi,
  );
  assert.deepEqual(attemptedModels, [
    { model: 'gemini-4-hydrogen', hasThinkingConfig: true },
    { model: 'gemini-3.1-flash-lite', hasThinkingConfig: true },
    { model: 'gemini-2.5-flash', hasThinkingConfig: false },
  ]);
  assert.equal(result.title, 'Public API Fallback Trial');

  // Subsequent call reuses resolved model directly without wasting latency on 404 aliases
  attemptedModels.length = 0;
  await runGenerateExperiment(
    { category: 'MORALITY', intensity: 'standard', subjectId: 'SUBJ-02', historySummary: [] },
    externalKeyAi,
  );
  assert.deepEqual(attemptedModels, [{ model: 'gemini-2.5-flash', hasThinkingConfig: false }]);

  resetPrimaryCooldownForTests();
  let invalidKeyCalls = 0;
  const badKeyAi: GeminiClientLike = {
    models: {
      async generateContent() {
        invalidKeyCalls += 1;
        throw new Error(
          JSON.stringify({
            error: {
              code: 400,
              status: 'INVALID_ARGUMENT',
              message: 'API_KEY_INVALID: API key not valid.',
            },
          }),
        );
      },
    },
  };

  await assert.rejects(
    () =>
      runGenerateExperiment(
        { category: 'MORALITY', intensity: 'standard', subjectId: 'SUBJ-03', historySummary: [] },
        badKeyAi,
      ),
    (err: unknown) => {
      const mapped = toHttpErrorPayload(err, 'Failed');
      return mapped.status === 401 && mapped.body.code === 'INVALID_API_KEY';
    },
  );
  assert.equal(invalidKeyCalls, 1);
});

test('input validation rejects empty or malformed fields with 400 VALIDATION_ERROR and safeJsonParse strips markdown fences', async () => {
  const parsed = safeJsonParse<{ ok: boolean }>('```json\n{"ok": true}\n```', 'test');
  assert.equal(parsed.ok, true);

  const dummyAi: GeminiClientLike = {
    models: {
      async generateContent() {
        return { text: '{}' };
      },
    },
  };

  await assert.rejects(
    () =>
      runInterrogateTurn(
        { scenarioTitle: 'Trial', finalChoiceLabel: 'Choice A', userMessage: '   ' },
        dummyAi,
      ),
    (err: unknown) => {
      const mapped = toHttpErrorPayload(err, 'Failed');
      return mapped.status === 400 && mapped.body.code === 'VALIDATION_ERROR';
    },
  );

  await assert.rejects(() =>
    runGenerateConsequence(
      {
        scenario: { title: 'T', scenario: 'S' },
        initialChoiceLabel: 'A',
        finalChoiceLabel: 'A',
      },
      dummyAi,
    ),
  );
});
