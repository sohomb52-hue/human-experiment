import { useEffect, useRef, useState } from "react";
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
  GitBranch
} from "lucide-react";
import { motion } from "motion/react";
import {
  generateConsequences,
  generateFinalAnalysis,
  generateStage2Twist,
  sendInterrogationTurn
} from "../services/apiClient.js";
import {
  buildCalibrationAnalysis,
  buildCalibrationConsequence,
  buildCalibrationStage2
} from "../data/experimentsSeed.js";
import { calculateSessionExp } from "../utils/progression.js";
import { traceDecisionPath } from "../utils/decisionTree.js";
import { labAudio } from "../utils/sound.js";
import { animateStageTransition } from "../animations/facilityTimelines.js";
import { EveSvgFallback } from "../visualizers/EveSvgFallback.jsx";
import { NeuralTelemetrySvg } from "../visualizers/NeuralTelemetrySvg.jsx";
import { DataStreamInput } from "./DataStreamInput.jsx";
import { RadarChart } from "./RadarChart.jsx";
import { TypewriterText } from "./TypewriterText.jsx";
import { ComicPanel, ComicSpeechPlate, ComicStamp } from "./ComicChrome.jsx";

const STAGE_LABELS = [
  { stage: 1, label: "01. Decision" },
  { stage: 2, label: "02. Variable Shift" },
  { stage: 3, label: "03. Consequences" },
  { stage: 4, label: "04. Interrogation" },
  { stage: 5, label: "05. Analysis" }
];

const TACTICAL_REBUTTALS = [
  "I prioritized minimizing irreversible harm given incomplete data.",
  "A decision under uncertainty requires committing to a defensible boundary.",
  "My reasoning holds because intent and consequence must be weighed together."
];

function ExperimentWorkspace({
  profile,
  existingCategoriesCount,
  scenario,
  restoredDraft = null,
  loadingScenario,
  scenarioError,
  requestedStage,
  eveState,
  reducedMotion,
  onStageChange,
  onTelemetryChange,
  onDraftChange,
  onRetryScenario,
  onUseCalibrationScenario,
  onSignInGoogle = null,
  onCancel,
  onFinishSession,
  playClick,
  playAlert,
  playReport
}) {
  const workspaceRef = useRef(null);
  const lastDraftSigRef = useRef("");
  const [stage, setStage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [stageError, setStageError] = useState(null);
  const [timerPaused, setTimerPaused] = useState(false);
  const [isEveTyping, setIsEveTyping] = useState(false);
  const [decisionMode, setDecisionMode] = useState("choice");
  const [selectedChoiceId, setSelectedChoiceId] = useState("");
  const [freeFormAction, setFreeFormAction] = useState("");
  const [reasoning, setReasoning] = useState("");
  const [confidence, setConfidence] = useState(65);
  const [secondsRemaining, setSecondsRemaining] = useState(60);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const stageStartRef = useRef(Date.now());
  const [twist, setTwist] = useState(null);
  const [reviseMode, setReviseMode] = useState("hold");
  const [revisedChoiceId, setRevisedChoiceId] = useState("");
  const [revisedFreeForm, setRevisedFreeForm] = useState("");
  const [revisedReasoning, setRevisedReasoning] = useState("");
  const [revisedConfidence, setRevisedConfidence] = useState(65);
  const [decisions, setDecisions] = useState([]);
  const [consequence, setConsequence] = useState(null);
  const [transcript, setTranscript] = useState([]);
  const [replyInput, setReplyInput] = useState("");
  const [lastSubmittedReply, setLastSubmittedReply] = useState("");
  const [readyForReport, setReadyForReport] = useState(false);
  const [report, setReport] = useState(null);
  const [personalNotes, setPersonalNotes] = useState("");
  const [savingSession, setSavingSession] = useState(false);
  const [computedExp, setComputedExp] = useState(0);
  const errorAlertRef = useRef(null);

  useEffect(() => {
    onStageChange?.(stage);
  }, [stage, onStageChange]);

  useEffect(() => {
    onTelemetryChange?.({
      busy,
      hasError: Boolean(stageError),
      secondsRemaining,
      isTyping: isEveTyping
    });
  }, [busy, stageError, secondsRemaining, isEveTyping, onTelemetryChange]);

  useEffect(() => {
    if (!scenario || loadingScenario) return;
    return animateStageTransition(workspaceRef.current, stage, reducedMotion);
  }, [stage, scenario?.experimentId, loadingScenario, reducedMotion]);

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
      errorAlertRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [stageError]);

  useEffect(() => {
    if (!scenario) return;
    if (
      restoredDraft &&
      restoredDraft.scenario?.experimentId === scenario.experimentId &&
      (!restoredDraft.ownerId || restoredDraft.ownerId === profile.ownerId)
    ) {
      setStage(Math.max(1, Math.min(5, Number(restoredDraft.stage || 1))));
      setBusy(false);
      setStageError(null);
      setTimerPaused(false);
      setDecisionMode("choice");
      setSelectedChoiceId(scenario.choices?.[0]?.id ?? "");
      setFreeFormAction("");
      setReasoning(restoredDraft.reasoning || "");
      setConfidence(Number(restoredDraft.confidence ?? 65));
      setSecondsRemaining(60);
      setElapsedSeconds(0);
      stageStartRef.current = Date.now();
      setTwist(restoredDraft.twist || null);
      setReviseMode(restoredDraft.reviseMode || "hold");
      setRevisedChoiceId(scenario.choices?.[0]?.id ?? "");
      setRevisedFreeForm("");
      setRevisedReasoning(restoredDraft.revisedReasoning || "");
      setRevisedConfidence(Number(restoredDraft.revisedConfidence ?? 65));
      setDecisions(Array.isArray(restoredDraft.decisions) ? restoredDraft.decisions : []);
      setConsequence(restoredDraft.consequence || null);
      setTranscript(Array.isArray(restoredDraft.interrogation) ? restoredDraft.interrogation : []);
      setReplyInput("");
      setLastSubmittedReply("");
      setReadyForReport(Boolean(restoredDraft.interrogation?.filter((m) => m.role === "subject").length >= 2));
      setReport(restoredDraft.report || null);
      setPersonalNotes(restoredDraft.personalNotes || "");
      setComputedExp(Number(restoredDraft.computedExp || 0));
      return;
    }
    setStage(1);
    setBusy(false);
    setStageError(null);
    setTimerPaused(false);
    setDecisionMode("choice");
    setSelectedChoiceId(scenario.choices?.[0]?.id ?? "");
    setFreeFormAction("");
    setReasoning("");
    setConfidence(65);
    setSecondsRemaining(60);
    setElapsedSeconds(0);
    stageStartRef.current = Date.now();
    setTwist(null);
    setReviseMode("hold");
    setRevisedChoiceId(scenario.choices?.[0]?.id ?? "");
    setRevisedFreeForm("");
    setRevisedReasoning("");
    setRevisedConfidence(65);
    setDecisions([]);
    setConsequence(null);
    setTranscript([]);
    setReplyInput("");
    setLastSubmittedReply("");
    setReadyForReport(false);
    setReport(null);
    setPersonalNotes("");
    setComputedExp(0);
  }, [scenario?.experimentId, profile.ownerId]);

  useEffect(() => {
    if (!scenario || loadingScenario || savingSession || !onDraftChange) return;
    const payloadWithoutTs = {
      ownerId: profile.ownerId,
      experimentId: scenario.experimentId,
      stage,
      scenario,
      twist,
      consequence,
      decisions,
      reasoning,
      confidence,
      reviseMode,
      revisedReasoning,
      revisedConfidence,
      interrogation: transcript,
      report,
      personalNotes,
      computedExp
    };
    const nextSig = JSON.stringify(payloadWithoutTs);
    if (nextSig === lastDraftSigRef.current) return;

    const timer = window.setTimeout(() => {
      lastDraftSigRef.current = nextSig;
      onDraftChange({
        ...payloadWithoutTs,
        updatedAt: new Date().toISOString()
      });
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [
    scenario,
    loadingScenario,
    savingSession,
    profile.ownerId,
    stage,
    twist,
    consequence,
    decisions,
    reasoning,
    confidence,
    reviseMode,
    revisedReasoning,
    revisedConfidence,
    transcript,
    report,
    personalNotes,
    computedExp,
    onDraftChange
  ]);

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

  useEffect(() => {
    if (stage !== 1 || decisionMode !== "choice" || !scenario) return;
    const handler = (e) => {
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const choicesList = Array.isArray(scenario.choices) ? scenario.choices : [];
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < choicesList.length) {
        playClick();
        setSelectedChoiceId(choicesList[idx].id);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [stage, decisionMode, scenario, playClick]);

  if (loadingScenario) {
    return (
      <main className="max-w-4xl mx-auto px-3.5 sm:px-6 py-10 sm:py-16 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-16">
        <ComicPanel tone="lime" caption="SYNAPSE COMPILER // CHAMBER LOADING">
          <div className="p-6 sm:p-10 text-center space-y-4 sm:space-y-5">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-sm border-2 border-[#B5FF55] bg-[#0A0F14] text-[#B5FF55] shadow-[3px_3px_0_rgba(0,0,0,0.9)]">
              <RefreshCw className="w-6 h-6 animate-spin" />
            </div>
            <div className="font-mono text-xs font-bold uppercase tracking-widest text-[#54C8FF]">
              SYNAPSE COMPILER ACTIVE
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F2F4F5] uppercase">
              E.V.E. is constructing your chamber scenario
            </h1>
            <p className="text-sm text-[#C6CED6] max-w-md mx-auto">
              Synthesizing competing constraints, hidden variables, and decision trade-offs calibrated to {profile.subjectId}.
            </p>
          </div>
        </ComicPanel>
      </main>
    );
  }

  if (scenarioError || !scenario) {
    return (
      <main className="max-w-3xl mx-auto px-3.5 sm:px-6 py-10 sm:py-16 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-16">
        <ComicPanel tone="crimson" caption="SYNTHESIS LINK INTERRUPTED" badge="OFFLINE OPTION" badgeTone="amber">
          <div className="p-5 sm:p-8 space-y-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#FF5555] shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <h1 className="font-display text-lg sm:text-xl font-bold text-[#F2F4F5] uppercase">
                  Scenario Generation Unavailable
                </h1>
                <p className="text-sm text-[#C6CED6] leading-relaxed">
                  {scenarioError ||
                    "Unable to reach the Gemini scenario generator. Ensure GEMINI_API_KEY is configured in Settings > Secrets, or run an offline calibration scenario."}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-2">
              {onSignInGoogle && (
                <button
                  type="button"
                  onClick={async () => {
                    await onSignInGoogle();
                    onRetryScenario?.();
                  }}
                  className="comic-btn-primary inline-flex items-center justify-center gap-2 px-4 min-h-[44px] text-xs font-mono font-bold uppercase bg-[#54C8FF] text-[#04141D] rounded-sm hover:bg-[#82D8FF]"
                >
                  <span>Sign in with Google for Live AI</span>
                </button>
              )}

              <button
                type="button"
                onClick={onRetryScenario}
                className="comic-btn-primary inline-flex items-center justify-center gap-2 px-4 min-h-[44px] text-xs font-mono font-bold uppercase bg-[#B5FF55] text-[#081200] rounded-sm hover:bg-[#c8ff7c]"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Retry Live AI Generation</span>
              </button>

              <button
                type="button"
                onClick={onUseCalibrationScenario}
                className="comic-btn-ink inline-flex items-center justify-center px-4 min-h-[44px] text-xs font-mono font-semibold uppercase bg-[#121820] text-[#DEE3EA] rounded-sm hover:border-[#54C8FF]"
              >
                Load Offline Calibration Scenario
              </button>

              <button
                type="button"
                onClick={onCancel}
                className="inline-flex items-center justify-center px-4 min-h-[44px] text-xs font-mono text-[#89939D] hover:text-[#F2F4F5] transition-colors"
              >
                Return to Control Room
              </button>
            </div>
          </div>
        </ComicPanel>
      </main>
    );
  }

  const getInitialChoiceLabel = () => {
    if (decisionMode === "freeform") {
      return freeFormAction.trim();
    }
    const choicesList = Array.isArray(scenario.choices) ? scenario.choices : [];
    return (
      choicesList.find((c) => c.id === selectedChoiceId)?.label ||
      choicesList[0]?.label ||
      "Selected Action"
    );
  };

  const getFinalChoiceLabel = () => {
    if (reviseMode === "hold") {
      return decisions[0]?.choiceLabel || getInitialChoiceLabel();
    }
    if (revisedChoiceId === "freeform") {
      return revisedFreeForm.trim();
    }
    const choicesList = Array.isArray(scenario.choices) ? scenario.choices : [];
    const pool = twist?.updatedChoices?.length ? twist.updatedChoices : choicesList;
    return pool.find((c) => c.id === revisedChoiceId)?.label || pool[0]?.label || "Revised Action";
  };

  const handleStage1Submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const label = getInitialChoiceLabel();
    if (!label) {
      setStageError("Select an option or describe your custom action before locking in.");
      return;
    }
    playClick();
    setStageError(null);
    const elapsed = Math.max(1, Math.round((Date.now() - stageStartRef.current) / 1000));
    const rec = {
      stage: 1,
      choiceId: decisionMode === "freeform" ? "freeform" : selectedChoiceId,
      choiceLabel: label,
      isFreeForm: decisionMode === "freeform",
      reasoning: reasoning.trim(),
      confidence,
      timeSpentSeconds: elapsed,
      timestamp: new Date().toISOString()
    };
    setDecisions([rec]);
    setRevisedReasoning(reasoning.trim());
    setRevisedConfidence(confidence);
    setBusy(true);
    try {
      if (scenario.sourceMode === "calibration") {
        const calTwist = buildCalibrationStage2(scenario, label);
        setTwist(calTwist);
        setRevisedChoiceId(calTwist.updatedChoices[0]?.id ?? "");
      } else {
        const aiTwist = await generateStage2Twist({
          scenario,
          initialChoiceId: decisionMode === "freeform" ? "freeform" : selectedChoiceId,
          initialChoiceLabel: label,
          reasoning: reasoning.trim()
        });
        setTwist(aiTwist);
        setRevisedChoiceId(aiTwist.updatedChoices[0]?.id ?? "");
      }
      playAlert();
      stageStartRef.current = Date.now();
      setStage(2);
    } catch (err) {
      setStageError(err instanceof Error ? err.message : "Failed to load Stage 02 variable.");
    } finally {
      setBusy(false);
    }
  };

  const handleStage1FallbackCalibration = () => {
    const label = getInitialChoiceLabel() || scenario.choices?.[0]?.label || "Primary Choice";
    const calTwist = buildCalibrationStage2(scenario, label);
    setTwist(calTwist);
    setRevisedChoiceId(calTwist.updatedChoices[0]?.id ?? "");
    setStageError(null);
    playAlert();
    setStage(2);
  };

  const handleStage2Submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const initialLabel = decisions[0]?.choiceLabel || getInitialChoiceLabel();
    const finalLabel = getFinalChoiceLabel();
    const revised = reviseMode === "revise" && finalLabel !== initialLabel;
    if (reviseMode === "revise" && !finalLabel) {
      setStageError("Provide a revised choice or custom action.");
      return;
    }
    playClick();
    setStageError(null);
    const elapsed = Math.max(1, Math.round((Date.now() - stageStartRef.current) / 1000));
    const stage2Rec = {
      stage: 2,
      choiceId: reviseMode === "hold" ? decisions[0]?.choiceId || selectedChoiceId : revisedChoiceId,
      choiceLabel: finalLabel,
      isFreeForm: reviseMode === "revise" && revisedChoiceId === "freeform",
      reasoning: revisedReasoning.trim() || reasoning.trim(),
      confidence: revisedConfidence,
      timeSpentSeconds: elapsed,
      timestamp: new Date().toISOString()
    };
    const updatedDecisions = [decisions[0], stage2Rec].filter(Boolean);
    setDecisions(updatedDecisions);
    setBusy(true);
    try {
      let cons;
      if (scenario.sourceMode === "calibration") {
        cons = buildCalibrationConsequence(scenario, initialLabel, finalLabel, revised);
      } else {
        cons = await generateConsequences({
          scenario,
          initialChoiceId: decisions[0]?.choiceId || selectedChoiceId,
          initialChoiceLabel: initialLabel,
          finalChoiceLabel: finalLabel,
          revised,
          newInformation: twist?.newInformation || "",
          reasoning: revisedReasoning.trim() || reasoning.trim(),
          confidence: revisedConfidence
        });
      }
      setConsequence(cons);
      setTranscript([
        {
          role: "eve",
          content: cons.eveOpeningChallenge,
          timestamp: new Date().toISOString()
        }
      ]);
      setStage(3);
    } catch (err) {
      setStageError(err instanceof Error ? err.message : "Failed to compute consequences.");
    } finally {
      setBusy(false);
    }
  };

  const handleStage2FallbackCalibration = () => {
    const initialLabel = decisions[0]?.choiceLabel || "Initial Choice";
    const finalLabel = getFinalChoiceLabel() || initialLabel;
    const revised = reviseMode === "revise" && finalLabel !== initialLabel;
    const cons = buildCalibrationConsequence(scenario, initialLabel, finalLabel, revised);
    setConsequence(cons);
    setTranscript([
      {
        role: "eve",
        content: cons.eveOpeningChallenge,
        timestamp: new Date().toISOString()
      }
    ]);
    setStageError(null);
    setStage(3);
  };

  const handleSendInterrogation = async (e) => {
    e.preventDefault();
    const msg = replyInput.trim();
    if (!msg || busy) return;
    playClick();
    setStageError(null);
    const subjectMsg = {
      role: "subject",
      content: msg,
      timestamp: new Date().toISOString()
    };
    const nextTranscript = [...transcript, subjectMsg];
    setTranscript(nextTranscript);
    setLastSubmittedReply(msg);
    setReplyInput("");
    setBusy(true);
    try {
      if (scenario.sourceMode === "calibration") {
        const subjectCount = nextTranscript.filter((m) => m.role === "subject").length;
        const calReply =
          subjectCount >= 2
            ? "Your defense clarifies where your boundary sits. Notice what you protected\u2014and what you treated as acceptable collateral. We are ready to compile the trial dossier."
            : "That explains your intent, yet intent rarely governs how the outcome is experienced by those excluded. Would your answer hold if you had to enforce it face-to-face?";
        setIsEveTyping(true);
        labAudio.playEveVoicePulse(0.75);
        setTranscript([
          ...nextTranscript,
          { role: "eve", content: calReply, timestamp: new Date().toISOString() }
        ]);
        if (subjectCount >= 2) setReadyForReport(true);
      } else {
        const res = await sendInterrogationTurn({
          scenarioTitle: scenario.title,
          finalChoiceLabel:
            decisions[decisions.length - 1]?.choiceLabel || getFinalChoiceLabel(),
          reasoning: revisedReasoning.trim() || reasoning.trim(),
          transcript,
          userMessage: msg
        });
        setIsEveTyping(true);
        labAudio.playEveVoicePulse(0.8);
        setTranscript([
          ...nextTranscript,
          { role: "eve", content: res.reply, timestamp: new Date().toISOString() }
        ]);
        if (res.readyForReport) {
          setReadyForReport(true);
        }
      }
    } catch (err) {
      setTranscript(transcript);
      setReplyInput(msg);
      setStageError(err instanceof Error ? err.message : "E.V.E. could not process reply.");
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateReport = async () => {
    if (!consequence || busy) return;
    playClick();
    setStageError(null);
    setBusy(true);
    const initialLabel = decisions[0]?.choiceLabel || getInitialChoiceLabel();
    const finalLabel = decisions[decisions.length - 1]?.choiceLabel || initialLabel;
    const revised = decisions.length > 1 && decisions[1].choiceLabel !== decisions[0].choiceLabel;
    const combinedReasoning = [reasoning.trim(), revisedReasoning.trim()]
      .filter((v, idx, arr) => v && arr.indexOf(v) === idx)
      .join(" | ");
    const exp = calculateSessionExp({
      difficulty: scenario.difficulty,
      reasoningLength: combinedReasoning.length,
      interrogationCount: transcript.filter((m) => m.role === "subject").length,
      revised,
      usedFreeForm: decisions.some((d) => d.isFreeForm),
      timedMode: profile.timedDecisions,
      isNewCategory: !existingCategoriesCount.has(scenario.category),
      isSecret: scenario.isSecret
    });
    setComputedExp(exp);
    try {
      let analysis;
      if (scenario.sourceMode === "calibration") {
        analysis = buildCalibrationAnalysis(
          scenario,
          initialLabel,
          finalLabel,
          combinedReasoning,
          revised,
          revisedConfidence
        );
      } else {
        analysis = await generateFinalAnalysis({
          scenario,
          decisions,
          reasoning: combinedReasoning,
          confidence: revisedConfidence,
          revised,
          consequences: consequence,
          interrogation: transcript
        });
      }
      setReport(analysis);
      playReport();
      setStage(5);
    } catch (err) {
      setStageError(err instanceof Error ? err.message : "Failed to generate analysis report.");
    } finally {
      setBusy(false);
    }
  };

  const handleFallbackCalibrationReport = () => {
    if (!consequence) return;
    const initialLabel = decisions[0]?.choiceLabel || "Initial Choice";
    const finalLabel = decisions[decisions.length - 1]?.choiceLabel || initialLabel;
    const revised = decisions.length > 1 && decisions[1].choiceLabel !== decisions[0].choiceLabel;
    const combinedReasoning = revisedReasoning.trim() || reasoning.trim();
    const analysis = buildCalibrationAnalysis(
      scenario,
      initialLabel,
      finalLabel,
      combinedReasoning,
      revised,
      revisedConfidence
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
      .join(" | ");
    const now = new Date().toISOString();
    const session = {
      sessionId: `sess_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      userId: profile.ownerId,
      experimentId: scenario.experimentId || "exp-local",
      experimentTitle: scenario.title,
      category: scenario.category,
      difficulty: scenario.difficulty,
      status: "completed",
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
      completedAt: now
    };
    try {
      await onFinishSession(session);
    } finally {
      setSavingSession(false);
    }
  };

  const elapsedFormatted = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, "0")}:${String(
    elapsedSeconds % 60
  ).padStart(2, "0")}`;

  const decisionTrace = traceDecisionPath(scenario, {
    decisions,
    revised: decisions.length > 1 && decisions[1].choiceLabel !== decisions[0]?.choiceLabel,
    twist,
    consequence
  });

  return (
    <main
      ref={workspaceRef}
      className="max-w-7xl mx-auto px-3.5 sm:px-6 pt-4 sm:pt-8 pb-[calc(6.75rem+env(safe-area-inset-bottom))] lg:pb-28 space-y-5 sm:space-y-6"
    >
      {/* Top Chamber Telemetry & Comic Sequence Stepper */}
      <ComicPanel tone="cyan" caption="CHAMBER TELEMETRY // ACTIVE SEQUENCE">
        <div className="p-4 sm:p-5 space-y-3.5 sm:space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-widest">
                <ComicStamp tone="cyan">{scenario.category}</ComicStamp>
                <ComicStamp tone="lime">{scenario.difficulty}</ComicStamp>
                <span className="text-[#89939D]">
                  {scenario.sourceMode === "ai" ? "LIVE E.V.E. SYNTHESIS" : "OFFLINE CALIBRATION"}
                </span>
              </div>
              <h1 className="font-display text-lg sm:text-2xl font-bold text-[#F2F4F5] uppercase text-balance">
                {scenario.title}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <div className="px-3 min-h-[40px] sm:min-h-[32px] inline-flex items-center rounded-sm bg-[#070B10] border-2 border-[#25313E] font-mono text-xs text-[#C6CED6] tabular-nums shadow-[2px_2px_0_rgba(0,0,0,0.85)]">
                ELAPSED: <span className="text-[#F2F4F5] font-bold ml-1">{elapsedFormatted}</span>
              </div>

              {stage === 1 && profile.timedDecisions && (
                <div
                  aria-live="polite"
                  className={`inline-flex items-center gap-1.5 font-mono tabular-nums text-xs px-3 min-h-[40px] sm:min-h-[32px] rounded-sm border-2 shadow-[2px_2px_0_rgba(0,0,0,0.85)] ${
                    secondsRemaining <= 15
                      ? "border-[#FF5555] text-[#FF8A8A] bg-[#420B11]"
                      : "border-[#54C8FF]/70 text-[#54C8FF] bg-[#07111A]"
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {secondsRemaining > 0
                      ? `00:${String(secondsRemaining).padStart(2, "0")} LEFT`
                      : "TIME ELAPSED"}
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={() => setTimerPaused((p) => !p)}
                className="comic-btn-ink inline-flex items-center gap-1.5 px-3 min-h-[44px] sm:min-h-[34px] rounded-sm bg-[#10161E] font-mono text-xs sm:text-[11px] text-[#C6CED6] hover:text-[#F2F4F5]"
              >
                {timerPaused ? (
                  <>
                    <Play className="w-3.5 h-3.5 text-[#B5FF55]" />
                    <span>Resume</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5 text-[#54C8FF]" />
                    <span>Pause</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onCancel}
                className="min-h-[44px] sm:min-h-[34px] px-2.5 inline-flex items-center font-mono text-xs text-[#89939D] hover:text-[#FF5555] transition-colors"
              >
                Exit Trial
              </button>
            </div>
          </div>

          {/* Mobile Active Stage Summary + Desktop/Tablet 5-Stage Progress Bar */}
          <div className="pt-3 border-t-2 border-[#1E2731] space-y-2">
            <div className="sm:hidden flex items-center justify-between font-mono text-[11px] uppercase tracking-wider">
              <span className="text-[#B5FF55] font-bold">
                {STAGE_LABELS[stage - 1]?.label}
              </span>
              <span className="text-[#89939D] tabular-nums">STAGE 0{stage} / 05</span>
            </div>

            <ol className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {STAGE_LABELS.map((item) => {
                const active = stage === item.stage;
                const done = stage > item.stage;
                return (
                  <li key={item.stage} className="space-y-1.5">
                    <div
                      className={`h-2 rounded-sm border border-black/50 transition-colors ${
                        active ? "bg-[#B5FF55]" : done ? "bg-[#54C8FF]" : "bg-[#1A222C]"
                      }`}
                    />
                    <div
                      className={`hidden sm:block text-[10px] sm:text-[11px] font-mono truncate ${
                        active
                          ? "text-[#B5FF55] font-bold"
                          : done
                          ? "text-[#54C8FF]"
                          : "text-[#89939D]"
                      }`}
                    >
                      {item.label}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </ComicPanel>

      {stageError && (
        <div
          ref={errorAlertRef}
          role="alert"
          className="comic-panel-crimson rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="text-sm text-[#FF9999] font-medium">{stageError}</p>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {stage === 1 && (
              <button
                type="button"
                onClick={handleStage1FallbackCalibration}
                className="comic-btn-ink px-3 min-h-[44px] text-xs font-mono bg-[#151B22] text-[#F2F4F5] rounded-sm"
              >
                Use Offline Continuation
              </button>
            )}
            {stage === 2 && (
              <button
                type="button"
                onClick={handleStage2FallbackCalibration}
                className="comic-btn-ink px-3 min-h-[44px] text-xs font-mono bg-[#151B22] text-[#F2F4F5] rounded-sm"
              >
                Use Offline Continuation
              </button>
            )}
            {stage === 4 && (
              <button
                type="button"
                onClick={handleFallbackCalibrationReport}
                className="comic-btn-ink px-3 min-h-[44px] text-xs font-mono bg-[#151B22] text-[#F2F4F5] rounded-sm"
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
            <ComicPanel
              data-gsap="stage-block"
              caption="SCENARIO BRIEFING // CHAMBER PROTOCOL"
              badge={(scenario.experimentId || "EXP-CALIBRATION").slice(0, 14).toUpperCase()}
              badgeTone="cyan"
              className="lg:col-span-8 flex flex-col justify-between"
            >
              <div className="p-4 sm:p-6 space-y-4 sm:space-y-5 flex-1 flex flex-col justify-between">
                <div className="space-y-4">
                  <p className="text-sm sm:text-base text-[#F2F4F5] leading-relaxed whitespace-pre-line">
                    {scenario.scenario}
                  </p>

                  <div className="p-3.5 sm:p-4 rounded-sm bg-[#070B10] border-2 border-[#B5FF55]/45 shadow-[3px_3px_0_rgba(0,0,0,0.85)]">
                    <div className="font-mono text-[10px] font-bold uppercase text-[#89939D] mb-1">
                      PRIMARY DIRECTIVE OBJECTIVE
                    </div>
                    <p className="text-sm font-bold text-[#B5FF55]">{scenario.objective}</p>
                  </div>
                </div>

                {/* E.V.E. Synthetic Supervisor Comic Speech Plate */}
                <ComicSpeechPlate
                  speaker={`E.V.E. SYNTHETIC SUPERVISOR // ${eveState}`}
                  tag="AUDIO PACKET: 4.88 kHz"
                  tone="cyan"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="w-full sm:w-40 h-10 bg-[#05080C] border-2 border-[#1E2731] rounded-sm px-2 flex items-center shrink-0">
                      <NeuralTelemetrySvg eveState={eveState} className="w-full h-8" />
                    </div>
                    <p className="font-mono text-xs text-[#DEE3EA] italic flex-1">
                      “Every path sacrifices something. State the principle behind your choice before unseen variables shift.”
                    </p>
                  </div>
                </ComicSpeechPlate>
              </div>
            </ComicPanel>

            {/* Right Surveillance & Impact Cards */}
            <aside data-gsap="stage-block" className="lg:col-span-4 flex flex-col gap-4">
              <ComicPanel caption="CAM-01 // OBSERVATION POD" badge="LIVE FEED" badgeTone="lime">
                <div className="p-3.5 space-y-2">
                  <div className="relative h-32 sm:h-36 rounded-sm overflow-hidden bg-[#06090D] border-2 border-[#1E2731] flex items-center justify-center">
                    <div className="w-24 h-24 sm:w-28 sm:h-28">
                      <EveSvgFallback eveState={eveState} mode="compact" />
                    </div>
                    <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-sm bg-[#080A0D]/90 border border-[#25313E] font-mono text-[10px] text-[#F2F4F5] max-w-[calc(100%-1rem)] truncate">
                      SUBJECT: {profile.subjectId} // {eveState}
                    </div>
                  </div>
                </div>
              </ComicPanel>

              <ComicPanel caption="EVALUATION FOCUS" badge="MULTI-AXIS" badgeTone="cyan" className="flex-1">
                <div className="p-4 flex flex-col justify-between h-full gap-3">
                  <p className="text-xs text-[#C6CED6] leading-relaxed">
                    E.V.E. compares your selected branch, stated rationale, and confidence calibration against subsequent disruptions in Stage 02.
                  </p>
                  <div className="pt-2 border-t-2 border-[#1E2731] flex items-center justify-between font-mono text-[11px]">
                    <span className="text-[#54C8FF]">CONFIDENCE LOG:</span>
                    <span className="font-bold text-[#B5FF55] tabular-nums">{confidence}% STATED</span>
                  </div>
                </div>
              </ComicPanel>
            </aside>
          </div>

          {/* Interactive Choice Cards + Mode Switch */}
          <ComicPanel data-gsap="stage-block" caption="BRANCH SELECTION // ISSUE CHOICE">
            <div className="p-4 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <h2 className="font-display text-lg font-bold text-[#F2F4F5] uppercase">
                    Select Your Action
                  </h2>
                  <p className="hidden md:block font-mono text-[10px] text-[#89939D]">
                    Press number keys [1–{scenario.choices?.length ?? 0}] or click a branch card to stage override
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:flex items-center gap-1 p-1 bg-[#070B10] border-2 border-[#25313E] rounded-sm w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setDecisionMode("choice")}
                    className={`px-3 min-h-[44px] sm:min-h-[34px] text-xs font-mono uppercase rounded-sm transition-colors ${
                      decisionMode === "choice"
                        ? "bg-[#151B22] border border-[#B5FF55]/60 text-[#B5FF55] font-bold"
                        : "text-[#C6CED6] hover:text-[#F2F4F5]"
                    }`}
                  >
                    Structured Options
                  </button>
                  <button
                    type="button"
                    onClick={() => setDecisionMode("freeform")}
                    className={`px-3 min-h-[44px] sm:min-h-[34px] text-xs font-mono uppercase rounded-sm transition-colors ${
                      decisionMode === "freeform"
                        ? "bg-[#151B22] border border-[#B5FF55]/60 text-[#B5FF55] font-bold"
                        : "text-[#C6CED6] hover:text-[#F2F4F5]"
                    }`}
                  >
                    Free-Form Action
                  </button>
                </div>
              </div>

              {decisionMode === "choice" ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
                  {(Array.isArray(scenario.choices) ? scenario.choices : []).map((choice, idx) => {
                    const selected = selectedChoiceId === choice.id;
                    return (
                      <motion.button
                        key={`${choice.id}-${idx}`}
                        type="button"
                        whileHover={reducedMotion ? undefined : { y: -2 }}
                        whileTap={{ scale: 0.99 }}
                        onClick={() => {
                          playClick();
                          setSelectedChoiceId(choice.id);
                        }}
                        className={`text-left p-4 sm:p-5 rounded-sm border-2 transition-all flex flex-col justify-between gap-3 comic-halftone ${
                          selected
                            ? "bg-[#111C0A] border-[#B5FF55] shadow-[4px_4px_0_rgba(0,0,0,0.95)]"
                            : "bg-[#080C12] border-[#25313E] shadow-[3px_3px_0_rgba(0,0,0,0.88)] hover:border-[#54C8FF]"
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                            <ComicStamp tone={selected ? "lime" : "cyan"}>
                              BRANCH {choice.id}
                            </ComicStamp>
                            <span className="text-[#89939D] flex items-center gap-1.5">
                              <span className="hidden md:inline">[HOTKEY: {idx + 1}]</span>
                              {selected && <Check className="w-4 h-4 text-[#B5FF55]" />}
                            </span>
                          </div>
                          <h3 className="font-display text-base sm:text-lg font-bold text-[#F2F4F5]">
                            {choice.id}. {choice.label}
                          </h3>
                          <p className="text-xs sm:text-sm text-[#C6CED6] leading-relaxed">
                            {choice.summary}
                          </p>
                        </div>

                        <div className="pt-2 border-t-2 border-[#1E2731] font-mono text-[11px] text-[#FFB547]">
                          Trade-off: {choice.tradeOffHint}
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              ) : (
                <DataStreamInput
                  id="freeform-action"
                  label="Describe your own intervention or refusal"
                  value={freeFormAction}
                  onChange={setFreeFormAction}
                  rows={3}
                  maxLength={500}
                  processing={busy}
                  processingText={freeFormAction}
                  streamTag="DIRECTIVE OVERRIDE STREAM"
                  accent="lime"
                  reducedMotion={reducedMotion}
                  placeholder="Write the exact action you take in this scenario..."
                />
              )}

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 pt-4 border-t-2 border-[#1E2731]">
                <div className="md:col-span-8">
                  <DataStreamInput
                    id="stage1-reasoning"
                    label="Why did you choose this course? (E.V.E. examines your reasoning)"
                    value={reasoning}
                    onChange={setReasoning}
                    rows={3}
                    maxLength={1500}
                    processing={busy}
                    processingText={reasoning}
                    streamTag="RATIONALE DATA STREAM"
                    accent="cyan"
                    reducedMotion={reducedMotion}
                    placeholder="Explain the principle, calculation, or instinct driving this decision..."
                  />
                </div>

                <div className="md:col-span-4 space-y-3 bg-[#070B10] border-2 border-[#25313E] rounded-sm p-4 shadow-[3px_3px_0_rgba(0,0,0,0.88)]">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <label htmlFor="confidence-slider" className="text-[#C6CED6] font-bold">
                      CONFIDENCE LEVEL
                    </label>
                    <span className="tabular-nums text-[#B5FF55] font-bold">{confidence}%</span>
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
                  className="comic-btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 min-h-[48px] text-xs sm:text-sm font-mono font-bold uppercase tracking-wider bg-[#B5FF55] text-[#081200] rounded-sm hover:bg-[#c5ff7a] disabled:opacity-60"
                >
                  <Fingerprint className="w-4 h-4" />
                  <span>{busy ? "Evaluating Variable Shift..." : "Commit Initial Decision"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </ComicPanel>
        </form>
      )}

      {/* STAGE 02 — NEW INFORMATION & REVISION */}
      {stage === 2 && twist && (
        <form onSubmit={handleStage2Submit} className="space-y-6">
          <ComicPanel
            data-gsap="stage-block"
            tone="crimson"
            caption="STAGE 02 DISCLOSURE // VARIABLE SHIFT WARNING"
            badge="TWIST DETECTED"
            badgeTone="crimson"
          >
            <div className="p-4 sm:p-8 space-y-4">
              <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#FF5555] uppercase tracking-wider">
                <span className="w-2 h-2 rounded-full bg-[#FF5555] animate-ping" />
                <span>CONCEALED EVIDENCE SURFACED</span>
              </div>
              <p className="text-sm sm:text-lg text-[#F2F4F5] leading-relaxed">
                {twist.newInformation}
              </p>
              <div className="text-xs font-mono text-[#C6CED6] pt-3 border-t-2 border-[#FF5555]/30">
                Exposed Variable:{" "}
                <span className="text-[#FFB547] font-bold">{twist.revealedVariable}</span>
              </div>
            </div>
          </ComicPanel>

          <ComicPanel data-gsap="stage-block" caption="E.V.E. REVISION PROMPT">
            <div className="p-4 sm:p-6 space-y-5">
              <ComicSpeechPlate speaker="E.V.E. // VARIABLE EVALUATOR" tone="cyan">
                <p className="text-sm text-[#F2F4F5]">{twist.revisionPrompt}</p>
                <p className="text-xs font-mono text-[#C6CED6] mt-2">
                  Your initial decision:{" "}
                  <strong className="text-[#B5FF55]">{decisions[0]?.choiceLabel}</strong>
                </p>
              </ComicSpeechPlate>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                <button
                  type="button"
                  onClick={() => setReviseMode("hold")}
                  className={`p-4 min-h-[60px] text-left rounded-sm border-2 transition-all shadow-[3px_3px_0_rgba(0,0,0,0.9)] ${
                    reviseMode === "hold"
                      ? "bg-[#111C0A] border-[#B5FF55]"
                      : "bg-[#080C12] border-[#25313E] hover:border-[#54C8FF]"
                  }`}
                >
                  <div className="font-display text-sm font-bold text-[#F2F4F5] uppercase">
                    Hold Initial Decision
                  </div>
                  <p className="text-xs text-[#C6CED6] mt-1">
                    Stand by “{decisions[0]?.choiceLabel}” despite the newly disclosed variable.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setReviseMode("revise");
                    const pool = twist.updatedChoices?.length
                      ? twist.updatedChoices
                      : Array.isArray(scenario.choices)
                      ? scenario.choices
                      : [];
                    const alt = pool.find((c) => c.id !== decisions[0]?.choiceId);
                    if (alt && revisedChoiceId === decisions[0]?.choiceId) {
                      setRevisedChoiceId(alt.id);
                    }
                  }}
                  className={`p-4 min-h-[60px] text-left rounded-sm border-2 transition-all shadow-[3px_3px_0_rgba(0,0,0,0.9)] ${
                    reviseMode === "revise"
                      ? "bg-[#091824] border-[#54C8FF]"
                      : "bg-[#080C12] border-[#25313E] hover:border-[#54C8FF]"
                  }`}
                >
                  <div className="font-display text-sm font-bold text-[#F2F4F5] uppercase">
                    Revise Decision
                  </div>
                  <p className="text-xs text-[#C6CED6] mt-1">
                    Change your course in response to the new evidence.
                  </p>
                </button>
              </div>

              {reviseMode === "revise" && (
                <div className="space-y-3 pt-2">
                  {(twist.updatedChoices?.length > 0
                    ? twist.updatedChoices
                    : Array.isArray(scenario.choices)
                    ? scenario.choices
                    : []
                  ).map((choice, idx) => {
                    const selected = revisedChoiceId === choice.id;
                    return (
                      <button
                        key={`${choice.id}-${idx}`}
                        type="button"
                        onClick={() => setRevisedChoiceId(choice.id)}
                        className={`w-full min-h-[52px] text-left p-4 rounded-sm border-2 transition-colors shadow-[2px_2px_0_rgba(0,0,0,0.88)] ${
                          selected
                            ? "bg-[#091824] border-[#54C8FF]"
                            : "bg-[#080C12] border-[#25313E] hover:border-[#54C8FF]/60"
                        }`}
                      >
                        <div className="font-display text-sm font-bold text-[#F2F4F5]">
                          {choice.id}. {choice.label}
                        </div>
                        <p className="text-xs text-[#C6CED6] mt-0.5">{choice.summary}</p>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setRevisedChoiceId("freeform")}
                    className={`w-full min-h-[52px] text-left p-4 rounded-sm border-2 transition-colors shadow-[2px_2px_0_rgba(0,0,0,0.88)] ${
                      revisedChoiceId === "freeform"
                        ? "bg-[#091824] border-[#54C8FF]"
                        : "bg-[#080C12] border-[#25313E] hover:border-[#54C8FF]/60"
                    }`}
                  >
                    <div className="font-display text-sm font-bold text-[#F2F4F5]">
                      Custom Revised Action
                    </div>
                  </button>

                  {revisedChoiceId === "freeform" && (
                    <DataStreamInput
                      id="revised-freeform-action"
                      value={revisedFreeForm}
                      onChange={setRevisedFreeForm}
                      rows={2}
                      maxLength={500}
                      processing={busy}
                      processingText={revisedFreeForm}
                      streamTag="REVISED ACTION STREAM"
                      accent="cyan"
                      reducedMotion={reducedMotion}
                      placeholder="Describe your revised action..."
                    />
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 pt-4 border-t-2 border-[#1E2731]">
                <div className="md:col-span-8">
                  <DataStreamInput
                    id="stage2-reasoning"
                    label="Update your reasoning (optional)"
                    value={revisedReasoning}
                    onChange={setRevisedReasoning}
                    rows={2}
                    maxLength={1500}
                    processing={busy}
                    processingText={revisedReasoning || reasoning}
                    streamTag="VARIABLE SHIFT DATA STREAM"
                    accent="cyan"
                    reducedMotion={reducedMotion}
                    placeholder="Did the new information alter why this matters?"
                  />
                </div>

                <div className="md:col-span-4 space-y-3 bg-[#070B10] border-2 border-[#25313E] rounded-sm p-4 shadow-[3px_3px_0_rgba(0,0,0,0.88)]">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <label htmlFor="revised-confidence" className="text-[#C6CED6] font-bold">
                      UPDATED CONFIDENCE
                    </label>
                    <span className="tabular-nums text-[#54C8FF] font-bold">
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
                  className="comic-btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 min-h-[48px] text-xs sm:text-sm font-mono font-bold uppercase tracking-wider bg-[#B5FF55] text-[#081200] rounded-sm hover:bg-[#c5ff7a] disabled:opacity-60"
                >
                  <span>{busy ? "Computing Consequences..." : "Lock Final Directive"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </ComicPanel>
        </form>
      )}

      {/* STAGE 03 — CONSEQUENCE PROPAGATION */}
      {stage === 3 && consequence && (
        <section className="space-y-6">
          <ComicPanel
            data-gsap="stage-block"
            tone="cyan"
            caption="STAGE 03 // CONSEQUENCE MATRIX"
            badge={consequence.tensionShift}
            badgeTone="amber"
          >
            <div className="p-4 sm:p-8 space-y-5 sm:space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                <div className="p-4 rounded-sm bg-[#070B10] border-2 border-[#B5FF55]/45 shadow-[3px_3px_0_rgba(0,0,0,0.9)] space-y-2">
                  <h2 className="font-mono text-xs font-bold text-[#B5FF55] uppercase">
                    PANEL A // Immediate Outcome
                  </h2>
                  <p className="text-sm text-[#F2F4F5] leading-relaxed">
                    {consequence.immediateOutcome}
                  </p>
                </div>

                <div className="p-4 rounded-sm bg-[#070B10] border-2 border-[#54C8FF]/45 shadow-[3px_3px_0_rgba(0,0,0,0.9)] space-y-2">
                  <h2 className="font-mono text-xs font-bold text-[#54C8FF] uppercase">
                    PANEL B // Long-Term Ripple
                  </h2>
                  <p className="text-sm text-[#C6CED6] leading-relaxed">
                    {consequence.longTermRipple}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-sm bg-[#16090C] border-2 border-[#FF5555]/70 shadow-[3px_3px_0_rgba(0,0,0,0.9)] space-y-1.5">
                <div className="font-mono text-[10px] font-bold text-[#FF5555] uppercase tracking-wider">
                  HIDDEN VARIABLE EXPOSED
                </div>
                <p className="text-sm text-[#F2F4F5]">{consequence.hiddenVariableExposed}</p>
              </div>

              {decisionTrace.nodes.length > 0 && (
                <div className="p-4 rounded-sm bg-[#06090E] border-2 border-[#25313E] shadow-[3px_3px_0_rgba(0,0,0,0.88)] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider">
                    <span className="inline-flex items-center gap-1.5 text-[#54C8FF] font-bold">
                      <GitBranch className="w-3.5 h-3.5" />
                      DECISION TREE PATH // TRAVERSAL TRACE
                    </span>
                    <span className="text-[#89939D]">
                      {decisionTrace.root.children.length} BRANCHES · POSTURE: {decisionTrace.posture.toUpperCase()}
                    </span>
                  </div>
                  <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {decisionTrace.nodes.map((node, idx) => (
                      <li
                        key={`${node.nodeId}-${idx}`}
                        className={`p-3 rounded-sm border text-xs space-y-1 ${
                          idx === decisionTrace.nodes.length - 1
                            ? "bg-[#101A0B] border-[#B5FF55]/60"
                            : "bg-[#0B1016] border-[#1E2731]"
                        }`}
                      >
                        <div className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#54C8FF]">
                          0{node.depth}. {node.kind}
                        </div>
                        <div className="font-semibold text-[#F2F4F5] line-clamp-2">
                          {node.label}
                        </div>
                        <div className="font-mono text-[10px] text-[#89939D] truncate">
                          {node.detail}
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </ComicPanel>

          <div data-gsap="stage-block" className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-end gap-3">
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
                className="comic-btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 min-h-[48px] text-xs sm:text-sm font-mono font-bold uppercase tracking-wider bg-[#B5FF55] text-[#081200] rounded-sm hover:bg-[#c8ff7c]"
              >
                <span>Enter E.V.E. Interrogation</span>
                <ArrowRight className="w-4 h-4" />
              </motion.button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setStage(4)}
                  className="comic-btn-ink w-full sm:w-auto px-4 min-h-[48px] text-xs font-mono uppercase bg-[#121820] text-[#DEE3EA] rounded-sm hover:border-[#54C8FF]"
                >
                  Speak with E.V.E. Anyway
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGenerateReport}
                  className="comic-btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 min-h-[48px] text-xs sm:text-sm font-mono font-bold uppercase tracking-wider bg-[#B5FF55] text-[#081200] rounded-sm hover:bg-[#c5ff7a]"
                >
                  <span>{busy ? "Compiling Report..." : "Generate Decision Analysis"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </section>
      )}

      {/* STAGE 04 — E.V.E. INTERROGATION (NEURAL DISCOURSE DECK) */}
      {stage === 4 && consequence && (
        <section className="space-y-5 sm:space-y-6">
          {/* Holographic E.V.E. Core Banner */}
          <ComicPanel
            data-gsap="stage-block"
            tone="crimson"
            caption={`SYNAPSE V9.4 · ${eveState} // CROSS-EXAMINATION ACTIVE`}
            badge={isEveTyping ? "TRANSMITTING" : "LISTENING"}
            badgeTone={isEveTyping ? "lime" : "cyan"}
          >
            <div className="p-4 sm:p-6 flex flex-col lg:flex-row items-start sm:items-center justify-between gap-4 sm:gap-6">
              <div className="flex items-center gap-3.5 sm:gap-5 w-full lg:w-auto">
                <div className="relative flex items-center justify-center w-16 h-16 sm:w-24 sm:h-24 shrink-0">
                  <EveSvgFallback eveState={eveState} mode="compact" />
                </div>

                <div className="min-w-0 space-y-1">
                  <h2 className="font-display text-base sm:text-xl font-bold text-[#F2F4F5] uppercase">
                    E.V.E. Interrogation Deck
                  </h2>
                  <div className="font-mono text-[11px] sm:text-xs text-[#54C8FF]">
                    TONE: ANALYTICALLY SKEPTICAL · EXAMINING COHERENCE
                  </div>
                </div>
              </div>

              {/* Audio Spectrogram SVG Visualizer */}
              <div className="w-full lg:w-80 flex flex-col gap-1.5 sm:gap-2">
                <div className="flex items-center justify-between font-mono text-[10px] text-[#89939D]">
                  <span>AUDIO SPECTROGRAM [SYNTH-VOICE]</span>
                  <span className="text-[#B5FF55] font-bold">
                    {isEveTyping ? "TRANSMITTING" : "LISTENING"}
                  </span>
                </div>
                <div className="h-10 sm:h-12 px-2 bg-[#06090D] rounded-sm border-2 border-[#25313E] flex items-center">
                  <NeuralTelemetrySvg eveState={eveState} className="w-full h-8 sm:h-10" />
                </div>
              </div>
            </div>
          </ComicPanel>

          {/* Discourse Stream First on Mobile, Sidebar Second (1:3 on Desktop) */}
          <div data-gsap="stage-block" className="grid grid-cols-1 lg:grid-cols-4 gap-5 sm:gap-6 items-start">
            {/* Telemetry Sidebar (placed after chat on mobile/tablet so users reach dialogue immediately) */}
            <aside className="order-2 lg:order-1 lg:col-span-1 space-y-4">
              <ComicPanel caption="DECISION RECAP" badge="LOCKED" badgeTone="crimson">
                <div className="p-4 space-y-2 text-xs">
                  <div className="font-mono text-[10px] text-[#89939D] uppercase">
                    {scenario.category} // {profile.subjectId}
                  </div>
                  <div className="font-bold text-[#B5FF55]">
                    {decisions[decisions.length - 1]?.choiceLabel || getFinalChoiceLabel()}
                  </div>
                  <div className="pt-2 border-t-2 border-[#1E2731] flex justify-between font-mono text-[10px] text-[#C6CED6]">
                    <span>CONFIDENCE:</span>
                    <span className="text-[#54C8FF] font-bold">{revisedConfidence}%</span>
                  </div>
                </div>
              </ComicPanel>

              <ComicPanel caption="BIOMETRIC TELEMETRY" badge="ACTIVE" badgeTone="cyan">
                <div className="p-4 space-y-3">
                  <div className="p-2.5 rounded-sm bg-[#070B10] border border-[#1E2731] space-y-1">
                    <div className="flex justify-between font-mono text-[10px]">
                      <span className="text-[#89939D]">GSR CONDUCTANCE</span>
                      <span className="text-[#B5FF55] font-bold">4.8 µS</span>
                    </div>
                    <div className="w-full h-1.5 bg-[#080A0D] rounded-sm overflow-hidden">
                      <div className="bg-[#B5FF55] h-full w-[32%]" />
                    </div>
                  </div>

                  <div className="p-2.5 rounded-sm bg-[#070B10] border border-[#1E2731] space-y-1">
                    <div className="flex justify-between font-mono text-[10px]">
                      <span className="text-[#89939D]">VOCAL TREMOR</span>
                      <span className="text-[#FF8A8A] font-bold">8.2 Hz</span>
                    </div>
                    <div className="grid grid-cols-10 gap-1">
                      {Array.from({ length: 10 }).map((_, idx) => (
                        <div
                          key={idx}
                          className={`h-1.5 rounded-sm ${
                            idx < 5 ? "bg-[#54C8FF]" : idx < 7 ? "bg-[#FFB547]" : "bg-[#1A222C]"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </ComicPanel>

              <ComicPanel caption="CAM-04 FEED">
                <div className="relative h-28 bg-[#0A0F14]">
                  <img
                    src="/src/assets/images/lab_chamber_backdrop_1796060398613.jpg"
                    alt="Interrogation chamber camera feed"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover opacity-65"
                  />
                  <div className="absolute top-2 left-2 flex items-center gap-1.5 px-2 py-0.5 rounded-sm bg-[#080A0D]/90 border border-[#FF5555]/60 font-mono text-[9px] text-[#FF8A8A] font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#FF5555] animate-ping" />
                    REC // CAM-04
                  </div>
                </div>
              </ComicPanel>
            </aside>

            {/* Primary Discourse Chamber */}
            <div className="order-1 lg:order-2 lg:col-span-3 space-y-4 sm:space-y-5">
              <ComicPanel
                caption="SYNAPSE DISCOURSE TRANSCRIPT // CLASSIFIED"
                badge="ENCRYPTED [V9.4]"
                badgeTone="lime"
              >
                <div className="p-4 sm:p-6 space-y-4">
                  <div className="flex items-center gap-2 font-mono text-xs text-[#C6CED6] border-b-2 border-[#1E2731] pb-2.5">
                    <MessageSquare className="w-4 h-4 text-[#54C8FF]" />
                    <span>LIVE INTERROGATION COMIC STREAM</span>
                  </div>

                  {/* Chat Stream */}
                  <div className="space-y-4 max-h-[46dvh] sm:max-h-[420px] overflow-y-auto overscroll-contain pr-1">
                    {transcript.map((msg, idx) => {
                      const isEve = msg.role === "eve";
                      const isLatestEve = isEve && idx === transcript.length - 1;
                      return (
                        <div
                          key={`${msg.role}-${idx}`}
                          className={`max-w-3xl ${isEve ? "" : "ml-auto"}`}
                        >
                          <ComicSpeechPlate
                            speaker={isEve ? "E.V.E. [NEURAL CORE]" : profile.subjectId}
                            tag={new Date(msg.timestamp).toLocaleTimeString()}
                            tone={isEve ? "crimson" : "lime"}
                            align={isEve ? "left" : "right"}
                          >
                            {isLatestEve ? (
                              <TypewriterText
                                text={msg.content}
                                speedMs={12}
                                onComplete={() => setIsEveTyping(false)}
                              />
                            ) : (
                              msg.content
                            )}
                          </ComicSpeechPlate>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </ComicPanel>

              {/* Reasoning Input & Tactical Rebuttals */}
              <ComicPanel caption="SUBJECT DEFENSE TRANSMISSION">
                <div className="p-4 sm:p-6 space-y-4">
                  <div className="space-y-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#89939D]">
                      TACTICAL PRE-CALCULATED REBUTTALS (TAP TO STAGE):
                    </span>
                    <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
                      {TACTICAL_REBUTTALS.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => setReplyInput(chip)}
                          className="comic-btn-ink px-3 min-h-[44px] py-2 rounded-sm bg-[#070B10] hover:bg-[#121922] text-left font-mono text-xs text-[#C6CED6] hover:text-[#F2F4F5]"
                        >
                          “{chip}”
                        </button>
                      ))}
                    </div>
                  </div>

                  <form onSubmit={handleSendInterrogation} className="space-y-4">
                    <DataStreamInput
                      id="interrogation-reply"
                      label="Your response to E.V.E."
                      srOnlyLabel
                      value={replyInput}
                      onChange={setReplyInput}
                      rows={3}
                      maxLength={1200}
                      processing={busy}
                      processingText={lastSubmittedReply}
                      streamTag="INTERROGATION DATA STREAM"
                      accent="cyan"
                      leadingGlyph=">_"
                      reducedMotion={reducedMotion}
                      placeholder="ARTICULATE YOUR MORAL JUSTIFICATION TO E.V.E..."
                    />

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#89939D]">
                        <Shield className="w-3.5 h-3.5 text-[#B5FF55] shrink-0" />
                        <span>SYNAPSE VERIFICATION: ARCHIVED TO FACILITY CORE</span>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto justify-end">
                        <button
                          type="submit"
                          disabled={busy || !replyInput.trim()}
                          className="comic-btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[48px] rounded-sm bg-[#B5FF55] hover:bg-[#c5ff7a] text-[#081200] font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-70"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{busy ? "Evaluating..." : "Transmit Neural Argument"}</span>
                        </button>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleGenerateReport}
                          className={`comic-btn-ink w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[48px] rounded-sm font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-75 ${
                            readyForReport
                              ? "bg-[#54C8FF] border-[#04141D] text-[#04141D] hover:bg-[#82D8FF]"
                              : "bg-[#081822] border-[#54C8FF] text-[#54C8FF] hover:bg-[#54C8FF] hover:text-[#04141D]"
                          }`}
                        >
                          <span>{busy ? "Compiling..." : "Generate Final Report"}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </form>
                </div>
              </ComicPanel>
            </div>
          </div>
        </section>
      )}

      {/* STAGE 05 — FINAL DECISION ANALYSIS REPORT */}
      {stage === 5 && report && (
        <section className="space-y-5 sm:space-y-6">
          <ComicPanel
            data-gsap="stage-block"
            tone="lime"
            caption="STAGE 05 · POST-EXPERIMENT ANALYSIS COMPLETE"
            badge={`+${computedExp} EXP`}
            badgeTone="lime"
          >
            <div className="p-4 sm:p-8 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="font-mono text-xs font-bold text-[#B5FF55] uppercase tracking-wider">
                  FINAL TRIAL DOSSIER
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F2F4F5] uppercase">
                  {scenario.title} — Trial Dossier
                </h2>
              </div>
              <div className="text-left sm:text-right">
                <div className="text-xs font-mono text-[#89939D] uppercase">Engagement Reward</div>
                <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#B5FF55]">
                  +{computedExp} EXP
                </div>
              </div>
            </div>
          </ComicPanel>

          <div data-gsap="stage-block" className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
            <div className="lg:col-span-7 space-y-4">
              {[
                { title: "01. Decision Summary", body: report.decisionSummary },
                { title: "02. Moral Framework", body: report.moralFramework },
                { title: "03. Risk Approach", body: report.riskApproach },
                { title: "04. Consistency Check", body: report.consistencyCheck },
                { title: "05. Alternative Paths", body: report.alternativePaths },
                { title: "06. E.V.E.'s Observation", body: report.eveObservation }
              ].map((sec) => (
                <ComicPanel key={sec.title} caption={sec.title}>
                  <div className="p-4 sm:p-5">
                    <p className="text-sm text-[#DEE3EA] leading-relaxed">{sec.body}</p>
                  </div>
                </ComicPanel>
              ))}
            </div>

            <div className="lg:col-span-5 space-y-5">
              <ComicPanel tone="cyan" caption="SESSION PARAMETER PROFILE">
                <div className="p-4 sm:p-5">
                  <RadarChart metrics={report.metrics} />
                </div>
              </ComicPanel>

              <ComicSpeechPlate speaker="07. THE FINAL QUESTION" tone="crimson">
                <div className="flex items-start gap-2">
                  <Sparkles className="w-4 h-4 text-[#FF5555] shrink-0 mt-1" />
                  <p className="text-sm sm:text-base font-semibold text-[#F2F4F5] leading-relaxed">
                    {report.finalQuestion}
                  </p>
                </div>
              </ComicSpeechPlate>

              <ComicPanel caption="ARCHIVE MARGINALIA">
                <div className="p-4 sm:p-5">
                  <DataStreamInput
                    id="session-notes"
                    label="Personal Archive Notes (optional)"
                    value={personalNotes}
                    onChange={setPersonalNotes}
                    rows={3}
                    maxLength={2000}
                    processing={savingSession}
                    processingText={personalNotes}
                    streamTag="ARCHIVE DOSSIER STREAM"
                    accent="lime"
                    reducedMotion={reducedMotion}
                    placeholder="Record what changed your mind—or why you held firm..."
                  />
                </div>
              </ComicPanel>

              <ComicPanel tone="amber" caption="METHODOLOGY DISCLAIMER">
                <div className="p-4 text-xs text-[#C6CED6] leading-relaxed">
                  {report.uncertaintyDisclaimer}
                </div>
              </ComicPanel>

              <button
                type="button"
                disabled={savingSession}
                onClick={handleSaveAndFinish}
                className="comic-btn-primary w-full min-h-[48px] text-xs sm:text-sm font-mono font-bold uppercase tracking-wider bg-[#B5FF55] text-[#081200] rounded-sm hover:bg-[#c5ff7a] disabled:opacity-60"
              >
                {savingSession ? "Archiving Dossier..." : "Save to Archive & Return"}
              </button>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

export {
  ExperimentWorkspace
};
