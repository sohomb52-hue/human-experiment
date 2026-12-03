import { useEffect, useMemo, useRef } from "react";
import { resolveCameraPose } from "../animations/cameraDirector.js";
import styles from "../styles/facility.module.css";
import {
  computeDustPosition,
  createDustField,
  createFilmGrainCanvas,
  resolveAtmosphereProfile
} from "../utils/grittyAtmosphere.js";
import { EveOpticalCore } from "../visualizers/EveOpticalCore.jsx";
import { GrittyChamberBackdrop } from "./GrittyChamberBackdrop.jsx";

/**
 * Gritty Facility V-9 background atmosphere engine in pure React + JavaScript.
 * Renders architectural concrete surveillance room, recessed optical aperture behind glass,
 * procedural 35mm film grain, airborne dust motes, and subtle CCTV interference tears.
 */
function FacilityCanvas({
  screen = "landing",
  stage = 1,
  eveState = "IDLE",
  reducedMotion = false,
  tabHidden = false
}) {
  const atmosphere = useMemo(
    () => resolveAtmosphereProfile({ eveState, screen, stage }),
    [eveState, screen, stage]
  );

  const backdropLayerRef = useRef(null);
  const coreLayerRef = useRef(null);
  const fxCanvasRef = useRef(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const cameraStateRef = useRef({ x: 0, y: 0, zoom: 1 });

  useEffect(() => {
    if (typeof window === "undefined" || reducedMotion) return undefined;
    const onPointerMove = (e) => {
      const vw = Math.max(1, window.innerWidth || 1);
      const vh = Math.max(1, window.innerHeight || 1);
      pointerRef.current.x = (e.clientX / vw - 0.5) * 2;
      pointerRef.current.y = -(e.clientY / vh - 0.5) * 2;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, [reducedMotion]);

  const dustField = useMemo(() => createDustField(34), []);

  useEffect(() => {
    const canvas = fxCanvasRef.current;
    let ctx = null;
    try {
      ctx = canvas ? canvas.getContext("2d") : null;
    } catch {
      ctx = null;
    }

    const grainTile = createFilmGrainCanvas(128);
    let grainPattern = null;
    if (ctx && grainTile) {
      try {
        grainPattern = ctx.createPattern(grainTile, "repeat");
      } catch {
        grainPattern = null;
      }
    }

    const syncCanvasSize = () => {
      if (!canvas || typeof window === "undefined") return;
      canvas.width = Math.max(1, Math.floor(window.innerWidth || 1));
      canvas.height = Math.max(1, Math.floor(window.innerHeight || 1));
    };

    syncCanvasSize();
    if (typeof window !== "undefined") {
      window.addEventListener("resize", syncCanvasSize, { passive: true });
    }

    let lastAppliedKey = "";
    const applyLayerTransforms = (cx, cy, zoom, shakeX, shakeY) => {
      const key = `${cx.toFixed(1)}|${cy.toFixed(1)}|${zoom.toFixed(3)}|${shakeX.toFixed(1)}|${shakeY.toFixed(1)}`;
      if (key === lastAppliedKey) return;
      lastAppliedKey = key;

      if (backdropLayerRef.current) {
        backdropLayerRef.current.style.transform = `translate3d(${(cx * 0.45 + shakeX * 0.6).toFixed(1)}px, ${(cy * 0.35 + shakeY * 0.6).toFixed(1)}px, 0) scale(${(1.03 + (zoom - 1) * 0.45).toFixed(3)})`;
      }
      if (coreLayerRef.current) {
        coreLayerRef.current.style.transform = `translate3d(${(cx * 0.72 + shakeX).toFixed(1)}px, ${(cy * 0.55 + shakeY).toFixed(1)}px, 0) scale(${zoom.toFixed(3)})`;
      }
    };

    if (reducedMotion || tabHidden) {
      const pose = resolveCameraPose({
        screen,
        stage,
        pointerX: 0,
        pointerY: 0,
        reducedMotion: true
      });
      const targetZoom = 1 + (8.5 - pose.position[2]) * 0.025;
      applyLayerTransforms(-pose.position[0] * 12, (pose.position[1] - 1.35) * 10, targetZoom, 0, 0);
      if (ctx && canvas) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (grainPattern) {
          ctx.save();
          ctx.globalAlpha = atmosphere.grainAlpha;
          ctx.fillStyle = grainPattern;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.restore();
        }
      }
      return () => {
        if (typeof window !== "undefined") {
          window.removeEventListener("resize", syncCanvasSize);
        }
      };
    }

    let rafId = 0;
    const t0 = performance.now();
    let lastDraw = 0;

    const tick = (now) => {
      rafId = window.requestAnimationFrame(tick);
      if (now - lastDraw < 66) return;
      lastDraw = now;

      const elapsed = (now - t0) / 1000;
      const pose = resolveCameraPose({
        screen,
        stage,
        pointerX: pointerRef.current.x,
        pointerY: pointerRef.current.y,
        reducedMotion: false
      });

      const targetX = -pose.position[0] * 14;
      const targetY = (pose.position[1] - 1.35) * 10;
      const targetZoom = Math.max(0.96, Math.min(1.12, 1 + (8.2 - pose.position[2]) * 0.024));

      const dx = targetX - cameraStateRef.current.x;
      const dy = targetY - cameraStateRef.current.y;
      const dz = targetZoom - cameraStateRef.current.zoom;
      cameraStateRef.current.x = Math.abs(dx) < 0.12 ? targetX : cameraStateRef.current.x + dx * 0.14;
      cameraStateRef.current.y = Math.abs(dy) < 0.12 ? targetY : cameraStateRef.current.y + dy * 0.14;
      cameraStateRef.current.zoom = Math.abs(dz) < 0.001 ? targetZoom : cameraStateRef.current.zoom + dz * 0.14;

      const stepped = Math.floor(elapsed * 14) / 14;
      const shakeX = atmosphere.eveState === "WARNING" ? Math.sin(stepped * 37) * 2.4 : 0;
      const shakeY = atmosphere.eveState === "WARNING" ? Math.cos(stepped * 31) * 1.8 : 0;

      applyLayerTransforms(
        cameraStateRef.current.x,
        cameraStateRef.current.y,
        cameraStateRef.current.zoom,
        shakeX,
        shakeY
      );

      if (ctx && canvas) {
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        // 1. Subtle 35mm surveillance film grain shifted slightly each frame
        if (grainPattern) {
          ctx.save();
          ctx.globalAlpha = atmosphere.grainAlpha;
          const ox = Math.floor((elapsed * 29) % 64);
          const oy = Math.floor((elapsed * 17) % 64);
          ctx.translate(-ox, -oy);
          ctx.fillStyle = grainPattern;
          ctx.fillRect(ox, oy, w + 64, h + 64);
          ctx.restore();
        }

        // 2. Airborne concrete dust motes illuminated in shaft
        for (let i = 0; i < dustField.length; i += 1) {
          const p = dustField[i];
          const { px, py, alpha } = computeDustPosition(
            p,
            elapsed,
            w,
            h,
            atmosphere.dustSpeedMultiplier
          );
          ctx.globalAlpha = alpha;
          ctx.fillStyle = p.warmTone ? "#D8C8B4" : "#9FB4C7";
          ctx.beginPath();
          ctx.arc(px, py, p.radius, 0, Math.PI * 2);
          ctx.fill();
        }

        // 3. Occasional subtle horizontal CCTV signal tear during WARNING or THINKING
        if (atmosphere.tearIntensity > 0.15) {
          const tearCount = atmosphere.eveState === "WARNING" ? 3 : 1;
          for (let tIdx = 0; tIdx < tearCount; tIdx += 1) {
            const gate = Math.sin(stepped * (9 + tIdx * 5) + tIdx * 2.1);
            if (gate > 0.55) {
              const ty = ((stepped * (137 + tIdx * 83)) % 1) * h;
              ctx.globalAlpha = atmosphere.tearIntensity * 0.16;
              ctx.fillStyle = atmosphere.eveState === "WARNING" ? "#D93838" : atmosphere.accentHex;
              ctx.fillRect(0, ty, w, 1.5);
            }
          }
        }

        ctx.globalAlpha = 1;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("resize", syncCanvasSize);
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [atmosphere, dustField, reducedMotion, screen, stage, tabHidden]);

  return (
    <>
      <div className={styles.canvasLayer} aria-hidden="true">
        {/* Layer 1: Gritty Architectural Concrete Chamber Photograph + Surveillance Wash */}
        <div
          ref={backdropLayerRef}
          className="absolute -inset-[4%] will-change-transform origin-center"
        >
          <GrittyChamberBackdrop atmosphere={atmosphere} reducedMotion={reducedMotion} />
        </div>

        {/* Layer 2: Subtle Recessed E.V.E. Optical Lens Behind Observation Glass */}
        <div
          ref={coreLayerRef}
          className="absolute inset-0 flex items-center justify-center will-change-transform pointer-events-none"
          style={{ opacity: atmosphere.coreOpacity }}
        >
          <div className="-translate-y-8 w-[min(62vw,420px)] h-[min(62vw,420px)] mix-blend-screen">
            <EveOpticalCore
              eveState={atmosphere.eveState}
              mode="fullscreen"
              reducedMotion={reducedMotion}
              tabHidden={tabHidden}
            />
          </div>
        </div>

        {/* Layer 3: Gritty 35mm Grain, Airborne Dust Motes & CCTV Tracking Canvas */}
        <canvas ref={fxCanvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />
      </div>

      <div className={styles.vignetteOverlay} aria-hidden="true" />
      <div className={styles.scanSweep} aria-hidden="true" />
    </>
  );
}

export { FacilityCanvas as default };
