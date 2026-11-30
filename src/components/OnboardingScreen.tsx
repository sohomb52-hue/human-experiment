import { useState } from 'react';
import { RefreshCw, ShieldAlert, ArrowRight, Cloud } from 'lucide-react';
import type { Intensity, StandardCategory, SubjectProfile } from '../types/experiment';
import {
  STANDARD_CATEGORIES,
  generateRandomSubjectId,
  validateSubjectId,
} from '../utils/progression';

interface OnboardingScreenProps {
  profile: SubjectProfile;
  userEmail: string | null;
  onSignInGoogle: () => Promise<void>;
  onComplete: (updated: SubjectProfile) => void;
  onBack: () => void;
}

const INTENSITY_OPTIONS: { id: Intensity; title: string; detail: string }[] = [
  {
    id: 'standard',
    title: 'Standard',
    detail: 'Balanced ethical and social dilemmas with moderate ambiguity.',
  },
  {
    id: 'elevated',
    title: 'Elevated',
    detail: 'Higher scarcity, sharper hidden variables, and tighter trade-offs.',
  },
  {
    id: 'extreme',
    title: 'Extreme',
    detail: 'Critical-stakes scenarios where every path carries severe compromise.',
  },
];

export function OnboardingScreen({
  profile,
  userEmail,
  onSignInGoogle,
  onComplete,
  onBack,
}: OnboardingScreenProps) {
  const [subjectId, setSubjectId] = useState(profile.subjectId);
  const [intensity, setIntensity] = useState<Intensity>(profile.intensity);
  const [categories, setCategories] = useState<StandardCategory[]>(
    profile.preferredCategories.length > 0
      ? profile.preferredCategories
      : ['MORALITY', 'SURVIVAL', 'TRUST', 'POWER', 'IDENTITY', 'THE UNKNOWN'],
  );
  const [timedDecisions, setTimedDecisions] = useState(profile.timedDecisions);
  const [followUpEnabled, setFollowUpEnabled] = useState(profile.followUpEnabled);
  const [acknowledged, setAcknowledged] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const toggleCategory = (cat: StandardCategory) => {
    setCategories((prev) => {
      if (prev.includes(cat)) {
        if (prev.length === 1) return prev;
        return prev.filter((c) => c !== cat);
      }
      return [...prev, cat];
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateSubjectId(subjectId);
    if (!check.valid) {
      setError(check.error || 'Invalid Subject ID');
      return;
    }
    if (!acknowledged) {
      setError('Please acknowledge the fictional simulation notice before entering.');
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
      updatedAt: new Date().toISOString(),
    });
  };

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await onSignInGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete Google sign-in.';
      setAuthError(
        msg.includes('popup-blocked')
          ? 'Sign-in popup was blocked by your browser. Allow popups for this site or continue locally.'
          : msg.includes('popup-closed-by-user')
          ? 'Sign-in window closed before completing authentication.'
          : msg,
      );
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f1419] text-[#dee3ea] chamber-backdrop py-10 px-4 sm:px-6">
      <div className="relative z-10 max-w-3xl mx-auto space-y-8">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="text-xs font-mono text-[#c1cab1] hover:text-[#aef74e] transition-colors"
          >
            &larr; Return to Intake Gate
          </button>
          <span className="font-mono text-xs text-[#79d1ff] uppercase tracking-wider">
            FACILITY V-9 // SUBJECT CALIBRATION
          </span>
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#ffffff] uppercase">
            Subject Intake &amp; Parameters
          </h1>
          <p className="text-sm sm:text-base text-[#c1cab1] max-w-2xl">
            Configure your anonymous identifier and experimental parameters. No personal information is required.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Subject ID */}
          <section className="glass-panel rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="subject-id-input" className="font-mono text-xs font-bold uppercase tracking-wider text-[#ffffff]">
                01. Anonymous Subject ID
              </label>
              <button
                type="button"
                onClick={() => setSubjectId(generateRandomSubjectId())}
                className="inline-flex items-center gap-1.5 text-xs font-mono text-[#79d1ff] hover:text-[#aef74e] transition-colors"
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
              className="w-full px-4 py-2.5 glass-textbox rounded-lg font-mono text-sm text-[#dee3ea] focus:outline-none focus:border-[#aef74e]"
            />
            <p className="text-xs text-[#8c947d]">
              2–32 characters using letters, numbers, hyphens, or underscores.
            </p>
          </section>

          {/* Intensity */}
          <section className="glass-panel rounded-xl p-6 space-y-4">
            <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#ffffff]">
              02. Preferred Experiment Intensity
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {INTENSITY_OPTIONS.map((opt) => {
                const selected = intensity === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setIntensity(opt.id)}
                    className={`text-left p-4 rounded-xl border transition-all ${
                      selected
                        ? 'bg-[#1b2025]/45 border-[#aef74e] text-[#ffffff]'
                        : 'bg-[#0a0f14]/30 border-[#79d1ff]/20 text-[#c1cab1] hover:border-[#79d1ff]/50'
                    }`}
                  >
                    <div className="font-display text-sm font-bold mb-1 uppercase">{opt.title}</div>
                    <p className="text-xs leading-relaxed text-[#c1cab1]">{opt.detail}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Categories */}
          <section className="glass-panel rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#ffffff]">
                03. Active Scenario Divisions
              </h2>
              <span className="font-mono tabular-nums text-xs text-[#79d1ff]">
                {categories.length} / 6 selected
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {STANDARD_CATEGORIES.map((cat) => {
                const active = categories.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleCategory(cat.id)}
                    aria-pressed={active}
                    className={`text-left p-4 rounded-xl border transition-all ${
                      active
                        ? 'bg-[#1b2025]/45 border-[#79d1ff]'
                        : 'bg-[#0a0f14]/30 border-[#79d1ff]/20 opacity-80 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-display text-sm font-bold text-[#ffffff]">
                        {cat.name}
                      </span>
                      <span
                        className={`font-mono text-[10px] uppercase ${
                          active ? 'text-[#aef74e]' : 'text-[#8c947d]'
                        }`}
                      >
                        {active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="text-xs text-[#c1cab1] leading-relaxed">{cat.tagline}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Protocol Toggles */}
          <section className="glass-panel rounded-xl p-6 space-y-4">
            <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#ffffff]">
              04. Protocol Modifiers
            </h2>
            <div className="divide-y divide-[#252a30]">
              <label className="flex items-center justify-between gap-4 py-3 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-[#ffffff]">Timed Decisions</div>
                  <div className="text-xs text-[#c1cab1]">
                    Introduces a 60-second pressure countdown during Stage 01 decisions.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={timedDecisions}
                  onChange={(e) => setTimedDecisions(e.target.checked)}
                  className="w-4 h-4 accent-[#aef74e]"
                />
              </label>

              <label className="flex items-center justify-between gap-4 py-3 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-[#ffffff]">
                    E.V.E. Follow-Up Interrogation
                  </div>
                  <div className="text-xs text-[#c1cab1]">
                    Allows E.V.E. to challenge your reasoning and probe contradictions after consequences appear.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={followUpEnabled}
                  onChange={(e) => setFollowUpEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#aef74e]"
                />
              </label>
            </div>
          </section>

          {/* Optional Cloud Sync */}
          <section className="glass-panel rounded-xl p-6 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-medium text-[#ffffff]">
                  <Cloud className="w-4 h-4 text-[#79d1ff]" />
                  <span>Archive Cloud Persistence</span>
                </div>
                <p className="text-xs text-[#c1cab1]">
                  {userEmail
                    ? `Connected as ${userEmail}. Experiments sync automatically to your private Firestore archive.`
                    : 'Optional: Sign in with Google to persist your experiment archive across devices, or continue locally.'}
                </p>
              </div>
              {!userEmail && (
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={handleGoogleSignIn}
                  className="px-4 py-2 text-xs font-mono font-semibold uppercase bg-[#0a0f14]/35 border border-[#79d1ff]/40 text-[#79d1ff] rounded hover:bg-[#79d1ff] hover:text-[#001e2c] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  {signingIn ? 'Connecting...' : 'Sign in with Google'}
                </button>
              )}
            </div>
            {authError && (
              <p role="alert" className="text-xs text-[#ffb4ab]">
                {authError}
              </p>
            )}
          </section>

          {/* Mandatory Notice */}
          <section className="glass-panel rounded-xl border border-[#ffb547]/40 p-5 space-y-3">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-[#ffb547] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-sm font-semibold text-[#ffffff]">
                  Experimental Notice
                </div>
                <p className="text-xs text-[#c1cab1] leading-relaxed">
                  All scenarios, variables, and E.V.E. analyses are fictional simulations designed for reflective entertainment. They do not measure clinical traits or provide psychological or medical diagnoses.
                </p>
              </div>
            </div>
            <label className="flex items-center gap-2.5 text-xs text-[#ffffff] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(e) => setAcknowledged(e.target.checked)}
                className="w-4 h-4 accent-[#aef74e]"
              />
              <span>I understand these scenarios are fictional and reflective.</span>
            </label>
          </section>

          {error && (
            <p role="alert" className="text-sm text-[#ffb4ab] font-medium">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-4">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-6 py-3 text-xs sm:text-sm font-mono font-bold uppercase tracking-wider bg-[#aef74e] text-[#102000] rounded hover:bg-[#c5ff7a] transition-colors shadow-[0_0_18px_rgba(174,247,78,0.25)]"
            >
              <span>Enter Control Room</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
