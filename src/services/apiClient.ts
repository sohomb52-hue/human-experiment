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

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 35000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string } & T;
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      (err as Error & { code?: string }).code = data.code;
      throw err;
    }
    return data;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Request timed out while waiting for E.V.E. Please retry or use offline calibration.');
    }
    throw err;
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function checkApiHealth(): Promise<{ ok: boolean; aiConfigured: boolean; model: string }> {
  const res = await fetch('/api/health');
  if (!res.ok) {
    throw new Error('Server health check failed');
  }
  return res.json() as Promise<{ ok: boolean; aiConfigured: boolean; model: string }>;
}

export async function generateExperimentScenario(params: {
  category: StandardCategory | 'SECRET';
  intensity: Intensity;
  subjectId: string;
  historySummary: string[];
  secretId?: string;
  secretTitle?: string;
  secretPremise?: string;
}): Promise<ExperimentScenario> {
  return postJson<ExperimentScenario>('/api/experiment/generate', params);
}

export async function generateStage2Twist(params: {
  scenario: ExperimentScenario;
  initialChoiceLabel: string;
  reasoning: string;
}): Promise<Stage2Twist> {
  return postJson<Stage2Twist>('/api/experiment/stage2', params);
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
  return postJson<ConsequencePayload>('/api/experiment/consequence', params);
}

export async function sendInterrogationTurn(params: {
  scenarioTitle: string;
  finalChoiceLabel: string;
  reasoning: string;
  transcript: InterrogationMessage[];
  userMessage: string;
}): Promise<{ reply: string; readyForReport: boolean }> {
  return postJson<{ reply: string; readyForReport: boolean }>('/api/experiment/interrogate', params);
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
  return postJson<AnalysisReport>('/api/experiment/analyze', params);
}
