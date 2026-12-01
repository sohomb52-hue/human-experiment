uniform float uTime;
uniform float uAudioAmplitude;
uniform float uPulseIntensity;
uniform float uGlitch;

varying vec3 vNormalWorld;
varying vec3 vViewDir;
varying vec3 vLocalPos;
varying float vDisplacement;

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float organicWave(vec3 p, float t) {
  float w1 = sin(p.x * 3.4 + t * 1.4) * cos(p.y * 3.1 - t * 1.1);
  float w2 = sin(p.z * 4.2 + t * 1.9) * cos(p.x * 2.5 + p.y * 2.7);
  float w3 = sin((p.x + p.y + p.z) * 5.0 - t * 2.4);
  return (w1 * 0.5 + w2 * 0.35 + w3 * 0.15);
}

void main() {
  vLocalPos = position;
  float wave = organicWave(position, uTime);
  float glitchSpike = uGlitch > 0.01
    ? step(0.84, fract(sin(position.y * 19.0 + floor(uTime * 14.0)) * 43758.5453)) * uGlitch * 0.12
    : 0.0;

  float disp = wave * (0.045 + uPulseIntensity * 0.055 + uAudioAmplitude * 0.14) + glitchSpike;
  vDisplacement = disp;

  vec3 displaced = position + normal * disp;
  vec4 worldPosition = modelMatrix * vec4(displaced, 1.0);
  vNormalWorld = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - worldPosition.xyz);

  gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
