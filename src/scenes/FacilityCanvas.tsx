import { useEffect, useMemo, useRef } from 'react';
import { resolveCameraPose } from '../animations/cameraDirector.js';
import type { EveVisualState } from '../hooks/useEveVisualState';
import styles from '../styles/facility.module.css';
import type { AppScreen } from '../types/experiment';
import { EVE_STATE_PROFILES } from '../utils/eveState.js';
import { EveAnimeCore } from '../visualizers/EveAnimeCore';
import { AnimeLabRoomBack, AnimeLabRoomFloor } from './AnimeLabRoomSvg';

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

    let lastAppliedKey = '';
    const applyLayerTransforms = (cx: number, cy: number, zoom: number, shakeX: number, shakeY: number) => {
      const key = `${cx.toFixed(1)}|${cy.toFixed(1)}|${zoom.toFixed(3)}|${shakeX.toFixed(1)}|${shakeY.toFixed(1)}`;
      if (key === lastAppliedKey) return;
      lastAppliedKey = key;

      if (backLayerRef.current) {
        backLayerRef.current.style.transform = `translate3d(${(cx * 0.35 + shakeX * 0.5).toFixed(1)}px, ${(cy * 0.35 + shakeY * 0.5).toFixed(1)}px, 0)`;
      }
      if (floorLayerRef.current) {
        floorLayerRef.current.style.transform = `translate3d(${(cx * 0.65 + shakeX).toFixed(1)}px, ${(cy * 0.45 + shakeY).toFixed(1)}px, 0)`;
      }
      if (monitorsLayerRef.current) {
        monitorsLayerRef.current.style.transform = `translate3d(${(cx * 0.85 + shakeX * 0.8).toFixed(1)}px, ${(cy * 0.85 + shakeY * 0.8).toFixed(1)}px, 0)`;
      }
      if (coreLayerRef.current) {
        coreLayerRef.current.style.transform = `translate3d(${(cx + shakeX).toFixed(1)}px, ${(cy + shakeY).toFixed(1)}px, 0) scale(${zoom.toFixed(3)})`;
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
      if (now - lastDraw < 66) return;
      lastDraw = now;

      const elapsed = (now - t0) / 1000;
      const pose = resolveCameraPose({
        screen,
        stage,
        pointerX: pointerRef.current.x,
        pointerY: pointerRef.current.y,
        reducedMotion: false,
      });

      const targetX = -pose.position[0] * 20;
      const targetY = (pose.position[1] - 1.35) * 14;
      const targetZoom = Math.max(0.92, Math.min(1.2, 1 + (8.2 - pose.position[2]) * 0.04));

      const dx = targetX - cameraStateRef.current.x;
      const dy = targetY - cameraStateRef.current.y;
      const dz = targetZoom - cameraStateRef.current.zoom;
      cameraStateRef.current.x = Math.abs(dx) < 0.15 ? targetX : cameraStateRef.current.x + dx * 0.16;
      cameraStateRef.current.y = Math.abs(dy) < 0.15 ? targetY : cameraStateRef.current.y + dy * 0.16;
      cameraStateRef.current.zoom = Math.abs(dz) < 0.001 ? targetZoom : cameraStateRef.current.zoom + dz * 0.16;

      // Stepped anime camera tremor in WARNING state
      const stepped = Math.floor(elapsed * 12) / 12;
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
            ctx.globalAlpha = alpha * 0.7;
            ctx.fillStyle = primary;
            ctx.beginPath();
            ctx.arc(px, py, m.size * 0.48, 0, Math.PI * 2);
            ctx.fill();
          }
        });
        ctx.globalAlpha = 1;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.removeEventListener('resize', syncCanvasSize);
      window.cancelAnimationFrame(rafId);
    };
  }, [eveState, motes, primary, reducedMotion, screen, secondary, stage, tabHidden]);

  return (
    <>
      <div className={styles.canvasLayer} aria-hidden="true">
        {/* Layer 1: Detailed 2D Anime Chamber Architecture (Enclosed Room, Catwalk, Tanks, Shelves & Lamp) */}
        <div
          ref={backLayerRef}
          className="absolute -inset-[4%] will-change-transform origin-center opacity-85"
        >
          <AnimeLabRoomBack eveState={eveState} reducedMotion={reducedMotion} />
        </div>

        {/* Layer 2: Detailed 2D Anime Perspective Tiled Floor, Umbilical Cables, Dais & Drainage Grate */}
        <div
          ref={floorLayerRef}
          className="absolute inset-x-[-8%] bottom-[-4%] h-[43%] will-change-transform origin-bottom opacity-90"
        >
          <AnimeLabRoomFloor eveState={eveState} />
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
