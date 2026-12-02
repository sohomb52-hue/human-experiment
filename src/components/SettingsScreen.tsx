import { useEffect, useState } from 'react';
import { Cloud, LogOut, Trash2, CheckCircle2 } from 'lucide-react';
import type { Intensity, StandardCategory, SubjectProfile } from '../types/experiment';
import { STANDARD_CATEGORIES, validateSubjectId } from '../utils/progression';
import { labAudio } from '../utils/sound';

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
  const [musicPrefs, setMusicPrefs] = useState(() => labAudio.getAudioPreferences());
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

  useEffect(() => {
    return labAudio.subscribe(() => {
      setMusicPrefs(labAudio.getAudioPreferences());
    });
  }, []);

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
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="space-y-1.5">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#79d1ff]">
          CALIBRATION // FACILITY PARAMETERS
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#ffffff] uppercase">
          Subject &amp; Facility Settings
        </h1>
      </div>

      {/* Cloud Sync Account */}
      <section className="glass-panel rounded-xl p-6 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#ffffff]">
              <Cloud className="w-4 h-4 text-[#79d1ff]" />
              <span>Firebase Archive Sync</span>
            </div>
            <p className="text-xs text-[#c1cab1]">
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
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-mono uppercase bg-[#171c21] border border-[#252a30] text-[#dee3ea] rounded hover:border-[#ffb4ab] transition-colors shrink-0"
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
              className="px-4 py-2 text-xs font-mono font-bold uppercase bg-[#79d1ff] text-[#001e2c] rounded hover:bg-[#a6e2ff] disabled:opacity-60 transition-colors shrink-0"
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

      {/* AI Engine State */}
      <section className="glass-panel rounded-xl p-6 space-y-1">
        <div className="text-sm font-semibold text-[#ffffff]">E.V.E. Synthesis Engine</div>
        <p className="text-xs text-[#c1cab1]">
          {aiConfigured === null
            ? 'Checking backend Gemini status...'
            : aiConfigured
            ? 'Live Gemini scenario generation, consequence synthesis, and E.V.E. interrogation are active.'
            : 'GEMINI_API_KEY is not currently configured in server secrets. You can still run deterministic offline calibration scenarios.'}
        </p>
      </section>

      <form onSubmit={handleSave} className="space-y-6">
        <section className="glass-panel rounded-xl p-6 space-y-5">
          <div className="space-y-2">
            <label htmlFor="settings-subject-id" className="font-mono text-xs font-bold uppercase text-[#ffffff]">
              Subject Identifier
            </label>
            <input
              id="settings-subject-id"
              type="text"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              maxLength={32}
              className="w-full px-4 py-2.5 glass-textbox rounded-lg font-mono text-sm text-[#dee3ea] focus:outline-none focus:border-[#aef74e]"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="settings-intensity" className="font-mono text-xs font-bold uppercase text-[#ffffff]">
              Experiment Intensity
            </label>
            <select
              id="settings-intensity"
              value={intensity}
              onChange={(e) => setIntensity(e.target.value as Intensity)}
              className="w-full px-4 py-2.5 glass-textbox rounded-lg text-sm text-[#dee3ea] focus:outline-none focus:border-[#aef74e] [&>option]:bg-[#0f1419]"
            >
              <option value="standard">Standard</option>
              <option value="elevated">Elevated</option>
              <option value="extreme">Extreme</option>
            </select>
          </div>

          <div className="space-y-2">
            <div className="font-mono text-xs font-bold uppercase text-[#ffffff]">
              Preferred Divisions
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {STANDARD_CATEGORIES.map((cat) => {
                const active = categories.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleCategory(cat.id)}
                    className={`px-3 py-2 text-xs font-mono rounded-lg border text-left transition-colors ${
                      active
                        ? 'bg-[#1b2025]/45 border-[#79d1ff] text-[#ffffff]'
                        : 'bg-[#0a0f14]/30 border-[#79d1ff]/20 text-[#8c947d]'
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="divide-y divide-[#252a30] pt-2">
            <label className="flex items-center justify-between py-3 cursor-pointer">
              <span className="text-sm text-[#dee3ea]">Timed Decisions (60s Stage 01)</span>
              <input
                type="checkbox"
                checked={timedDecisions}
                onChange={(e) => setTimedDecisions(e.target.checked)}
                className="w-4 h-4 accent-[#aef74e]"
              />
            </label>

            <label className="flex items-center justify-between py-3 cursor-pointer">
              <span className="text-sm text-[#dee3ea]">E.V.E. Follow-Up Interrogation</span>
              <input
                type="checkbox"
                checked={followUpEnabled}
                onChange={(e) => setFollowUpEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#aef74e]"
              />
            </label>

            <label className="flex items-center justify-between py-3 cursor-pointer">
              <span className="text-sm text-[#dee3ea]">Laboratory Sound Effects</span>
              <input
                type="checkbox"
                checked={soundEnabled}
                onChange={(e) => setSoundEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#aef74e]"
              />
            </label>

            <label className="flex items-center justify-between py-3 cursor-pointer">
              <span className="text-sm text-[#dee3ea]">Cinematic Background Soundtrack</span>
              <input
                type="checkbox"
                checked={musicPrefs.musicEnabled}
                onChange={(e) => labAudio.setMusicEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#54C8FF]"
              />
            </label>

            <div className="py-3 space-y-2">
              <div className="flex items-center justify-between text-sm text-[#dee3ea]">
                <label htmlFor="settings-music-volume">Soundtrack Volume</label>
                <span className="font-mono text-xs text-[#54C8FF] tabular-nums">
                  {Math.round(musicPrefs.musicVolume * 100)}%
                </span>
              </div>
              <input
                id="settings-music-volume"
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(musicPrefs.musicVolume * 100)}
                onChange={(e) => labAudio.setMusicVolume(Number(e.target.value) / 100)}
                className="w-full h-1.5 accent-[#54C8FF] cursor-pointer"
              />
            </div>
          </div>
        </section>

        {error && <p className="text-sm text-[#ffb4ab]">{error}</p>}

        <div className="flex items-center justify-between gap-4">
          <div className="text-xs text-[#aef74e] flex items-center gap-1.5">
            {savedNotice && (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Preferences saved</span>
              </>
            )}
          </div>

          <button
            type="submit"
            className="px-6 py-2.5 text-xs sm:text-sm font-mono font-bold uppercase tracking-wider bg-[#aef74e] text-[#102000] rounded hover:bg-[#c5ff7a] transition-colors"
          >
            Save Settings
          </button>
        </div>
      </form>

      {/* Local Data Reset */}
      <section className="glass-panel rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-sm font-semibold text-[#ffffff]">Reset Local Browser State</div>
          <p className="text-xs text-[#c1cab1]">
            Clears local guest profile and cached sessions on this device.
          </p>
        </div>
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-mono uppercase border border-[#ffb4ab]/50 text-[#ffb4ab] rounded hover:bg-[#93000a]/30 transition-colors shrink-0"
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
              className="px-3.5 py-2 text-xs font-mono font-bold uppercase bg-[#93000a] text-[#ffdad6] rounded"
            >
              Confirm Reset
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-3 py-2 text-xs font-mono text-[#c1cab1]"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
