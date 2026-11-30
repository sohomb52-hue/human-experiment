export type ExperimentCategory =
  | 'MORALITY'
  | 'SURVIVAL'
  | 'TRUST'
  | 'POWER'
  | 'IDENTITY'
  | 'THE UNKNOWN'
  | 'SECRET';

export type StandardCategory = Exclude<ExperimentCategory, 'SECRET'>;

export type Difficulty = 'STANDARD' | 'ELEVATED' | 'CRITICAL';

export type Intensity = 'standard' | 'elevated' | 'extreme';

export type Classification =
  | 'OBSERVER'
  | 'ANALYST'
  | 'STRATEGIST'
  | 'CONTRARIAN'
  | 'ETHICIST'
  | 'UNKNOWN VARIABLE';

export type AppScreen =
  | 'landing'
  | 'onboarding'
  | 'control-room'
  | 'categories'
  | 'experiment'
  | 'archive'
  | 'classifications'
  | 'settings';

export interface ExperimentChoice {
  id: string;
  label: string;
  summary: string;
  tradeOffHint: string;
}

export interface ExperimentScenario {
  experimentId: string;
  title: string;
  category: ExperimentCategory;
  difficulty: Difficulty;
  scenario: string;
  objective: string;
  choices: ExperimentChoice[];
  hiddenVariables: string[];
  potentialConsequences: string[];
  followUpSeed: string;
  completionConditions: string;
  isSecret?: boolean;
  secretNumber?: number;
  sourceMode: 'ai' | 'calibration';
}

export interface Stage2Twist {
  newInformation: string;
  revealedVariable: string;
  revisionPrompt: string;
  updatedChoices: ExperimentChoice[];
}

export interface DecisionRecord {
  stage: 1 | 2;
  choiceId: string;
  choiceLabel: string;
  isFreeForm: boolean;
  reasoning: string;
  confidence: number;
  timeSpentSeconds: number;
  timestamp: string;
}

export interface ConsequencePayload {
  immediateOutcome: string;
  longTermRipple: string;
  hiddenVariableExposed: string;
  tensionShift: string;
  eveOpeningChallenge: string;
}

export interface InterrogationMessage {
  role: 'eve' | 'subject';
  content: string;
  timestamp: string;
}

export interface AnalysisMetrics {
  deliberation: number;
  consistency: number;
  uncertaintyTolerance: number;
  empathyWeight: number;
  utilityWeight: number;
}

export interface AnalysisReport {
  decisionSummary: string;
  moralFramework: string;
  riskApproach: string;
  consistencyCheck: string;
  alternativePaths: string;
  eveObservation: string;
  finalQuestion: string;
  metrics: AnalysisMetrics;
  uncertaintyDisclaimer: string;
}

export interface ExperimentSession {
  sessionId: string;
  userId: string;
  experimentId: string;
  experimentTitle: string;
  category: ExperimentCategory;
  difficulty: Difficulty;
  status: 'in_progress' | 'completed';
  decisions: DecisionRecord[];
  reasoning: string;
  confidence: number;
  revised: boolean;
  consequences: ConsequencePayload;
  interrogation: InterrogationMessage[];
  analysis: AnalysisReport;
  personalNotes: string;
  expEarned: number;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface SubjectProfile {
  ownerId: string;
  subjectId: string;
  intensity: Intensity;
  preferredCategories: StandardCategory[];
  timedDecisions: boolean;
  followUpEnabled: boolean;
  soundEnabled: boolean;
  exp: number;
  classification: Classification;
  completedCount: number;
  achievements: string[];
  unlockedSecrets: string[];
  onboarded: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SecretExperimentDef {
  secretId: string;
  secretNumber: number;
  code: string;
  title: string;
  subtitle: string;
  unlockRequirementCount: number;
  description: string;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  expBonus: number;
}
