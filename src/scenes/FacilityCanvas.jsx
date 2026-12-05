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
    const finePointer = window.matchMedia?.("(pointer: fine)").matches;
    if (!finePointer) return undefined;
    const onPointerMove = (e) => {
      const vw = Math.max(1, window.innerWidth || 1);
      const vh = Math.max(1, window.innerHeight || 1);
      pointerRef.current.x = (e.clientX / vw - 0.5) * 2;
      pointerRef.current.y = -(e.clientY / vh - 0.5) * 2;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, [reducedMotion]);

  const isCompactDevice =
    typeof window !== "undefined" &&
    (window.innerWidth < 768 || Boolean(window.matchMedia?.("(pointer: coarse)").matches));

  const dustField = useMemo(() => createDustField(isCompactDevice ? 16 : 44), [isCompactDevice]);

  useEffect(() => {
    const canvas = fxCanvasRef.current;
    let ctx = null;
    try {
      ctx = canvas ? canvas.getContext("2d") : null;
    } catch {
      ctx = null;
    }

    const grainTile = isCompactDevice ? null : createFilmGrainCanvas(128);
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

    const drawSurveillanceRings = (drawCtx, w, h, elapsedSec, isStatic) => {
      const cx = w * 0.5;
      const cy = h * 0.44;
      const baseR = Math.min(w, h);
      const rInner = Math.max(120, baseR * 0.27);
      const rOuter = Math.max(156, baseR * 0.35);

      const spinRate =
        atmosphere.eveState === "WARNING"
          ? 0.28
          : atmosphere.eveState === "THINKING"
          ? 0.19
          : atmosphere.eveState === "SPEAKING"
          ? 0.14
          : 0.08;
      const a1 = isStatic ? 0 : elapsedSec * spinRate;
      const a2 = isStatic ? 0 : -elapsedSec * spinRate * 0.72;

      drawCtx.save();
      drawCtx.strokeStyle = atmosphere.accentHex;
      drawCtx.lineWidth = 1;

      // Segmented inner surveillance arc
      drawCtx.globalAlpha = 0.16;
      drawCtx.setLineDash([28, 18, 6, 18]);
      drawCtx.beginPath();
      drawCtx.arc(cx, cy, rInner, a1, a1 + Math.PI * 1.45);
      drawCtx.stroke();

      // Counter-rotating outer calibration perimeter ring
      drawCtx.strokeStyle = "#8B9EB0";
      drawCtx.globalAlpha = 0.14;
      drawCtx.setLineDash([12, 24]);
      drawCtx.beginPath();
      drawCtx.arc(cx, cy, rOuter, a2, a2 + Math.PI * 1.75);
      drawCtx.stroke();

      drawCtx.setLineDash([]);

      // Subtle hairline reticle tick marks around outer bearing
      drawCtx.globalAlpha = 0.2;
      for (let i = 0; i < 8; i += 1) {
        const ang = a1 * 0.5 + (i * Math.PI) / 4;
        const t0 = rOuter - 5;
        const t1 = rOuter + 5;
        drawCtx.beginPath();
        drawCtx.moveTo(cx + Math.cos(ang) * t0, cy + Math.sin(ang) * t0);
        drawCtx.lineTo(cx + Math.cos(ang) * t1, cy + Math.sin(ang) * t1);
        drawCtx.stroke();
      }

      // Expanding state-driven radar/telemetry pulse rings
      if (!isStatic) {
        const pulseRate =
          atmosphere.eveState === "WARNING"
            ? 0.52
            : atmosphere.eveState === "THINKING" || atmosphere.eveState === "SPEAKING"
            ? 0.36
            : 0.21;
        for (let pIdx = 0; pIdx < 2; pIdx += 1) {
          const phase = (elapsedSec * pulseRate + pIdx * 0.5) % 1;
          const pr = rInner * 0.65 + phase * (rOuter * 0.72);
          const fade = Math.max(0, (1 - phase) * (1 - phase));
          drawCtx.strokeStyle = atmosphere.accentHex;
          drawCtx.globalAlpha = fade * (atmosphere.eveState === "WARNING" ? 0.26 : 0.16);
          drawCtx.lineWidth = 1.1;
          drawCtx.beginPath();
          drawCtx.arc(cx, cy, pr, 0, Math.PI * 2);
          drawCtx.stroke();
        }
      }

      drawCtx.restore();
    };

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
        drawSurveillanceRings(ctx, canvas.width, canvas.height, 0, true);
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

    const frameIntervalMs = isCompactDevice ? 66 : 33;
    const tick = (now) => {
      rafId = window.requestAnimationFrame(tick);
      if (now - lastDraw < frameIntervalMs) return;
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

        // 2. Realistic 2D Concentric Telemetry & Surveillance Sonar Arcs behind observation window
        drawSurveillanceRings(ctx, w, h, elapsed, false);

        // 3. Airborne concrete dust motes illuminated in desk & booth shafts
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
          ctx.fillStyle = p.warmTone ? "#E0D0BC" : "#9FB4C7";
          ctx.beginPath();
          ctx.arc(px, py, p.radius, 0, Math.PI * 2);
          ctx.fill();
        }

        // 4. Rolling analog CRT/CCTV vertical luminance refresh band
        const bandHeight = Math.max(48, h * 0.11);
        const bandY = ((elapsed * 0.085) % 1.2) * h - bandHeight;
        const bandGrad = ctx.createLinearGradient(0, bandY, 0, bandY + bandHeight);
        bandGrad.addColorStop(0, "rgba(180, 208, 224, 0)");
        bandGrad.addColorStop(0.5, atmosphere.eveState === "WARNING" ? "rgba(217, 56, 56, 0.045)" : "rgba(180, 208, 224, 0.032)");
        bandGrad.addColorStop(1, "rgba(180, 208, 224, 0)");
        ctx.globalAlpha = 1;
        ctx.fillStyle = bandGrad;
        ctx.fillRect(0, bandY, w, bandHeight);

        // 5. Occasional subtle horizontal CCTV signal tear during WARNING or THINKING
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

        {/* Layer 2: Realistic 2D E.V.E. Optical Lens Framed Behind Observation Glass */}
        <div
          ref={coreLayerRef}
          className="absolute inset-0 flex items-center justify-center will-change-transform pointer-events-none"
          style={{ opacity: atmosphere.coreOpacity }}
        >
          <div className="relative -translate-y-4 sm:-translate-y-7 w-[min(74vw,340px)] h-[min(74vw,340px)] sm:w-[min(64vw,470px)] sm:h-[min(64vw,470px)]">
            <div
              className="hidden sm:block absolute inset-[10%] rounded-full blur-2xl pointer-events-none transition-colors duration-700"
              style={{
                background: `radial-gradient(circle, ${atmosphere.accentHex}2A 0%, transparent 70%)`
              }}
            />
            <div className="relative w-full h-full mix-blend-screen">
              <EveOpticalCore
                eveState={atmosphere.eveState}
                mode="fullscreen"
                reducedMotion={reducedMotion}
                tabHidden={tabHidden}
              />
            </div>
          </div>
        </div>

        {/* Layer 3: Gritty 35mm Grain, Telemetry Reticles, Airborne Dust & CCTV Tracking Canvas */}
        <canvas ref={fxCanvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />
      </div>

      <div className={styles.vignetteOverlay} aria-hidden="true" />
      <div className={styles.scanSweep} aria-hidden="true" />
    </>
  );
}

export { FacilityCanvas as default };
