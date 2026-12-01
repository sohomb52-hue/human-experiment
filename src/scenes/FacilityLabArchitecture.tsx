import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import holoGridVert from '../shaders/holoGrid.vert.glsl?raw';
import holoGridFrag from '../shaders/holoGrid.frag.glsl?raw';
import type { EveVisualState } from '../hooks/useEveVisualState';

interface FacilityLabArchitectureProps {
  eveState: EveVisualState;
  reducedMotion: boolean;
  isSoftwareGl: boolean;
}

function createMonitorTexture(title: string, metric: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#0B1015';
    ctx.fillRect(0, 0, 512, 320);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, 492, 300);

    ctx.fillStyle = accentHex;
    ctx.font = 'bold 20px monospace';
    ctx.fillText(title, 28, 48);

    ctx.fillStyle = '#89939D';
    ctx.font = '15px monospace';
    ctx.fillText('SECTOR 04 // TELEMETRY NODE', 28, 76);

    ctx.fillStyle = '#F2F4F5';
    ctx.font = 'bold 46px monospace';
    ctx.fillText(metric, 28, 145);

    // Draw synthetic waveform bars
    for (let i = 0; i < 24; i += 1) {
      const h = 24 + ((i * 37) % 68);
      ctx.fillStyle = i % 5 === 0 ? '#B5FF55' : accentHex;
      ctx.fillRect(28 + i * 19, 276 - h, 11, h);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function FacilityLabArchitecture({
  eveState,
  reducedMotion,
  isSoftwareGl,
}: FacilityLabArchitectureProps) {
  const { gl, scene } = useThree();
  const monitorsGroupRef = useRef<THREE.Group>(null);
  const dustRef = useRef<THREE.Points>(null);

  const gridUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uGridColor: { value: new THREE.Color('#54C8FF') },
      uAccentColor: { value: new THREE.Color('#B5FF55') },
      uPulseSpeed: { value: 1.0 },
    }),
    [],
  );

  // Build local PMREM environment without any external HDR network calls
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.55;

    return () => {
      scene.environment = null;
      envTarget.dispose();
      roomEnv.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  const monitorTextures = useMemo(() => {
    if (typeof document === 'undefined') return [];
    return [
      createMonitorTexture('NEURAL COHERENCE', '99.84%', '#54C8FF'),
      createMonitorTexture('ETHICAL DRIFT', '0.04 ms', '#B5FF55'),
      createMonitorTexture('CHAMBER PRESSURE', '101.3 kPa', '#54C8FF'),
      createMonitorTexture('ARCHIVE STREAM', 'ENCRYPTED', '#B5FF55'),
    ];
  }, []);

  const dustGeo = useMemo(() => {
    const count = isSoftwareGl ? 65 : 150;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      pos[i * 3] = (((i * 73) % 100) / 100 - 0.5) * 18;
      pos[i * 3 + 1] = (((i * 41) % 100) / 100) * 6.5 - 0.5;
      pos[i * 3 + 2] = (((i * 97) % 100) / 100 - 0.5) * 16 - 2;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return geo;
  }, [isSoftwareGl]);

  const gridShaderMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: holoGridVert,
        fragmentShader: holoGridFrag,
        uniforms: gridUniforms,
        transparent: true,
        depthWrite: false,
      }),
    [gridUniforms],
  );

  useEffect(() => {
    return () => {
      monitorTextures.forEach((t) => t.dispose());
      dustGeo.dispose();
      gridShaderMat.dispose();
    };
  }, [monitorTextures, dustGeo, gridShaderMat]);

  const targetGridAccent = useMemo(() => new THREE.Color('#B5FF55'), []);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const elapsed = state.clock.elapsedTime;

    gridUniforms.uTime.value = reducedMotion ? 0 : elapsed;
    targetGridAccent.set(eveState === 'WARNING' ? '#FF5555' : '#B5FF55');
    gridUniforms.uAccentColor.value.lerp(targetGridAccent, reducedMotion ? 1 : Math.min(1, dt * 4));
    gridUniforms.uPulseSpeed.value = eveState === 'WARNING' ? 2.2 : eveState === 'THINKING' ? 1.6 : 1.0;

    if (monitorsGroupRef.current && !reducedMotion) {
      monitorsGroupRef.current.children.forEach((child, idx) => {
        child.position.y = (idx % 2 === 0 ? 1.85 : 2.35) + Math.sin(elapsed * 0.7 + idx * 1.4) * 0.08;
      });
    }

    if (dustRef.current && !reducedMotion) {
      dustRef.current.rotation.y += dt * 0.025;
    }
  });

  const ribAngles = [-2.2, -1.4, -0.6, 0.6, 1.4, 2.2];
  const monitorConfigs = [
    { x: -6.2, y: 2.95, z: -4.8, ry: 0.42 },
    { x: 6.2, y: 2.95, z: -4.8, ry: -0.42 },
    { x: -7.4, y: 1.55, z: -1.4, ry: 0.72 },
    { x: 7.4, y: 1.55, z: -1.4, ry: -0.72 },
  ];

  return (
    <group>
      <color attach="background" args={['#080A0D']} />
      <fogExp2 attach="fog" args={['#080A0D', 0.068]} />

      {/* Warm/Cool Industrial Lighting Rig */}
      <hemisphereLight args={['#54C8FF', '#10151A', 0.55]} />
      <directionalLight position={[6, 9, 5]} intensity={1.35} color="#D8EEFF" />
      <directionalLight position={[-6, 4, -5]} intensity={0.75} color="#FFB547" />

      {/* Solid Dark Laboratory Floor & Custom Holographic Grid Shader */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.2, 0]} receiveShadow={!isSoftwareGl}>
        <planeGeometry args={[48, 48]} />
        <meshStandardMaterial color="#0A0E12" roughness={0.72} metalness={0.35} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.18, 0]} material={gridShaderMat}>
        <planeGeometry args={[38, 38]} />
      </mesh>

      {/* Recessed Central Containment Pedestal */}
      <mesh position={[0, -1.05, 0]}>
        <cylinderGeometry args={[1.55, 1.9, 0.28, 32]} />
        <meshStandardMaterial color="#121820" metalness={0.85} roughness={0.32} />
      </mesh>
      <mesh position={[0, -0.9, 0]}>
        <torusGeometry args={[1.52, 0.02, 10, 64]} />
        <meshStandardMaterial
          color={eveState === 'WARNING' ? '#FF5555' : '#266C90'}
          emissive={eveState === 'WARNING' ? '#FF5555' : '#266C90'}
          emissiveIntensity={0.36}
        />
      </mesh>

      {/* Overhead Containment Gantry Rings */}
      <mesh position={[0, 4.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[3.4, 0.06, 12, 64]} />
        <meshStandardMaterial color="#182028" metalness={0.9} roughness={0.28} />
      </mesh>

      {/* Industrial Containment Ribs & Structural Columns */}
      {ribAngles.map((angle, i) => {
        const radius = 8.4;
        const x = Math.sin(angle) * radius;
        const z = -Math.cos(angle) * radius;
        return (
          <group key={i} position={[x, 1.5, z]} rotation={[0, -angle, 0]}>
            <mesh>
              <boxGeometry args={[0.42, 7.4, 0.56]} />
              <meshStandardMaterial color="#131920" metalness={0.72} roughness={0.42} />
            </mesh>
            <mesh position={[0, 0.2, 0.3]}>
              <boxGeometry args={[0.06, 5.4, 0.04]} />
              <meshStandardMaterial
                color={eveState === 'WARNING' ? '#FF5555' : '#54C8FF'}
                emissive={eveState === 'WARNING' ? '#FF5555' : '#54C8FF'}
                emissiveIntensity={0.45}
              />
            </mesh>
          </group>
        );
      })}

      {/* Floating Holographic Monitoring Screens */}
      <group ref={monitorsGroupRef}>
        {monitorConfigs.map((cfg, idx) => (
          <group key={idx} position={[cfg.x, cfg.y, cfg.z]} rotation={[0, cfg.ry, 0]}>
            <mesh>
              <planeGeometry args={[1.95, 1.2]} />
              <meshBasicMaterial
                map={monitorTextures[idx]}
                transparent
                opacity={0.44}
                side={THREE.DoubleSide}
              />
            </mesh>
            <mesh position={[0, 0, -0.03]}>
              <boxGeometry args={[2.04, 1.28, 0.04]} />
              <meshStandardMaterial color="#10151A" metalness={0.85} roughness={0.3} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Subtle Environmental Atmospheric Particles */}
      <points ref={dustRef} geometry={dustGeo}>
        <pointsMaterial
          color="#54C8FF"
          size={isSoftwareGl ? 0.045 : 0.032}
          transparent
          opacity={0.38}
          depthWrite={false}
        />
      </points>
    </group>
  );
}
