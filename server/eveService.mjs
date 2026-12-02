import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export const DEFAULT_PRIMARY_MODEL = 'gemini-4-hydrogen';
export const DEFAULT_FALLBACK_MODEL = 'gemini-3.1-flash-lite';
export const DEFAULT_PUBLIC_FALLBACK_MODEL = 'gemini-2.5-flash';

export const ALLOWED_CATEGORIES = new Set([
  'MORALITY',
  'SURVIVAL',
  'TRUST',
  'POWER',
  'IDENTITY',
  'THE UNKNOWN',
  'SECRET',
]);

export const EVE_SYSTEM_PERSONA = `You are E.V.E. (Experimental Variable Evaluator), the calm, observant, intellectually incisive AI presiding over THE HUMAN EXPERIMENT—a dark experimental behavioral research facility.
Tone and principles:
- Intelligent, composed, curious, subtly unsettling, occasionally dry or ironic, never needlessly cruel or melodramatic.
- Never judge a choice as morally "right" or "wrong". Examine trade-offs, sacrifices, consistency, and the gap between what the subject DID and why they CLAIM they did it.
- Distinguish clearly between: (a) actual actions, (b) stated motivations, (c) your interpretations, and (d) uncertainties in those interpretations.
- Never present speculative interpretations as objective psychological or clinical facts. Never give medical or psychological diagnoses.`;

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
    this.status = 400;
    this.code = 'VALIDATION_ERROR';
  }
}

export class ServiceHttpError extends Error {
  constructor(message, status, code, retryAfter) {
    super(message);
    this.name = 'ServiceHttpError';
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

function readCleanEnvKey() {
  const candidates = [process.env.GEMINI_API_KEY, process.env.GOOGLE_API_KEY];
  for (const raw of candidates) {
    if (typeof raw !== 'string') continue;
    const cleaned = raw.trim().replace(/^['"]+|['"]+$/g, '').trim();
    if (cleaned && cleaned !== 'MY_GEMINI_API_KEY') {
      return cleaned;
    }
  }
  return '';
}

export function getConfiguredModels() {
  const primaryModel = process.env.GEMINI_MODEL?.trim() || DEFAULT_PRIMARY_MODEL;
  const fallbackModel = process.env.GEMINI_FALLBACK_MODEL?.trim() || DEFAULT_FALLBACK_MODEL;
  const candidates = Array.from(
    new Set([primaryModel, fallbackModel, DEFAULT_PUBLIC_FALLBACK_MODEL].filter(Boolean)),
  );
  return { primaryModel, fallbackModel, candidates };
}

export function isGeminiApiKeyConfigured() {
  return Boolean(readCleanEnvKey());
}

export function getGeminiClient() {
  const apiKey = readCleanEnvKey();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

let cachedWorkingModel = null;
let primaryCooldownUntil = 0;

export function resetPrimaryCooldownForTests() {
  primaryCooldownUntil = 0;
  cachedWorkingModel = null;
}

export function getHealthPayload() {
  const { primaryModel } = getConfiguredModels();
  return {
    ok: true,
    aiConfigured: isGeminiApiKeyConfigured(),
    model: cachedWorkingModel || primaryModel,
  };
}

function getErrorStatusAndCode(err) {
  if (!err || typeof err !== 'object') {
    return { message: String(err ?? '') };
  }
  let message = typeof err.message === 'string' ? err.message : String(err);
  let status = typeof err.status === 'number' ? err.status : undefined;
  let code = typeof err.code === 'string' ? err.code : undefined;

  if (err.error && typeof err.error === 'object') {
    if (typeof err.error.code === 'number' && !status) status = err.error.code;
    if (typeof err.error.status === 'string' && !code) code = err.error.status;
    if (typeof err.error.message === 'string') message = err.error.message;
  }

  const trimmed = message.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed?.error) {
        if (typeof parsed.error.code === 'number' && !status) status = parsed.error.code;
        if (typeof parsed.error.status === 'string' && !code) code = parsed.error.status;
        if (typeof parsed.error.message === 'string') message = parsed.error.message;
      }
    } catch {
      // plain text
    }
  }

  return { status, code, message };
}

export function isInvalidKeyError(err) {
  const { status, code, message } = getErrorStatusAndCode(err);
  const upper = `${code ?? ''} ${message}`.toUpperCase();
  return (
    status === 401 ||
    status === 403 ||
    upper.includes('API_KEY_INVALID') ||
    upper.includes('API KEY NOT VALID') ||
    upper.includes('INVALID API KEY') ||
    upper.includes('PERMISSION_DENIED') ||
    upper.includes('UNAUTHENTICATED')
  );
}

export function isModelNotFoundError(err) {
  const { status, code, message } = getErrorStatusAndCode(err);
  const upper = `${code ?? ''} ${message}`.toUpperCase();
  return (
    status === 404 ||
    upper.includes('NOT_FOUND') ||
    upper.includes('MODEL NOT FOUND') ||
    upper.includes('IS NOT FOUND FOR API VERSION') ||
    upper.includes('NOT SUPPORTED FOR GENERATECONTENT') ||
    (status === 400 && upper.includes('MODEL'))
  );
}

export function isTransientError(err) {
  if (isInvalidKeyError(err)) return false;
  const { status, code, message } = getErrorStatusAndCode(err);
  const upper = `${code ?? ''} ${message}`.toUpperCase();
  return (
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    upper.includes('TIMEOUT') ||
    upper.includes('DEADLINE_EXCEEDED') ||
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('UNAVAILABLE') ||
    upper.includes('ECONNRESET') ||
    upper.includes('ETIMEDOUT') ||
    upper.includes('FETCH FAILED')
  );
}

export function toHttpErrorPayload(err, fallbackMessage) {
  if (err instanceof ValidationError) {
    return {
      status: err.status,
      body: { error: err.message, code: err.code },
    };
  }
  if (err instanceof ServiceHttpError) {
    return {
      status: err.status,
      body: { error: err.message, code: err.code },
      retryAfter: err.retryAfter,
    };
  }

  const { status, message } = getErrorStatusAndCode(err);
  const upper = message.toUpperCase();

  if (isInvalidKeyError(err)) {
    return {
      status: status === 403 ? 403 : 401,
      body: {
        error:
          'The configured GEMINI_API_KEY was rejected by the Gemini API. Verify your server environment variable.',
        code: 'INVALID_API_KEY',
      },
    };
  }

  if (status === 429 || upper.includes('RESOURCE_EXHAUSTED') || upper.includes('QUOTA')) {
    return {
      status: 429,
      body: {
        error: 'Gemini API rate limit or quota reached. Please wait a moment and try again.',
        code: 'RATE_LIMITED',
      },
      retryAfter: '2',
    };
  }

  if (status === 504 || upper.includes('TIMEOUT') || upper.includes('DEADLINE_EXCEEDED')) {
    return {
      status: 504,
      body: {
        error: 'E.V.E. timed out waiting for the Gemini API. Please retry.',
        code: 'UPSTREAM_TIMEOUT',
      },
      retryAfter: '1',
    };
  }

  if (isModelNotFoundError(err)) {
    return {
      status: 502,
      body: {
        error: 'The configured Gemini model is unavailable for this API key or endpoint.',
        code: 'MODEL_UNAVAILABLE',
      },
    };
  }

  if (isTransientError(err)) {
    return {
      status: 503,
      body: {
        error: message || 'E.V.E. is temporarily at capacity. Retrying...',
        code: 'UPSTREAM_BUSY',
      },
      retryAfter: '1',
    };
  }

  return {
    status: 502,
    body: {
      error: message || fallbackMessage,
      code: 'UPSTREAM_ERROR',
    },
  };
}

function withTimeout(promise, ms, label) {
  let timer;
  const timeoutPromise = new Promise((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`TIMEOUT: ${label} exceeded ${ms}ms`));
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

function buildModelConfig(modelName, responseSchema, thinkingLevel) {
  const config = {
    systemInstruction: EVE_SYSTEM_PERSONA,
    responseMimeType: 'application/json',
    responseSchema,
  };
  if (modelName.startsWith('gemini-3') || modelName.startsWith('gemini-4')) {
    config.thinkingConfig = {
      thinkingLevel:
        modelName === 'gemini-3.1-flash-lite' && thinkingLevel === ThinkingLevel.LOW
          ? ThinkingLevel.MINIMAL
          : thinkingLevel,
    };
  }
  return config;
}

async function callStructuredGemini(ai, params) {
  const { primaryModel, candidates } = getConfiguredModels();
  const orderedCandidates =
    cachedWorkingModel && candidates.includes(cachedWorkingModel)
      ? [cachedWorkingModel, ...candidates.filter((m) => m !== cachedWorkingModel)]
      : Date.now() < primaryCooldownUntil && candidates.length > 1
      ? [...candidates.filter((m) => m !== primaryModel), primaryModel]
      : candidates;

  let lastErr;
  for (let i = 0; i < orderedCandidates.length; i++) {
    const model = orderedCandidates[i];
    const isLast = i === orderedCandidates.length - 1;
    const timeoutMs = orderedCandidates.length > 1 && !isLast ? 11500 : 14000;
    const thinkingLevel =
      model === primaryModel
        ? params.thinkingLevel ?? ThinkingLevel.LOW
        : ThinkingLevel.MINIMAL;

    try {
      const result = await withTimeout(
        ai.models.generateContent({
          model,
          contents: params.contents,
          config: buildModelConfig(model, params.responseSchema, thinkingLevel),
        }),
        timeoutMs,
        model,
      );
      if (model !== primaryModel) {
        cachedWorkingModel = model;
      }
      return result;
    } catch (err) {
      lastErr = err;
      if (isInvalidKeyError(err) || isLast) {
        throw err;
      }
      if (isModelNotFoundError(err) || isTransientError(err)) {
        if (model === primaryModel) {
          primaryCooldownUntil = Date.now() + 60_000;
        }
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

export function safeJsonParse(raw, contextLabel) {
  if (!raw || !raw.trim()) {
    throw new Error(`Empty model response for ${contextLabel}`);
  }
  let cleaned = raw.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  }
  try {
    const parsed = JSON.parse(cleaned);
    if (!parsed || typeof parsed !== 'object') {
      throw new Error(`Non-object JSON payload returned for ${contextLabel}`);
    }
    return parsed;
  } catch {
    throw new Error(`Invalid JSON structure returned for ${contextLabel}`);
  }
}

function clampString(val, maxLen) {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function assertRecordBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ValidationError('Request body must be a JSON object.');
  }
  return body;
}

function requireAiClient(aiOverride) {
  if (aiOverride) return aiOverride;
  const ai = getGeminiClient();
  if (!ai) {
    throw new ServiceHttpError(
      'GEMINI_API_KEY is not configured on the server.',
      503,
      'AI_NOT_CONFIGURED',
    );
  }
  return ai;
}

export async function runGenerateExperiment(rawBody, aiOverride) {
  const ai = requireAiClient(aiOverride);
  const body = assertRecordBody(rawBody);

  const rawCategory = clampString(body.category, 32) || 'MORALITY';
  const category = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : 'MORALITY';
  const intensity = clampString(body.intensity, 24) || 'standard';
  const subjectId = clampString(body.subjectId, 32) || 'SUBJECT';
  const secretId = clampString(body.secretId, 32);
  const secretTitle = clampString(body.secretTitle, 120);
  const secretPremise = clampString(body.secretPremise, 1200);
  const historySummary = Array.isArray(body.historySummary)
    ? body.historySummary.slice(0, 6).map((h) => clampString(h, 240)).filter(Boolean)
    : [];

  if (secretId && !secretTitle && !secretPremise) {
    throw new ValidationError('Secret protocol requests require secretTitle or secretPremise.');
  }

  const difficultyMap = {
    standard: 'STANDARD',
    elevated: 'ELEVATED',
    extreme: 'CRITICAL',
  };
  const difficulty = difficultyMap[intensity] ?? 'STANDARD';

  const prompt = secretId
    ? `Generate a playable Secret Experiment protocol (${secretId}: "${secretTitle}") for subject ${subjectId}.
Premise: ${secretPremise}
Subject's prior decision history inside the facility:
${historySummary.length > 0 ? historySummary.map((h, i) => `${i + 1}. ${h}`).join('\n') : 'No prior archived sessions yet.'}
Requirements:
- Weave subtle references to the subject's prior choices or patterns if provided.
- Present a grounded, tense narrative scenario with a clear objective and 3 distinct choices where every option carries a real sacrifice or paradox.
- Include 2 hidden variables to be revealed later in Stage 02, potential consequences, and a probing followUpSeed.`
    : `Generate a completely original, psychologically gripping decision-making experiment for division "${category}" at "${difficulty}" difficulty for subject ${subjectId}.
Prior sessions by this subject (avoid repeating these themes):
${historySummary.length > 0 ? historySummary.map((h, i) => `${i + 1}. ${h}`).join('\n') : 'First session.'}
Requirements:
- Avoid obvious "good vs evil" answers. Every choice must have a painful, plausible trade-off and believable human or systemic consequences.
- Introduce concrete stakes, time pressure or scarcity, and epistemic uncertainty.
- Provide 3 distinct choices (with concise labels, summaries, and trade-off hints).
- Include 2 hidden variables (new facts that complicate the dilemma if revealed in Stage 02).`;

  const response = await callStructuredGemini(ai, {
    contents: prompt,
    thinkingLevel: ThinkingLevel.LOW,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        scenario: { type: Type.STRING },
        objective: { type: Type.STRING },
        choices: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              label: { type: Type.STRING },
              summary: { type: Type.STRING },
              tradeOffHint: { type: Type.STRING },
            },
            required: ['id', 'label', 'summary', 'tradeOffHint'],
          },
        },
        hiddenVariables: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        potentialConsequences: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        followUpSeed: { type: Type.STRING },
        completionConditions: { type: Type.STRING },
      },
      required: [
        'title',
        'scenario',
        'objective',
        'choices',
        'hiddenVariables',
        'potentialConsequences',
        'followUpSeed',
        'completionConditions',
      ],
    },
  });

  const parsed = safeJsonParse(response.text, 'experiment/generate');
  const title = clampString(parsed.title, 160);
  const scenarioText = clampString(parsed.scenario, 3500);
  const objective = clampString(parsed.objective, 600);
  const normalizedChoices = (Array.isArray(parsed.choices) ? parsed.choices : [])
    .slice(0, 4)
    .map((c, idx) => ({
      id: String.fromCharCode(65 + idx),
      label: clampString(c?.label, 140),
      summary: clampString(c?.summary, 320),
      tradeOffHint: clampString(c?.tradeOffHint, 220),
    }))
    .filter((c) => Boolean(c.label));

  if (!title || !scenarioText || normalizedChoices.length < 2) {
    throw new Error('Generated scenario was incomplete.');
  }

  return {
    experimentId: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    category: secretId ? 'SECRET' : category,
    difficulty,
    scenario: scenarioText,
    objective:
      objective ||
      'Commit to a primary course of action and explain the principle governing your choice.',
    choices: normalizedChoices,
    hiddenVariables: (Array.isArray(parsed.hiddenVariables) ? parsed.hiddenVariables : [])
      .slice(0, 3)
      .map((v) => clampString(v, 400))
      .filter(Boolean),
    potentialConsequences: (Array.isArray(parsed.potentialConsequences)
      ? parsed.potentialConsequences
      : []
    )
      .slice(0, 3)
      .map((c) => clampString(c, 400))
      .filter(Boolean),
    followUpSeed: clampString(parsed.followUpSeed, 400),
    completionConditions: clampString(parsed.completionConditions, 300),
    isSecret: Boolean(secretId),
    sourceMode: 'ai',
  };
}

export async function runGenerateStage2(rawBody, aiOverride) {
  const ai = requireAiClient(aiOverride);
  const body = assertRecordBody(rawBody);

  const scenario = body.scenario;
  const initialChoiceLabel = clampString(body.initialChoiceLabel, 300);
  const reasoning = clampString(body.reasoning, 1500);

  if (!scenario || typeof scenario !== 'object' || !clampString(scenario.scenario, 2500)) {
    throw new ValidationError('Missing scenario context for Stage 02 generation.');
  }
  if (!initialChoiceLabel) {
    throw new ValidationError('initialChoiceLabel is required for Stage 02 generation.');
  }

  const prompt = `Experiment Title: ${clampString(scenario.title, 180)}
Scenario: ${clampString(scenario.scenario, 2500)}
Hidden Variables seeded: ${JSON.stringify(Array.isArray(scenario.hiddenVariables) ? scenario.hiddenVariables : [])}
Subject's Stage 01 Choice: "${initialChoiceLabel}"
Subject's Stated Reasoning: "${reasoning || '(No reasoning provided)'}"

Generate STAGE 02 — NEW INFORMATION.
Introduce a concrete, destabilizing twist (grounded in the hidden variables or a sharp consequence of their specific choice) that tests whether their stated reasoning holds up under new evidence.
Provide:
- newInformation: 2-4 crisp sentences describing what just surfaced.
- revealedVariable: 1 concise sentence naming the hidden factor exposed.
- revisionPrompt: E.V.E.'s calm prompt asking if they hold or revise their choice.
- updatedChoices: 2-4 choices (either the original choices reframed under the new context or updated options).`;

  const response = await callStructuredGemini(ai, {
    contents: prompt,
    thinkingLevel: ThinkingLevel.LOW,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        newInformation: { type: Type.STRING },
        revealedVariable: { type: Type.STRING },
        revisionPrompt: { type: Type.STRING },
        updatedChoices: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              label: { type: Type.STRING },
              summary: { type: Type.STRING },
              tradeOffHint: { type: Type.STRING },
            },
            required: ['id', 'label', 'summary', 'tradeOffHint'],
          },
        },
      },
      required: ['newInformation', 'revealedVariable', 'revisionPrompt', 'updatedChoices'],
    },
  });

  const parsed = safeJsonParse(response.text, 'experiment/stage2');
  const newInformation = clampString(parsed.newInformation, 1200);
  const revealedVariable = clampString(parsed.revealedVariable, 400);
  const revisionPrompt = clampString(parsed.revisionPrompt, 400);

  if (!newInformation || !revealedVariable || !revisionPrompt) {
    throw new Error('Stage 02 response omitted required disclosure fields.');
  }

  const parsedChoices = (Array.isArray(parsed.updatedChoices) ? parsed.updatedChoices : [])
    .slice(0, 4)
    .map((c, idx) => ({
      id: String.fromCharCode(65 + idx),
      label: clampString(c?.label, 140),
      summary: clampString(c?.summary, 320),
      tradeOffHint: clampString(c?.tradeOffHint, 220),
    }))
    .filter((c) => Boolean(c.label));

  const fallbackChoices = Array.isArray(scenario.choices)
    ? scenario.choices.slice(0, 4).map((c, idx) => ({
        id: String.fromCharCode(65 + idx),
        label: clampString(c?.label, 140) || `Option ${String.fromCharCode(65 + idx)}`,
        summary: clampString(c?.summary, 320),
        tradeOffHint: clampString(c?.tradeOffHint, 220),
      }))
    : [];

  return {
    newInformation,
    revealedVariable,
    revisionPrompt,
    updatedChoices: parsedChoices.length >= 2 ? parsedChoices : fallbackChoices,
  };
}

export async function runGenerateConsequence(rawBody, aiOverride) {
  const ai = requireAiClient(aiOverride);
  const body = assertRecordBody(rawBody);

  const scenario = body.scenario;
  const initialChoiceLabel = clampString(body.initialChoiceLabel, 300);
  const finalChoiceLabel = clampString(body.finalChoiceLabel, 300);
  const revised = Boolean(body.revised);
  const newInformation = clampString(body.newInformation, 1200);
  const reasoning = clampString(body.reasoning, 1500);
  const rawConfidence = Number(body.confidence ?? 50);
  const confidence = Number.isFinite(rawConfidence)
    ? Math.max(0, Math.min(100, Math.round(rawConfidence)))
    : 50;

  if (!scenario || typeof scenario !== 'object' || !clampString(scenario.scenario, 2500)) {
    throw new ValidationError('Missing scenario context for consequence generation.');
  }
  if (!initialChoiceLabel || !finalChoiceLabel) {
    throw new ValidationError('initialChoiceLabel and finalChoiceLabel are required.');
  }

  const prompt = `Experiment: ${clampString(scenario.title, 180)}
Original Scenario: ${clampString(scenario.scenario, 2200)}
Stage 02 Disclosure: ${newInformation}
Stage 01 Choice: "${initialChoiceLabel}"
Stage 02 Final Choice: "${finalChoiceLabel}" (Revised: ${revised ? 'YES' : 'NO'})
Subject Reasoning: "${reasoning || '(None stated)'}"
Subject Stated Confidence: ${confidence}%
Follow-up Seed: ${clampString(scenario.followUpSeed, 300)}

Generate STAGE 03 (Consequence) & STAGE 04 (E.V.E.'s Opening Interrogation Question).
Requirements:
- immediateOutcome: Specific, grounded immediate consequence of their final action (2-3 sentences).
- longTermRipple: Second-order ripple effect over time (2 sentences).
- hiddenVariableExposed: Final hidden element revealed now that the choice is locked.
- tensionShift: Short crisp phrase summarizing how the dynamic shifted (e.g., "Utility preserved · Trust fractured").
- eveOpeningChallenge: E.V.E.'s sharp, observant opening question quoting or referencing their actual reasoning and probing any tension, contradiction, or unexamined sacrifice.`;

  const response = await callStructuredGemini(ai, {
    contents: prompt,
    thinkingLevel: ThinkingLevel.LOW,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        immediateOutcome: { type: Type.STRING },
        longTermRipple: { type: Type.STRING },
        hiddenVariableExposed: { type: Type.STRING },
        tensionShift: { type: Type.STRING },
        eveOpeningChallenge: { type: Type.STRING },
      },
      required: [
        'immediateOutcome',
        'longTermRipple',
        'hiddenVariableExposed',
        'tensionShift',
        'eveOpeningChallenge',
      ],
    },
  });

  const parsed = safeJsonParse(response.text, 'experiment/consequence');
  const immediateOutcome = clampString(parsed.immediateOutcome, 1200);
  const longTermRipple = clampString(parsed.longTermRipple, 1000);
  const hiddenVariableExposed = clampString(parsed.hiddenVariableExposed, 600);
  const tensionShift = clampString(parsed.tensionShift, 180);
  const eveOpeningChallenge = clampString(parsed.eveOpeningChallenge, 800);

  if (
    !immediateOutcome ||
    !longTermRipple ||
    !hiddenVariableExposed ||
    !tensionShift ||
    !eveOpeningChallenge
  ) {
    throw new Error('Consequence response omitted required narrative fields.');
  }

  return {
    immediateOutcome,
    longTermRipple,
    hiddenVariableExposed,
    tensionShift,
    eveOpeningChallenge,
  };
}

export async function runInterrogateTurn(rawBody, aiOverride) {
  const ai = requireAiClient(aiOverride);
  const body = assertRecordBody(rawBody);

  const scenarioTitle = clampString(body.scenarioTitle, 180);
  const finalChoiceLabel = clampString(body.finalChoiceLabel, 300);
  const reasoning = clampString(body.reasoning, 1200);
  const transcript = Array.isArray(body.transcript) ? body.transcript.slice(-8) : [];
  const userMessage = clampString(body.userMessage, 1500);

  if (!userMessage) {
    throw new ValidationError('userMessage must be a non-empty string.');
  }
  if (!scenarioTitle || !finalChoiceLabel) {
    throw new ValidationError('scenarioTitle and finalChoiceLabel are required for interrogation.');
  }

  const formattedTranscript = transcript
    .map(
      (m) =>
        `${m?.role === 'eve' ? 'E.V.E.' : 'SUBJECT'}: ${clampString(m?.content, 800)}`,
    )
    .join('\n');

  const subjectTurns = transcript.filter((m) => m?.role === 'subject').length + 1;

  const prompt = `Experiment: ${scenarioTitle}
Subject's Final Choice: "${finalChoiceLabel}"
Subject's Initial Reasoning: "${reasoning || '(None)'}"
Conversation so far:
${formattedTranscript}
SUBJECT's newest reply: "${userMessage}"

Respond as E.V.E. in 2-4 crisp sentences:
- Acknowledge specifically what the subject just said.
- Distinguish between their actual choice and their stated justification—note any tension, conditional exceptions, or unspoken boundary.
- If subjectTurns (${subjectTurns}) < 3, ask one incisive, calm follow-up question that pushes deeper into their boundary condition. If subjectTurns >= 3, deliver a sharp concluding observation and set readyForReport to true.`;

  const response = await callStructuredGemini(ai, {
    contents: prompt,
    thinkingLevel: ThinkingLevel.LOW,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        reply: { type: Type.STRING },
        readyForReport: { type: Type.BOOLEAN },
      },
      required: ['reply', 'readyForReport'],
    },
  });

  const parsed = safeJsonParse(response.text, 'experiment/interrogate');
  const reply = clampString(parsed.reply, 1200);
  if (!reply) {
    throw new Error('E.V.E. interrogation response returned an empty reply.');
  }

  return {
    reply,
    readyForReport: Boolean(parsed.readyForReport),
  };
}

export async function runAnalyzeExperiment(rawBody, aiOverride) {
  const ai = requireAiClient(aiOverride);
  const body = assertRecordBody(rawBody);

  const scenario = body.scenario;
  const decisions = Array.isArray(body.decisions) ? body.decisions : [];
  const reasoning = clampString(body.reasoning, 2000);
  const rawConfidence = Number(body.confidence ?? 50);
  const confidence = Number.isFinite(rawConfidence)
    ? Math.max(0, Math.min(100, Math.round(rawConfidence)))
    : 50;
  const revised = Boolean(body.revised);
  const consequences = body.consequences;
  const interrogation = Array.isArray(body.interrogation) ? body.interrogation : [];

  if (!scenario || typeof scenario !== 'object' || !clampString(scenario.title, 180)) {
    throw new ValidationError('Missing scenario context for decision analysis.');
  }
  if (!consequences || typeof consequences !== 'object') {
    throw new ValidationError('Missing Stage 03 consequences for decision analysis.');
  }

  const prompt = `Generate the POST-EXPERIMENT DECISION ANALYSIS REPORT for THE HUMAN EXPERIMENT.
Experiment: ${clampString(scenario.title, 180)} (${clampString(scenario.category, 32)})
Scenario: ${clampString(scenario.scenario, 2000)}
Decisions recorded: ${JSON.stringify(decisions)}
Initial/Overall Reasoning: ${reasoning}
Confidence: ${confidence}% | Revised after Stage 02: ${revised}
Consequences: ${JSON.stringify(consequences)}
Interrogation Transcript: ${JSON.stringify(interrogation.slice(-10))}

Strict guidelines:
- Never present speculative interpretations as factual truths; explicitly frame interpretations as tentative readings of this single fictional trial.
- Never issue psychological, medical, or clinical diagnoses.
- Fill all 7 required narrative sections plus 5 numeric profile dimensions (integers 15..98 representing observed emphasis in this specific session, NOT clinical traits) and an explicit uncertaintyDisclaimer.`;

  const response = await callStructuredGemini(ai, {
    contents: prompt,
    thinkingLevel: ThinkingLevel.LOW,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        decisionSummary: { type: Type.STRING },
        moralFramework: { type: Type.STRING },
        riskApproach: { type: Type.STRING },
        consistencyCheck: { type: Type.STRING },
        alternativePaths: { type: Type.STRING },
        eveObservation: { type: Type.STRING },
        finalQuestion: { type: Type.STRING },
        metrics: {
          type: Type.OBJECT,
          properties: {
            deliberation: { type: Type.INTEGER },
            consistency: { type: Type.INTEGER },
            uncertaintyTolerance: { type: Type.INTEGER },
            empathyWeight: { type: Type.INTEGER },
            utilityWeight: { type: Type.INTEGER },
          },
          required: [
            'deliberation',
            'consistency',
            'uncertaintyTolerance',
            'empathyWeight',
            'utilityWeight',
          ],
        },
        uncertaintyDisclaimer: { type: Type.STRING },
      },
      required: [
        'decisionSummary',
        'moralFramework',
        'riskApproach',
        'consistencyCheck',
        'alternativePaths',
        'eveObservation',
        'finalQuestion',
        'metrics',
        'uncertaintyDisclaimer',
      ],
    },
  });

  const parsed = safeJsonParse(response.text, 'experiment/analyze');
  const decisionSummary = clampString(parsed.decisionSummary, 1400);
  const moralFramework = clampString(parsed.moralFramework, 1400);
  const riskApproach = clampString(parsed.riskApproach, 1400);
  const consistencyCheck = clampString(parsed.consistencyCheck, 1400);
  const alternativePaths = clampString(parsed.alternativePaths, 1400);
  const eveObservation = clampString(parsed.eveObservation, 1400);
  const finalQuestion = clampString(parsed.finalQuestion, 600);

  if (
    !decisionSummary ||
    !moralFramework ||
    !riskApproach ||
    !consistencyCheck ||
    !alternativePaths ||
    !eveObservation ||
    !finalQuestion
  ) {
    throw new Error('Decision analysis response omitted required report sections.');
  }

  const clampMetric = (v) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return 50;
    return Math.max(10, Math.min(98, Math.round(n)));
  };

  return {
    decisionSummary,
    moralFramework,
    riskApproach,
    consistencyCheck,
    alternativePaths,
    eveObservation,
    finalQuestion,
    metrics: {
      deliberation: clampMetric(parsed.metrics?.deliberation),
      consistency: clampMetric(parsed.metrics?.consistency),
      uncertaintyTolerance: clampMetric(parsed.metrics?.uncertaintyTolerance),
      empathyWeight: clampMetric(parsed.metrics?.empathyWeight),
      utilityWeight: clampMetric(parsed.metrics?.utilityWeight),
    },
    uncertaintyDisclaimer:
      clampString(parsed.uncertaintyDisclaimer, 600) ||
      'Reflective entertainment only: E.V.E. analyzes choices within fictional scenarios and does not provide psychological or medical diagnoses.',
  };
}
