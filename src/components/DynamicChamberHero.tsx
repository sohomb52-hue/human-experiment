import { Eye, ScanLine } from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';

export interface ChamberHotspot {
  id: string;
  index: string;
  title: string;
  subtitle: string;
  detail: string;
  targetX: number; // percentage 0..100
  targetY: number; // percentage 0..100
  origin: string;
  zoomScale: number;
  tone: 'cyan' | 'lime' | 'amber';
}

export const CHAMBER_HOTSPOTS: ChamberHotspot[] = [
  {
    id: 'stasis',
    index: '01',
    title: 'Cryo-Stasis Cylinders',
    subtitle: 'Suspended Variable Subjects · Sector West',
    detail:
      'Pressurized teal containment vessels holding prior trial imprints under continuous acoustic and neural drift monitoring.',
    targetX: 14,
    targetY: 50,
    origin: '16% 52%',
    zoomScale: 1.14,
    tone: 'cyan',
  },
  {
    id: 'rig',
    index: '02',
    title: 'Interrogation Rig',
    subtitle: 'Primary Calibration Seat · Center Stage',
    detail:
      'Anchored directly beneath the surgical lamp and fractured observation glass, where E.V.E. conducts live Stage 04 cross-examinations.',
    targetX: 50,
    targetY: 51,
    origin: '50% 48%',
    zoomScale: 1.16,
    tone: 'lime',
  },
  {
    id: 'catwalk',
    index: '03',
    title: 'Observation Catwalk',
    subtitle: 'Upper Mezzanine & Specimen Archive',
    detail:
      'Elevated steel overlook and reagent shelves from which hidden environmental variables are introduced mid-experiment.',
    targetX: 82,
    targetY: 36,
    origin: '82% 38%',
    zoomScale: 1.14,
    tone: 'amber',
  },
];

interface DynamicChamberHeroProps {
  imageSrc: string;
  eveState: string;
  reducedMotion: boolean;
}

export function DynamicChamberHero({
  imageSrc,
  eveState,
  reducedMotion,
}: DynamicChamberHeroProps) {
  const [activeId, setActiveId] = useState<string>('rig');
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [imgFailed, setImgFailed] = useState(false);

  const activeSpot = useMemo(
    () => CHAMBER_HOTSPOTS.find((spot) => spot.id === activeId) ?? CHAMBER_HOTSPOTS[1],
    [activeId],
  );

  // Deterministic bubble & mote layouts so SSR/hydration and motion frames stay consistent
  const tankBubbles = useMemo(
    () => [
      { id: 'b1', left: '7.5%', bottom: '18%', size: 4, duration: 4.6, delay: 0.1, drift: -6 },
      { id: 'b2', left: '10.2%', bottom: '14%', size: 6, duration: 5.4, delay: 1.1, drift: 5 },
      { id: 'b3', left: '12.8%', bottom: '20%', size: 3, duration: 3.9, delay: 0.6, drift: -4 },
      { id: 'b4', left: '15.4%', bottom: '16%', size: 5, duration: 6.1, delay: 2.0, drift: 7 },
      { id: 'b5', left: '9.1%', bottom: '24%', size: 3.5, duration: 4.8, delay: 2.8, drift: 4 },
      { id: 'b6', left: '17.6%', bottom: '22%', size: 4.5, duration: 5.2, delay: 1.6, drift: -5 },
      { id: 'b7', left: '13.9%', bottom: '28%', size: 3, duration: 4.2, delay: 3.2, drift: 3 },
    ],
    [],
  );

  const beamMotes = useMemo(
    () => [
      { id: 'm1', left: '44%', top: '34%', size: 3, duration: 5.8, delay: 0.2, dx: 14, dy: 24 },
      { id: 'm2', left: '49%', top: '38%', size: 2.5, duration: 6.4, delay: 1.3, dx: -12, dy: 28 },
      { id: 'm3', left: '53%', top: '33%', size: 3.5, duration: 5.2, delay: 0.7, dx: 10, dy: 20 },
      { id: 'm4', left: '47%', top: '46%', size: 2.5, duration: 7.1, delay: 2.1, dx: -16, dy: 18 },
      { id: 'm5', left: '52%', top: '50%', size: 3, duration: 6.0, delay: 1.7, dx: 12, dy: 22 },
      { id: 'm6', left: '56%', top: '42%', size: 2, duration: 5.5, delay: 2.8, dx: -8, dy: 26 },
    ],
    [],
  );

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      x: Number((nx * 10).toFixed(2)),
      y: Number((ny * -7).toFixed(2)),
    });
  };

  const handlePointerLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  const spotColor =
    activeSpot.tone === 'lime'
      ? '#B5FF55'
      : activeSpot.tone === 'amber'
      ? '#FFB547'
      : '#54C8FF';

  return (
    <div className="space-y-4">
      {/* Main Dynamic Facility Stage */}
      <div
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="relative aspect-[16/9] w-full rounded-xl overflow-hidden border border-[#54C8FF]/28 bg-[#080A0D] shadow-[0_24px_60px_rgba(0,0,0,0.65)] group"
      >
        {/* Dynamic Ken Burns + Pointer Parallax Wrapper */}
        <motion.div
          className="relative w-full h-full will-change-transform"
          style={{ transformOrigin: activeSpot.origin }}
          animate={
            reducedMotion
              ? { scale: 1, x: 0, y: 0 }
              : {
                  scale: [1.03, activeSpot.zoomScale > 1.1 ? 1.07 : 1.05, 1.03],
                  x: tilt.x * 1.1,
                  y: tilt.y * 1.1,
                }
          }
          transition={
            reducedMotion
              ? { duration: 0 }
              : {
                  scale: { duration: 14, repeat: Infinity, ease: 'easeInOut' },
                  x: { type: 'spring', stiffness: 120, damping: 20 },
                  y: { type: 'spring', stiffness: 120, damping: 20 },
                }
          }
        >
          {!imgFailed ? (
            <img
              src={imageSrc}
              alt="Facility V-9 experimental containment chamber with glowing cyan stasis tanks, central interrogation rig under a surgical spotlight, and elevated observation catwalk"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-center select-none"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0B141A] via-[#080A0D] to-[#111920] text-center p-6">
              <Eye className="w-8 h-8 text-[#54C8FF] mb-2" />
              <div className="font-display text-lg font-semibold text-[#F2F4F5]">
                Facility V-9 Observation Feed
              </div>
              <p className="text-xs font-mono text-[#89939D] mt-1">
                Containment Chamber Sector 04 · Live Optical Viewport
              </p>
            </div>
          )}

          {/* 1. Left Stasis Cylinders: Pulsing Cyan Bioluminescence & Rising Fluid Bubbles */}
          {!reducedMotion && (
            <>
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute left-[2%] top-[20%] w-[24%] h-[62%] rounded-full bg-radial from-[#54C8FF]/25 via-[#2DD4BF]/10 to-transparent blur-xl mix-blend-screen"
                animate={{ opacity: [0.35, 0.72, 0.35], scale: [0.98, 1.04, 0.98] }}
                transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
              />

              {tankBubbles.map((bubble) => (
                <motion.span
                  key={bubble.id}
                  aria-hidden="true"
                  className="pointer-events-none absolute rounded-full bg-[#A5F3FC]/80 shadow-[0_0_8px_rgba(84,200,255,0.85)]"
                  style={{
                    left: bubble.left,
                    bottom: bubble.bottom,
                    width: bubble.size,
                    height: bubble.size,
                  }}
                  animate={{
                    y: [0, -135],
                    x: [0, bubble.drift, -bubble.drift * 0.6, 0],
                    opacity: [0, 0.9, 0.7, 0],
                    scale: [0.7, 1.15, 0.85],
                  }}
                  transition={{
                    duration: bubble.duration,
                    delay: bubble.delay,
                    repeat: Infinity,
                    ease: 'easeOut',
                  }}
                />
              ))}

              {/* 2. Overhead Surgical Spotlight Flicker Halo & Cone (~49% x, 29% y) */}
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute left-[41%] top-[20%] w-[18%] h-[22%] rounded-full bg-[#F2F4F5]/22 blur-xl mix-blend-screen"
                animate={{
                  opacity: [0.42, 0.78, 0.5, 0.85, 0.42],
                  scale: [0.96, 1.06, 0.99, 1.04, 0.96],
                }}
                transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
              />
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute left-[38%] top-[27%] w-[26%] h-[42%] opacity-35 mix-blend-screen"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(224,247,255,0.28) 0%, rgba(84,200,255,0.12) 45%, transparent 100%)',
                  clipPath: 'polygon(36% 0%, 64% 0%, 92% 100%, 8% 100%)',
                }}
                animate={{ opacity: [0.22, 0.42, 0.28, 0.46, 0.22] }}
                transition={{ duration: 6.4, repeat: Infinity, ease: 'easeInOut' }}
              />

              {/* 2D Anime 4-Point Diamond Glints inside Surgical Light Cone */}
              {beamMotes.map((mote, idx) => (
                <motion.svg
                  key={mote.id}
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="pointer-events-none absolute"
                  style={{
                    left: mote.left,
                    top: mote.top,
                    width: mote.size * 3.4,
                    height: mote.size * 3.4,
                  }}
                  animate={{
                    x: [0, mote.dx, 0],
                    y: [0, mote.dy, 0],
                    opacity: [0.15, 0.92, 0.15],
                    scale: [0.7, 1.25, 0.7],
                  }}
                  transition={{
                    duration: mote.duration,
                    delay: mote.delay,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                >
                  <path
                    d="M12 2 L14.5 9.5 L22 12 L14.5 14.5 L12 22 L9.5 14.5 L2 12 L9.5 9.5 Z"
                    fill={idx % 2 === 0 ? '#E6F7FF' : '#B5FF55'}
                  />
                </motion.svg>
              ))}

              {/* 3. Subtle Horizontal Optical Scan Line Across Chamber (compositor translateY only) */}
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-full overflow-hidden"
              >
                <motion.div
                  className="w-full h-[2px] bg-gradient-to-r from-transparent via-[#54C8FF]/50 to-transparent"
                  animate={{ y: [18, 420, 18], opacity: [0.12, 0.58, 0.12] }}
                  transition={{ duration: 9.5, repeat: Infinity, ease: 'linear' }}
                />
              </motion.div>
            </>
          )}

          {/* 4. Interactive 2D Anime Crosshair Reticle Highlighting Selected Chamber Zone */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ease-out"
            style={{
              left: `${activeSpot.targetX}%`,
              top: `${activeSpot.targetY}%`,
            }}
          >
            <div className="relative w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center">
              <motion.svg
                viewBox="0 0 80 80"
                className="w-full h-full"
                animate={
                  reducedMotion
                    ? undefined
                    : { scale: [0.92, 1.08, 0.92], rotate: [0, 90, 180, 270, 360] }
                }
                transition={{
                  scale: { duration: 2.6, repeat: Infinity, ease: 'easeInOut' },
                  rotate: { duration: 16, repeat: Infinity, ease: 'linear' },
                }}
              >
                <circle
                  cx="40"
                  cy="40"
                  r="30"
                  fill="none"
                  stroke={spotColor}
                  strokeOpacity="0.6"
                  strokeWidth="1.4"
                  strokeDasharray="10 6"
                />
                <path d="M12 22 L12 12 L22 12" fill="none" stroke={spotColor} strokeWidth="2" />
                <path d="M58 12 L68 12 L68 22" fill="none" stroke={spotColor} strokeWidth="2" />
                <path d="M12 58 L12 68 L22 68" fill="none" stroke={spotColor} strokeWidth="2" />
                <path d="M58 68 L68 68 L68 58" fill="none" stroke={spotColor} strokeWidth="2" />
              </motion.svg>
              <div
                className="absolute w-2.5 h-2.5 rotate-45 shadow-[0_0_12px_currentColor]"
                style={{ backgroundColor: spotColor, color: spotColor }}
              />
            </div>
          </div>

          {/* Clickable Invisible Coordinate Hotspots for Direct Image Exploration */}
          {CHAMBER_HOTSPOTS.map((spot) => (
            <button
              key={spot.id}
              type="button"
              onClick={() => setActiveId(spot.id)}
              aria-label={`Inspect ${spot.title}`}
              aria-pressed={activeId === spot.id}
              style={{ left: `${spot.targetX}%`, top: `${spot.targetY}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full cursor-pointer focus-visible:outline-2 focus-visible:outline-[#B5FF55] z-10"
            />
          ))}
        </motion.div>

        {/* Measured Edge Contrast Scrim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080A0D]/90 via-[#080A0D]/15 to-[#080A0D]/35"
        />

        {/* Minimal Optical Reticle Overlay Caption at Bottom */}
        <div className="absolute inset-x-0 bottom-0 p-3 sm:p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-2 sm:gap-3 pointer-events-none">
          <div className="space-y-1 max-w-lg">
            <div className="flex items-center gap-2 font-mono text-[11px] text-[#54C8FF]">
              <ScanLine className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {activeSpot.index}. {activeSpot.title}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#89939D]">{eveState}</span>
            </div>
            <p className="hidden sm:block text-xs sm:text-sm text-[#DEE3EA] leading-snug">
              {activeSpot.detail}
            </p>
          </div>
          <span className="hidden sm:inline font-mono text-[11px] text-[#89939D] shrink-0 tabular-nums">
            Sector 04 · Interactive Feed
          </span>
        </div>
      </div>

      {/* Mobile Sector Detail Caption (keeps 16:9 image unobstructed on small screens) */}
      <p className="sm:hidden text-xs text-[#C6CED6] leading-relaxed px-1">
        {activeSpot.detail}
      </p>

      {/* Clean Segmented Sector Selector Strip */}
      <div
        role="tablist"
        aria-label="Inspect containment chamber sectors"
        className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
      >
        {CHAMBER_HOTSPOTS.map((spot) => {
          const isActive = spot.id === activeSpot.id;
          return (
            <button
              key={spot.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveId(spot.id)}
              className={`text-left px-4 py-3 rounded-lg border transition-colors ${
                isActive
                  ? 'bg-[#10151A]/85 border-[#54C8FF]/65 text-[#F2F4F5]'
                  : 'bg-[#080A0D]/45 border-[#1E2731] text-[#89939D] hover:text-[#F2F4F5] hover:border-[#54C8FF]/35'
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                <span className={isActive ? 'text-[#B5FF55] font-semibold' : 'text-[#54C8FF]'}>
                  {spot.index}. {spot.title}
                </span>
              </div>
              <div className="text-xs text-[#89939D] truncate mt-0.5">{spot.subtitle}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
