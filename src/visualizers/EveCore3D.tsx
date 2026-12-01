import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import eveCoreVert from '../shaders/eveCore.vert.glsl?raw';
import eveCoreFrag from '../shaders/eveCore.frag.glsl?raw';
import scanBeamVert from '../shaders/scanBeam.vert.glsl?raw';
import scanBeamFrag from '../shaders/scanBeam.frag.glsl?raw';
import { EVE_STATE_PROFILES } from '../utils/eveState.js';
import type { EveVisualState } from '../hooks/useEveVisualState';
import { labAudio } from '../utils/sound';

interface EveCore3DProps {
  eveState: EveVisualState;
  reducedMotion: boolean;
  isSoftwareGl: boolean;
}

export function EveCore3D({ eveState, reducedMotion, isSoftwareGl }: EveCore3DProps) {
  const rootRef = useRef<THREE.Group>(null);
  const latticeRef = useRef<THREE.LineSegments>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const ring3Ref = useRef<THREE.Mesh>(null);
  const particlesRef = useRef<THREE.Points>(null);
  const pointLightRef = useRef<THREE.PointLight>(null);

  // Scratch objects reused inside useFrame (zero GC pressure)
  const targetPrimaryRef = useRef(new THREE.Color('#54C8FF'));
  const targetSecondaryRef = useRef(new THREE.Color('#B5FF55'));
  const smoothSpinRef = useRef(0.32);
  const smoothSpreadRef = useRef(1.0);
  const smoothAmpRef = useRef(0);

  const coreUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAudioAmplitude: { value: 0 },
      uPulseIntensity: { value: 0.35 },
      uGlitch: { value: 0 },
      uColorPrimary: { value: new THREE.Color('#54C8FF') },
      uColorSecondary: { value: new THREE.Color('#B5FF55') },
    }),
    [],
  );

  const beamUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uBeamColor: { value: new THREE.Color('#54C8FF') },
      uIntensity: { value: 0.65 },
    }),
    [],
  );

  // Geometries constructed once & disposed cleanly on unmount
  const geometries = useMemo(() => {
    const coreSphere = new THREE.SphereGeometry(0.54, isSoftwareGl ? 28 : 48, isSoftwareGl ? 28 : 48);
    const outerIco = new THREE.IcosahedronGeometry(0.78, 1);
    const latticeEdges = new THREE.EdgesGeometry(outerIco, 1);
    outerIco.dispose();

    const ring1 = new THREE.TorusGeometry(0.96, 0.015, 12, isSoftwareGl ? 56 : 96);
    const ring2 = new THREE.TorusGeometry(1.13, 0.012, 10, isSoftwareGl ? 56 : 96);
    const ring3 = new THREE.TorusGeometry(1.28, 0.01, 10, isSoftwareGl ? 56 : 96);
    const scanBand = new THREE.CylinderGeometry(1.08, 1.08, 0.34, isSoftwareGl ? 36 : 64, 1, true);

    const particleCount = isSoftwareGl ? 110 : 220;
    const particleGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / particleCount);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const radius = 0.92 + (i % 5) * 0.13;
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi) * 0.85;
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    }
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    return { coreSphere, latticeEdges, ring1, ring2, ring3, scanBand, particleGeo };
  }, [isSoftwareGl]);

  const materials = useMemo(() => {
    const coreShader = new THREE.ShaderMaterial({
      vertexShader: eveCoreVert,
      fragmentShader: eveCoreFrag,
      uniforms: coreUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const latticeMat = new THREE.LineBasicMaterial({
      color: '#54C8FF',
      transparent: true,
      opacity: 0.45,
    });

    const ringMat1 = new THREE.MeshStandardMaterial({
      color: '#54C8FF',
      emissive: '#54C8FF',
      emissiveIntensity: 0.65,
      metalness: 0.85,
      roughness: 0.25,
    });

    const ringMat2 = new THREE.MeshStandardMaterial({
      color: '#B5FF55',
      emissive: '#B5FF55',
      emissiveIntensity: 0.55,
      metalness: 0.8,
      roughness: 0.3,
    });

    const ringMat3 = new THREE.MeshStandardMaterial({
      color: '#54C8FF',
      emissive: '#54C8FF',
      emissiveIntensity: 0.35,
      metalness: 0.8,
      roughness: 0.35,
    });

    const scanShader = new THREE.ShaderMaterial({
      vertexShader: scanBeamVert,
      fragmentShader: scanBeamFrag,
      uniforms: beamUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    const particleMat = new THREE.PointsMaterial({
      color: '#B5FF55',
      size: isSoftwareGl ? 0.036 : 0.028,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    return { coreShader, latticeMat, ringMat1, ringMat2, ringMat3, scanShader, particleMat };
  }, [beamUniforms, coreUniforms, isSoftwareGl]);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((g) => g.dispose());
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [geometries, materials]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const elapsed = state.clock.elapsedTime;
    const profile = EVE_STATE_PROFILES[eveState];

    targetPrimaryRef.current.set(profile.primaryHex);
    targetSecondaryRef.current.set(profile.secondaryHex);

    const lerpRate = reducedMotion ? 1 : Math.min(1, dt * 4.5);
    coreUniforms.uColorPrimary.value.lerp(targetPrimaryRef.current, lerpRate);
    coreUniforms.uColorSecondary.value.lerp(targetSecondaryRef.current, lerpRate);
    beamUniforms.uBeamColor.value.lerp(targetPrimaryRef.current, lerpRate);

    // Combine real Web Audio AnalyserNode energy with gentle fallback speech cadence when SPEAKING
    const liveAudio = labAudio.getAudioAmplitude();
    const speechEnvelope =
      eveState === 'SPEAKING' && liveAudio < 0.02
        ? 0.22 + 0.18 * Math.abs(Math.sin(elapsed * 9.5) * Math.cos(elapsed * 4.1))
        : 0;
    const targetAmp = Math.max(liveAudio, speechEnvelope);
    smoothAmpRef.current = THREE.MathUtils.damp(smoothAmpRef.current, targetAmp, 10, dt);

    coreUniforms.uTime.value = reducedMotion ? 0 : elapsed;
    coreUniforms.uAudioAmplitude.value = reducedMotion ? 0 : smoothAmpRef.current;
    coreUniforms.uPulseIntensity.value = THREE.MathUtils.damp(
      coreUniforms.uPulseIntensity.value,
      profile.pulseIntensity,
      5,
      dt,
    );
    coreUniforms.uGlitch.value = THREE.MathUtils.damp(
      coreUniforms.uGlitch.value,
      reducedMotion ? 0 : profile.glitch,
      6,
      dt,
    );

    beamUniforms.uTime.value = reducedMotion ? 0 : elapsed;
    beamUniforms.uIntensity.value = eveState === 'ANALYZING' || eveState === 'WARNING' ? 0.95 : 0.45;

    smoothSpinRef.current = THREE.MathUtils.damp(smoothSpinRef.current, profile.spinSpeed, 4, dt);
    smoothSpreadRef.current = THREE.MathUtils.damp(smoothSpreadRef.current, profile.ringSpread, 4, dt);

    const spin = reducedMotion ? 0 : smoothSpinRef.current;

    if (rootRef.current && !reducedMotion) {
      rootRef.current.position.y = 1.05 + Math.sin(elapsed * 1.15) * 0.065;
    }

    if (latticeRef.current && !reducedMotion) {
      latticeRef.current.rotation.y += dt * spin * 0.55;
      latticeRef.current.rotation.x = Math.sin(elapsed * 0.45) * 0.22;
      const scalePulse = 1 + smoothAmpRef.current * 0.12;
      latticeRef.current.scale.setScalar(scalePulse);
    }

    if (ring1Ref.current) {
      ring1Ref.current.scale.setScalar(smoothSpreadRef.current);
      if (!reducedMotion) {
        ring1Ref.current.rotation.x += dt * spin * 0.72;
        ring1Ref.current.rotation.y += dt * spin * 0.34;
      }
    }

    if (ring2Ref.current) {
      ring2Ref.current.scale.setScalar(smoothSpreadRef.current);
      if (!reducedMotion) {
        ring2Ref.current.rotation.y -= dt * spin * 0.85;
        ring2Ref.current.rotation.z += dt * spin * 0.28;
      }
    }

    if (ring3Ref.current) {
      ring3Ref.current.scale.setScalar(smoothSpreadRef.current);
      if (!reducedMotion) {
        ring3Ref.current.rotation.z -= dt * spin * 0.48;
        ring3Ref.current.rotation.x = Math.cos(elapsed * 0.7) * 0.45;
      }
    }

    if (particlesRef.current && !reducedMotion) {
      particlesRef.current.rotation.y += dt * profile.particleSpeed * 0.36;
      particlesRef.current.rotation.z = Math.sin(elapsed * 0.25) * 0.14;
    }

    materials.latticeMat.color.copy(coreUniforms.uColorPrimary.value);
    materials.ringMat1.color.copy(coreUniforms.uColorPrimary.value);
    materials.ringMat1.emissive.copy(coreUniforms.uColorPrimary.value);
    materials.ringMat2.color.copy(coreUniforms.uColorSecondary.value);
    materials.ringMat2.emissive.copy(coreUniforms.uColorSecondary.value);
    materials.particleMat.color.copy(coreUniforms.uColorSecondary.value);

    if (pointLightRef.current) {
      pointLightRef.current.color.copy(coreUniforms.uColorPrimary.value);
      pointLightRef.current.intensity =
        2.6 + smoothAmpRef.current * 2.4 + (eveState === 'WARNING' ? Math.abs(Math.sin(elapsed * 7)) * 1.4 : 0);
    }
  });

  return (
    <group ref={rootRef} position={[0, 1.05, 0]}>
      <pointLight ref={pointLightRef} color="#54C8FF" intensity={2.8} distance={14} decay={1.6} />

      {/* Inner custom-shader energy plasma sphere */}
      <mesh geometry={geometries.coreSphere} material={materials.coreShader} />

      {/* Outer icosahedral containment lattice */}
      <lineSegments ref={latticeRef} geometry={geometries.latticeEdges} material={materials.latticeMat} />

      {/* 3 Multi-axis rotating gimbal rings */}
      <mesh
        ref={ring1Ref}
        geometry={geometries.ring1}
        material={materials.ringMat1}
        rotation={[Math.PI * 0.35, 0.2, 0]}
      />
      <mesh
        ref={ring2Ref}
        geometry={geometries.ring2}
        material={materials.ringMat2}
        rotation={[-Math.PI * 0.25, 0, Math.PI * 0.15]}
      />
      <mesh
        ref={ring3Ref}
        geometry={geometries.ring3}
        material={materials.ringMat3}
        rotation={[Math.PI * 0.5, 0.4, 0]}
      />

      {/* Volumetric scanning beam cylinder */}
      <mesh geometry={geometries.scanBand} material={materials.scanShader} />

      {/* Orbiting data particle cloud */}
      <points ref={particlesRef} geometry={geometries.particleGeo} material={materials.particleMat} />
    </group>
  );
}
