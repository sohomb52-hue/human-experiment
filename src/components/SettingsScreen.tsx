import { useEffect, useState } from 'react';
import { Cloud, LogOut, Trash2, CheckCircle2 } from 'lucide-react';
import type { Intensity, StandardCategory, SubjectProfile } from '../types/experiment';
import { STANDARD_CATEGORIES, validateSubjectId } from '../utils/progression';

interface SettingsScreenProps {
  profile: SubjectProfile;
  userEmail: string | null;
  aiConfigured: boolean | null;
  onSaveProfile: (updated: SubjectProfile) => Promise<void>;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onResetLocal: () => void;
}

export function SettingsScreen({
  profile,
  userEmail,
  aiConfigured,
  onSaveProfile,
  onSignInGoogle,
  onSignOut,
  onResetLocal,
}: SettingsScreenProps) {
  const [subjectId, setSubjectId] = useState(profile.subjectId);
  const [intensity, setIntensity] = useState<Intensity>(profile.intensity);
  const [categories, setCategories] = useState<StandardCategory[]>(profile.preferredCategories);
  const [timedDecisions, setTimedDecisions] = useState(profile.timedDecisions);
  const [followUpEnabled, setFollowUpEnabled] = useState(profile.followUpEnabled);
  const [soundEnabled, setSoundEnabled] = useState(profile.soundEnabled);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setSubjectId(profile.subjectId);
    setIntensity(profile.intensity);
    setCategories(profile.preferredCategories);
    setTimedDecisions(profile.timedDecisions);
    setFollowUpEnabled(profile.followUpEnabled);
    setSoundEnabled(profile.soundEnabled);
  }, [profile]);

  const toggleCategory = (cat: StandardCategory) => {
    setCategories((prev) => {
      if (prev.includes(cat)) {
        if (prev.length === 1) return prev;
        return prev.filter((c) => c !== cat);
      }
      return [...prev, cat];
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateSubjectId(subjectId);
    if (!check.valid) {
      setError(check.error || 'Invalid Subject ID');
      return;
    }
    setError(null);
    await onSaveProfile({
      ...profile,
      subjectId: check.normalized,
      intensity,
      preferredCategories: categories,
      timedDecisions,
      followUpEnabled,
      soundEnabled,
      updatedAt: new Date().toISOString(),
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="space-y-2">
        <p className="font-mono text-xs text-[#54C8FF]">Configuration</p>
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#F2F4F5]">
          Subject &amp; Facility Settings
        </h1>
      </div>

      {/* Cloud Sync Account */}
      <section className="bg-[#10151A] border border-[#1E2731] rounded-lg p-6 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F2F4F5]">
              <Cloud className="w-4 h-4 text-[#54C8FF]" />
              <span>Firebase Archive Sync</span>
            </div>
            <p className="text-xs text-[#89939D]">
              {userEmail
                ? `Signed in as ${userEmail}. Profile, sessions, and notes sync securely to Firestore.`
                : 'Currently storing archive locally in this browser. Sign in with Google to sync across devices.'}
            </p>
          </div>
          {userEmail ? (
            <button
              type="button"
              onClick={async () => {
                setAuthError(null);
                try {
                  await onSignOut();
                } catch (err) {
                  setAuthError(err instanceof Error ? err.message : 'Unable to sign out.');
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#151B22] border border-[#1E2731] text-[#F2F4F5] rounded-md hover:border-[#FF5555] transition-colors shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={signingIn}
              onClick={async () => {
                setSigningIn(true);
                setAuthError(null);
                try {
                  await onSignInGoogle();
                } catch (err) {
                  const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
                  setAuthError(
                    msg.includes('popup-blocked')
                      ? 'Sign-in popup was blocked by your browser. Allow popups or continue locally.'
                      : msg.includes('popup-closed-by-user')
                      ? 'Sign-in window closed before completing authentication.'
                      : msg,
                  );
                } finally {
                  setSigningIn(false);
                }
              }}
              className="px-4 py-2 text-xs font-semibold bg-[#54C8FF] text-[#080A0D] rounded-md hover:bg-[#7ad5ff] disabled:opacity-60 transition-colors shrink-0"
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

      {/* AI Engine State */}
      <section className="bg-[#10151A] border border-[#1E2731] rounded-lg p-6 space-y-1">
        <div className="text-sm font-semibold text-[#F2F4F5]">E.V.E. Synthesis Engine</div>
        <p className="text-xs text-[#89939D]">
          {aiConfigured === null
            ? 'Checking backend Gemini status...'
            : aiConfigured
            ? 'Live Gemini scenario generation, consequence synthesis, and E.V.E. interrogation are active.'
            : 'GEMINI_API_KEY is not currently configured in server secrets. You can still run deterministic offline calibration scenarios.'}
        </p>
      </section>

      <form onSubmit={handleSave} className="space-y-6">
        <section className="bg-[#10151A] border border-[#1E2731] rounded-lg p-6 space-y-5">
          <div className="space-y-2">
            <label htmlFor="settings-subject-id" className="text-sm font-semibold text-[#F2F4F5]">
              Subject Identifier
            </label>
            <input
              id="settings-subject-id"
              type="text"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              maxLength={32}
              className="w-full px-4 py-2.5 bg-[#080A0D] border border-[#1E2731] rounded-md font-mono text-sm text-[#F2F4F5] focus:outline-none focus:border-[#B5FF55]"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="settings-intensity" className="text-sm font-semibold text-[#F2F4F5]">
              Experiment Intensity
            </label>
            <select
              id="settings-intensity"
              value={intensity}
              onChange={(e) => setIntensity(e.target.value as Intensity)}
              className="w-full px-4 py-2.5 bg-[#080A0D] border border-[#1E2731] rounded-md text-sm text-[#F2F4F5] focus:outline-none focus:border-[#B5FF55]"
            >
              <option value="standard">Standard</option>
              <option value="elevated">Elevated</option>
              <option value="extreme">Extreme</option>
            </select>
          </div>

          <div className="space-y-2">
            <div className="text-sm font-semibold text-[#F2F4F5]">Preferred Divisions</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {STANDARD_CATEGORIES.map((cat) => {
                const active = categories.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleCategory(cat.id)}
                    className={`px-3 py-2 text-xs font-medium rounded-md border text-left transition-colors ${
                      active
                        ? 'bg-[#151B22] border-[#54C8FF] text-[#F2F4F5]'
                        : 'bg-[#080A0D] border-[#1E2731] text-[#89939D]'
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="divide-y divide-[#1E2731] pt-2">
            <label className="flex items-center justify-between py-3 cursor-pointer">
              <span className="text-sm text-[#F2F4F5]">Timed Decisions (60s Stage 01)</span>
              <input
                type="checkbox"
                checked={timedDecisions}
                onChange={(e) => setTimedDecisions(e.target.checked)}
                className="w-4 h-4 accent-[#B5FF55]"
              />
            </label>

            <label className="flex items-center justify-between py-3 cursor-pointer">
              <span className="text-sm text-[#F2F4F5]">E.V.E. Follow-Up Interrogation</span>
              <input
                type="checkbox"
                checked={followUpEnabled}
                onChange={(e) => setFollowUpEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#B5FF55]"
              />
            </label>

            <label className="flex items-center justify-between py-3 cursor-pointer">
              <span className="text-sm text-[#F2F4F5]">Laboratory Sound Effects</span>
              <input
                type="checkbox"
                checked={soundEnabled}
                onChange={(e) => setSoundEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#B5FF55]"
              />
            </label>
          </div>
        </section>

        {error && <p className="text-sm text-[#FF5555]">{error}</p>}

        <div className="flex items-center justify-between gap-4">
          <div className="text-xs text-[#B5FF55] flex items-center gap-1.5">
            {savedNotice && (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Preferences saved</span>
              </>
            )}
          </div>

          <button
            type="submit"
            className="px-6 py-2.5 text-sm font-semibold bg-[#B5FF55] text-[#080A0D] rounded-md hover:bg-[#c8ff80] transition-colors"
          >
            Save Settings
          </button>
        </div>
      </form>

      {/* Local Data Reset */}
      <section className="bg-[#10151A] border border-[#1E2731] rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-sm font-semibold text-[#F2F4F5]">Reset Local Browser State</div>
          <p className="text-xs text-[#89939D]">
            Clears local guest profile and cached sessions on this device.
          </p>
        </div>
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#FF5555]/50 text-[#FF5555] rounded-md hover:bg-[#FF5555]/10 transition-colors shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Reset Local Data</span>
          </button>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onResetLocal();
                setConfirmReset(false);
              }}
              className="px-3.5 py-2 text-xs font-semibold bg-[#FF5555] text-[#080A0D] rounded-md"
            >
              Confirm Reset
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-3 py-2 text-xs text-[#89939D]"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
