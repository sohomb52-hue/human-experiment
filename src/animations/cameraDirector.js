const SCREEN_CAMERA_POSES = {
  landing: { pos: [0, 1.15, 8.5], lookAt: [0, 0.86, 0], fov: 44 },
  onboarding: { pos: [-1.4, 1.45, 7.6], lookAt: [0, 0.95, 0], fov: 45 },
  'control-room': { pos: [1.85, 1.8, 8.1], lookAt: [0, 0.85, -0.5], fov: 48 },
  categories: { pos: [-2.1, 1.65, 8.4], lookAt: [0.3, 0.85, -0.4], fov: 48 },
  archive: { pos: [2.2, 1.95, 8.6], lookAt: [-0.2, 0.9, -0.6], fov: 48 },
  classifications: { pos: [0, 2.35, 7.9], lookAt: [0, 1.0, 0], fov: 47 },
  settings: { pos: [-1.8, 1.5, 8.2], lookAt: [0, 0.95, -0.4], fov: 46 },
};

const EXPERIMENT_STAGE_POSES = {
  1: { pos: [0.9, 1.45, 7.1], lookAt: [0, 0.95, 0], fov: 45 },
  2: { pos: [-0.85, 1.25, 5.8], lookAt: [0, 1.0, 0], fov: 49 },
  3: { pos: [1.6, 1.75, 6.7], lookAt: [0, 0.9, 0], fov: 46 },
  4: { pos: [0, 1.18, 5.1], lookAt: [0, 1.02, 0], fov: 44 },
  5: { pos: [0, 2.25, 7.4], lookAt: [0, 0.95, 0], fov: 46 },
};

/**
 * Computes deterministic target camera pose from current app screen, stage, and pointer parallax.
 */
export function resolveCameraPose({ screen, stage = 1, pointerX = 0, pointerY = 0, reducedMotion = false }) {
  const base =
    screen === 'experiment'
      ? EXPERIMENT_STAGE_POSES[stage] || EXPERIMENT_STAGE_POSES[1]
      : SCREEN_CAMERA_POSES[screen] || SCREEN_CAMERA_POSES.landing;

  const px = reducedMotion ? 0 : Math.max(-1, Math.min(1, pointerX)) * 0.42;
  const py = reducedMotion ? 0 : Math.max(-1, Math.min(1, pointerY)) * 0.24;

  return {
    position: [base.pos[0] + px, base.pos[1] + py, base.pos[2]],
    lookAt: base.lookAt,
    fov: base.fov,
  };
}
