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
        if (prev.length === 1) return prev; // Keep at least one division active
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
    <div className="min-h-screen bg-[#080A0D] text-[#F2F4F5] py-10 px-4 sm:px-6 lab-grain">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="text-xs font-mono text-[#89939D] hover:text-[#F2F4F5] transition-colors"
          >
            &larr; Return to Intake Gate
          </button>
          <span className="font-mono text-xs text-[#54C8FF]">Subject Calibration</span>
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Subject Intake &amp; Parameters
          </h1>
          <p className="text-sm sm:text-base text-[#89939D] max-w-2xl">
            Configure your anonymous identifier and experimental parameters. No personal information is required.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Subject ID */}
          <section className="bg-[#10151A] border border-[#1E2731] rounded-lg p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="subject-id-input" className="text-sm font-semibold text-[#F2F4F5]">
                01. Anonymous Subject ID
              </label>
              <button
                type="button"
                onClick={() => setSubjectId(generateRandomSubjectId())}
                className="inline-flex items-center gap-1.5 text-xs font-mono text-[#54C8FF] hover:text-[#F2F4F5] transition-colors"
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
              className="w-full px-4 py-2.5 bg-[#080A0D] border border-[#1E2731] rounded-md font-mono text-sm text-[#F2F4F5] focus:outline-none focus:border-[#B5FF55]"
            />
            <p className="text-xs text-[#89939D]">
              2–32 characters using letters, numbers, hyphens, or underscores.
            </p>
          </section>

          {/* Intensity */}
          <section className="bg-[#10151A] border border-[#1E2731] rounded-lg p-6 space-y-4">
            <h2 className="text-sm font-semibold text-[#F2F4F5]">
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
                    className={`text-left p-4 rounded-md border transition-colors ${
                      selected
                        ? 'bg-[#151B22] border-[#B5FF55] text-[#F2F4F5]'
                        : 'bg-[#080A0D] border-[#1E2731] text-[#89939D] hover:border-[#2C3947] hover:text-[#F2F4F5]'
                    }`}
                  >
                    <div className="font-display text-sm font-semibold mb-1">{opt.title}</div>
                    <p className="text-xs leading-relaxed text-[#89939D]">{opt.detail}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Categories */}
          <section className="bg-[#10151A] border border-[#1E2731] rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#F2F4F5]">
                03. Active Scenario Divisions
              </h2>
              <span className="font-mono tabular-nums text-xs text-[#89939D]">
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
                    className={`text-left p-4 rounded-md border transition-colors ${
                      active
                        ? 'bg-[#151B22] border-[#54C8FF]'
                        : 'bg-[#080A0D] border-[#1E2731] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-display text-sm font-semibold text-[#F2F4F5]">
                        {cat.name}
                      </span>
                      <span className="font-mono text-[11px] text-[#89939D]">
                        {active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="text-xs text-[#89939D] leading-relaxed">{cat.tagline}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Protocol Toggles */}
          <section className="bg-[#10151A] border border-[#1E2731] rounded-lg p-6 space-y-4">
            <h2 className="text-sm font-semibold text-[#F2F4F5]">04. Protocol Modifiers</h2>
            <div className="divide-y divide-[#1E2731]">
              <label className="flex items-center justify-between gap-4 py-3 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-[#F2F4F5]">Timed Decisions</div>
                  <div className="text-xs text-[#89939D]">
                    Introduces a 60-second pressure countdown during Stage 01 decisions.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={timedDecisions}
                  onChange={(e) => setTimedDecisions(e.target.checked)}
                  className="w-4 h-4 accent-[#B5FF55]"
                />
              </label>

              <label className="flex items-center justify-between gap-4 py-3 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-[#F2F4F5]">
                    E.V.E. Follow-Up Interrogation
                  </div>
                  <div className="text-xs text-[#89939D]">
                    Allows E.V.E. to challenge your reasoning and probe contradictions after consequences appear.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={followUpEnabled}
                  onChange={(e) => setFollowUpEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#B5FF55]"
                />
              </label>
            </div>
          </section>

          {/* Optional Cloud Sync */}
          <section className="bg-[#10151A] border border-[#1E2731] rounded-lg p-6 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-medium text-[#F2F4F5]">
                  <Cloud className="w-4 h-4 text-[#54C8FF]" />
                  <span>Archive Cloud Persistence</span>
                </div>
                <p className="text-xs text-[#89939D]">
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
                  className="px-4 py-2 text-xs font-medium bg-[#151B22] border border-[#1E2731] text-[#F2F4F5] rounded-md hover:border-[#54C8FF] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  {signingIn ? 'Connecting...' : 'Sign in with Google'}
                </button>
              )}
            </div>
            {authError && (
              <p role="alert" className="text-xs text-[#FF5555]">
                {authError}
              </p>
            )}
          </section>

          {/* Mandatory Notice */}
          <section className="bg-[#10151A] border border-[#FFB547]/40 rounded-lg p-5 space-y-3">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-[#FFB547] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-sm font-semibold text-[#F2F4F5]">
                  Experimental Notice
                </div>
                <p className="text-xs text-[#89939D] leading-relaxed">
                  All scenarios, variables, and E.V.E. analyses are fictional simulations designed for reflective entertainment. They do not measure clinical traits or provide psychological or medical diagnoses.
                </p>
              </div>
            </div>
            <label className="flex items-center gap-2.5 text-xs text-[#F2F4F5] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(e) => setAcknowledged(e.target.checked)}
                className="w-4 h-4 accent-[#B5FF55]"
              />
              <span>I understand these scenarios are fictional and reflective.</span>
            </label>
          </section>

          {error && (
            <p role="alert" className="text-sm text-[#FF5555] font-medium">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-4">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold bg-[#B5FF55] text-[#080A0D] rounded-md hover:bg-[#c7ff7d] transition-colors"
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
