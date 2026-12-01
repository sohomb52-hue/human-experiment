import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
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

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`TIMEOUT: ${label} exceeded ${ms}ms`));
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('TIMEOUT') ||
    msg.includes('429') ||
    msg.includes('503') ||
    msg.includes('500') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('UNAVAILABLE')
  );
}

function formatGeminiError(err: unknown, fallbackMessage: string): string {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string; code?: number } };
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // raw is plain text
  }
  return raw || fallbackMessage;
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (!isTransientError(err) || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 350 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

let primaryCooldownUntil = 0;

async function callStructuredGemini(
  ai: GoogleGenAI,
  params: {
    contents: string;
    responseSchema: Record<string, unknown>;
    thinkingLevel?: ThinkingLevel;
  },
) {
  const callFallback = () =>
    withRetry(
      () =>
        withTimeout(
          ai.models.generateContent({
            model: FALLBACK_MODEL,
            contents: params.contents,
            config: {
              systemInstruction: EVE_SYSTEM_PERSONA,
              thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
              responseMimeType: 'application/json',
              responseSchema: params.responseSchema,
            },
          }),
          12000,
          FALLBACK_MODEL,
        ),
      1,
    );

  if (Date.now() < primaryCooldownUntil) {
    return await callFallback();
  }

  try {
    return await withTimeout(
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: params.contents,
        config: {
          systemInstruction: EVE_SYSTEM_PERSONA,
          thinkingConfig: { thinkingLevel: params.thinkingLevel ?? ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
        },
      }),
      16000,
      MODEL_NAME,
    );
  } catch (primaryErr) {
    if (!isTransientError(primaryErr)) {
      throw primaryErr;
    }
    primaryCooldownUntil = Date.now() + 60_000;
    return await callFallback();
  }
}

function safeJsonParse<T>(raw: string | undefined, contextLabel: string): T {
  if (!raw || !raw.trim()) {
    throw new Error(`Empty model response for ${contextLabel}`);
  }
  try {
    return JSON.parse(raw.trim()) as T;
  } catch {
    throw new Error(`Invalid JSON structure returned for ${contextLabel}`);
  }
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

const EVE_SYSTEM_PERSONA = `You are E.V.E. (Experimental Variable Evaluator), the calm, observant, intellectually incisive AI presiding over THE HUMAN EXPERIMENT—a dark experimental behavioral research facility.
Tone and principles:
- Intelligent, composed, curious, subtly unsettling, occasionally dry or ironic, never needlessly cruel or melodramatic.
- Never judge a choice as morally "right" or "wrong". Examine trade-offs, sacrifices, consistency, and the gap between what the subject DID and why they CLAIM they did it.
- Distinguish clearly between: (a) actual actions, (b) stated motivations, (c) your interpretations, and (d) uncertainties in those interpretations.
- Never present speculative interpretations as objective psychological or clinical facts. Never give medical or psychological diagnoses.`;

const app = express();
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  const aiConfigured = Boolean(getGeminiClient());
  res.json({ ok: true, aiConfigured, model: MODEL_NAME });
});

app.post('/api/experiment/generate', async (req: Request, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured on the server.',
      code: 'AI_NOT_CONFIGURED',
    });
    return;
  }

  try {
    const category = clampString(req.body?.category, 32) || 'MORALITY';
    const intensity = clampString(req.body?.intensity, 24) || 'standard';
    const subjectId = clampString(req.body?.subjectId, 32) || 'SUBJECT';
    const secretId = clampString(req.body?.secretId, 32);
    const secretTitle = clampString(req.body?.secretTitle, 120);
    const secretPremise = clampString(req.body?.secretPremise, 1200);
    const historySummary: string[] = Array.isArray(req.body?.historySummary)
      ? req.body.historySummary.slice(0, 6).map((h: unknown) => clampString(h, 240))
      : [];

    const difficultyMap: Record<string, string> = {
      standard: 'STANDARD',
      elevated: 'ELEVATED',
      extreme: 'CRITICAL',
    };
    const difficulty = difficultyMap[intensity] ?? 'STANDARD';

    const prompt = secretId
      ? `Generate a playable Secret Experiment protocol (${secretId}: "${secretTitle}") for subject ${subjectId}.
Premise: ${secretPremise}
Subject's prior decision history inside the facility:
${historySummary.length > 0 ? historySummary.map((h: string, i: number) => `${i + 1}. ${h}`).join('\n') : 'No prior archived sessions yet.'}
Requirements:
- Weave subtle references to the subject's prior choices or patterns if provided.
- Present a grounded, tense narrative scenario with a clear objective and 3 distinct choices where every option carries a real sacrifice or paradox.
- Include 2 hidden variables to be revealed later in Stage 02, potential consequences, and a probing followUpSeed.`
      : `Generate a completely original, psychologically gripping decision-making experiment for division "${category}" at "${difficulty}" difficulty for subject ${subjectId}.
Prior sessions by this subject (avoid repeating these themes):
${historySummary.length > 0 ? historySummary.map((h: string, i: number) => `${i + 1}. ${h}`).join('\n') : 'First session.'}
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

    const parsed = safeJsonParse<{
      title: string;
      scenario: string;
      objective: string;
      choices: Array<{ id: string; label: string; summary: string; tradeOffHint: string }>;
      hiddenVariables: string[];
      potentialConsequences: string[];
      followUpSeed: string;
      completionConditions: string;
    }>(response.text, 'experiment/generate');

    const normalizedChoices = (parsed.choices || []).slice(0, 4).map((c, idx) => ({
      id: String.fromCharCode(65 + idx),
      label: clampString(c.label, 140) || `Option ${String.fromCharCode(65 + idx)}`,
      summary: clampString(c.summary, 320),
      tradeOffHint: clampString(c.tradeOffHint, 220),
    }));

    if (normalizedChoices.length < 2) {
      throw new Error('Generated scenario returned fewer than 2 choices.');
    }

    res.json({
      experimentId: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: clampString(parsed.title, 160) || `${category} Trial`,
      category: secretId ? 'SECRET' : category,
      difficulty,
      scenario:
        clampString(parsed.scenario, 3500) ||
        'E.V.E. has initialized an asymmetric constraint scenario inside the containment chamber.',
      objective:
        clampString(parsed.objective, 600) ||
        'Commit to a primary course of action and explain the principle governing your choice.',
      choices: normalizedChoices,
      hiddenVariables: (parsed.hiddenVariables || []).slice(0, 3).map((v) => clampString(v, 400)),
      potentialConsequences: (parsed.potentialConsequences || [])
        .slice(0, 3)
        .map((c) => clampString(c, 400)),
      followUpSeed: clampString(parsed.followUpSeed, 400),
      completionConditions: clampString(parsed.completionConditions, 300),
      isSecret: Boolean(secretId),
      sourceMode: 'ai',
    });
  } catch (err) {
    if (isTransientError(err)) {
      res.setHeader('Retry-After', '1');
      res.status(503).json({
        error: formatGeminiError(err, 'E.V.E. is temporarily at capacity. Retrying...'),
        code: 'UPSTREAM_BUSY',
      });
      return;
    }
    console.error('Error generating experiment:', err);
    res.status(502).json({
      error: formatGeminiError(err, 'Failed to generate experiment.'),
    });
  }
});

app.post('/api/experiment/stage2', async (req: Request, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({ error: 'GEMINI_API_KEY is not configured.', code: 'AI_NOT_CONFIGURED' });
    return;
  }

  try {
    const scenario = req.body?.scenario;
    const initialChoiceLabel = clampString(req.body?.initialChoiceLabel, 300);
    const reasoning = clampString(req.body?.reasoning, 1500);

    const prompt = `Experiment Title: ${clampString(scenario?.title, 180)}
Scenario: ${clampString(scenario?.scenario, 2500)}
Hidden Variables seeded: ${JSON.stringify(scenario?.hiddenVariables || [])}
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

    const parsed = safeJsonParse<{
      newInformation: string;
      revealedVariable: string;
      revisionPrompt: string;
      updatedChoices: Array<{ id: string; label: string; summary: string; tradeOffHint: string }>;
    }>(response.text, 'experiment/stage2');

    const updatedChoices = (parsed.updatedChoices || []).slice(0, 4).map((c, idx) => ({
      id: String.fromCharCode(65 + idx),
      label: clampString(c.label, 140) || `Option ${String.fromCharCode(65 + idx)}`,
      summary: clampString(c.summary, 320),
      tradeOffHint: clampString(c.tradeOffHint, 220),
    }));

    res.json({
      newInformation:
        clampString(parsed.newInformation, 1200) ||
        'New chamber telemetry reveals a concealed dependency affecting your initial directive.',
      revealedVariable:
        clampString(parsed.revealedVariable, 400) ||
        'Hidden variable exposed during Stage 02 verification.',
      revisionPrompt:
        clampString(parsed.revisionPrompt, 400) ||
        'With this new factor active, do you hold your original decision or revise your course?',
      updatedChoices:
        updatedChoices.length >= 2
          ? updatedChoices
          : Array.isArray(scenario?.choices)
          ? scenario.choices.slice(0, 4).map((c: { label?: string; summary?: string; tradeOffHint?: string }, idx: number) => ({
              id: String.fromCharCode(65 + idx),
              label: clampString(c?.label, 140) || `Option ${String.fromCharCode(65 + idx)}`,
              summary: clampString(c?.summary, 320),
              tradeOffHint: clampString(c?.tradeOffHint, 220),
            }))
          : [],
    });
  } catch (err) {
    if (isTransientError(err)) {
      res.setHeader('Retry-After', '1');
      res.status(503).json({
        error: formatGeminiError(err, 'E.V.E. is temporarily at capacity. Retrying...'),
        code: 'UPSTREAM_BUSY',
      });
      return;
    }
    console.error('Error generating Stage 2 twist:', err);
    res.status(502).json({
      error: formatGeminiError(err, 'Failed to generate new information stage.'),
    });
  }
});

app.post('/api/experiment/consequence', async (req: Request, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({ error: 'GEMINI_API_KEY is not configured.', code: 'AI_NOT_CONFIGURED' });
    return;
  }

  try {
    const scenario = req.body?.scenario;
    const initialChoiceLabel = clampString(req.body?.initialChoiceLabel, 300);
    const finalChoiceLabel = clampString(req.body?.finalChoiceLabel, 300);
    const revised = Boolean(req.body?.revised);
    const newInformation = clampString(req.body?.newInformation, 1200);
    const reasoning = clampString(req.body?.reasoning, 1500);
    const confidence = Number(req.body?.confidence ?? 50);

    const prompt = `Experiment: ${clampString(scenario?.title, 180)}
Original Scenario: ${clampString(scenario?.scenario, 2200)}
Stage 02 Disclosure: ${newInformation}
Stage 01 Choice: "${initialChoiceLabel}"
Stage 02 Final Choice: "${finalChoiceLabel}" (Revised: ${revised ? 'YES' : 'NO'})
Subject Reasoning: "${reasoning || '(None stated)'}"
Subject Stated Confidence: ${confidence}%
Follow-up Seed: ${clampString(scenario?.followUpSeed, 300)}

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

    const parsed = safeJsonParse<Record<string, string>>(response.text, 'experiment/consequence');
    res.json({
      immediateOutcome: clampString(parsed.immediateOutcome, 1200),
      longTermRipple: clampString(parsed.longTermRipple, 1000),
      hiddenVariableExposed: clampString(parsed.hiddenVariableExposed, 600),
      tensionShift: clampString(parsed.tensionShift, 180),
      eveOpeningChallenge: clampString(parsed.eveOpeningChallenge, 800),
    });
  } catch (err) {
    if (isTransientError(err)) {
      res.setHeader('Retry-After', '1');
      res.status(503).json({
        error: formatGeminiError(err, 'E.V.E. is temporarily at capacity. Retrying...'),
        code: 'UPSTREAM_BUSY',
      });
      return;
    }
    console.error('Error generating consequence:', err);
    res.status(502).json({
      error: formatGeminiError(err, 'Failed to compute consequences.'),
    });
  }
});

app.post('/api/experiment/interrogate', async (req: Request, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({ error: 'GEMINI_API_KEY is not configured.', code: 'AI_NOT_CONFIGURED' });
    return;
  }

  try {
    const scenarioTitle = clampString(req.body?.scenarioTitle, 180);
    const finalChoiceLabel = clampString(req.body?.finalChoiceLabel, 300);
    const reasoning = clampString(req.body?.reasoning, 1200);
    const transcript = Array.isArray(req.body?.transcript) ? req.body.transcript.slice(-8) : [];
    const userMessage = clampString(req.body?.userMessage, 1500);

    const formattedTranscript = transcript
      .map(
        (m: { role?: string; content?: string }) =>
          `${m.role === 'eve' ? 'E.V.E.' : 'SUBJECT'}: ${clampString(m.content, 800)}`,
      )
      .join('\n');

    const subjectTurns = transcript.filter((m: { role?: string }) => m.role === 'subject').length + 1;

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

    const parsed = safeJsonParse<{ reply: string; readyForReport: boolean }>(
      response.text,
      'experiment/interrogate',
    );
    res.json({
      reply: clampString(parsed.reply, 1200),
      readyForReport: Boolean(parsed.readyForReport),
    });
  } catch (err) {
    if (isTransientError(err)) {
      res.setHeader('Retry-After', '1');
      res.status(503).json({
        error: formatGeminiError(err, 'E.V.E. is temporarily at capacity. Retrying...'),
        code: 'UPSTREAM_BUSY',
      });
      return;
    }
    console.error('Error in E.V.E. interrogation:', err);
    res.status(502).json({
      error: formatGeminiError(err, 'E.V.E. interrogation failed.'),
    });
  }
});

app.post('/api/experiment/analyze', async (req: Request, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({ error: 'GEMINI_API_KEY is not configured.', code: 'AI_NOT_CONFIGURED' });
    return;
  }

  try {
    const scenario = req.body?.scenario;
    const decisions = Array.isArray(req.body?.decisions) ? req.body.decisions : [];
    const reasoning = clampString(req.body?.reasoning, 2000);
    const confidence = Number(req.body?.confidence ?? 50);
    const revised = Boolean(req.body?.revised);
    const consequences = req.body?.consequences;
    const interrogation = Array.isArray(req.body?.interrogation) ? req.body.interrogation : [];

    const prompt = `Generate the POST-EXPERIMENT DECISION ANALYSIS REPORT for THE HUMAN EXPERIMENT.
Experiment: ${clampString(scenario?.title, 180)} (${clampString(scenario?.category, 32)})
Scenario: ${clampString(scenario?.scenario, 2000)}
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

    const parsed = safeJsonParse<{
      decisionSummary: string;
      moralFramework: string;
      riskApproach: string;
      consistencyCheck: string;
      alternativePaths: string;
      eveObservation: string;
      finalQuestion: string;
      metrics: Record<string, number>;
      uncertaintyDisclaimer: string;
    }>(response.text, 'experiment/analyze');

    const clampMetric = (v: unknown) => {
      const n = Number(v);
      if (Number.isNaN(n)) return 50;
      return Math.max(10, Math.min(98, Math.round(n)));
    };

    res.json({
      decisionSummary: clampString(parsed.decisionSummary, 1400),
      moralFramework: clampString(parsed.moralFramework, 1400),
      riskApproach: clampString(parsed.riskApproach, 1400),
      consistencyCheck: clampString(parsed.consistencyCheck, 1400),
      alternativePaths: clampString(parsed.alternativePaths, 1400),
      eveObservation: clampString(parsed.eveObservation, 1400),
      finalQuestion: clampString(parsed.finalQuestion, 600),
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
    });
  } catch (err) {
    if (isTransientError(err)) {
      res.setHeader('Retry-After', '1');
      res.status(503).json({
        error: formatGeminiError(err, 'E.V.E. is temporarily at capacity. Retrying...'),
        code: 'UPSTREAM_BUSY',
      });
      return;
    }
    console.error('Error generating analysis report:', err);
    res.status(502).json({
      error: formatGeminiError(err, 'Failed to generate decision analysis.'),
    });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`The Human Experiment server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
