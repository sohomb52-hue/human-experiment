import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { AppScreen } from '../types/experiment';
import type { EveVisualState } from '../hooks/useEveVisualState';
import { probeWebGLCapabilities } from '../utils/webgl.js';
import { resolveCameraPose } from '../animations/cameraDirector.js';
import { FacilityLabArchitecture } from './FacilityLabArchitecture';
import { EveCore3D } from '../visualizers/EveCore3D';
import { EveSvgFallback } from '../visualizers/EveSvgFallback';
import styles from '../styles/facility.module.css';

interface FacilityCanvasProps {
  screen: AppScreen;
  stage: number;
  eveState: EveVisualState;
  reducedMotion: boolean;
  tabHidden: boolean;
}

function CameraRig({
  screen,
  stage,
  eveState,
  reducedMotion,
}: {
  screen: AppScreen;
  stage: number;
  eveState: EveVisualState;
  reducedMotion: boolean;
}) {
  const { camera } = useThree();
  const pointerRef = useRef({ x: 0, y: 0 });
  const lookTargetRef = useRef(new THREE.Vector3(0, 0.9, 0));

  useEffect(() => {
    if (typeof window === 'undefined' || reducedMotion) return;
    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current.x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      pointerRef.current.y = -(e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, [reducedMotion]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const pose = resolveCameraPose({
      screen,
      stage,
      pointerX: pointerRef.current.x,
      pointerY: pointerRef.current.y,
      reducedMotion,
    });

    const warningJitterX =
      !reducedMotion && eveState === 'WARNING' ? Math.sin(state.clock.elapsedTime * 19) * 0.025 : 0;

    if (reducedMotion) {
      camera.position.set(pose.position[0], pose.position[1], pose.position[2]);
      lookTargetRef.current.set(pose.lookAt[0], pose.lookAt[1], pose.lookAt[2]);
      camera.lookAt(lookTargetRef.current);
      return;
    }

    camera.position.x = THREE.MathUtils.damp(camera.position.x, pose.position[0] + warningJitterX, 3.6, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, pose.position[1], 3.6, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, pose.position[2], 3.6, dt);

    lookTargetRef.current.x = THREE.MathUtils.damp(lookTargetRef.current.x, pose.lookAt[0], 4.2, dt);
    lookTargetRef.current.y = THREE.MathUtils.damp(lookTargetRef.current.y, pose.lookAt[1], 4.2, dt);
    lookTargetRef.current.z = THREE.MathUtils.damp(lookTargetRef.current.z, pose.lookAt[2], 4.2, dt);
    camera.lookAt(lookTargetRef.current);

    if (camera instanceof THREE.PerspectiveCamera && Math.abs(camera.fov - pose.fov) > 0.05) {
      camera.fov = THREE.MathUtils.damp(camera.fov, pose.fov, 3.5, dt);
      camera.updateProjectionMatrix();
    }
  });

  return null;
}

export default function FacilityCanvas({
  screen,
  stage,
  eveState,
  reducedMotion,
  tabHidden,
}: FacilityCanvasProps) {
  const glCaps = useMemo(() => probeWebGLCapabilities(), []);

  if (!glCaps.supported) {
    return <EveSvgFallback eveState={eveState} mode="fullscreen" />;
  }

  return (
    <>
      <div className={styles.canvasLayer} aria-hidden="true">
        <Canvas
          dpr={glCaps.isSoftwareGl ? 1 : [1, 1.5]}
          camera={{ position: [0, 1.35, 6.6], fov: 46, near: 0.1, far: 60 }}
          frameloop={tabHidden ? 'never' : 'always'}
          gl={{
            antialias: !glCaps.isSoftwareGl,
            powerPreference: 'high-performance',
            alpha: false,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.15,
            outputColorSpace: THREE.SRGBColorSpace,
          }}
          shadows={false}
        >
          <CameraRig screen={screen} stage={stage} eveState={eveState} reducedMotion={reducedMotion} />
          <FacilityLabArchitecture
            eveState={eveState}
            reducedMotion={reducedMotion}
            isSoftwareGl={glCaps.isSoftwareGl}
          />
          <EveCore3D
            eveState={eveState}
            reducedMotion={reducedMotion}
            isSoftwareGl={glCaps.isSoftwareGl}
          />
        </Canvas>
      </div>
      <div className={styles.vignetteOverlay} aria-hidden="true" />
      <div className={styles.scanSweep} aria-hidden="true" />
    </>
  );
}
