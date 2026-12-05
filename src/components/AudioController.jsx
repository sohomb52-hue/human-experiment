import { useEffect, useId, useRef, useState } from "react";
import {
  AudioLines,
  ChevronDown,
  Radio,
  SlidersHorizontal,
  Volume2,
  VolumeX
} from "lucide-react";
import { labAudio } from "../utils/sound.js";
import { SOUNDTRACK_TRACKS, summarizeAudioChannels } from "../utils/soundtrackState.js";

function AudioToggleRow({
  icon: Icon,
  label,
  description,
  checked,
  onToggle,
  accentColor = "cyan",
  extraAction = null
}) {
  const activeTone =
    accentColor === "crimson"
      ? "bg-[#FF5555]/18 border-[#FF5555]/60 text-[#FF8A8A]"
      : accentColor === "lime"
        ? "bg-[#B5FF55]/16 border-[#B5FF55]/55 text-[#B5FF55]"
        : "bg-[#54C8FF]/16 border-[#54C8FF]/55 text-[#54C8FF]";

  const trackActive =
    accentColor === "crimson"
      ? "bg-[#FF5555]/35 border-[#FF5555]"
      : accentColor === "lime"
        ? "bg-[#B5FF55]/35 border-[#B5FF55]"
        : "bg-[#54C8FF]/35 border-[#54C8FF]";

  const thumbActive =
    accentColor === "crimson"
      ? "translate-x-4 bg-[#FF8A8A]"
      : accentColor === "lime"
        ? "translate-x-4 bg-[#B5FF55]"
        : "translate-x-4 bg-[#54C8FF]";

  return (
    <div className="flex items-start justify-between gap-3 py-2.5">
      <div className="min-w-0 flex items-start gap-2.5">
        <span
          aria-hidden="true"
          className={`mt-0.5 p-1.5 rounded-sm border ${
            checked ? activeTone : "bg-[#10151C] border-[#1E2731] text-[#89939D]"
          }`}
        >
          <Icon className="w-3.5 h-3.5" />
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[#F2F4F5]">{label}</span>
            {extraAction}
          </div>
          <p className="text-[11px] text-[#9BA5B0] leading-snug">{description}</p>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={onToggle}
        className="shrink-0 min-h-[44px] inline-flex items-center gap-2 px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#54C8FF] rounded-sm"
      >
        <span
          className={`font-mono text-[10px] uppercase tabular-nums ${
            checked ? "text-[#F2F4F5]" : "text-[#89939D]"
          }`}
        >
          {checked ? "On" : "Off"}
        </span>
        <span
          aria-hidden="true"
          className={`relative inline-flex w-9 h-5 rounded-sm border transition-colors ${
            checked ? trackActive : "bg-[#10151C] border-[#27323F]"
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 w-3.5 h-3.5 rounded-xs transition-transform duration-150 ${
              checked ? thumbActive : "translate-x-0 bg-[#89939D]"
            }`}
          />
        </span>
      </button>
    </div>
  );
}

function AudioController({
  soundEnabled,
  onToggleSound,
  variant = "shell"
}) {
  const [prefs, setPrefs] = useState(() => labAudio.getAudioPreferences());
  const [stage, setStage] = useState(() => labAudio.getCurrentMusicalStage());
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const sliderId = useId();

  useEffect(() => {
    const sync = () => {
      setPrefs(labAudio.getAudioPreferences());
      setStage(labAudio.getCurrentMusicalStage());
    };
    sync();
    return labAudio.subscribe(sync);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const channels = summarizeAudioChannels(prefs, soundEnabled);
  const volumePercent = Math.round(prefs.musicVolume * 100);
  const track = SOUNDTRACK_TRACKS[stage] || SOUNDTRACK_TRACKS[1];

  const shellFrameClass =
    variant === "theater"
      ? "border border-[#25313E] bg-[#05070A]/80 rounded-lg backdrop-blur-sm"
      : "border border-[#25313E] bg-[#0B1017]/90 rounded-sm shadow-[2px_2px_0_rgba(0,0,0,0.85)]";

  return (
    <div ref={containerRef} className="relative inline-flex items-center shrink-0">
      <div
        className={`inline-flex items-center text-xs font-mono text-[#D6DEE6] overflow-hidden ${shellFrameClass}`}
      >
        <button
          type="button"
          onClick={() => labAudio.setMusicEnabled(!prefs.musicEnabled)}
          aria-label={channels.musicActive ? "Mute background music" : "Enable background music"}
          className="min-h-[40px] sm:min-h-[44px] inline-flex items-center gap-1.5 px-2.5 hover:text-[#F2F4F5] hover:bg-[#151B22] transition-colors whitespace-nowrap shrink-0"
        >
          {channels.musicActive ? (
            <Volume2 className="w-3.5 h-3.5 text-[#B5FF55] shrink-0" />
          ) : (
            <VolumeX className="w-3.5 h-3.5 text-[#89939D] shrink-0" />
          )}
          <span className="hidden sm:inline">
            {channels.musicActive ? "Music On" : "Music Off"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label="Open audio controller"
          aria-expanded={open}
          className={`min-h-[40px] sm:min-h-[44px] inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 border-l border-[#25313E] transition-colors whitespace-nowrap shrink-0 ${
            open
              ? "bg-[#151E28] text-[#54C8FF]"
              : "text-[#D6DEE6] hover:text-[#F2F4F5] hover:bg-[#151B22]"
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden md:inline">Audio</span>
          <span className="tabular-nums text-[10px] text-[#9BA5B0]">
            {channels.activeCount}/4
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-150 ${
              open ? "rotate-180 text-[#54C8FF]" : ""
            }`}
          />
        </button>
      </div>

      {open && (
        <div
          role="dialog"
          aria-label="Facility Audio Controller"
          className="fixed inset-x-3 top-[calc(3.5rem+env(safe-area-inset-top))] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 w-auto sm:w-80 max-w-[calc(100vw-1.5rem)] max-h-[78dvh] overflow-y-auto overscroll-contain bg-[#0A0E14] border-2 border-[#2D3B4B] rounded-sm p-4 shadow-[0_16px_40px_rgba(0,0,0,0.9)] z-50"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#1E2731]">
            <div>
              <h2 className="text-xs font-semibold text-[#F2F4F5] tracking-tight">
                Audio Controller
              </h2>
              <p className="font-mono text-[10px] text-[#9BA5B0] tabular-nums">
                {channels.activeCount} of 4 channels active
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close audio controller"
              className="min-h-[44px] px-3 py-1.5 text-[11px] font-mono text-[#9BA5B0] hover:text-[#F2F4F5] rounded-sm hover:bg-[#151B22] transition-colors"
            >
              Close
            </button>
          </div>

          <div className="divide-y divide-[#1E2731]">
            <AudioToggleRow
              icon={Radio}
              label="Ambient Laboratory Noise"
              description="Ventilation hum and chamber acoustics"
              checked={prefs.ambientLabNoiseEnabled}
              onToggle={() =>
                labAudio.setAmbientLabNoiseEnabled(!prefs.ambientLabNoiseEnabled)
              }
              accentColor="cyan"
            />

            <AudioToggleRow
              icon={AudioLines}
              label="E.V.E. Voice Synth"
              description="Synthetic vocal cadence and signal pulses"
              checked={prefs.eveVoiceSynthEnabled}
              onToggle={() =>
                labAudio.setEveVoiceSynthEnabled(!prefs.eveVoiceSynthEnabled)
              }
              accentColor="crimson"
              extraAction={
                <button
                  type="button"
                  onClick={() => {
                    if (!prefs.eveVoiceSynthEnabled) {
                      labAudio.setEveVoiceSynthEnabled(true);
                    } else {
                      labAudio.playEveVoiceSynthPreview();
                    }
                  }}
                  aria-label="Preview E.V.E. voice synth"
                  className="font-mono text-[10px] px-1.5 py-1 text-[#54C8FF] hover:text-[#9CE0FF] underline underline-offset-2"
                >
                  Preview
                </button>
              }
            />

            <div className="py-2.5 space-y-2.5">
              <AudioToggleRow
                icon={channels.musicActive ? Volume2 : VolumeX}
                label="Background Soundtrack"
                description={`Stage 0${stage} · ${track.title}`}
                checked={prefs.musicEnabled}
                onToggle={() => labAudio.setMusicEnabled(!prefs.musicEnabled)}
                accentColor="lime"
              />

              <div className="pl-8 space-y-1">
                <div className="flex items-center justify-between font-mono text-[10px] text-[#C6CED6]">
                  <label htmlFor={sliderId}>Score Level</label>
                  <span className="tabular-nums text-[#54C8FF]">{volumePercent}%</span>
                </div>
                <input
                  id={sliderId}
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={volumePercent}
                  onChange={(e) => labAudio.setMusicVolume(Number(e.target.value) / 100)}
                  className="w-full h-1.5 accent-[#54C8FF] cursor-pointer"
                />
              </div>
            </div>

            <AudioToggleRow
              icon={Volume2}
              label="Interface Sound Effects"
              description="Terminal switches and dossier alerts"
              checked={Boolean(soundEnabled)}
              onToggle={onToggleSound}
              accentColor="cyan"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export { AudioController };
