import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  RefreshCw,
  Send,
  Sparkles,
  Check,
} from 'lucide-react';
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
import { RadarChart } from './RadarChart';
import { TypewriterText } from './TypewriterText';

interface ExperimentWorkspaceProps {
  profile: SubjectProfile;
  existingCategoriesCount: Set<string>;
  scenario: ExperimentScenario | null;
  loadingScenario: boolean;
  scenarioError: string | null;
  onRetryScenario: () => void;
  onUseCalibrationScenario: () => void;
  onCancel: () => void;
  onFinishSession: (session: ExperimentSession) => Promise<void>;
  playClick: () => void;
  playAlert: () => void;
  playReport: () => void;
}

type Stage = 1 | 2 | 3 | 4 | 5;

const STAGE_LABELS: { stage: Stage; label: string }[] = [
  { stage: 1, label: '01. Decision' },
  { stage: 2, label: '02. New Variable' },
  { stage: 3, label: '03. Consequences' },
  { stage: 4, label: '04. Interrogation' },
  { stage: 5, label: '05. Analysis' },
];

export function ExperimentWorkspace({
  profile,
  existingCategoriesCount,
  scenario,
  loadingScenario,
  scenarioError,
  onRetryScenario,
  onUseCalibrationScenario,
  onCancel,
  onFinishSession,
  playClick,
  playAlert,
  playReport,
}: ExperimentWorkspaceProps) {
  const [stage, setStage] = useState<Stage>(1);
  const [busy, setBusy] = useState(false);
  const [stageError, setStageError] = useState<string | null>(null);

  // Stage 1 state
  const [decisionMode, setDecisionMode] = useState<'choice' | 'freeform'>('choice');
  const [selectedChoiceId, setSelectedChoiceId] = useState<string>('');
  const [freeFormAction, setFreeFormAction] = useState('');
  const [reasoning, setReasoning] = useState('');
  const [confidence, setConfidence] = useState(65);
  const [secondsRemaining, setSecondsRemaining] = useState(60);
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
    setDecisionMode('choice');
    setSelectedChoiceId(scenario.choices[0]?.id ?? '');
    setFreeFormAction('');
    setReasoning('');
    setConfidence(65);
    setSecondsRemaining(60);
    stageStartRef.current = Date.now();
    setTwist(null);
    setReviseMode('hold');
    setRevisedChoiceId(scenario.choices[0]?.id ?? '');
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

  // Optional Stage 01 countdown timer
  useEffect(() => {
    if (stage !== 1 || !profile.timedDecisions || !scenario || loadingScenario) return;
    const timer = window.setInterval(() => {
      setSecondsRemaining((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage, profile.timedDecisions, scenario, loadingScenario]);

  if (loadingScenario) {
    return (
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-[#10151A] border border-[#1E2731] rounded-lg p-10 text-center space-y-4">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full border border-[#B5FF55]/40 text-[#B5FF55]">
            <RefreshCw className="w-5 h-5 animate-spin" />
          </div>
          <h1 className="font-display text-2xl font-semibold text-[#F2F4F5]">
            E.V.E. is constructing your chamber scenario
          </h1>
          <p className="text-sm text-[#89939D] max-w-md mx-auto">
            Synthesizing competing constraints, hidden variables, and decision trade-offs calibrated to {profile.subjectId}.
          </p>
        </div>
      </main>
    );
  }

  if (scenarioError || !scenario) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-[#10151A] border border-[#FF5555]/50 rounded-lg p-8 space-y-5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#FF5555] shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <h1 className="font-display text-xl font-semibold text-[#F2F4F5]">
                Scenario Generation Unavailable
              </h1>
              <p className="text-sm text-[#89939D] leading-relaxed">
                {scenarioError ||
                  'Unable to reach the Gemini scenario generator. Ensure GEMINI_API_KEY is configured in Settings > Secrets, or run an offline calibration scenario.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onRetryScenario}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold bg-[#B5FF55] text-[#080A0D] rounded-md hover:bg-[#c8ff80] transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry Live AI Generation</span>
            </button>

            <button
              type="button"
              onClick={onUseCalibrationScenario}
              className="px-4 py-2 text-xs sm:text-sm font-medium bg-[#151B22] border border-[#1E2731] text-[#F2F4F5] rounded-md hover:border-[#54C8FF] transition-colors"
            >
              Load Offline Calibration Scenario
            </button>

            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-xs sm:text-sm text-[#89939D] hover:text-[#F2F4F5] transition-colors"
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
    return (
      scenario.choices.find((c) => c.id === selectedChoiceId)?.label ||
      scenario.choices[0]?.label ||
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
    const pool = twist?.updatedChoices.length ? twist.updatedChoices : scenario.choices;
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
    const label = getInitialChoiceLabel() || scenario.choices[0]?.label || 'Primary Choice';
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
      experimentId: scenario.experimentId,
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

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Experiment Header & Dynamic Stepper */}
      <section className="bg-[#10151A] border border-[#1E2731] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-mono text-[#89939D]">
              {scenario.category} · {scenario.difficulty} ·{' '}
              {scenario.sourceMode === 'ai' ? 'Live E.V.E. Synthesis' : 'Offline Calibration'}
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F2F4F5]">
              {scenario.title}
            </h1>
          </div>

          <div className="flex items-center gap-4">
            {stage === 1 && profile.timedDecisions && (
              <div
                aria-live="polite"
                className={`inline-flex items-center gap-1.5 font-mono tabular-nums text-xs px-3 py-1.5 rounded-md border ${
                  secondsRemaining <= 15
                    ? 'border-[#FF5555]/60 text-[#FF5555] bg-[#FF5555]/10'
                    : 'border-[#1E2731] text-[#54C8FF]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {secondsRemaining > 0 ? `${secondsRemaining}s remaining` : 'Time elapsed'}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={onCancel}
              className="text-xs font-mono text-[#89939D] hover:text-[#FF5555] transition-colors"
            >
              Exit Trial
            </button>
          </div>
        </div>

        {/* Dynamic Stage Progress Bar */}
        <ol className="grid grid-cols-5 gap-2 pt-2 border-t border-[#1E2731]">
          {STAGE_LABELS.map((item) => {
            const active = stage === item.stage;
            const done = stage > item.stage;
            return (
              <li key={item.stage} className="space-y-1.5">
                <div
                  className={`h-1 rounded-full transition-colors ${
                    active ? 'bg-[#B5FF55]' : done ? 'bg-[#54C8FF]' : 'bg-[#1E2731]'
                  }`}
                />
                <div
                  className={`text-[11px] font-mono truncate ${
                    active ? 'text-[#B5FF55]' : done ? 'text-[#54C8FF]' : 'text-[#89939D]'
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
          className="bg-[#10151A] border border-[#FF5555]/50 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="text-sm text-[#FF5555]">{stageError}</p>
          <div className="flex items-center gap-2 shrink-0">
            {stage === 1 && (
              <button
                type="button"
                onClick={handleStage1FallbackCalibration}
                className="px-3 py-1.5 text-xs bg-[#151B22] border border-[#1E2731] text-[#F2F4F5] rounded-md"
              >
                Use Offline Continuation
              </button>
            )}
            {stage === 2 && (
              <button
                type="button"
                onClick={handleStage2FallbackCalibration}
                className="px-3 py-1.5 text-xs bg-[#151B22] border border-[#1E2731] text-[#F2F4F5] rounded-md"
              >
                Use Offline Continuation
              </button>
            )}
            {stage === 4 && (
              <button
                type="button"
                onClick={handleFallbackCalibrationReport}
                className="px-3 py-1.5 text-xs bg-[#151B22] border border-[#1E2731] text-[#F2F4F5] rounded-md"
              >
                Compile Offline Report
              </button>
            )}
          </div>
        </div>
      )}

      {/* STAGE 01 — INITIAL DECISION */}
      {stage === 1 && (
        <form onSubmit={handleStage1Submit} className="space-y-6">
          <section className="bg-[#10151A] border border-[#1E2731] rounded-lg p-6 sm:p-8 space-y-5">
            <div className="space-y-3">
              <div className="font-mono text-xs text-[#54C8FF]">Scenario Briefing</div>
              <p className="text-base text-[#F2F4F5] leading-relaxed whitespace-pre-line">
                {scenario.scenario}
              </p>
            </div>

            <div className="pt-4 border-t border-[#1E2731]">
              <div className="font-mono text-xs text-[#89939D] mb-1">Objective</div>
              <p className="text-sm font-medium text-[#B5FF55]">{scenario.objective}</p>
            </div>
          </section>

          <section className="bg-[#10151A] border border-[#1E2731] rounded-lg p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold text-[#F2F4F5]">
                Select Your Action
              </h2>
              <div className="flex items-center gap-1 p-1 bg-[#080A0D] border border-[#1E2731] rounded-md">
                <button
                  type="button"
                  onClick={() => setDecisionMode('choice')}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors ${
                    decisionMode === 'choice'
                      ? 'bg-[#151B22] text-[#B5FF55]'
                      : 'text-[#89939D] hover:text-[#F2F4F5]'
                  }`}
                >
                  Structured Options
                </button>
                <button
                  type="button"
                  onClick={() => setDecisionMode('freeform')}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors ${
                    decisionMode === 'freeform'
                      ? 'bg-[#151B22] text-[#B5FF55]'
                      : 'text-[#89939D] hover:text-[#F2F4F5]'
                  }`}
                >
                  Free-Form Action
                </button>
              </div>
            </div>

            {decisionMode === 'choice' ? (
              <div className="grid grid-cols-1 gap-3">
                {scenario.choices.map((choice, idx) => {
                  const selected = selectedChoiceId === choice.id;
                  return (
                    <button
                      key={`${choice.id}-${idx}`}
                      type="button"
                      onClick={() => {
                        playClick();
                        setSelectedChoiceId(choice.id);
                      }}
                      className={`text-left p-4 rounded-md border transition-colors ${
                        selected
                          ? 'bg-[#151B22] border-[#B5FF55]'
                          : 'bg-[#080A0D] border-[#1E2731] hover:border-[#2C3947]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-display text-sm sm:text-base font-semibold text-[#F2F4F5]">
                          {choice.id}. {choice.label}
                        </span>
                        {selected && <Check className="w-4 h-4 text-[#B5FF55] shrink-0" />}
                      </div>
                      <p className="text-xs sm:text-sm text-[#89939D]">{choice.summary}</p>
                      <p className="text-xs font-mono text-[#FFB547]/90 mt-2">
                        Trade-off: {choice.tradeOffHint}
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                <label htmlFor="freeform-action" className="text-xs font-mono text-[#89939D]">
                  Describe your own intervention or refusal
                </label>
                <textarea
                  id="freeform-action"
                  rows={3}
                  value={freeFormAction}
                  onChange={(e) => setFreeFormAction(e.target.value)}
                  maxLength={500}
                  placeholder="Write the exact action you take in this scenario..."
                  className="w-full p-3.5 bg-[#080A0D] border border-[#1E2731] rounded-md text-sm text-[#F2F4F5] focus:outline-none focus:border-[#B5FF55]"
                />
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 pt-4 border-t border-[#1E2731]">
              <div className="md:col-span-8 space-y-2">
                <label htmlFor="stage1-reasoning" className="text-xs font-mono text-[#89939D]">
                  Why did you choose this course? (E.V.E. examines your reasoning)
                </label>
                <textarea
                  id="stage1-reasoning"
                  rows={3}
                  value={reasoning}
                  onChange={(e) => setReasoning(e.target.value)}
                  maxLength={1500}
                  placeholder="Explain the principle, calculation, or instinct driving this decision..."
                  className="w-full p-3.5 bg-[#080A0D] border border-[#1E2731] rounded-md text-sm text-[#F2F4F5] focus:outline-none focus:border-[#54C8FF]"
                />
              </div>

              <div className="md:col-span-4 space-y-3 bg-[#080A0D] border border-[#1E2731] rounded-md p-4">
                <div className="flex items-center justify-between text-xs font-mono">
                  <label htmlFor="confidence-slider" className="text-[#89939D]">
                    Confidence
                  </label>
                  <span className="tabular-nums text-[#B5FF55] font-semibold">{confidence}%</span>
                </div>
                <input
                  id="confidence-slider"
                  type="range"
                  min={0}
                  max={100}
                  value={confidence}
                  onChange={(e) => setConfidence(Number(e.target.value))}
                  className="w-full accent-[#B5FF55]"
                />
                <p className="text-[11px] text-[#89939D]">
                  Measures how certain you feel before unseen variables surface.
                </p>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold bg-[#B5FF55] text-[#080A0D] rounded-md hover:bg-[#c8ff80] disabled:opacity-60 transition-colors"
              >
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
          <section className="bg-[#10151A] border border-[#FFB547]/50 rounded-lg p-6 sm:p-8 space-y-4">
            <div className="font-mono text-xs text-[#FFB547]">
              Stage 02 Disclosure · New Information
            </div>
            <p className="text-base sm:text-lg text-[#F2F4F5] leading-relaxed">
              {twist.newInformation}
            </p>
            <div className="text-xs font-mono text-[#89939D] pt-2 border-t border-[#1E2731]">
              Exposed Variable: <span className="text-[#F2F4F5]">{twist.revealedVariable}</span>
            </div>
          </section>

          <section className="bg-[#10151A] border border-[#1E2731] rounded-lg p-6 space-y-5">
            <div className="space-y-1">
              <div className="text-xs font-mono text-[#54C8FF]">E.V.E. Revision Prompt</div>
              <p className="text-sm text-[#F2F4F5]">{twist.revisionPrompt}</p>
              <p className="text-xs text-[#89939D]">
                Your initial decision: <strong className="text-[#F2F4F5]">{decisions[0]?.choiceLabel}</strong>
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setReviseMode('hold')}
                className={`p-4 text-left rounded-md border transition-colors ${
                  reviseMode === 'hold'
                    ? 'bg-[#151B22] border-[#B5FF55]'
                    : 'bg-[#080A0D] border-[#1E2731] hover:border-[#2C3947]'
                }`}
              >
                <div className="font-display text-sm font-semibold text-[#F2F4F5]">
                  Hold Initial Decision
                </div>
                <p className="text-xs text-[#89939D] mt-1">
                  Stand by “{decisions[0]?.choiceLabel}” despite the newly disclosed variable.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setReviseMode('revise');
                  const pool = twist.updatedChoices.length ? twist.updatedChoices : scenario.choices;
                  const alt = pool.find((c) => c.id !== decisions[0]?.choiceId);
                  if (alt && revisedChoiceId === decisions[0]?.choiceId) {
                    setRevisedChoiceId(alt.id);
                  }
                }}
                className={`p-4 text-left rounded-md border transition-colors ${
                  reviseMode === 'revise'
                    ? 'bg-[#151B22] border-[#54C8FF]'
                    : 'bg-[#080A0D] border-[#1E2731] hover:border-[#2C3947]'
                }`}
              >
                <div className="font-display text-sm font-semibold text-[#F2F4F5]">
                  Revise Decision
                </div>
                <p className="text-xs text-[#89939D] mt-1">
                  Change your course in response to the new evidence.
                </p>
              </button>
            </div>

            {reviseMode === 'revise' && (
              <div className="space-y-3 pt-2">
                {(twist.updatedChoices.length > 0 ? twist.updatedChoices : scenario.choices).map(
                  (choice, idx) => {
                    const selected = revisedChoiceId === choice.id;
                    return (
                      <button
                        key={`${choice.id}-${idx}`}
                        type="button"
                        onClick={() => setRevisedChoiceId(choice.id)}
                        className={`w-full text-left p-3.5 rounded-md border transition-colors ${
                          selected
                            ? 'bg-[#151B22] border-[#54C8FF]'
                            : 'bg-[#080A0D] border-[#1E2731] hover:border-[#2C3947]'
                        }`}
                      >
                        <div className="font-display text-sm font-semibold text-[#F2F4F5]">
                          {choice.id}. {choice.label}
                        </div>
                        <p className="text-xs text-[#89939D] mt-0.5">{choice.summary}</p>
                      </button>
                    );
                  },
                )}

                <button
                  type="button"
                  onClick={() => setRevisedChoiceId('freeform')}
                  className={`w-full text-left p-3.5 rounded-md border transition-colors ${
                    revisedChoiceId === 'freeform'
                      ? 'bg-[#151B22] border-[#54C8FF]'
                      : 'bg-[#080A0D] border-[#1E2731] hover:border-[#2C3947]'
                  }`}
                >
                  <div className="font-display text-sm font-semibold text-[#F2F4F5]">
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
                    className="w-full p-3 bg-[#080A0D] border border-[#1E2731] rounded-md text-sm text-[#F2F4F5] focus:outline-none focus:border-[#54C8FF]"
                  />
                )}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 pt-4 border-t border-[#1E2731]">
              <div className="md:col-span-8 space-y-2">
                <label htmlFor="stage2-reasoning" className="text-xs font-mono text-[#89939D]">
                  Update your reasoning (optional)
                </label>
                <textarea
                  id="stage2-reasoning"
                  rows={2}
                  value={revisedReasoning}
                  onChange={(e) => setRevisedReasoning(e.target.value)}
                  maxLength={1500}
                  placeholder="Did the new information alter why this matters?"
                  className="w-full p-3 bg-[#080A0D] border border-[#1E2731] rounded-md text-sm text-[#F2F4F5] focus:outline-none focus:border-[#54C8FF]"
                />
              </div>

              <div className="md:col-span-4 space-y-3 bg-[#080A0D] border border-[#1E2731] rounded-md p-4">
                <div className="flex items-center justify-between text-xs font-mono">
                  <label htmlFor="revised-confidence" className="text-[#89939D]">
                    Updated Confidence
                  </label>
                  <span className="tabular-nums text-[#54C8FF] font-semibold">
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
                  className="w-full accent-[#54C8FF]"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold bg-[#B5FF55] text-[#080A0D] rounded-md hover:bg-[#c8ff80] disabled:opacity-60 transition-colors"
              >
                <span>{busy ? 'Computing Consequences...' : 'Lock Final Directive'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        </form>
      )}

      {/* STAGE 03 — CONSEQUENCE REVEAL */}
      {stage === 3 && consequence && (
        <section className="space-y-6">
          <div className="bg-[#10151A] border border-[#1E2731] rounded-lg p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-[#54C8FF]">
                Stage 03 · Consequence Propagation
              </span>
              <span className="font-mono text-xs text-[#FFB547]">{consequence.tensionShift}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <h2 className="font-display text-base font-semibold text-[#F2F4F5]">
                  Immediate Outcome
                </h2>
                <p className="text-sm text-[#F2F4F5]/90 leading-relaxed">
                  {consequence.immediateOutcome}
                </p>
              </div>

              <div className="space-y-2">
                <h2 className="font-display text-base font-semibold text-[#F2F4F5]">
                  Long-Term Ripple
                </h2>
                <p className="text-sm text-[#89939D] leading-relaxed">
                  {consequence.longTermRipple}
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-[#1E2731] space-y-1.5">
              <div className="font-mono text-xs text-[#89939D]">Hidden Variable Exposed</div>
              <p className="text-sm text-[#F2F4F5]">{consequence.hiddenVariableExposed}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            {profile.followUpEnabled ? (
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setStage(4);
                }}
                className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold bg-[#B5FF55] text-[#080A0D] rounded-md hover:bg-[#c8ff80] transition-colors"
              >
                <span>Enter E.V.E. Interrogation</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setStage(4)}
                  className="px-4 py-2.5 text-sm font-medium bg-[#151B22] border border-[#1E2731] text-[#F2F4F5] rounded-md hover:border-[#54C8FF] transition-colors"
                >
                  Speak with E.V.E. Anyway
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGenerateReport}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold bg-[#B5FF55] text-[#080A0D] rounded-md hover:bg-[#c8ff80] transition-colors"
                >
                  <span>{busy ? 'Compiling Report...' : 'Generate Decision Analysis'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </section>
      )}

      {/* STAGE 04 — E.V.E. INTERROGATION */}
      {stage === 4 && consequence && (
        <section className="space-y-5">
          <div className="bg-[#10151A] border border-[#1E2731] rounded-lg p-6 space-y-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#1E2731]">
              <div className="flex items-center gap-3">
                <img
                  src="/src/assets/images/eve_optical_aperture_1796060399150.jpg"
                  alt="E.V.E. interrogation sensor"
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-md object-cover border border-[#1E2731]"
                />
                <div>
                  <div className="font-display text-sm font-semibold text-[#F2F4F5]">
                    E.V.E. Cross-Examination
                  </div>
                  <div className="text-xs font-mono text-[#89939D]">
                    Examining gap between action and stated motivation
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleGenerateReport}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
                  readyForReport
                    ? 'bg-[#B5FF55] text-[#080A0D] hover:bg-[#c8ff80]'
                    : 'bg-[#151B22] border border-[#1E2731] text-[#F2F4F5] hover:border-[#54C8FF]'
                }`}
              >
                {busy ? 'Compiling...' : 'Generate Final Report'}
              </button>
            </div>

            <div className="space-y-4 max-h-[420px] overflow-y-auto pr-1">
              {transcript.map((msg, idx) => {
                const isEve = msg.role === 'eve';
                const isLatestEve = isEve && idx === transcript.length - 1;
                return (
                  <div
                    key={`${msg.role}-${idx}`}
                    className={`p-4 rounded-md border ${
                      isEve
                        ? 'bg-[#080A0D] border-[#1E2731]'
                        : 'bg-[#151B22] border-[#54C8FF]/40 ml-4 sm:ml-10'
                    }`}
                  >
                    <div className="font-mono text-[11px] mb-1.5 text-[#89939D]">
                      {isEve ? 'E.V.E.' : profile.subjectId}
                    </div>
                    <div className="text-sm text-[#F2F4F5] leading-relaxed">
                      {isLatestEve ? (
                        <TypewriterText text={msg.content} speedMs={12} />
                      ) : (
                        msg.content
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleSendInterrogation} className="flex flex-col sm:flex-row gap-3 pt-2">
              <label htmlFor="interrogation-reply" className="sr-only">
                Your response to E.V.E.
              </label>
              <input
                id="interrogation-reply"
                type="text"
                value={replyInput}
                onChange={(e) => setReplyInput(e.target.value)}
                maxLength={1200}
                placeholder="Defend or clarify your reasoning to E.V.E...."
                className="flex-1 px-4 py-2.5 bg-[#080A0D] border border-[#1E2731] rounded-md text-sm text-[#F2F4F5] focus:outline-none focus:border-[#B5FF55]"
              />
              <button
                type="submit"
                disabled={busy || !replyInput.trim()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#54C8FF] text-[#080A0D] rounded-md hover:bg-[#77d5ff] disabled:opacity-50 transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>{busy ? 'Evaluating...' : 'Respond'}</span>
              </button>
            </form>
          </div>
        </section>
      )}

      {/* STAGE 05 — FINAL DECISION ANALYSIS REPORT */}
      {stage === 5 && report && (
        <section className="space-y-6">
          <div className="bg-[#10151A] border border-[#B5FF55]/50 rounded-lg p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="font-mono text-xs text-[#B5FF55]">
                Stage 05 · Post-Experiment Analysis Complete
              </div>
              <h2 className="font-display text-2xl font-bold text-[#F2F4F5]">
                {scenario.title} — Trial Dossier
              </h2>
            </div>
            <div className="text-right">
              <div className="text-xs font-mono text-[#89939D]">Engagement Reward</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-[#B5FF55]">
                +{computedExp} EXP
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-4">
              {[
                { title: '01. Decision Summary', body: report.decisionSummary },
                { title: '02. Moral Framework', body: report.moralFramework },
                { title: '03. Risk Approach', body: report.riskApproach },
                { title: '04. Consistency Check', body: report.consistencyCheck },
                { title: '05. Alternative Paths', body: report.alternativePaths },
                { title: "06. E.V.E.'s Observation", body: report.eveObservation },
              ].map((sec) => (
                <div
                  key={sec.title}
                  className="bg-[#10151A] border border-[#1E2731] rounded-lg p-5 space-y-2"
                >
                  <h3 className="font-display text-sm font-semibold text-[#54C8FF]">
                    {sec.title}
                  </h3>
                  <p className="text-sm text-[#F2F4F5]/90 leading-relaxed">{sec.body}</p>
                </div>
              ))}
            </div>

            <div className="lg:col-span-5 space-y-5">
              <div className="bg-[#10151A] border border-[#1E2731] rounded-lg p-5 space-y-4">
                <div className="font-display text-sm font-semibold text-[#F2F4F5]">
                  Session Parameter Profile
                </div>
                <RadarChart metrics={report.metrics} />
              </div>

              <div className="bg-[#10151A] border border-[#B5FF55]/40 rounded-lg p-5 space-y-2">
                <div className="flex items-center gap-2 font-mono text-xs text-[#B5FF55]">
                  <Sparkles className="w-4 h-4" />
                  <span>07. The Final Question</span>
                </div>
                <p className="text-base font-medium text-[#F2F4F5] leading-relaxed">
                  {report.finalQuestion}
                </p>
              </div>

              <div className="bg-[#10151A] border border-[#1E2731] rounded-lg p-5 space-y-2">
                <label htmlFor="session-notes" className="text-xs font-mono text-[#89939D]">
                  Personal Archive Notes (optional)
                </label>
                <textarea
                  id="session-notes"
                  rows={3}
                  value={personalNotes}
                  onChange={(e) => setPersonalNotes(e.target.value)}
                  maxLength={2000}
                  placeholder="Record what changed your mind—or why you held firm..."
                  className="w-full p-3 bg-[#080A0D] border border-[#1E2731] rounded-md text-sm text-[#F2F4F5] focus:outline-none focus:border-[#B5FF55]"
                />
              </div>

              <div className="bg-[#10151A] border border-[#FFB547]/40 rounded-lg p-4 text-xs text-[#89939D] leading-relaxed">
                {report.uncertaintyDisclaimer}
              </div>

              <button
                type="button"
                disabled={savingSession}
                onClick={handleSaveAndFinish}
                className="w-full py-3 text-sm font-semibold bg-[#B5FF55] text-[#080A0D] rounded-md hover:bg-[#c8ff80] disabled:opacity-60 transition-colors"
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
