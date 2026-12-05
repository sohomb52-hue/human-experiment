import { useEffect, useState } from "react";
import { Cloud, LogOut, Trash2, CheckCircle2 } from "lucide-react";
import { STANDARD_CATEGORIES, validateSubjectId } from "../utils/progression.js";
import { labAudio } from "../utils/sound.js";
import { ComicIssueHeader, ComicPanel, ComicStamp } from "./ComicChrome.jsx";

function SettingsScreen({
  profile,
  userEmail,
  aiConfigured,
  onSaveProfile,
  onSignInGoogle,
  onSignOut,
  onResetLocal,
  onReplayTutorial
}) {
  const [subjectId, setSubjectId] = useState(profile.subjectId);
  const [intensity, setIntensity] = useState(profile.intensity);
  const [categories, setCategories] = useState(profile.preferredCategories);
  const [timedDecisions, setTimedDecisions] = useState(profile.timedDecisions);
  const [followUpEnabled, setFollowUpEnabled] = useState(profile.followUpEnabled);
  const [soundEnabled, setSoundEnabled] = useState(profile.soundEnabled);
  const [gravesHidden, setGravesHidden] = useState(Boolean(profile.gravesHidden));
  const [musicPrefs, setMusicPrefs] = useState(() => labAudio.getAudioPreferences());
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState(null);
  const [authError, setAuthError] = useState(null);
  const [signingIn, setSigningIn] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setSubjectId(profile.subjectId);
    setIntensity(profile.intensity);
    setCategories(profile.preferredCategories);
    setTimedDecisions(profile.timedDecisions);
    setFollowUpEnabled(profile.followUpEnabled);
    setSoundEnabled(profile.soundEnabled);
    setGravesHidden(Boolean(profile.gravesHidden));
  }, [profile]);

  useEffect(() => {
    return labAudio.subscribe(() => {
      setMusicPrefs(labAudio.getAudioPreferences());
    });
  }, []);

  const toggleCategory = (cat) => {
    setCategories((prev) => {
      if (prev.includes(cat)) {
        if (prev.length === 1) return prev;
        return prev.filter((c) => c !== cat);
      }
      return [...prev, cat];
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const check = validateSubjectId(subjectId);
    if (!check.valid) {
      setError(check.error || "Invalid Subject ID");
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
      gravesHidden,
      updatedAt: new Date().toISOString()
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  return (
    <main className="max-w-3xl mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6">
      <ComicIssueHeader
        issueTag="CALIBRATION // FACILITY PARAMETERS"
        title="Subject & Facility Settings"
        accent="cyan"
        rightSlot={
          <ComicStamp tone={aiConfigured ? "lime" : "amber"}>
            {aiConfigured === null
              ? "CHECKING ENGINE"
              : aiConfigured
              ? "GEMINI ENGINE ONLINE"
              : "OFFLINE CALIBRATION"}
          </ComicStamp>
        }
      />

      {/* Cloud Sync Account */}
      <ComicPanel tone="cyan" caption="ARCHIVE CLOUD SYNC" badge={userEmail ? "CONNECTED" : "LOCAL"} badgeTone={userEmail ? "lime" : "default"}>
        <div className="p-4 sm:p-6 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-[#F2F4F5]">
                <Cloud className="w-4 h-4 text-[#54C8FF]" />
                <span>Firebase Archive Sync</span>
              </div>
              <p className="text-xs text-[#C6CED6]">
                {userEmail
                  ? `Signed in as ${userEmail}. Profile, sessions, and notes sync securely to Firestore.`
                  : "Currently storing archive locally in this browser. Sign in with Google to sync across devices."}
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
                    setAuthError(err instanceof Error ? err.message : "Unable to sign out.");
                  }
                }}
                className="comic-btn-ink w-full sm:w-auto justify-center min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-mono uppercase bg-[#121820] text-[#DEE3EA] rounded-sm hover:border-[#FF5555] shrink-0"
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
                    const msg = err instanceof Error ? err.message : "Unable to sign in with Google.";
                    setAuthError(
                      msg.includes("popup-blocked")
                        ? "Sign-in popup was blocked by your browser. Allow popups or continue locally."
                        : msg.includes("popup-closed-by-user")
                        ? "Sign-in window closed before completing authentication."
                        : msg
                    );
                  } finally {
                    setSigningIn(false);
                  }
                }}
                className="comic-btn-ink w-full sm:w-auto justify-center min-h-[44px] px-4 py-2 text-xs font-mono font-bold uppercase bg-[#081A26] border-[#54C8FF] text-[#54C8FF] rounded-sm hover:bg-[#54C8FF] hover:text-[#04141D] disabled:opacity-60 shrink-0"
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

      {/* AI Engine State */}
      <ComicPanel caption="E.V.E. SYNTHESIS ENGINE">
        <div className="p-4 sm:p-6 space-y-1">
          <div className="text-sm font-bold text-[#F2F4F5]">Neural Narrative &amp; Evaluation Link</div>
          <p className="text-xs text-[#C6CED6]">
            {aiConfigured === null
              ? "Checking backend Gemini status..."
              : aiConfigured
              ? "Live Gemini scenario generation, consequence synthesis, and E.V.E. interrogation are active."
              : "GEMINI_API_KEY is not currently configured in server secrets. You can still run deterministic offline calibration scenarios."}
          </p>
        </div>
      </ComicPanel>

      <form onSubmit={handleSave} className="space-y-6">
        <ComicPanel caption="SUBJECT PARAMETERS & SOUNDTRACK">
          <div className="p-4 sm:p-6 space-y-5">
            <div className="space-y-2">
              <label htmlFor="settings-subject-id" className="font-mono text-xs font-bold uppercase text-[#F2F4F5]">
                Subject Identifier
              </label>
              <input
                id="settings-subject-id"
                type="text"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                maxLength={32}
                className="w-full min-h-[44px] px-4 py-2.5 comic-textbox rounded-sm font-mono text-base sm:text-sm text-[#DEE3EA] focus:outline-none focus:border-[#B5FF55]"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="settings-intensity" className="font-mono text-xs font-bold uppercase text-[#F2F4F5]">
                Experiment Intensity
              </label>
              <select
                id="settings-intensity"
                value={intensity}
                onChange={(e) => setIntensity(e.target.value)}
                className="w-full min-h-[44px] px-4 py-2.5 comic-textbox rounded-sm text-base sm:text-sm text-[#DEE3EA] focus:outline-none focus:border-[#B5FF55] [&>option]:bg-[#0f1419]"
              >
                <option value="standard">Standard</option>
                <option value="elevated">Elevated</option>
                <option value="extreme">Extreme</option>
              </select>
            </div>

            <div className="space-y-2">
              <div className="font-mono text-xs font-bold uppercase text-[#F2F4F5]">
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
                      className={`min-h-[44px] px-3 py-2 text-xs font-mono rounded-sm border-2 text-left transition-colors ${
                        active
                          ? "bg-[#0B1722] border-[#54C8FF] text-[#F2F4F5] font-semibold"
                          : "bg-[#080B10] border-[#1E2731] text-[#89939D] hover:border-[#27323F]"
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="divide-y-2 divide-[#1E2731] pt-2">
              <label className="flex items-center justify-between gap-4 min-h-[48px] py-3 cursor-pointer">
                <span className="text-sm text-[#DEE3EA]">Timed Decisions (60s Stage 01)</span>
                <input
                  type="checkbox"
                  checked={timedDecisions}
                  onChange={(e) => setTimedDecisions(e.target.checked)}
                  className="w-5 h-5 shrink-0 accent-[#B5FF55]"
                />
              </label>

              <label className="flex items-center justify-between gap-4 min-h-[48px] py-3 cursor-pointer">
                <span className="text-sm text-[#DEE3EA]">E.V.E. Follow-Up Interrogation</span>
                <input
                  type="checkbox"
                  checked={followUpEnabled}
                  onChange={(e) => setFollowUpEnabled(e.target.checked)}
                  className="w-5 h-5 shrink-0 accent-[#B5FF55]"
                />
              </label>

              <label className="flex items-center justify-between gap-4 min-h-[48px] py-3 cursor-pointer">
                <span className="text-sm text-[#DEE3EA]">Ambient Laboratory Noise</span>
                <input
                  type="checkbox"
                  checked={musicPrefs.ambientLabNoiseEnabled}
                  onChange={(e) => labAudio.setAmbientLabNoiseEnabled(e.target.checked)}
                  className="w-5 h-5 shrink-0 accent-[#54C8FF]"
                />
              </label>

              <label className="flex items-center justify-between gap-4 min-h-[48px] py-3 cursor-pointer">
                <span className="text-sm text-[#DEE3EA]">E.V.E. Voice Synth</span>
                <input
                  type="checkbox"
                  checked={musicPrefs.eveVoiceSynthEnabled}
                  onChange={(e) => labAudio.setEveVoiceSynthEnabled(e.target.checked)}
                  className="w-5 h-5 shrink-0 accent-[#FF5555]"
                />
              </label>

              <label className="flex items-center justify-between gap-4 min-h-[48px] py-3 cursor-pointer">
                <span className="text-sm text-[#DEE3EA]">Laboratory Sound Effects</span>
                <input
                  type="checkbox"
                  checked={soundEnabled}
                  onChange={(e) => setSoundEnabled(e.target.checked)}
                  className="w-5 h-5 shrink-0 accent-[#B5FF55]"
                />
              </label>

              <label className="flex items-center justify-between gap-4 min-h-[48px] py-3 cursor-pointer">
                <span className="text-sm text-[#DEE3EA]">Cinematic Background Soundtrack</span>
                <input
                  type="checkbox"
                  checked={musicPrefs.musicEnabled}
                  onChange={(e) => labAudio.setMusicEnabled(e.target.checked)}
                  className="w-5 h-5 shrink-0 accent-[#54C8FF]"
                />
              </label>

              <label className="flex items-center justify-between gap-4 min-h-[48px] py-3 cursor-pointer">
                <span className="text-sm text-[#DEE3EA]">Show Dr. Victor Graves Guide</span>
                <input
                  type="checkbox"
                  checked={!gravesHidden}
                  onChange={(e) => setGravesHidden(!e.target.checked)}
                  className="w-5 h-5 shrink-0 accent-[#FF5555]"
                />
              </label>

              {onReplayTutorial && (
                <div className="flex flex-wrap items-center justify-between py-3 gap-3">
                  <span className="text-sm text-[#DEE3EA]">Facility Guided Introduction</span>
                  <button
                    type="button"
                    onClick={() => {
                      setGravesHidden(false);
                      onReplayTutorial();
                    }}
                    className="comic-btn-ink min-h-[44px] px-3.5 py-2 text-xs font-mono uppercase bg-[#0E151E] border-[#54C8FF]/60 text-[#54C8FF] rounded-sm hover:bg-[#54C8FF] hover:text-[#04141D] shrink-0"
                  >
                    Replay Tutorial
                  </button>
                </div>
              )}

              <div className="py-3 space-y-2">
                <div className="flex items-center justify-between text-sm text-[#DEE3EA]">
                  <label htmlFor="settings-music-volume">Soundtrack Volume</label>
                  <span className="font-mono text-xs text-[#54C8FF] font-bold tabular-nums">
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
                  className="w-full h-2 accent-[#54C8FF] cursor-pointer"
                />
              </div>
            </div>
          </div>
        </ComicPanel>

        {error && <p className="text-sm text-[#FF8A8A]">{error}</p>}

        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4">
          <div className="text-xs font-mono text-[#B5FF55] flex items-center gap-1.5 min-h-[20px]">
            {savedNotice && (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Preferences saved</span>
              </>
            )}
          </div>

          <button
            type="submit"
            className="comic-btn-primary w-full sm:w-auto min-h-[48px] px-6 py-2.5 text-xs sm:text-sm font-mono font-bold uppercase tracking-wider bg-[#B5FF55] text-[#081200] rounded-sm hover:bg-[#c5ff7a]"
          >
            Save Settings
          </button>
        </div>
      </form>

      {/* Local Data Reset */}
      <ComicPanel tone="crimson" caption="DANGER ZONE // DATA PURGE">
        <div className="p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-sm font-bold text-[#F2F4F5]">Reset Local Browser State</div>
            <p className="text-xs text-[#C6CED6]">
              Clears local guest profile and cached sessions on this device.
            </p>
          </div>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="comic-btn-ink w-full sm:w-auto justify-center min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-mono uppercase bg-[#1A0D10] border-[#FF5555]/70 text-[#FF8A8A] rounded-sm hover:bg-[#5E1418] shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Reset Local Data</span>
            </button>
          ) : (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onResetLocal();
                  setConfirmReset(false);
                }}
                className="comic-btn-ink min-h-[44px] px-4 py-2 text-xs font-mono font-bold uppercase bg-[#93000a] border-[#FF5555] text-[#ffdad6] rounded-sm justify-center"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[44px] px-4 py-2 text-xs font-mono text-[#C6CED6]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </ComicPanel>
    </main>
  );
}

export {
  SettingsScreen
};
