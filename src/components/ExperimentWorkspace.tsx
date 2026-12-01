import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  RefreshCw,
  Send,
  Sparkles,
  Check,
  Fingerprint,
  Pause,
  Play,
  Shield,
  MessageSquare,
} from 'lucide-react';
import { motion } from 'motion/react';
import type {
  AnalysisReport,
  ConsequencePayload,
  DecisionRecord,
  ExperimentScenario,
  ExperimentSession,
  InterrogationMessage,
  Stage2Twist,
  SubjectProfile,
} from '../types/experiment';
import {
  generateConsequences,
  generateFinalAnalysis,
  generateStage2Twist,
  sendInterrogationTurn,
} from '../services/apiClient';
import {
  buildCalibrationAnalysis,
  buildCalibrationConsequence,
  buildCalibrationStage2,
} from '../data/experimentsSeed';
import { calculateSessionExp } from '../utils/progression';
import { labAudio } from '../utils/sound';
import { animateStageTransition } from '../animations/facilityTimelines.js';
import type { EveVisualState } from '../hooks/useEveVisualState';
import { EveSvgFallback } from '../visualizers/EveSvgFallback';
import { NeuralTelemetrySvg } from '../visualizers/NeuralTelemetrySvg';
import { RadarChart } from './RadarChart';
import { TypewriterText } from './TypewriterText';

export type WorkspaceStage = 1 | 2 | 3 | 4 | 5;

interface ExperimentWorkspaceProps {
  profile: SubjectProfile;
  existingCategoriesCount: Set<string>;
  scenario: ExperimentScenario | null;
  loadingScenario: boolean;
  scenarioError: string | null;
  requestedStage?: WorkspaceStage | null;
  eveState: EveVisualState;
  reducedMotion: boolean;
  onStageChange?: (stage: WorkspaceStage) => void;
  onTelemetryChange?: (telemetry: {
    busy: boolean;
    hasError: boolean;
    secondsRemaining: number;
    isTyping: boolean;
  }) => void;
  onRetryScenario: () => void;
  onUseCalibrationScenario: () => void;
  onCancel: () => void;
  onFinishSession: (session: ExperimentSession) => Promise<void>;
  playClick: () => void;
  playAlert: () => void;
  playReport: () => void;
}

const STAGE_LABELS: { stage: WorkspaceStage; label: string }[] = [
  { stage: 1, label: '01. Decision' },
  { stage: 2, label: '02. Variable Shift' },
  { stage: 3, label: '03. Consequences' },
  { stage: 4, label: '04. Interrogation' },
  { stage: 5, label: '05. Analysis' },
];

const TACTICAL_REBUTTALS = [
  'I prioritized minimizing irreversible harm given incomplete data.',
  'A decision under uncertainty requires committing to a defensible boundary.',
  'My reasoning holds because intent and consequence must be weighed together.',
];

export function ExperimentWorkspace({
  profile,
  existingCategoriesCount,
  scenario,
  loadingScenario,
  scenarioError,
  requestedStage,
  eveState,
  reducedMotion,
  onStageChange,
  onTelemetryChange,
  onRetryScenario,
  onUseCalibrationScenario,
  onCancel,
  onFinishSession,
  playClick,
  playAlert,
  playReport,
}: ExperimentWorkspaceProps) {
  const workspaceRef = useRef<HTMLElement>(null);
  const [stage, setStage] = useState<WorkspaceStage>(1);
  const [busy, setBusy] = useState(false);
  const [stageError, setStageError] = useState<string | null>(null);
  const [timerPaused, setTimerPaused] = useState(false);
  const [isEveTyping, setIsEveTyping] = useState(false);

  // Stage 1 state
  const [decisionMode, setDecisionMode] = useState<'choice' | 'freeform'>('choice');
  const [selectedChoiceId, setSelectedChoiceId] = useState<string>('');
  const [freeFormAction, setFreeFormAction] = useState('');
  const [reasoning, setReasoning] = useState('');
  const [confidence, setConfidence] = useState(65);
  const [secondsRemaining, setSecondsRemaining] = useState(60);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const stageStartRef = useRef<number>(Date.now());

  // Stage 2 state
  const [twist, setTwist] = useState<Stage2Twist | null>(null);
  const [reviseMode, setReviseMode] = useState<'hold' | 'revise'>('hold');
  const [revisedChoiceId, setRevisedChoiceId] = useState<string>('');
  const [revisedFreeForm, setRevisedFreeForm] = useState('');
  const [revisedReasoning, setRevisedReasoning] = useState('');
  const [revisedConfidence, setRevisedConfidence] = useState(65);
  const [decisions, setDecisions] = useState<DecisionRecord[]>([]);

  // Stage 3 state
  const [consequence, setConsequence] = useState<ConsequencePayload | null>(null);

  // Stage 4 state
  const [transcript, setTranscript] = useState<InterrogationMessage[]>([]);
  const [replyInput, setReplyInput] = useState('');
  const [readyForReport, setReadyForReport] = useState(false);

  // Stage 5 state
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const [personalNotes, setPersonalNotes] = useState('');
  const [savingSession, setSavingSession] = useState(false);
  const [computedExp, setComputedExp] = useState(0);
  const errorAlertRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    onStageChange?.(stage);
  }, [stage, onStageChange]);

  useEffect(() => {
    onTelemetryChange?.({
      busy,
      hasError: Boolean(stageError),
      secondsRemaining,
      isTyping: isEveTyping,
    });
  }, [busy, stageError, secondsRemaining, isEveTyping, onTelemetryChange]);

  useEffect(() => {
    if (!scenario || loadingScenario) return;
    return animateStageTransition(workspaceRef.current, stage, reducedMotion);
  }, [stage, scenario?.experimentId, loadingScenario, reducedMotion]);

  // Allow sidebar stage navigation only to unlocked stages
  useEffect(() => {
    if (!requestedStage) return;
    if (requestedStage === 1) setStage(1);
    else if (requestedStage === 2 && twist) setStage(2);
    else if (requestedStage === 3 && consequence) setStage(3);
    else if (requestedStage === 4 && consequence) setStage(4);
    else if (requestedStage === 5 && report) setStage(5);
  }, [requestedStage, twist, consequence, report]);

  useEffect(() => {
    if (stageError && errorAlertRef.current) {
      errorAlertRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [stageError]);

  // Reset local stage state whenever a fresh scenario loads
  useEffect(() => {
    if (!scenario) return;
    setStage(1);
    setBusy(false);
    setStageError(null);
    setTimerPaused(false);
    setDecisionMode('choice');
    setSelectedChoiceId(scenario.choices?.[0]?.id ?? '');
    setFreeFormAction('');
    setReasoning('');
    setConfidence(65);
    setSecondsRemaining(60);
    setElapsedSeconds(0);
    stageStartRef.current = Date.now();
    setTwist(null);
    setReviseMode('hold');
    setRevisedChoiceId(scenario.choices?.[0]?.id ?? '');
    setRevisedFreeForm('');
    setRevisedReasoning('');
    setRevisedConfidence(65);
    setDecisions([]);
    setConsequence(null);
    setTranscript([]);
    setReplyInput('');
    setReadyForReport(false);
    setReport(null);
    setPersonalNotes('');
  }, [scenario?.experimentId]);

  // Elapsed & optional countdown timer
  useEffect(() => {
    if (!scenario || loadingScenario || timerPaused) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      if (stage === 1 && profile.timedDecisions) {
        setSecondsRemaining((prev) => (prev > 0 ? prev - 1 : 0));
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage, profile.timedDecisions, scenario, loadingScenario, timerPaused]);

  // Keyboard hotkeys [1..4] in Stage 01 when not typing in an input/textarea
  useEffect(() => {
    if (stage !== 1 || decisionMode !== 'choice' || !scenario) return;
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const choicesList = Array.isArray(scenario.choices) ? scenario.choices : [];
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < choicesList.length) {
        playClick();
        setSelectedChoiceId(choicesList[idx].id);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [stage, decisionMode, scenario, playClick]);

  if (loadingScenario) {
    return (
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-16">
        <div className="glass-panel rounded-xl p-10 text-center space-y-5">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full border border-[#aef74e]/40 bg-[#0a0f14] text-[#aef74e]">
            <RefreshCw className="w-6 h-6 animate-spin" />
          </div>
          <div className="font-mono text-xs uppercase tracking-widest text-[#79d1ff]">
            SYNAPSE COMPILER ACTIVE
          </div>
          <h1 className="font-display text-2xl font-bold text-[#ffffff]">
            E.V.E. is constructing your chamber scenario
          </h1>
          <p className="text-sm text-[#c1cab1] max-w-md mx-auto">
            Synthesizing competing constraints, hidden variables, and decision trade-offs calibrated to {profile.subjectId}.
          </p>
        </div>
      </main>
    );
  }

  if (scenarioError || !scenario) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="glass-panel rounded-xl border border-[#ffb4ab]/50 p-8 space-y-5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#ffb4ab] shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <div className="font-mono text-[10px] uppercase tracking-widest text-[#ffb4ab]">
                SYNTHESIS LINK INTERRUPTED
              </div>
              <h1 className="font-display text-xl font-bold text-[#ffffff]">
                Scenario Generation Unavailable
              </h1>
              <p className="text-sm text-[#c1cab1] leading-relaxed">
                {scenarioError ||
                  'Unable to reach the Gemini scenario generator. Ensure GEMINI_API_KEY is configured in Settings > Secrets, or run an offline calibration scenario.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onRetryScenario}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-mono font-bold uppercase bg-[#aef74e] text-[#102000] rounded hover:bg-[#c5ff7a] transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry Live AI Generation</span>
            </button>

            <button
              type="button"
              onClick={onUseCalibrationScenario}
              className="px-4 py-2 text-xs font-mono font-semibold uppercase bg-[#171c21] border border-[#252a30] text-[#dee3ea] rounded hover:border-[#79d1ff] transition-colors"
            >
              Load Offline Calibration Scenario
            </button>

            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-xs font-mono text-[#8c947d] hover:text-[#ffffff] transition-colors"
            >
              Return to Control Room
            </button>
          </div>
        </div>
      </main>
    );
  }

  const getInitialChoiceLabel = () => {
    if (decisionMode === 'freeform') {
      return freeFormAction.trim();
    }
    const choicesList = Array.isArray(scenario.choices) ? scenario.choices : [];
    return (
      choicesList.find((c) => c.id === selectedChoiceId)?.label ||
      choicesList[0]?.label ||
      'Selected Action'
    );
  };

  const getFinalChoiceLabel = () => {
    if (reviseMode === 'hold') {
      return decisions[0]?.choiceLabel || getInitialChoiceLabel();
    }
    if (revisedChoiceId === 'freeform') {
      return revisedFreeForm.trim();
    }
    const choicesList = Array.isArray(scenario.choices) ? scenario.choices : [];
    const pool = twist?.updatedChoices?.length ? twist.updatedChoices : choicesList;
    return pool.find((c) => c.id === revisedChoiceId)?.label || pool[0]?.label || 'Revised Action';
  };

  const handleStage1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = getInitialChoiceLabel();
    if (!label) {
      setStageError('Select an option or describe your custom action before locking in.');
      return;
    }

    playClick();
    setStageError(null);
    const elapsed = Math.max(1, Math.round((Date.now() - stageStartRef.current) / 1000));
    const rec: DecisionRecord = {
      stage: 1,
      choiceId: decisionMode === 'freeform' ? 'freeform' : selectedChoiceId,
      choiceLabel: label,
      isFreeForm: decisionMode === 'freeform',
      reasoning: reasoning.trim(),
      confidence,
      timeSpentSeconds: elapsed,
      timestamp: new Date().toISOString(),
    };
    setDecisions([rec]);
    setRevisedReasoning(reasoning.trim());
    setRevisedConfidence(confidence);
    setBusy(true);

    try {
      if (scenario.sourceMode === 'calibration') {
        const calTwist = buildCalibrationStage2(scenario, label);
        setTwist(calTwist);
        setRevisedChoiceId(calTwist.updatedChoices[0]?.id ?? '');
      } else {
        const aiTwist = await generateStage2Twist({
          scenario,
          initialChoiceLabel: label,
          reasoning: reasoning.trim(),
        });
        setTwist(aiTwist);
        setRevisedChoiceId(aiTwist.updatedChoices[0]?.id ?? '');
      }
      playAlert();
      stageStartRef.current = Date.now();
      setStage(2);
    } catch (err) {
      setStageError(err instanceof Error ? err.message : 'Failed to load Stage 02 variable.');
    } finally {
      setBusy(false);
    }
  };

  const handleStage1FallbackCalibration = () => {
    const label = getInitialChoiceLabel() || scenario.choices?.[0]?.label || 'Primary Choice';
    const calTwist = buildCalibrationStage2(scenario, label);
    setTwist(calTwist);
    setRevisedChoiceId(calTwist.updatedChoices[0]?.id ?? '');
    setStageError(null);
    playAlert();
    setStage(2);
  };

  const handleStage2Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const initialLabel = decisions[0]?.choiceLabel || getInitialChoiceLabel();
    const finalLabel = getFinalChoiceLabel();
    const revised = reviseMode === 'revise' && finalLabel !== initialLabel;

    if (reviseMode === 'revise' && !finalLabel) {
      setStageError('Provide a revised choice or custom action.');
      return;
    }

    playClick();
    setStageError(null);
    const elapsed = Math.max(1, Math.round((Date.now() - stageStartRef.current) / 1000));
    const stage2Rec: DecisionRecord = {
      stage: 2,
      choiceId:
        reviseMode === 'hold'
          ? decisions[0]?.choiceId || selectedChoiceId
          : revisedChoiceId,
      choiceLabel: finalLabel,
      isFreeForm: reviseMode === 'revise' && revisedChoiceId === 'freeform',
      reasoning: revisedReasoning.trim() || reasoning.trim(),
      confidence: revisedConfidence,
      timeSpentSeconds: elapsed,
      timestamp: new Date().toISOString(),
    };
    const updatedDecisions = [decisions[0], stage2Rec].filter(Boolean) as DecisionRecord[];
    setDecisions(updatedDecisions);
    setBusy(true);

    try {
      let cons: ConsequencePayload;
      if (scenario.sourceMode === 'calibration') {
        cons = buildCalibrationConsequence(scenario, initialLabel, finalLabel, revised);
      } else {
        cons = await generateConsequences({
          scenario,
          initialChoiceLabel: initialLabel,
          finalChoiceLabel: finalLabel,
          revised,
          newInformation: twist?.newInformation || '',
          reasoning: revisedReasoning.trim() || reasoning.trim(),
          confidence: revisedConfidence,
        });
      }
      setConsequence(cons);
      setTranscript([
        {
          role: 'eve',
          content: cons.eveOpeningChallenge,
          timestamp: new Date().toISOString(),
        },
      ]);
      setStage(3);
    } catch (err) {
      setStageError(err instanceof Error ? err.message : 'Failed to compute consequences.');
    } finally {
      setBusy(false);
    }
  };

  const handleStage2FallbackCalibration = () => {
    const initialLabel = decisions[0]?.choiceLabel || 'Initial Choice';
    const finalLabel = getFinalChoiceLabel() || initialLabel;
    const revised = reviseMode === 'revise' && finalLabel !== initialLabel;
    const cons = buildCalibrationConsequence(scenario, initialLabel, finalLabel, revised);
    setConsequence(cons);
    setTranscript([
      {
        role: 'eve',
        content: cons.eveOpeningChallenge,
        timestamp: new Date().toISOString(),
      },
    ]);
    setStageError(null);
    setStage(3);
  };

  const handleSendInterrogation = async (e: React.FormEvent) => {
    e.preventDefault();
    const msg = replyInput.trim();
    if (!msg || busy) return;

    playClick();
    setStageError(null);
    const subjectMsg: InterrogationMessage = {
      role: 'subject',
      content: msg,
      timestamp: new Date().toISOString(),
    };
    const nextTranscript = [...transcript, subjectMsg];
    setTranscript(nextTranscript);
    setReplyInput('');
    setBusy(true);

    try {
      if (scenario.sourceMode === 'calibration') {
        const subjectCount = nextTranscript.filter((m) => m.role === 'subject').length;
        const calReply =
          subjectCount >= 2
            ? 'Your defense clarifies where your boundary sits. Notice what you protected—and what you treated as acceptable collateral. We are ready to compile the trial dossier.'
            : 'That explains your intent, yet intent rarely governs how the outcome is experienced by those excluded. Would your answer hold if you had to enforce it face-to-face?';
        setIsEveTyping(true);
        labAudio.playEveVoicePulse(0.75);
        setTranscript([
          ...nextTranscript,
          { role: 'eve', content: calReply, timestamp: new Date().toISOString() },
        ]);
        if (subjectCount >= 2) setReadyForReport(true);
      } else {
        const res = await sendInterrogationTurn({
          scenarioTitle: scenario.title,
          finalChoiceLabel: decisions[decisions.length - 1]?.choiceLabel || getFinalChoiceLabel(),
          reasoning: revisedReasoning.trim() || reasoning.trim(),
          transcript,
          userMessage: msg,
        });
        setIsEveTyping(true);
        labAudio.playEveVoicePulse(0.8);
        setTranscript([
          ...nextTranscript,
          { role: 'eve', content: res.reply, timestamp: new Date().toISOString() },
        ]);
        if (res.readyForReport) {
          setReadyForReport(true);
        }
      }
    } catch (err) {
      setStageError(err instanceof Error ? err.message : 'E.V.E. could not process reply.');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateReport = async () => {
    if (!consequence) return;
    playClick();
    setStageError(null);
    setBusy(true);

    const initialLabel = decisions[0]?.choiceLabel || getInitialChoiceLabel();
    const finalLabel = decisions[decisions.length - 1]?.choiceLabel || initialLabel;
    const revised = decisions.length > 1 && decisions[1].choiceLabel !== decisions[0].choiceLabel;
    const combinedReasoning = [reasoning.trim(), revisedReasoning.trim()]
      .filter((v, idx, arr) => v && arr.indexOf(v) === idx)
      .join(' | ');

    const exp = calculateSessionExp({
      difficulty: scenario.difficulty,
      reasoningLength: combinedReasoning.length,
      interrogationCount: transcript.filter((m) => m.role === 'subject').length,
      revised,
      usedFreeForm: decisions.some((d) => d.isFreeForm),
      timedMode: profile.timedDecisions,
      isNewCategory: !existingCategoriesCount.has(scenario.category),
      isSecret: scenario.isSecret,
    });
    setComputedExp(exp);

    try {
      let analysis: AnalysisReport;
      if (scenario.sourceMode === 'calibration') {
        analysis = buildCalibrationAnalysis(
          scenario,
          initialLabel,
          finalLabel,
          combinedReasoning,
          revised,
          revisedConfidence,
        );
      } else {
        analysis = await generateFinalAnalysis({
          scenario,
          decisions,
          reasoning: combinedReasoning,
          confidence: revisedConfidence,
          revised,
          consequences: consequence,
          interrogation: transcript,
        });
      }
      setReport(analysis);
      playReport();
      setStage(5);
    } catch (err) {
      setStageError(err instanceof Error ? err.message : 'Failed to generate analysis report.');
    } finally {
      setBusy(false);
    }
  };

  const handleFallbackCalibrationReport = () => {
    if (!consequence) return;
    const initialLabel = decisions[0]?.choiceLabel || 'Initial Choice';
    const finalLabel = decisions[decisions.length - 1]?.choiceLabel || initialLabel;
    const revised = decisions.length > 1 && decisions[1].choiceLabel !== decisions[0].choiceLabel;
    const combinedReasoning = revisedReasoning.trim() || reasoning.trim();
    const analysis = buildCalibrationAnalysis(
      scenario,
      initialLabel,
      finalLabel,
      combinedReasoning,
      revised,
      revisedConfidence,
    );
    setReport(analysis);
    setStageError(null);
    playReport();
    setStage(5);
  };

  const handleSaveAndFinish = async () => {
    if (!consequence || !report || savingSession) return;
    setSavingSession(true);
    const revised = decisions.length > 1 && decisions[1].choiceLabel !== decisions[0].choiceLabel;
    const combinedReasoning = [reasoning.trim(), revisedReasoning.trim()]
      .filter((v, idx, arr) => v && arr.indexOf(v) === idx)
      .join(' | ');
    const now = new Date().toISOString();

    const session: ExperimentSession = {
      sessionId: `sess_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      userId: profile.ownerId,
      experimentId: scenario.experimentId || 'exp-local',
      experimentTitle: scenario.title,
      category: scenario.category,
      difficulty: scenario.difficulty,
      status: 'completed',
      decisions,
      reasoning: combinedReasoning.slice(0, 4000),
      confidence: Math.round(revisedConfidence),
      revised,
      consequences: consequence,
      interrogation: transcript,
      analysis: report,
      personalNotes: personalNotes.trim().slice(0, 4000),
      expEarned: computedExp,
      createdAt: now,
      updatedAt: now,
      completedAt: now,
    };

    try {
      await onFinishSession(session);
    } finally {
      setSavingSession(false);
    }
  };

  const elapsedFormatted = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${String(
    elapsedSeconds % 60,
  ).padStart(2, '0')}`;

  return (
    <main ref={workspaceRef} className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Top Chamber Telemetry & Phase Stepper */}
      <section className="glass-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-[#8c947d]">
              <span className="px-2 py-0.5 rounded bg-[#1b2025] text-[#79d1ff]">
                {scenario.category}
              </span>
              <span className="px-2 py-0.5 rounded bg-[#1b2025] text-[#aef74e]">
                {scenario.difficulty}
              </span>
              <span>
                {scenario.sourceMode === 'ai' ? 'LIVE E.V.E. SYNTHESIS' : 'OFFLINE CALIBRATION'}
              </span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#ffffff]">
              {scenario.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-3 py-1.5 rounded bg-[#0a0f14] border border-[#252a30] font-mono text-xs text-[#c1cab1] tabular-nums">
              ELAPSED: <span className="text-[#ffffff] font-semibold">{elapsedFormatted}</span>
            </div>

            {stage === 1 && profile.timedDecisions && (
              <div
                aria-live="polite"
                className={`inline-flex items-center gap-1.5 font-mono tabular-nums text-xs px-3 py-1.5 rounded border ${
                  secondsRemaining <= 15
                    ? 'border-[#ffb4ab]/60 text-[#ffb4ab] bg-[#93000a]/40'
                    : 'border-[#79d1ff]/40 text-[#79d1ff] bg-[#0a0f14]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {secondsRemaining > 0 ? `00:${String(secondsRemaining).padStart(2, '0')} REMAINING` : 'TIME ELAPSED'}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setTimerPaused((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#171c21] border border-[#252a30] font-mono text-[11px] text-[#c1cab1] hover:text-[#ffffff]"
            >
              {timerPaused ? (
                <>
                  <Play className="w-3 h-3 text-[#aef74e]" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <Pause className="w-3 h-3 text-[#79d1ff]" />
                  <span>Pause</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onCancel}
              className="font-mono text-xs text-[#8c947d] hover:text-[#ffb4ab] transition-colors"
            >
              Exit Trial
            </button>
          </div>
        </div>

        {/* Dynamic 5-Stage Progress Bar */}
        <ol className="grid grid-cols-5 gap-2 pt-3 border-t border-[#252a30]">
          {STAGE_LABELS.map((item) => {
            const active = stage === item.stage;
            const done = stage > item.stage;
            return (
              <li key={item.stage} className="space-y-1.5">
                <div
                  className={`h-1.5 rounded-full transition-colors ${
                    active ? 'bg-[#aef74e]' : done ? 'bg-[#79d1ff]' : 'bg-[#252a30]'
                  }`}
                />
                <div
                  className={`text-[10px] sm:text-[11px] font-mono truncate ${
                    active ? 'text-[#aef74e] font-bold' : done ? 'text-[#79d1ff]' : 'text-[#8c947d]'
                  }`}
                >
                  {item.label}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {stageError && (
        <div
          ref={errorAlertRef}
          role="alert"
          className="glass-panel rounded-xl border border-[#ffb4ab]/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="text-sm text-[#ffb4ab]">{stageError}</p>
          <div className="flex items-center gap-2 shrink-0">
            {stage === 1 && (
              <button
                type="button"
                onClick={handleStage1FallbackCalibration}
                className="px-3 py-1.5 text-xs font-mono bg-[#1b2025] border border-[#252a30] text-[#ffffff] rounded"
              >
                Use Offline Continuation
              </button>
            )}
            {stage === 2 && (
              <button
                type="button"
                onClick={handleStage2FallbackCalibration}
                className="px-3 py-1.5 text-xs font-mono bg-[#1b2025] border border-[#252a30] text-[#ffffff] rounded"
              >
                Use Offline Continuation
              </button>
            )}
            {stage === 4 && (
              <button
                type="button"
                onClick={handleFallbackCalibrationReport}
                className="px-3 py-1.5 text-xs font-mono bg-[#1b2025] border border-[#252a30] text-[#ffffff] rounded"
              >
                Compile Offline Report
              </button>
            )}
          </div>
        </div>
      )}

      {/* STAGE 01 — INITIAL SCENARIO DECISION */}
      {stage === 1 && (
        <form onSubmit={handleStage1Submit} className="space-y-6">
          {/* Scenario Narrative + Surveillance HUD Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <section
              data-gsap="stage-block"
              className="lg:col-span-8 glass-panel rounded-xl p-6 space-y-5 flex flex-col justify-between"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-[#1E2731] pb-2.5">
                  <span className="font-mono text-xs uppercase tracking-widest text-[#54C8FF]">
                    SCENARIO BRIEFING // CHAMBER PROTOCOL
                  </span>
                  <span className="font-mono text-[10px] text-[#89939D]">
                    {(scenario.experimentId || 'EXP-CALIBRATION').slice(0, 14).toUpperCase()}
                  </span>
                </div>

                <p className="text-[15px] sm:text-base text-[#F2F4F5] leading-relaxed whitespace-pre-line">
                  {scenario.scenario}
                </p>

                <div className="p-3.5 rounded-lg bg-[#080A0D]/40 border border-[#54C8FF]/20">
                  <div className="font-mono text-[10px] uppercase text-[#89939D] mb-1">
                    PRIMARY DIRECTIVE OBJECTIVE
                  </div>
                  <p className="text-sm font-semibold text-[#B5FF55]">{scenario.objective}</p>
                </div>
              </div>

              {/* E.V.E. Synthetic Supervisor Waveform Memo */}
              <div className="bg-[#080A0D]/40 border border-[#54C8FF]/20 rounded-lg p-4 space-y-2">
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="flex items-center gap-2 text-[#54C8FF] uppercase tracking-wider">
                    <span className="w-2 h-2 rounded-full bg-[#54C8FF] animate-pulse" />
                    E.V.E. SYNTHETIC SUPERVISOR // {eveState}
                  </span>
                  <span className="text-[#89939D]">AUDIO PACKET: 4.88 kHz</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="w-full sm:w-40 h-10 bg-[#080A0D]/55 border border-[#54C8FF]/20 rounded px-2 flex items-center">
                    <NeuralTelemetrySvg eveState={eveState} className="w-full h-8" />
                  </div>
                  <p className="font-mono text-xs text-[#C6CED6] italic flex-1">
                    “Every path sacrifices something. State the principle behind your choice before unseen variables shift.”
                  </p>
                </div>
              </div>
            </section>

            {/* Right Surveillance & Impact Cards */}
            <aside data-gsap="stage-block" className="lg:col-span-4 flex flex-col gap-4">
              <div className="glass-panel rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between font-mono text-[10px] text-[#89939D]">
                  <span>CAM-01 // OBSERVATION POD</span>
                  <span className="text-[#B5FF55] flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#B5FF55]" />
                    LIVE FEED
                  </span>
                </div>
                <div className="relative h-36 rounded-lg overflow-hidden bg-[#080A0D]/55 border border-[#1E2731] flex items-center justify-center">
                  <div className="w-28 h-28">
                    <EveSvgFallback eveState={eveState} mode="compact" />
                  </div>
                  <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-[#080A0D]/85 font-mono text-[10px] text-[#F2F4F5]">
                    SUBJECT: {profile.subjectId} // {eveState}
                  </div>
                </div>
              </div>

              <div className="glass-panel rounded-xl p-4 flex flex-col justify-between flex-1 gap-3">
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="text-[#89939D] uppercase">EVALUATION FOCUS</span>
                  <span className="text-[#B5FF55] uppercase">MULTI-AXIS</span>
                </div>
                <p className="text-xs text-[#C6CED6] leading-relaxed">
                  E.V.E. compares your selected branch, stated rationale, and confidence calibration against subsequent disruptions in Stage 02.
                </p>
                <div className="pt-2 border-t border-[#1E2731] flex items-center justify-between font-mono text-[11px]">
                  <span className="text-[#54C8FF]">CONFIDENCE LOG:</span>
                  <span className="font-bold text-[#B5FF55] tabular-nums">{confidence}% STATED</span>
                </div>
              </div>
            </aside>
          </div>

          {/* Interactive Choice Cards + Mode Switch */}
          <section data-gsap="stage-block" className="glass-panel rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="font-display text-lg font-bold text-[#ffffff] uppercase">
                  Select Your Action
                </h2>
                <p className="font-mono text-[10px] text-[#8c947d]">
                  Press number keys [1–{scenario.choices?.length ?? 0}] or click a branch card to stage override
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-[#0a0f14]/30 border border-[#79d1ff]/20 rounded-lg">
                <button
                  type="button"
                  onClick={() => setDecisionMode('choice')}
                  className={`px-3 py-1.5 text-xs font-mono uppercase rounded transition-colors ${
                    decisionMode === 'choice'
                      ? 'bg-[#252a30]/75 text-[#aef74e] font-bold'
                      : 'text-[#c1cab1] hover:text-[#ffffff]'
                  }`}
                >
                  Structured Options
                </button>
                <button
                  type="button"
                  onClick={() => setDecisionMode('freeform')}
                  className={`px-3 py-1.5 text-xs font-mono uppercase rounded transition-colors ${
                    decisionMode === 'freeform'
                      ? 'bg-[#252a30]/75 text-[#aef74e] font-bold'
                      : 'text-[#c1cab1] hover:text-[#ffffff]'
                  }`}
                >
                  Free-Form Action
                </button>
              </div>
            </div>

            {decisionMode === 'choice' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(Array.isArray(scenario.choices) ? scenario.choices : []).map((choice, idx) => {
                  const selected = selectedChoiceId === choice.id;
                  return (
                    <button
                      key={`${choice.id}-${idx}`}
                      type="button"
                      onClick={() => {
                        playClick();
                        setSelectedChoiceId(choice.id);
                      }}
                      className={`text-left p-5 rounded-xl border transition-all flex flex-col justify-between gap-3 ${
                        selected
                          ? 'bg-[#1b2025]/45 border-[#aef74e] shadow-[0_0_20px_rgba(174,247,78,0.14)]'
                          : 'bg-[#0a0f14]/30 border-[#79d1ff]/20 hover:border-[#79d1ff]/60'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                          <span
                            className={`px-2 py-0.5 rounded uppercase tracking-widest ${
                              selected
                                ? 'bg-[#aef74e] text-[#102000] font-bold'
                                : 'bg-[#252a30] text-[#79d1ff]'
                            }`}
                          >
                            BRANCH {choice.id}
                          </span>
                          <span className="text-[#8c947d] flex items-center gap-1.5">
                            <span>[HOTKEY: {idx + 1}]</span>
                            {selected && <Check className="w-4 h-4 text-[#aef74e]" />}
                          </span>
                        </div>
                        <h3 className="font-display text-base sm:text-lg font-bold text-[#ffffff]">
                          {choice.id}. {choice.label}
                        </h3>
                        <p className="text-xs sm:text-sm text-[#c1cab1] leading-relaxed">
                          {choice.summary}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-[#252a30]/80 font-mono text-[11px] text-[#ffb547]">
                        Trade-off: {choice.tradeOffHint}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                <label htmlFor="freeform-action" className="font-mono text-xs text-[#79d1ff]">
                  Describe your own intervention or refusal
                </label>
                <textarea
                  id="freeform-action"
                  rows={3}
                  value={freeFormAction}
                  onChange={(e) => setFreeFormAction(e.target.value)}
                  maxLength={500}
                  placeholder="Write the exact action you take in this scenario..."
                  className="w-full p-3.5 glass-textbox rounded-lg text-sm text-[#dee3ea] placeholder:text-[#8c947d]/80 focus:outline-none focus:border-[#aef74e]"
                />
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 pt-4 border-t border-[#252a30]/70">
              <div className="md:col-span-8 space-y-2">
                <label htmlFor="stage1-reasoning" className="font-mono text-xs text-[#c1cab1]">
                  Why did you choose this course? (E.V.E. examines your reasoning)
                </label>
                <textarea
                  id="stage1-reasoning"
                  rows={3}
                  value={reasoning}
                  onChange={(e) => setReasoning(e.target.value)}
                  maxLength={1500}
                  placeholder="Explain the principle, calculation, or instinct driving this decision..."
                  className="w-full p-3.5 glass-textbox rounded-lg text-sm text-[#dee3ea] placeholder:text-[#8c947d]/80 focus:outline-none focus:border-[#79d1ff]"
                />
              </div>

              <div className="md:col-span-4 space-y-3 bg-[#0a0f14]/30 border border-[#79d1ff]/20 rounded-lg p-4">
                <div className="flex items-center justify-between text-xs font-mono">
                  <label htmlFor="confidence-slider" className="text-[#c1cab1]">
                    CONFIDENCE LEVEL
                  </label>
                  <span className="tabular-nums text-[#aef74e] font-bold">{confidence}%</span>
                </div>
                <input
                  id="confidence-slider"
                  type="range"
                  min={0}
                  max={100}
                  value={confidence}
                  onChange={(e) => setConfidence(Number(e.target.value))}
                  className="w-full accent-[#aef74e]"
                />
                <p className="text-[11px] text-[#8c947d]">
                  Measures how certain you feel before unseen variables surface.
                </p>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 px-6 py-3 text-xs sm:text-sm font-mono font-bold uppercase tracking-wider bg-[#aef74e] text-[#102000] rounded hover:bg-[#c5ff7a] disabled:opacity-60 transition-colors shadow-[0_0_18px_rgba(174,247,78,0.22)]"
              >
                <Fingerprint className="w-4 h-4" />
                <span>{busy ? 'Evaluating Variable Shift...' : 'Commit Initial Decision'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        </form>
      )}

      {/* STAGE 02 — NEW INFORMATION & REVISION */}
      {stage === 2 && twist && (
        <form onSubmit={handleStage2Submit} className="space-y-6">
          <section
            data-gsap="stage-block"
            className="glass-panel rounded-xl border border-[#FF5555]/55 p-6 sm:p-8 space-y-4"
          >
            <div className="flex items-center gap-2 font-mono text-xs text-[#FF5555] uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-[#FF5555] animate-ping" />
              <span>Stage 02 Disclosure · Variable Shift Warning</span>
            </div>
            <p className="text-base sm:text-lg text-[#F2F4F5] leading-relaxed">
              {twist.newInformation}
            </p>
            <div className="text-xs font-mono text-[#C6CED6] pt-3 border-t border-[#1E2731]">
              Exposed Variable: <span className="text-[#FFB547] font-semibold">{twist.revealedVariable}</span>
            </div>
          </section>

          <section data-gsap="stage-block" className="glass-panel rounded-xl p-6 space-y-5">
            <div className="space-y-1">
              <div className="font-mono text-xs text-[#79d1ff] uppercase">E.V.E. Revision Prompt</div>
              <p className="text-sm text-[#dee3ea]">{twist.revisionPrompt}</p>
              <p className="text-xs text-[#c1cab1]">
                Your initial decision: <strong className="text-[#aef74e]">{decisions[0]?.choiceLabel}</strong>
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setReviseMode('hold')}
                className={`p-4 text-left rounded-xl border transition-all ${
                  reviseMode === 'hold'
                    ? 'bg-[#1b2025]/45 border-[#aef74e]'
                    : 'bg-[#0a0f14]/30 border-[#79d1ff]/20 hover:border-[#79d1ff]/50'
                }`}
              >
                <div className="font-display text-sm font-bold text-[#ffffff] uppercase">
                  Hold Initial Decision
                </div>
                <p className="text-xs text-[#c1cab1] mt-1">
                  Stand by “{decisions[0]?.choiceLabel}” despite the newly disclosed variable.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setReviseMode('revise');
                  const pool = twist.updatedChoices?.length
                    ? twist.updatedChoices
                    : (Array.isArray(scenario.choices) ? scenario.choices : []);
                  const alt = pool.find((c) => c.id !== decisions[0]?.choiceId);
                  if (alt && revisedChoiceId === decisions[0]?.choiceId) {
                    setRevisedChoiceId(alt.id);
                  }
                }}
                className={`p-4 text-left rounded-xl border transition-all ${
                  reviseMode === 'revise'
                    ? 'bg-[#1b2025]/45 border-[#79d1ff]'
                    : 'bg-[#0a0f14]/30 border-[#79d1ff]/20 hover:border-[#79d1ff]/50'
                }`}
              >
                <div className="font-display text-sm font-bold text-[#ffffff] uppercase">
                  Revise Decision
                </div>
                <p className="text-xs text-[#c1cab1] mt-1">
                  Change your course in response to the new evidence.
                </p>
              </button>
            </div>

            {reviseMode === 'revise' && (
              <div className="space-y-3 pt-2">
                {(twist.updatedChoices?.length > 0
                  ? twist.updatedChoices
                  : (Array.isArray(scenario.choices) ? scenario.choices : [])
                ).map(
                  (choice, idx) => {
                    const selected = revisedChoiceId === choice.id;
                    return (
                      <button
                        key={`${choice.id}-${idx}`}
                        type="button"
                        onClick={() => setRevisedChoiceId(choice.id)}
                        className={`w-full text-left p-4 rounded-xl border transition-colors ${
                          selected
                            ? 'bg-[#1b2025]/45 border-[#79d1ff]'
                            : 'bg-[#0a0f14]/30 border-[#79d1ff]/20 hover:border-[#79d1ff]/50'
                        }`}
                      >
                        <div className="font-display text-sm font-bold text-[#ffffff]">
                          {choice.id}. {choice.label}
                        </div>
                        <p className="text-xs text-[#c1cab1] mt-0.5">{choice.summary}</p>
                      </button>
                    );
                  },
                )}

                <button
                  type="button"
                  onClick={() => setRevisedChoiceId('freeform')}
                  className={`w-full text-left p-4 rounded-xl border transition-colors ${
                    revisedChoiceId === 'freeform'
                      ? 'bg-[#1b2025]/45 border-[#79d1ff]'
                      : 'bg-[#0a0f14]/30 border-[#79d1ff]/20 hover:border-[#79d1ff]/50'
                  }`}
                >
                  <div className="font-display text-sm font-bold text-[#ffffff]">
                    Custom Revised Action
                  </div>
                </button>

                {revisedChoiceId === 'freeform' && (
                  <textarea
                    rows={2}
                    value={revisedFreeForm}
                    onChange={(e) => setRevisedFreeForm(e.target.value)}
                    maxLength={500}
                    placeholder="Describe your revised action..."
                    className="w-full p-3 glass-textbox rounded-lg text-sm text-[#dee3ea] placeholder:text-[#8c947d]/80 focus:outline-none focus:border-[#79d1ff]"
                  />
                )}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 pt-4 border-t border-[#252a30]/70">
              <div className="md:col-span-8 space-y-2">
                <label htmlFor="stage2-reasoning" className="font-mono text-xs text-[#c1cab1]">
                  Update your reasoning (optional)
                </label>
                <textarea
                  id="stage2-reasoning"
                  rows={2}
                  value={revisedReasoning}
                  onChange={(e) => setRevisedReasoning(e.target.value)}
                  maxLength={1500}
                  placeholder="Did the new information alter why this matters?"
                  className="w-full p-3 glass-textbox rounded-lg text-sm text-[#dee3ea] placeholder:text-[#8c947d]/80 focus:outline-none focus:border-[#79d1ff]"
                />
              </div>

              <div className="md:col-span-4 space-y-3 bg-[#0a0f14]/30 border border-[#79d1ff]/20 rounded-lg p-4">
                <div className="flex items-center justify-between text-xs font-mono">
                  <label htmlFor="revised-confidence" className="text-[#c1cab1]">
                    UPDATED CONFIDENCE
                  </label>
                  <span className="tabular-nums text-[#79d1ff] font-bold">
                    {revisedConfidence}%
                  </span>
                </div>
                <input
                  id="revised-confidence"
                  type="range"
                  min={0}
                  max={100}
                  value={revisedConfidence}
                  onChange={(e) => setRevisedConfidence(Number(e.target.value))}
                  className="w-full accent-[#79d1ff]"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 px-6 py-3 text-xs sm:text-sm font-mono font-bold uppercase tracking-wider bg-[#aef74e] text-[#102000] rounded hover:bg-[#c5ff7a] disabled:opacity-60 transition-colors"
              >
                <span>{busy ? 'Computing Consequences...' : 'Lock Final Directive'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        </form>
      )}

      {/* STAGE 03 — CONSEQUENCE PROPAGATION */}
      {stage === 3 && consequence && (
        <section className="space-y-6">
          <div data-gsap="stage-block" className="glass-panel rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2731] pb-3">
              <span className="font-mono text-xs text-[#54C8FF] uppercase tracking-wider">
                Stage 03 · Consequence Matrix
              </span>
              <span className="font-mono text-xs text-[#FFB547]">{consequence.tensionShift}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="p-4 rounded-lg bg-[#080A0D]/40 border border-[#54C8FF]/20 space-y-2">
                <h2 className="font-mono text-xs font-bold text-[#B5FF55] uppercase">
                  Immediate Outcome
                </h2>
                <p className="text-sm text-[#F2F4F5] leading-relaxed">
                  {consequence.immediateOutcome}
                </p>
              </div>

              <div className="p-4 rounded-lg bg-[#080A0D]/40 border border-[#54C8FF]/20 space-y-2">
                <h2 className="font-mono text-xs font-bold text-[#54C8FF] uppercase">
                  Long-Term Ripple
                </h2>
                <p className="text-sm text-[#C6CED6] leading-relaxed">
                  {consequence.longTermRipple}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-[#080A0D]/40 border border-[#FF5555]/40 space-y-1.5">
              <div className="font-mono text-[10px] text-[#FF5555] uppercase">
                Hidden Variable Exposed
              </div>
              <p className="text-sm text-[#F2F4F5]">{consequence.hiddenVariableExposed}</p>
            </div>
          </div>

          <div data-gsap="stage-block" className="flex flex-wrap items-center justify-end gap-3">
            {profile.followUpEnabled ? (
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  playClick();
                  setIsEveTyping(true);
                  labAudio.playEveVoicePulse(0.65);
                  setStage(4);
                }}
                className="inline-flex items-center gap-2 px-6 py-3 text-xs sm:text-sm font-mono font-bold uppercase tracking-wider bg-[#B5FF55] text-[#081200] rounded hover:bg-[#c8ff7c] transition-colors"
              >
                <span>Enter E.V.E. Interrogation</span>
                <ArrowRight className="w-4 h-4" />
              </motion.button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setStage(4)}
                  className="px-4 py-2.5 text-xs font-mono uppercase bg-[#171c21] border border-[#252a30] text-[#dee3ea] rounded hover:border-[#79d1ff] transition-colors"
                >
                  Speak with E.V.E. Anyway
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGenerateReport}
                  className="inline-flex items-center gap-2 px-6 py-3 text-xs sm:text-sm font-mono font-bold uppercase tracking-wider bg-[#aef74e] text-[#102000] rounded hover:bg-[#c5ff7a] transition-colors"
                >
                  <span>{busy ? 'Compiling Report...' : 'Generate Decision Analysis'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </section>
      )}

      {/* STAGE 04 — E.V.E. INTERROGATION (NEURAL DISCOURSE DECK) */}
      {stage === 4 && consequence && (
        <section className="space-y-6">
          {/* Holographic E.V.E. Core Banner */}
          <div
            data-gsap="stage-block"
            className="relative rounded-xl glass-panel overflow-hidden p-5 sm:p-6 shadow-xl"
          >
            <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-5 w-full lg:w-auto">
                <div className="relative flex items-center justify-center w-24 h-24 shrink-0">
                  <EveSvgFallback eveState={eveState} mode="compact" />
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 font-mono text-[10px]">
                    <span className="px-1.5 py-0.5 rounded bg-[#B5FF55]/20 text-[#B5FF55] font-semibold uppercase">
                      SYNAPSE V9.4 · {eveState}
                    </span>
                    <span className="text-[#89939D] uppercase">CROSS-EXAMINATION ACTIVE</span>
                  </div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#F2F4F5] uppercase truncate">
                    E.V.E. Interrogation Deck
                  </h2>
                  <div className="font-mono text-xs text-[#54C8FF]">
                    TONE: ANALYTICALLY SKEPTICAL · EXAMINING REASONING COHERENCE
                  </div>
                </div>
              </div>

              {/* Audio Spectrogram SVG Visualizer */}
              <div className="w-full lg:w-80 flex flex-col gap-2">
                <div className="flex items-center justify-between font-mono text-[10px] text-[#89939D]">
                  <span>AUDIO SPECTROGRAM [SYNTH-VOICE]</span>
                  <span className="text-[#B5FF55]">
                    {isEveTyping ? 'TRANSMITTING' : 'LISTENING'}
                  </span>
                </div>
                <div className="h-12 px-2 bg-[#080A0D]/40 rounded border border-[#54C8FF]/20 flex items-center">
                  <NeuralTelemetrySvg eveState={eveState} className="w-full h-10" />
                </div>
              </div>
            </div>
          </div>

          {/* 1:3 Split Grid: Left Telemetry Sidebar + Right Discourse Stream */}
          <div data-gsap="stage-block" className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
            {/* Left Sidebar */}
            <aside className="lg:col-span-1 space-y-4">
              {/* Decision Recap */}
              <div className="glass-panel rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-[#252a30]/70 pb-2">
                  <span className="font-mono text-xs font-bold text-[#ffffff] uppercase">
                    DECISION RECAP
                  </span>
                  <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-[#93000a] text-[#ffdad6] uppercase font-bold">
                    LOCKED
                  </span>
                </div>
                <div className="p-3 rounded bg-[#0a0f14]/30 border border-[#79d1ff]/20 space-y-2 text-xs">
                  <div className="font-mono text-[10px] text-[#8c947d] uppercase">
                    {scenario.category} // {profile.subjectId}
                  </div>
                  <div className="font-semibold text-[#aef74e]">
                    {decisions[decisions.length - 1]?.choiceLabel || getFinalChoiceLabel()}
                  </div>
                  <div className="pt-2 border-t border-[#252a30]/70 flex justify-between font-mono text-[10px] text-[#c1cab1]">
                    <span>CONFIDENCE:</span>
                    <span className="text-[#79d1ff] font-bold">{revisedConfidence}%</span>
                  </div>
                </div>
              </div>

              {/* Biometric Telemetry */}
              <div className="glass-panel rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-[#252a30]/70 pb-2">
                  <span className="font-mono text-xs font-bold text-[#ffffff] uppercase">
                    BIOMETRIC TELEMETRY
                  </span>
                  <span className="font-mono text-[9px] text-[#79d1ff]">ACTIVE</span>
                </div>

                <div className="p-2.5 rounded bg-[#0a0f14]/30 border border-[#79d1ff]/15 space-y-1">
                  <div className="flex justify-between font-mono text-[10px]">
                    <span className="text-[#8c947d]">GSR CONDUCTANCE</span>
                    <span className="text-[#aef74e] font-bold">4.8 µS</span>
                  </div>
                  <div className="w-full h-1.5 bg-[#0a0f14]/60 rounded-full overflow-hidden">
                    <div className="bg-[#aef74e] h-full w-[32%] rounded-full" />
                  </div>
                </div>

                <div className="p-2.5 rounded bg-[#0a0f14]/30 border border-[#79d1ff]/15 space-y-1">
                  <div className="flex justify-between font-mono text-[10px]">
                    <span className="text-[#8c947d]">VOCAL TREMOR</span>
                    <span className="text-[#ffb4ab] font-bold">8.2 Hz</span>
                  </div>
                  <div className="grid grid-cols-10 gap-1">
                    {Array.from({ length: 10 }).map((_, idx) => (
                      <div
                        key={idx}
                        className={`h-1.5 rounded-sm ${
                          idx < 5 ? 'bg-[#79d1ff]' : idx < 7 ? 'bg-[#ffb547]' : 'bg-[#252a30]/70'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* CAM-04 Feed */}
              <div className="glass-panel rounded-xl overflow-hidden">
                <div className="relative h-28 bg-[#0a0f14]">
                  <img
                    src="/src/assets/images/lab_chamber_backdrop_1796060398613.jpg"
                    alt="Interrogation chamber camera feed"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover opacity-60"
                  />
                  <div className="absolute top-2 left-2 flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#0a0f14]/85 font-mono text-[9px] text-[#ffb4ab] font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#ffb4ab] animate-ping" />
                    CAM-04 FEED
                  </div>
                </div>
              </div>
            </aside>

            {/* Right Discourse Chamber */}
            <div className="lg:col-span-3 space-y-5">
              <div className="glass-panel rounded-xl p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#252a30] pb-3">
                  <div className="flex items-center gap-2 font-mono text-xs text-[#ffffff] uppercase">
                    <MessageSquare className="w-4 h-4 text-[#79d1ff]" />
                    <span>SYNAPSE DISCOURSE TRANSCRIPT // CLASSIFIED</span>
                  </div>
                  <span className="font-mono text-[10px] text-[#aef74e]">ENCRYPTED [V9.4]</span>
                </div>

                {/* Chat Stream */}
                <div className="space-y-4 max-h-[420px] overflow-y-auto pr-1">
                  {transcript.map((msg, idx) => {
                    const isEve = msg.role === 'eve';
                    const isLatestEve = isEve && idx === transcript.length - 1;
                    return (
                      <div
                        key={`${msg.role}-${idx}`}
                        className={`flex flex-col gap-1.5 max-w-3xl ${
                          isEve ? '' : 'ml-auto'
                        }`}
                      >
                        <div
                          className={`flex items-center gap-2 font-mono text-[10px] ${
                            isEve ? 'justify-start' : 'justify-end'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isEve ? 'bg-[#79d1ff]' : 'bg-[#aef74e]'
                            }`}
                          />
                          <span className={isEve ? 'text-[#79d1ff] font-bold' : 'text-[#aef74e] font-bold'}>
                            {isEve ? 'E.V.E. [NEURAL CORE]' : profile.subjectId}
                          </span>
                          <span className="text-[#8c947d]">
                            {new Date(msg.timestamp).toLocaleTimeString()}
                          </span>
                        </div>

                        <div
                          className={`p-4 rounded-xl relative overflow-hidden text-sm leading-relaxed border ${
                            isEve
                              ? 'bg-[#0a0f14]/35 border-[#79d1ff]/20 text-[#ffffff]'
                              : 'bg-[#1b2025]/40 border-[#aef74e]/25 text-[#dee3ea]'
                          }`}
                        >
                          <div
                            className={`absolute top-0 bottom-0 w-1 ${
                              isEve ? 'left-0 bg-[#79d1ff]' : 'right-0 bg-[#aef74e]'
                            }`}
                          />
                          <div className={isEve ? 'pl-2' : 'pr-2'}>
                            {isLatestEve ? (
                              <TypewriterText
                                text={msg.content}
                                speedMs={12}
                                onComplete={() => setIsEveTyping(false)}
                              />
                            ) : (
                              msg.content
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Reasoning Input & Tactical Rebuttals */}
              <div className="glass-panel rounded-xl p-5 sm:p-6 space-y-4">
                <div className="space-y-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#8c947d]">
                    TACTICAL PRE-CALCULATED REBUTTALS (CLICK TO STAGE):
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {TACTICAL_REBUTTALS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setReplyInput(chip)}
                        className="px-3 py-1.5 rounded bg-[#0a0f14]/30 hover:bg-[#1b2025]/50 border border-[#79d1ff]/20 text-left font-mono text-xs text-[#c1cab1] hover:text-[#ffffff] transition-colors"
                      >
                        “{chip}”
                      </button>
                    ))}
                  </div>
                </div>

                <form onSubmit={handleSendInterrogation} className="space-y-4">
                  <div className="relative">
                    <div className="absolute left-3 top-3 font-mono text-xs text-[#79d1ff] select-none">
                      &gt;_
                    </div>
                    <label htmlFor="interrogation-reply" className="sr-only">
                      Your response to E.V.E.
                    </label>
                    <textarea
                      id="interrogation-reply"
                      rows={3}
                      value={replyInput}
                      onChange={(e) => setReplyInput(e.target.value)}
                      maxLength={1200}
                      placeholder="ARTICULATE YOUR MORAL JUSTIFICATION TO E.V.E..."
                      className="w-full glass-textbox text-[#dee3ea] font-mono text-xs sm:text-sm pl-9 pr-3 py-3 rounded-lg focus:outline-none focus:border-[#79d1ff] placeholder:text-[#8c947d]/70 resize-none"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#8c947d]">
                      <Shield className="w-3.5 h-3.5 text-[#aef74e]" />
                      <span>SYNAPSE VERIFICATION: ARCHIVED TO FACILITY CORE</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto justify-end">
                      <button
                        type="submit"
                        disabled={busy || !replyInput.trim()}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-[#aef74e] hover:bg-[#c5ff7a] text-[#102000] font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-70 transition-colors"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{busy ? 'Evaluating...' : 'Transmit Neural Argument'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleGenerateReport}
                        className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-75 transition-colors ${
                          readyForReport
                            ? 'bg-[#79d1ff] text-[#001e2c] hover:bg-[#a6e2ff]'
                            : 'bg-[#0a0f14]/35 border border-[#79d1ff]/70 text-[#79d1ff] hover:bg-[#79d1ff] hover:text-[#001e2c]'
                        }`}
                      >
                        <span>{busy ? 'Compiling...' : 'Generate Final Report'}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* STAGE 05 — FINAL DECISION ANALYSIS REPORT */}
      {stage === 5 && report && (
        <section className="space-y-6">
          <div
            data-gsap="stage-block"
            className="glass-panel rounded-xl border border-[#B5FF55]/50 p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="font-mono text-xs text-[#B5FF55] uppercase tracking-wider">
                Stage 05 · Post-Experiment Analysis Complete
              </div>
              <h2 className="font-display text-2xl font-bold text-[#F2F4F5]">
                {scenario.title} — Trial Dossier
              </h2>
            </div>
            <div className="text-right">
              <div className="text-xs font-mono text-[#89939D] uppercase">Engagement Reward</div>
              <div className="font-mono tabular-nums text-3xl font-bold text-[#B5FF55]">
                +{computedExp} EXP
              </div>
            </div>
          </div>

          <div data-gsap="stage-block" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-4">
              {[
                { title: '01. Decision Summary', body: report.decisionSummary },
                { title: '02. Moral Framework', body: report.moralFramework },
                { title: '03. Risk Approach', body: report.riskApproach },
                { title: '04. Consistency Check', body: report.consistencyCheck },
                { title: '05. Alternative Paths', body: report.alternativePaths },
                { title: "06. E.V.E.'s Observation", body: report.eveObservation },
              ].map((sec) => (
                <div key={sec.title} className="glass-panel rounded-xl p-5 space-y-2">
                  <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#79d1ff]">
                    {sec.title}
                  </h3>
                  <p className="text-sm text-[#dee3ea] leading-relaxed">{sec.body}</p>
                </div>
              ))}
            </div>

            <div className="lg:col-span-5 space-y-5">
              <div className="glass-panel rounded-xl p-5 space-y-4">
                <div className="font-mono text-xs uppercase tracking-wider text-[#ffffff]">
                  Session Parameter Profile
                </div>
                <RadarChart metrics={report.metrics} />
              </div>

              <div className="glass-panel rounded-xl border border-[#aef74e]/40 p-5 space-y-2">
                <div className="flex items-center gap-2 font-mono text-xs text-[#aef74e] uppercase">
                  <Sparkles className="w-4 h-4" />
                  <span>07. The Final Question</span>
                </div>
                <p className="text-base font-medium text-[#ffffff] leading-relaxed">
                  {report.finalQuestion}
                </p>
              </div>

              <div className="glass-panel rounded-xl p-5 space-y-2">
                <label htmlFor="session-notes" className="font-mono text-xs text-[#c1cab1]">
                  Personal Archive Notes (optional)
                </label>
                <textarea
                  id="session-notes"
                  rows={3}
                  value={personalNotes}
                  onChange={(e) => setPersonalNotes(e.target.value)}
                  maxLength={2000}
                  placeholder="Record what changed your mind—or why you held firm..."
                  className="w-full p-3 glass-textbox rounded-lg text-sm text-[#dee3ea] placeholder:text-[#8c947d]/80 focus:outline-none focus:border-[#aef74e]"
                />
              </div>

              <div className="glass-panel rounded-xl border border-[#ffb547]/40 p-4 text-xs text-[#c1cab1] leading-relaxed">
                {report.uncertaintyDisclaimer}
              </div>

              <button
                type="button"
                disabled={savingSession}
                onClick={handleSaveAndFinish}
                className="w-full py-3.5 text-xs sm:text-sm font-mono font-bold uppercase tracking-wider bg-[#aef74e] text-[#102000] rounded hover:bg-[#c5ff7a] disabled:opacity-60 transition-colors shadow-[0_0_20px_rgba(174,247,78,0.22)]"
              >
                {savingSession ? 'Archiving Dossier...' : 'Save to Archive & Return'}
              </button>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
