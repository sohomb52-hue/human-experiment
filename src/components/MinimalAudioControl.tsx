import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Volume2, VolumeX } from 'lucide-react';
import { labAudio } from '../utils/sound';
import { SOUNDTRACK_TRACKS, type MusicalStage } from '../utils/soundtrackState';

interface MinimalAudioControlProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  variant?: 'landing' | 'shell';
}

export function MinimalAudioControl({
  soundEnabled,
  onToggleSound,
  variant = 'shell',
}: MinimalAudioControlProps) {
  const [prefs, setPrefs] = useState(() => labAudio.getAudioPreferences());
  const [stage, setStage] = useState<MusicalStage>(() => labAudio.getCurrentMusicalStage());
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => {
      setPrefs(labAudio.getAudioPreferences());
      setStage(labAudio.getCurrentMusicalStage());
    };
    sync();
    return labAudio.subscribe(sync);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const musicActive = prefs.musicEnabled && prefs.musicVolume > 0;
  const volumePercent = Math.round(prefs.musicVolume * 100);
  const track = SOUNDTRACK_TRACKS[stage];

  const borderClass =
    variant === 'landing'
      ? 'border-[#1E2731] bg-[#10151A]/80 rounded-lg'
      : 'border-[#54C8FF]/20 bg-[#10151A]/75 rounded';

  return (
    <div ref={containerRef} className="relative inline-flex items-center shrink-0">
      <div
        className={`inline-flex items-center border text-xs font-mono text-[#C6CED6] overflow-hidden ${borderClass}`}
      >
        <button
          type="button"
          onClick={() => labAudio.setMusicEnabled(!prefs.musicEnabled)}
          aria-label={musicActive ? 'Mute background music' : 'Enable background music'}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-2 hover:text-[#F2F4F5] hover:bg-[#151B22]/65 transition-colors whitespace-nowrap"
        >
          {musicActive ? (
            <>
              <Volume2 className="w-3.5 h-3.5 text-[#B5FF55] shrink-0" />
              <span className={variant === 'shell' ? 'hidden sm:inline' : 'inline'}>
                {variant === 'landing' ? 'Music On' : 'MUSIC ON'}
              </span>
            </>
          ) : (
            <>
              <VolumeX className="w-3.5 h-3.5 text-[#89939D] shrink-0" />
              <span className={variant === 'shell' ? 'hidden sm:inline' : 'inline'}>
                {variant === 'landing' ? 'Music Off' : 'MUSIC OFF'}
              </span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label="Audio volume and settings"
          aria-expanded={open}
          className="px-1.5 py-1.5 sm:py-2 border-l border-[#1E2731] hover:text-[#F2F4F5] hover:bg-[#151B22]/65 transition-colors"
        >
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-150 ${open ? 'rotate-180 text-[#54C8FF]' : ''}`}
          />
        </button>
      </div>

      {open && (
        <div
          role="dialog"
          aria-label="Audio preferences"
          className="absolute right-0 top-full mt-2 w-60 bg-[#0B0F14]/95 backdrop-blur-md border border-[#54C8FF]/35 rounded-lg p-3.5 shadow-2xl z-50 space-y-3"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#1E2731]">
            <div className="min-w-0">
              <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#54C8FF]">
                SCORE // STAGE 0{stage}
              </div>
              <div className="font-mono text-[11px] text-[#F2F4F5] truncate">{track.title}</div>
            </div>
            <button
              type="button"
              onClick={() => labAudio.setMusicEnabled(!prefs.musicEnabled)}
              className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase border transition-colors shrink-0 ${
                prefs.musicEnabled
                  ? 'bg-[#B5FF55]/15 border-[#B5FF55]/50 text-[#B5FF55]'
                  : 'bg-[#10151A] border-[#1E2731] text-[#89939D]'
              }`}
            >
              {prefs.musicEnabled ? 'On' : 'Off'}
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between font-mono text-[10px] text-[#C6CED6]">
              <label htmlFor={`music-vol-${variant}`}>Music Volume</label>
              <span className="tabular-nums text-[#54C8FF]">{volumePercent}%</span>
            </div>
            <input
              id={`music-vol-${variant}`}
              type="range"
              min={0}
              max={100}
              step={1}
              value={volumePercent}
              onChange={(e) => labAudio.setMusicVolume(Number(e.target.value) / 100)}
              className="w-full h-1.5 accent-[#54C8FF] cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[#1E2731]">
            <span className="font-mono text-[10px] text-[#C6CED6]">Interface &amp; E.V.E. SFX</span>
            <button
              type="button"
              onClick={onToggleSound}
              className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase border transition-colors ${
                soundEnabled
                  ? 'bg-[#54C8FF]/15 border-[#54C8FF]/50 text-[#54C8FF]'
                  : 'bg-[#10151A] border-[#1E2731] text-[#89939D]'
              }`}
            >
              {soundEnabled ? 'On' : 'Off'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
