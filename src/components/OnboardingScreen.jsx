import { useEffect, useState } from "react";
import { RefreshCw, ShieldAlert, ArrowRight, Cloud } from "lucide-react";
import { motion } from "motion/react";
import {
  STANDARD_CATEGORIES,
  generateRandomSubjectId,
  validateSubjectId
} from "../utils/progression.js";
import { ComicIssueHeader, ComicPanel, ComicSpeechPlate, ComicStamp } from "./ComicChrome.jsx";

const INTENSITY_OPTIONS = [
  {
    id: "standard",
    title: "Standard",
    detail: "Balanced ethical and social dilemmas with moderate ambiguity."
  },
  {
    id: "elevated",
    title: "Elevated",
    detail: "Higher scarcity, sharper hidden variables, and tighter trade-offs."
  },
  {
    id: "extreme",
    title: "Extreme",
    detail: "Critical-stakes scenarios where every path carries severe compromise."
  }
];

function OnboardingScreen({
  profile,
  userEmail,
  onSignInGoogle,
  onComplete,
  onBack
}) {
  const [subjectId, setSubjectId] = useState(profile.subjectId);
  const [intensity, setIntensity] = useState(profile.intensity);
  const [categories, setCategories] = useState(
    profile.preferredCategories.length > 0
      ? profile.preferredCategories
      : ["MORALITY", "SURVIVAL", "TRUST", "POWER", "IDENTITY", "THE UNKNOWN"]
  );
  const [timedDecisions, setTimedDecisions] = useState(profile.timedDecisions);
  const [followUpEnabled, setFollowUpEnabled] = useState(profile.followUpEnabled);
  const [acknowledged, setAcknowledged] = useState(true);
  const [error, setError] = useState(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState(null);

  useEffect(() => {
    setSubjectId(profile.subjectId);
    setIntensity(profile.intensity);
    setCategories(
      profile.preferredCategories.length > 0
        ? profile.preferredCategories
        : ["MORALITY", "SURVIVAL", "TRUST", "POWER", "IDENTITY", "THE UNKNOWN"]
    );
    setTimedDecisions(profile.timedDecisions);
    setFollowUpEnabled(profile.followUpEnabled);
  }, [profile.ownerId, profile.subjectId, profile.intensity, profile.preferredCategories, profile.timedDecisions, profile.followUpEnabled]);

  const toggleCategory = (cat) => {
    setCategories((prev) => {
      if (prev.includes(cat)) {
        if (prev.length === 1) return prev;
        return prev.filter((c) => c !== cat);
      }
      return [...prev, cat];
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const check = validateSubjectId(subjectId);
    if (!check.valid) {
      setError(check.error || "Invalid Subject ID");
      return;
    }
    if (!acknowledged) {
      setError("Please acknowledge the fictional simulation notice before entering.");
      return;
    }
    setError(null);
    onComplete({
      ...profile,
      subjectId: check.normalized,
      intensity,
      preferredCategories: categories,
      timedDecisions,
      followUpEnabled,
      onboarded: true,
      updatedAt: new Date().toISOString()
    });
  };

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await onSignInGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to complete Google sign-in.";
      setAuthError(
        msg.includes("popup-blocked")
          ? "Sign-in popup was blocked by your browser. Allow popups for this site or continue locally."
          : msg.includes("popup-closed-by-user")
          ? "Sign-in window closed before completing authentication."
          : msg
      );
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-transparent text-[#F2F4F5] py-6 sm:py-10 pb-[calc(5.5rem+env(safe-area-inset-bottom))] px-3.5 sm:px-6">
      <div className="relative z-10 max-w-3xl mx-auto space-y-5 sm:space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="comic-btn-ink min-h-[44px] px-3.5 py-2 rounded-sm bg-[#0D1219] text-xs font-mono text-[#C6CED6] hover:text-[#B5FF55] transition-colors inline-flex items-center"
          >
            &larr; Return to Intake Gate
          </button>
          <ComicStamp tone="cyan">FACILITY V-9 // SUBJECT CALIBRATION</ComicStamp>
        </div>

        <ComicIssueHeader
          issueTag="DOSSIER ISSUE 00 // INTAKE BRIEFING"
          title="Subject Intake & Parameters"
          subtitle="Configure your anonymous identifier and experimental parameters. No personal information is required."
          accent="lime"
        />

        <ComicSpeechPlate speaker="E.V.E. // INTAKE OBSERVER" tag="CALIBRATION RECORDING" tone="crimson">
          “Before the chamber doors lock, establish your designation and how severely I should stress-test your judgment.”
        </ComicSpeechPlate>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Subject ID */}
          <ComicPanel caption="PANEL 01 // ANONYMOUS DESIGNATION" badge="REQUIRED" badgeTone="cyan">
            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="subject-id-input"
                  className="font-mono text-xs font-bold uppercase tracking-wider text-[#F2F4F5]"
                >
                  01. Anonymous Subject ID
                </label>
                <button
                  type="button"
                  onClick={() => setSubjectId(generateRandomSubjectId())}
                  className="min-h-[44px] px-2 inline-flex items-center gap-1.5 text-xs font-mono text-[#54C8FF] hover:text-[#B5FF55] transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Generate Random ID</span>
                </button>
              </div>
              <input
                id="subject-id-input"
                type="text"
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  if (error) setError(null);
                }}
                maxLength={32}
                placeholder="e.g. SUBJ-409"
                className="w-full min-h-[44px] px-4 py-2.5 comic-textbox rounded-sm font-mono text-base sm:text-sm text-[#DEE3EA] focus:outline-none focus:border-[#B5FF55]"
              />
              <p className="text-xs text-[#89939D]">
                2–32 characters using letters, numbers, hyphens, or underscores.
              </p>
            </div>
          </ComicPanel>

          {/* Intensity */}
          <ComicPanel caption="PANEL 02 // PRESSURE THRESHOLD" badge={intensity.toUpperCase()} badgeTone="lime">
            <div className="p-5 sm:p-6 space-y-4">
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#F2F4F5]">
                02. Preferred Experiment Intensity
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {INTENSITY_OPTIONS.map((opt) => {
                  const selected = intensity === opt.id;
                  return (
                    <motion.button
                      key={opt.id}
                      type="button"
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setIntensity(opt.id)}
                      className={`text-left p-4 rounded-sm border-2 transition-all shadow-[3px_3px_0_rgba(0,0,0,0.9)] ${
                        selected
                          ? "bg-[#111C0A] border-[#B5FF55] text-[#F2F4F5]"
                          : "bg-[#090D13] border-[#25313E] text-[#C6CED6] hover:border-[#54C8FF]/60"
                      }`}
                    >
                      <div className="font-display text-sm font-bold mb-1 uppercase flex items-center justify-between">
                        <span>{opt.title}</span>
                        {selected && <span className="font-mono text-[9px] text-[#B5FF55]">ACTIVE</span>}
                      </div>
                      <p className="text-xs leading-relaxed text-[#C6CED6]">{opt.detail}</p>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </ComicPanel>

          {/* Categories */}
          <ComicPanel
            caption="PANEL 03 // DIVISION EXPOSURE"
            badge={`${categories.length} / 6 ACTIVE`}
            badgeTone="cyan"
          >
            <div className="p-5 sm:p-6 space-y-4">
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#F2F4F5]">
                03. Active Scenario Divisions
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STANDARD_CATEGORIES.map((cat) => {
                  const active = categories.includes(cat.id);
                  return (
                    <motion.button
                      key={cat.id}
                      type="button"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.99 }}
                      onClick={() => toggleCategory(cat.id)}
                      aria-pressed={active}
                      className={`text-left p-4 rounded-sm border-2 transition-all shadow-[3px_3px_0_rgba(0,0,0,0.88)] ${
                        active
                          ? "bg-[#0A151E] border-[#54C8FF]"
                          : "bg-[#080B10] border-[#1E2731] opacity-75 hover:opacity-100"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-display text-sm font-bold text-[#F2F4F5] uppercase">
                          {cat.name}
                        </span>
                        <span
                          className={`font-mono text-[10px] font-bold uppercase ${
                            active ? "text-[#B5FF55]" : "text-[#89939D]"
                          }`}
                        >
                          {active ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <p className="text-xs text-[#C6CED6] leading-relaxed">{cat.tagline}</p>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </ComicPanel>

          {/* Protocol Toggles */}
          <ComicPanel caption="PANEL 04 // PROTOCOL MODIFIERS">
            <div className="p-5 sm:p-6 space-y-4">
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#F2F4F5]">
                04. Protocol Modifiers
              </h2>
              <div className="divide-y-2 divide-[#1E2731]">
                <label className="flex items-center justify-between gap-4 min-h-[48px] py-3 cursor-pointer">
                  <div>
                    <div className="text-sm font-medium text-[#F2F4F5]">Timed Decisions</div>
                    <div className="text-xs text-[#C6CED6]">
                      Introduces a 60-second pressure countdown during Stage 01 decisions.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={timedDecisions}
                    onChange={(e) => setTimedDecisions(e.target.checked)}
                    className="w-5 h-5 shrink-0 accent-[#B5FF55]"
                  />
                </label>

                <label className="flex items-center justify-between gap-4 min-h-[48px] py-3 cursor-pointer">
                  <div>
                    <div className="text-sm font-medium text-[#F2F4F5]">
                      E.V.E. Follow-Up Interrogation
                    </div>
                    <div className="text-xs text-[#C6CED6]">
                      Allows E.V.E. to challenge your reasoning and probe contradictions after consequences appear.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={followUpEnabled}
                    onChange={(e) => setFollowUpEnabled(e.target.checked)}
                    className="w-5 h-5 shrink-0 accent-[#B5FF55]"
                  />
                </label>
              </div>
            </div>
          </ComicPanel>

          {/* Optional Cloud Sync */}
          <ComicPanel tone="cyan" caption="ARCHIVE CLOUD PERSISTENCE">
            <div className="p-5 sm:p-6 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-[#F2F4F5]">
                    <Cloud className="w-4 h-4 text-[#54C8FF]" />
                    <span>Archive Cloud Persistence</span>
                  </div>
                  <p className="text-xs text-[#C6CED6]">
                    {userEmail
                      ? `Connected as ${userEmail}. Experiments sync automatically to your private Firestore archive.`
                      : "Optional: Sign in with Google to persist your experiment archive across devices, or continue locally."}
                  </p>
                </div>
                {!userEmail && (
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={handleGoogleSignIn}
                    className="comic-btn-ink w-full sm:w-auto min-h-[44px] px-4 py-2 text-xs font-mono font-bold uppercase bg-[#0B1722] border-[#54C8FF]/70 text-[#54C8FF] rounded-sm hover:bg-[#54C8FF] hover:text-[#04141D] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 justify-center"
                  >
                    {signingIn ? "Connecting..." : "Sign in with Google"}
                  </button>
                )}
              </div>
              {authError && (
                <p role="alert" className="text-xs text-[#FF8A8A]">
                  {authError}
                </p>
              )}
            </div>
          </ComicPanel>

          {/* Mandatory Notice */}
          <ComicPanel tone="amber" caption="MANDATORY PROTOCOL NOTICE">
            <div className="p-5 space-y-3">
              <div className="flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-[#FFB547] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-[#F2F4F5]">
                    Experimental Notice
                  </div>
                  <p className="text-xs text-[#C6CED6] leading-relaxed">
                    All scenarios, variables, and E.V.E. analyses are fictional simulations designed for reflective entertainment. They do not measure clinical traits or provide psychological or medical diagnoses.
                  </p>
                </div>
              </div>
              <label className="flex items-center gap-3 min-h-[48px] text-xs text-[#F2F4F5] cursor-pointer py-1">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                  className="w-5 h-5 shrink-0 accent-[#B5FF55]"
                />
                <span>I understand these scenarios are fictional and reflective.</span>
              </label>
            </div>
          </ComicPanel>

          {error && (
            <p role="alert" className="text-sm text-[#FF8A8A] font-medium">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-4">
            <motion.button
              type="submit"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="comic-btn-primary w-full sm:w-auto justify-center min-h-[48px] inline-flex items-center gap-2 px-6 py-3 text-xs sm:text-sm font-mono font-bold uppercase tracking-wider bg-[#B5FF55] text-[#081200] rounded-sm hover:bg-[#c8ff7c]"
            >
              <span>Enter Control Room</span>
              <ArrowRight className="w-4 h-4" />
            </motion.button>
          </div>
        </form>
      </div>
    </div>
  );
}

export {
  OnboardingScreen
};
