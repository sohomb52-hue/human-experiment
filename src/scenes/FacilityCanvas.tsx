import { useEffect, useMemo, useRef } from 'react';
import { resolveCameraPose } from '../animations/cameraDirector.js';
import type { EveVisualState } from '../hooks/useEveVisualState';
import styles from '../styles/facility.module.css';
import type { AppScreen } from '../types/experiment';
import { EVE_STATE_PROFILES } from '../utils/eveState.js';
import { EveAnimeCore } from '../visualizers/EveAnimeCore';

interface FacilityCanvasProps {
  screen: AppScreen;
  stage: number;
  eveState: EveVisualState;
  reducedMotion: boolean;
  tabHidden: boolean;
}

const ANIME_MONITORS = [
  { id: 'm1', title: 'NEURAL COHERENCE', metric: '99.84%', posClass: 'left-[4%] top-[16%]', tone: 'primary' as const },
  { id: 'm2', title: 'ETHICAL DRIFT', metric: '0.04 ms', posClass: 'right-[4%] top-[16%]', tone: 'secondary' as const },
  { id: 'm3', title: 'CHAMBER PRESSURE', metric: '101.3 kPa', posClass: 'left-[2.5%] bottom-[17%]', tone: 'primary' as const },
  { id: 'm4', title: 'ARCHIVE STREAM', metric: 'ENCRYPTED', posClass: 'right-[2.5%] bottom-[17%]', tone: 'secondary' as const },
];

export default function FacilityCanvas({
  screen,
  stage,
  eveState,
  reducedMotion,
  tabHidden,
}: FacilityCanvasProps) {
  const profile = EVE_STATE_PROFILES[eveState];
  const primary = profile.primaryHex;
  const secondary = profile.secondaryHex;

  const backLayerRef = useRef<HTMLDivElement>(null);
  const floorLayerRef = useRef<HTMLDivElement>(null);
  const monitorsLayerRef = useRef<HTMLDivElement>(null);
  const coreLayerRef = useRef<HTMLDivElement>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const cameraStateRef = useRef({ x: 0, y: 0, zoom: 1 });

  // Track pointer coordinates for 2D anime parallax camera shifts
  useEffect(() => {
    if (typeof window === 'undefined' || reducedMotion) return;
    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current.x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      pointerRef.current.y = -(e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, [reducedMotion]);

  // Deterministic particle seeds for the 2D anime atmospheric canvas
  const motes = useMemo(
    () =>
      Array.from({ length: 42 }, (_, i) => ({
        x: ((i * 73) % 100) / 100,
        y: ((i * 41) % 100) / 100,
        size: 2.2 + (i % 4) * 1.4,
        speed: 0.015 + (i % 5) * 0.008,
        drift: ((i % 7) - 3) * 0.004,
        phase: i * 0.7,
        isSpark: i % 3 === 0,
      })),
    [],
  );

  // Unified 2D Anime Multi-Plane Camera Parallax + Atmospheric Canvas Loop
  useEffect(() => {
    const canvas = fxCanvasRef.current;
    const ctx = canvas?.getContext('2d') ?? null;

    const syncCanvasSize = () => {
      if (!canvas || typeof window === 'undefined') return;
      canvas.width = Math.floor(window.innerWidth);
      canvas.height = Math.floor(window.innerHeight);
    };

    syncCanvasSize();
    window.addEventListener('resize', syncCanvasSize, { passive: true });

    const applyLayerTransforms = (cx: number, cy: number, zoom: number, shakeX: number, shakeY: number) => {
      if (backLayerRef.current) {
        backLayerRef.current.style.transform = `translate3d(${(cx * 0.35 + shakeX * 0.5).toFixed(2)}px, ${(cy * 0.35 + shakeY * 0.5).toFixed(2)}px, 0) scale(${(1 + (zoom - 1) * 0.35).toFixed(4)})`;
      }
      if (floorLayerRef.current) {
        floorLayerRef.current.style.transform = `translate3d(${(cx * 0.65 + shakeX).toFixed(2)}px, ${(cy * 0.5 + shakeY).toFixed(2)}px, 0) scale(${(1 + (zoom - 1) * 0.6).toFixed(4)})`;
      }
      if (monitorsLayerRef.current) {
        monitorsLayerRef.current.style.transform = `translate3d(${(cx * 0.85 + shakeX * 0.8).toFixed(2)}px, ${(cy * 0.85 + shakeY * 0.8).toFixed(2)}px, 0)`;
      }
      if (coreLayerRef.current) {
        coreLayerRef.current.style.transform = `translate3d(${(cx + shakeX).toFixed(2)}px, ${(cy + shakeY).toFixed(2)}px, 0) scale(${zoom.toFixed(4)})`;
      }
    };

    if (reducedMotion || tabHidden) {
      const pose = resolveCameraPose({
        screen,
        stage,
        pointerX: 0,
        pointerY: 0,
        reducedMotion: true,
      });
      const targetZoom = 1 + (8.5 - pose.position[2]) * 0.045;
      applyLayerTransforms(-pose.position[0] * 18, (pose.position[1] - 1.35) * 14, targetZoom, 0, 0);
      if (ctx && canvas) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
      return () => window.removeEventListener('resize', syncCanvasSize);
    }

    let rafId = 0;
    const t0 = performance.now();
    let lastDraw = 0;

    const drawAnimeSpark = (
      context: CanvasRenderingContext2D,
      px: number,
      py: number,
      r: number,
      alpha: number,
      color: string,
    ) => {
      context.save();
      context.globalAlpha = alpha;
      context.fillStyle = color;
      context.beginPath();
      context.moveTo(px, py - r);
      context.lineTo(px + r * 0.28, py - r * 0.28);
      context.lineTo(px + r, py);
      context.lineTo(px + r * 0.28, py + r * 0.28);
      context.lineTo(px, py + r);
      context.lineTo(px - r * 0.28, py + r * 0.28);
      context.lineTo(px - r, py);
      context.lineTo(px - r * 0.28, py - r * 0.28);
      context.closePath();
      context.fill();
      context.restore();
    };

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (now - lastDraw < 41) return;
      lastDraw = now;

      const elapsed = (now - t0) / 1000;
      const pose = resolveCameraPose({
        screen,
        stage,
        pointerX: pointerRef.current.x,
        pointerY: pointerRef.current.y,
        reducedMotion: false,
      });

      const targetX = -pose.position[0] * 22;
      const targetY = (pose.position[1] - 1.35) * 16;
      const targetZoom = Math.max(0.92, Math.min(1.22, 1 + (8.2 - pose.position[2]) * 0.042));

      cameraStateRef.current.x += (targetX - cameraStateRef.current.x) * 0.14;
      cameraStateRef.current.y += (targetY - cameraStateRef.current.y) * 0.14;
      cameraStateRef.current.zoom += (targetZoom - cameraStateRef.current.zoom) * 0.14;

      // Stepped anime camera tremor in WARNING state
      const stepped = Math.floor(elapsed * 16) / 16;
      const shakeX = eveState === 'WARNING' ? Math.sin(stepped * 47) * 4.5 : 0;
      const shakeY = eveState === 'WARNING' ? Math.cos(stepped * 39) * 3.0 : 0;

      applyLayerTransforms(
        cameraStateRef.current.x,
        cameraStateRef.current.y,
        cameraStateRef.current.zoom,
        shakeX,
        shakeY,
      );

      if (ctx && canvas) {
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        // Anime Concentration / Speed-Lines (Shuchusen) at outer perimeter during THINKING / ANALYZING / WARNING
        if (eveState === 'WARNING' || eveState === 'ANALYZING' || eveState === 'THINKING') {
          const cx = w * 0.5 + cameraStateRef.current.x;
          const cy = h * 0.44 + cameraStateRef.current.y;
          const lineCount = eveState === 'WARNING' ? 32 : 20;
          const lineAlpha = eveState === 'WARNING' ? 0.16 : 0.085;
          ctx.save();
          ctx.strokeStyle = eveState === 'WARNING' ? '#FF5555' : primary;
          ctx.lineWidth = 1.4;
          for (let i = 0; i < lineCount; i += 1) {
            const angle = (i / lineCount) * Math.PI * 2 + Math.sin(stepped * 6 + i) * 0.03;
            const innerDist = Math.min(w, h) * (0.34 + ((i * 19 + Math.floor(elapsed * 12)) % 10) * 0.015);
            const outerDist = Math.max(w, h) * 0.72;
            ctx.globalAlpha = lineAlpha * (0.5 + 0.5 * Math.abs(Math.sin(stepped * 8 + i)));
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(angle) * innerDist, cy + Math.sin(angle) * innerDist);
            ctx.lineTo(cx + Math.cos(angle) * outerDist, cy + Math.sin(angle) * outerDist);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Floating 2D Anime Cel Sparks & Dust Motes
        motes.forEach((m, idx) => {
          const ny = ((m.y - elapsed * m.speed) % 1 + 1) % 1;
          const nx = ((m.x + Math.sin(elapsed * 0.7 + m.phase) * m.drift * 8) % 1 + 1) % 1;
          const px = nx * w;
          const py = ny * h;
          const alpha = 0.2 + 0.45 * Math.abs(Math.sin(elapsed * 1.6 + m.phase));
          if (m.isSpark) {
            drawAnimeSpark(
              ctx,
              px,
              py,
              m.size * 1.4,
              alpha,
              idx % 2 === 0 ? primary : secondary,
            );
          } else {
            ctx.save();
            ctx.globalAlpha = alpha * 0.7;
            ctx.fillStyle = primary;
            ctx.beginPath();
            ctx.arc(px, py, m.size * 0.48, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        });
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.removeEventListener('resize', syncCanvasSize);
      window.cancelAnimationFrame(rafId);
    };
  }, [eveState, motes, primary, reducedMotion, screen, secondary, stage, tabHidden]);

  const pillarPositions = ['8%', '22%', '78%', '92%'];

  return (
    <>
      <div className={styles.canvasLayer} aria-hidden="true">
        {/* Layer 1: 2D Anime Chamber Architecture (Ribs, Gantry Arch & Volumetric Light Shafts) */}
        <div
          ref={backLayerRef}
          className="absolute inset-0 will-change-transform origin-center"
        >
          {/* Cel-Shaded Atmospheric Horizon & God-Ray Light Shafts */}
          <div
            className="absolute inset-0"
            style={{
              background: `
                radial-gradient(circle at 50% 42%, ${primary}1c 0%, rgba(10,14,19,0.88) 62%, #080A0D 100%),
                linear-gradient(125deg, transparent 28%, ${primary}0d 45%, ${secondary}08 55%, transparent 72%)
              `,
            }}
          />

          {/* Structural Anime Containment Pillars with Hard Cel Edge Lights */}
          {pillarPositions.map((leftPos, idx) => (
            <div
              key={idx}
              style={{ left: leftPos }}
              className="absolute top-[8%] bottom-[22%] w-5 sm:w-8 -translate-x-1/2 bg-[#0D131A] border border-[#1E2731] flex justify-center"
            >
              <div
                className="w-[2px] h-[78%] my-auto opacity-65 transition-colors duration-300"
                style={{
                  backgroundColor: eveState === 'WARNING' ? '#FF5555' : primary,
                  boxShadow: `0 0 10px ${eveState === 'WARNING' ? '#FF5555' : primary}`,
                }}
              />
            </div>
          ))}

          {/* Overhead Cel-Shaded Containment Gantry Arch */}
          <svg
            viewBox="0 0 1440 420"
            preserveAspectRatio="none"
            className="absolute inset-x-0 top-0 w-full h-[44%] opacity-75"
          >
            <path
              d="M 140 0 Q 720 190 1300 0"
              fill="none"
              stroke="#1E2731"
              strokeWidth="16"
            />
            <path
              d="M 140 0 Q 720 190 1300 0"
              fill="none"
              stroke={primary}
              strokeOpacity="0.45"
              strokeWidth="2"
              strokeDasharray="20 10"
            />
          </svg>
        </div>

        {/* Layer 2: 2D Anime Perspective Laboratory Floor Grid & Central Containment Dais */}
        <div
          ref={floorLayerRef}
          className="absolute inset-x-[-8%] bottom-[-6%] h-[46%] will-change-transform origin-bottom"
        >
          <svg
            viewBox="0 0 1200 360"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            <defs>
              <linearGradient id="anime-floor-fade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#080A0D" stopOpacity="0.95" />
                <stop offset="35%" stopColor={primary} stopOpacity="0.28" />
                <stop offset="100%" stopColor={secondary} stopOpacity="0.52" />
              </linearGradient>
            </defs>

            {/* Perspective Radiating Floor Grid Lines */}
            {Array.from({ length: 17 }, (_, i) => {
              const xBottom = (i / 16) * 1200;
              const xTop = 600 + (xBottom - 600) * 0.24;
              return (
                <line
                  key={`v-${i}`}
                  x1={xTop}
                  y1="0"
                  x2={xBottom}
                  y2="360"
                  stroke="url(#anime-floor-fade)"
                  strokeWidth={i === 8 ? '1.8' : '1'}
                />
              );
            })}

            {/* Horizontal Perspective Depth Rings */}
            {[28, 72, 130, 200, 285].map((yPos, idx) => (
              <line
                key={`h-${idx}`}
                x1="0"
                y1={yPos}
                x2="1200"
                y2={yPos}
                stroke={eveState === 'WARNING' ? '#FF5555' : primary}
                strokeOpacity={0.14 + idx * 0.06}
                strokeWidth="1.2"
              />
            ))}

            {/* Recessed Central Anime Containment Pedestal */}
            <ellipse
              cx="600"
              cy="196"
              rx="190"
              ry="38"
              fill="#0D141C"
              stroke={eveState === 'WARNING' ? '#FF5555' : primary}
              strokeOpacity="0.65"
              strokeWidth="2.5"
            />
            <ellipse
              cx="600"
              cy="192"
              rx="138"
              ry="24"
              fill="#080C11"
              stroke={secondary}
              strokeOpacity="0.55"
              strokeWidth="1.5"
            />
          </svg>
        </div>

        {/* Layer 3: Floating 2D Cel-Shaded Holographic Telemetry Monitors */}
        <div
          ref={monitorsLayerRef}
          className="hidden md:block absolute inset-0 will-change-transform"
        >
          {ANIME_MONITORS.map((mon, idx) => {
            const color = mon.tone === 'primary' ? primary : secondary;
            return (
              <div
                key={mon.id}
                className={`absolute ${mon.posClass} w-44 rounded border bg-[#0A1016]/55 p-3 font-mono opacity-45`}
                style={{
                  borderColor: `${color}66`,
                  boxShadow: `0 0 18px ${color}18`,
                }}
              >
                <div className="flex items-center justify-between text-[9px]" style={{ color }}>
                  <span>{mon.title}</span>
                  <span>0{idx + 1}</span>
                </div>
                <div className="text-base font-bold text-[#F2F4F5] mt-1 tabular-nums">
                  {mon.metric}
                </div>
                <div className="mt-2 flex items-end gap-[2px] h-5">
                  {Array.from({ length: 14 }, (_, barIdx) => (
                    <span
                      key={barIdx}
                      className="flex-1 rounded-[1px]"
                      style={{
                        height: `${30 + ((barIdx * 37 + idx * 17) % 70)}%`,
                        backgroundColor: barIdx % 4 === 0 ? secondary : primary,
                        opacity: 0.72,
                      }}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Layer 4: Central 2D Cel-Shaded Anime E.V.E. Entity */}
        <div
          ref={coreLayerRef}
          className="absolute inset-0 flex items-center justify-center will-change-transform"
        >
          <div className="-translate-y-6 w-[min(78vw,520px)] h-[min(78vw,520px)]">
            <EveAnimeCore
              eveState={eveState}
              mode="fullscreen"
              reducedMotion={reducedMotion}
              tabHidden={tabHidden}
            />
          </div>
        </div>

        {/* Layer 5: 2D Canvas for Anime Speed-Lines & Floating Cel Diamond Sparks */}
        <canvas
          ref={fxCanvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />
      </div>

      <div className={styles.vignetteOverlay} aria-hidden="true" />
      <div className={styles.scanSweep} aria-hidden="true" />
    </>
  );
}
