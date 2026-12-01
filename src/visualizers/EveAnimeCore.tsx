import { useEffect, useId, useRef, useState } from 'react';
import type { EveVisualState } from '../hooks/useEveVisualState';
import { EVE_STATE_PROFILES } from '../utils/eveState.js';
import { labAudio } from '../utils/sound';

interface EveAnimeCoreProps {
  eveState: EveVisualState;
  mode?: 'fullscreen' | 'compact';
  reducedMotion?: boolean;
  tabHidden?: boolean;
  className?: string;
}

const SPARKS = [
  { id: 's1', x: 38, y: 54, size: 7, phase: 0.2, speed: 1.1 },
  { id: 's2', x: 198, y: 66, size: 6, phase: 1.4, speed: 0.9 },
  { id: 's3', x: 52, y: 186, size: 5, phase: 2.3, speed: 1.3 },
  { id: 's4', x: 188, y: 182, size: 7.5, phase: 3.1, speed: 1.0 },
  { id: 's5', x: 120, y: 26, size: 6, phase: 0.8, speed: 1.4 },
  { id: 's6', x: 28, y: 124, size: 4.5, phase: 1.9, speed: 1.2 },
  { id: 's7', x: 212, y: 120, size: 5, phase: 2.7, speed: 1.15 },
];

export function EveAnimeCore({
  eveState,
  mode = 'compact',
  reducedMotion = false,
  tabHidden = false,
  className = '',
}: EveAnimeCoreProps) {
  const uid = useId().replace(/:/g, '');
  const profile = EVE_STATE_PROFILES[eveState];
  const primary = profile.primaryHex;
  const secondary = profile.secondaryHex;

  // Refs for direct 60fps / anime-stepped SVG transforms without React setState churn
  const outerRingRef = useRef<SVGGElement>(null);
  const midRingRef = useRef<SVGGElement>(null);
  const hexSealRef = useRef<SVGGElement>(null);
  const corePrismRef = useRef<SVGGElement>(null);
  const irisRef = useRef<SVGGElement>(null);
  const shockwaveRef = useRef<SVGCircleElement>(null);
  const scanLineRef = useRef<SVGLineElement>(null);
  const lightningGroupRef = useRef<SVGGElement>(null);
  const sparkRefs = useRef<(SVGPathElement | null)[]>([]);
  const barRefs = useRef<(SVGLineElement | null)[]>([]);

  const [audioBarsFallback] = useState(() => Array.from({ length: 16 }, (_, i) => i));

  useEffect(() => {
    if (reducedMotion || tabHidden) {
      if (outerRingRef.current) outerRingRef.current.setAttribute('transform', 'rotate(0 120 120)');
      if (midRingRef.current) midRingRef.current.setAttribute('transform', 'rotate(0 120 120)');
      if (hexSealRef.current) hexSealRef.current.setAttribute('transform', 'rotate(0 120 120)');
      if (corePrismRef.current) corePrismRef.current.setAttribute('transform', 'translate(0 0) scale(1)');
      return;
    }

    let rafId = 0;
    const start = performance.now();
    let lastDraw = 0;
    let smoothAmp = 0;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (now - lastDraw < 41) return;
      lastDraw = now;

      const t = (now - start) / 1000;

      // Stepped anime motion quantization (24fps anime on-twos feel)
      const animeTime = Math.floor(t * 16) / 16;

      const spinRate =
        eveState === 'WARNING'
          ? 64
          : eveState === 'THINKING'
          ? 44
          : eveState === 'ANALYZING'
          ? 36
          : eveState === 'SPEAKING'
          ? 24
          : 11;

      const liveAudio = labAudio.getAudioAmplitude();
      const speechEnvelope =
        eveState === 'SPEAKING' && liveAudio < 0.02
          ? 0.28 + 0.25 * Math.abs(Math.sin(t * 10.5) * Math.cos(t * 4.7))
          : 0;
      const targetAmp = Math.max(liveAudio, speechEnvelope);
      smoothAmp += (targetAmp - smoothAmp) * 0.22;

      if (outerRingRef.current) {
        const deg = (t * spinRate) % 360;
        outerRingRef.current.setAttribute('transform', `rotate(${deg.toFixed(2)} 120 120)`);
      }

      if (midRingRef.current) {
        const deg = -(animeTime * spinRate * 1.45) % 360;
        const spread =
          eveState === 'ANALYZING'
            ? 1.04 + Math.sin(animeTime * 5) * 0.03
            : eveState === 'WARNING'
            ? 1.02 + (Math.sin(animeTime * 22) > 0 ? 0.03 : -0.02)
            : 1 + smoothAmp * 0.06;
        midRingRef.current.setAttribute(
          'transform',
          `translate(120 120) scale(${spread.toFixed(3)}) rotate(${deg.toFixed(2)}) translate(-120 -120)`,
        );
      }

      if (hexSealRef.current) {
        const deg = (animeTime * spinRate * 0.7) % 360;
        hexSealRef.current.setAttribute('transform', `rotate(${deg.toFixed(2)} 120 120)`);
      }

      if (corePrismRef.current) {
        const floatY = Math.sin(t * 1.9) * 3.2;
        const pulse =
          1 +
          Math.sin(t * (eveState === 'WARNING' ? 9 : 2.6)) * 0.03 +
          smoothAmp * 0.14;
        const jitterX =
          eveState === 'WARNING' ? Math.sin(animeTime * 42) * 2.1 : 0;
        corePrismRef.current.setAttribute(
          'transform',
          `translate(${(120 + jitterX).toFixed(2)} ${(120 + floatY).toFixed(2)}) scale(${pulse.toFixed(3)}) translate(-120 -120)`,
        );
      }

      if (irisRef.current) {
        const pupilScaleY =
          eveState === 'SPEAKING'
            ? 0.72 + smoothAmp * 0.68
            : eveState === 'WARNING'
            ? 0.55 + Math.abs(Math.sin(animeTime * 14)) * 0.35
            : 0.92 + Math.sin(t * 2.1) * 0.08;
        const lookX =
          eveState === 'THINKING'
            ? Math.sin(animeTime * 2.4) * 3.2
            : eveState === 'ANALYZING'
            ? Math.cos(animeTime * 3.1) * 2.5
            : 0;
        irisRef.current.setAttribute(
          'transform',
          `translate(${(120 + lookX).toFixed(2)} 120) scale(1 ${pupilScaleY.toFixed(3)}) translate(-120 -120)`,
        );
      }

      if (shockwaveRef.current) {
        const waveCycle = (t * (eveState === 'SPEAKING' ? 1.8 : 0.75)) % 1;
        const r = 34 + waveCycle * 68;
        const op = (1 - waveCycle) * (eveState === 'SPEAKING' ? 0.55 + smoothAmp * 0.4 : 0.25);
        shockwaveRef.current.setAttribute('r', r.toFixed(1));
        shockwaveRef.current.setAttribute('stroke-opacity', op.toFixed(2));
      }

      if (scanLineRef.current) {
        const scanY =
          eveState === 'ANALYZING'
            ? 56 + ((Math.sin(t * 3.4) + 1) * 0.5) * 128
            : 120 + Math.sin(t * 1.4) * 44;
        scanLineRef.current.setAttribute('y1', scanY.toFixed(1));
        scanLineRef.current.setAttribute('y2', scanY.toFixed(1));
        scanLineRef.current.setAttribute(
          'stroke-opacity',
          eveState === 'ANALYZING' || eveState === 'THINKING' ? '0.82' : '0.26',
        );
      }

      if (lightningGroupRef.current) {
        const showBolts =
          eveState === 'WARNING'
            ? Math.sin(animeTime * 26) > -0.2
            : eveState === 'THINKING' && Math.sin(animeTime * 17) > 0.75;
        lightningGroupRef.current.setAttribute('opacity', showBolts ? '0.92' : '0');
        lightningGroupRef.current.setAttribute(
          'transform',
          `rotate(${((animeTime * 115) % 360).toFixed(1)} 120 120)`,
        );
      }

      sparkRefs.current.forEach((el, idx) => {
        if (!el) return;
        const sp = SPARKS[idx];
        const yOff = Math.sin(t * sp.speed + sp.phase) * 7;
        const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(t * 2.6 + sp.phase));
        el.setAttribute(
          'transform',
          `translate(${sp.x} ${(sp.y + yOff).toFixed(2)}) scale(${(0.75 + twinkle * 0.45).toFixed(2)})`,
        );
        el.setAttribute('opacity', twinkle.toFixed(2));
      });

      barRefs.current.forEach((el, idx) => {
        if (!el) return;
        const angle = (idx / 16) * Math.PI * 2;
        const energy =
          eveState === 'SPEAKING'
            ? 6 + Math.abs(Math.sin(t * 11 + idx * 0.85)) * (12 + smoothAmp * 16)
            : eveState === 'ANALYZING' || eveState === 'THINKING'
            ? 5 + Math.abs(Math.sin(t * 6 + idx * 0.6)) * 10
            : 3 + Math.abs(Math.sin(t * 2 + idx * 0.5)) * 4;
        const innerR = 46;
        const outerR = innerR + energy;
        el.setAttribute('x1', (120 + Math.cos(angle) * innerR).toFixed(1));
        el.setAttribute('y1', (120 + Math.sin(angle) * innerR).toFixed(1));
        el.setAttribute('x2', (120 + Math.cos(angle) * outerR).toFixed(1));
        el.setAttribute('y2', (120 + Math.sin(angle) * outerR).toFixed(1));
      });
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [eveState, reducedMotion, tabHidden]);

  const isFullscreen = mode === 'fullscreen';

  return (
    <div
      className={
        isFullscreen
          ? `relative flex items-center justify-center w-full h-full ${className}`
          : `relative w-full h-full flex items-center justify-center ${className}`
      }
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 240 240"
        className={
          isFullscreen
            ? 'w-[min(78vw,540px)] h-[min(78vw,540px)]'
            : 'w-full h-full'
        }
      >
        <defs>
          {/* Cel-Shaded Two-Tone Anime Gradient */}
          <radialGradient id={`anime-aura-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={primary} stopOpacity="0.42" />
            <stop offset="52%" stopColor={secondary} stopOpacity="0.14" />
            <stop offset="100%" stopColor="#080A0D" stopOpacity="0" />
          </radialGradient>

          <linearGradient id={`cel-face-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={primary} stopOpacity="0.92" />
            <stop offset="50%" stopColor={primary} stopOpacity="0.45" />
            <stop offset="50.5%" stopColor="#0C141D" stopOpacity="0.95" />
            <stop offset="100%" stopColor={secondary} stopOpacity="0.35" />
          </linearGradient>

          <clipPath id={`core-clip-${uid}`}>
            <polygon points="120,74 162,102 146,158 94,158 78,102" />
          </clipPath>
        </defs>

        {/* Ambient Cel Glow */}
        <circle cx="120" cy="120" r="108" fill={`url(#anime-aura-${uid})`} />

        {/* Anime Expanding Shockwave Ring */}
        <circle
          ref={shockwaveRef}
          cx="120"
          cy="120"
          r="56"
          fill="none"
          stroke={secondary}
          strokeWidth="1.4"
          strokeOpacity="0.3"
        />

        {/* Outer Protractor & Degree Seal Ring */}
        <g ref={outerRingRef}>
          <circle
            cx="120"
            cy="120"
            r="102"
            fill="none"
            stroke={primary}
            strokeOpacity="0.35"
            strokeWidth="1.2"
            strokeDasharray="12 6 3 6"
          />
          <circle
            cx="120"
            cy="120"
            r="96"
            fill="none"
            stroke={secondary}
            strokeOpacity="0.22"
            strokeWidth="1"
            strokeDasharray="2 8"
          />
          {/* Cardinal Anime Reticle Fins */}
          <path d="M120 12 L124 22 L116 22 Z" fill={secondary} fillOpacity="0.85" />
          <path d="M120 228 L124 218 L116 218 Z" fill={secondary} fillOpacity="0.85" />
          <path d="M12 120 L22 124 L22 116 Z" fill={primary} fillOpacity="0.85" />
          <path d="M228 120 L218 124 L218 116 Z" fill={primary} fillOpacity="0.85" />
        </g>

        {/* Mid Mechanical Aperture Brackets */}
        <g ref={midRingRef}>
          <circle
            cx="120"
            cy="120"
            r="79"
            fill="none"
            stroke={primary}
            strokeOpacity="0.52"
            strokeWidth="1.6"
            strokeDasharray="28 14 8 14"
          />
          {/* Corner Targeting Brackets */}
          <path d="M58 58 L70 58 M58 58 L58 70" stroke={secondary} strokeWidth="2.2" strokeLinecap="square" />
          <path d="M182 58 L170 58 M182 58 L182 70" stroke={secondary} strokeWidth="2.2" strokeLinecap="square" />
          <path d="M58 182 L70 182 M58 182 L58 170" stroke={secondary} strokeWidth="2.2" strokeLinecap="square" />
          <path d="M182 182 L170 182 M182 182 L182 170" stroke={secondary} strokeWidth="2.2" strokeLinecap="square" />
        </g>

        {/* Radial Anime Equalizer Petals (Audio & Thinking Reactive) */}
        <g>
          {audioBarsFallback.map((idx) => (
            <line
              key={idx}
              ref={(el) => {
                barRefs.current[idx] = el;
              }}
              x1="120"
              y1="74"
              x2="120"
              y2="68"
              stroke={idx % 2 === 0 ? primary : secondary}
              strokeWidth="2"
              strokeLinecap="round"
              strokeOpacity="0.72"
            />
          ))}
        </g>

        {/* Inner Rotating Hexagonal Containment Seal */}
        <g ref={hexSealRef}>
          <polygon
            points="120,56 175,88 175,152 120,184 65,152 65,88"
            fill="none"
            stroke={primary}
            strokeWidth="1.5"
            strokeOpacity="0.65"
          />
          <polygon
            points="120,64 168,92 168,148 120,176 72,148 72,92"
            fill="none"
            stroke={secondary}
            strokeWidth="1"
            strokeOpacity="0.45"
            strokeDasharray="10 6"
          />
        </g>

        {/* Jagged Anime Electric Arcs (WARNING / THINKING surge) */}
        <g ref={lightningGroupRef} opacity="0">
          <polyline
            points="44,86 58,94 50,104 68,112"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.8"
          />
          <polyline
            points="196,148 180,140 188,128 170,122"
            fill="none"
            stroke={secondary}
            strokeWidth="2"
          />
          <polyline
            points="92,44 102,58 112,50 118,68"
            fill="none"
            stroke={primary}
            strokeWidth="1.8"
          />
        </g>

        {/* Cel-Shaded Anime Geometric Core & Optical Iris */}
        <g ref={corePrismRef}>
          {/* Crisp Outer Ink Silhouette */}
          <polygon
            points="120,74 162,102 146,158 94,158 78,102"
            fill={`url(#cel-face-${uid})`}
            stroke="#06090D"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          {/* Cel Rim Highlight Outline */}
          <polygon
            points="120,74 162,102 146,158 94,158 78,102"
            fill="none"
            stroke={primary}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Sharp Diagonal Anime Specular Slash */}
          <polygon
            points="84,96 132,76 144,84 90,108"
            fill="#FFFFFF"
            fillOpacity="0.28"
            clipPath={`url(#core-clip-${uid})`}
          />

          {/* Glowing Anime Optical Eye / Aperture Iris */}
          <g ref={irisRef}>
            <circle
              cx="120"
              cy="120"
              r="20"
              fill="#070B10"
              stroke={secondary}
              strokeWidth="2"
            />
            <circle
              cx="120"
              cy="120"
              r="14"
              fill="none"
              stroke={primary}
              strokeWidth="1.4"
              strokeDasharray="6 3"
            />
            {/* Vertical Anime Iris Slit + Bright Specular Glint */}
            <ellipse cx="120" cy="120" rx="5.5" ry="12" fill={secondary} />
            <ellipse cx="120" cy="120" rx="2.4" ry="8.5" fill="#FFFFFF" />
            <circle cx="114" cy="113" r="2.6" fill="#FFFFFF" fillOpacity="0.92" />
          </g>

          {/* Horizontal Laser Scan Line Across Core */}
          <line
            ref={scanLineRef}
            x1="74"
            y1="120"
            x2="166"
            y2="120"
            stroke={secondary}
            strokeWidth="1.6"
            strokeOpacity="0.55"
          />
        </g>

        {/* Crisp 4-Point Anime Diamond Star Glints */}
        {SPARKS.map((sp, idx) => (
          <path
            key={sp.id}
            ref={(el) => {
              sparkRefs.current[idx] = el;
            }}
            transform={`translate(${sp.x} ${sp.y})`}
            d={`M0 ${-sp.size} L${sp.size * 0.28} ${-sp.size * 0.28} L${sp.size} 0 L${sp.size * 0.28} ${sp.size * 0.28} L0 ${sp.size} L${-sp.size * 0.28} ${sp.size * 0.28} L${-sp.size} 0 L${-sp.size * 0.28} ${-sp.size * 0.28} Z`}
            fill={idx % 2 === 0 ? '#FFFFFF' : secondary}
            opacity="0.75"
          />
        ))}
      </svg>
    </div>
  );
}
