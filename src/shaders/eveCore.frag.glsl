uniform float uTime;
uniform float uAudioAmplitude;
uniform float uPulseIntensity;
uniform float uGlitch;
uniform vec3 uColorPrimary;
uniform vec3 uColorSecondary;

varying vec3 vNormalWorld;
varying vec3 vViewDir;
varying vec3 vLocalPos;
varying float vDisplacement;

void main() {
  vec3 N = normalize(vNormalWorld);
  vec3 V = normalize(vViewDir);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.35);

  float scanBand = 0.5 + 0.5 * sin(vLocalPos.y * 22.0 - uTime * (2.5 + uPulseIntensity * 3.0));
  float lattice = smoothstep(0.92, 0.99, abs(sin(vLocalPos.x * 11.0 + uTime * 0.6))) * 0.35;

  float coreHeat = clamp(0.45 + vDisplacement * 4.5 + uAudioAmplitude * 0.55, 0.0, 1.0);
  vec3 baseCol = mix(uColorSecondary * 0.38, uColorPrimary, coreHeat * 0.72 + scanBand * 0.28);

  if (uGlitch > 0.05) {
    float flicker = 0.8 + 0.2 * sin(uTime * 36.0 + vLocalPos.y * 12.0);
    baseCol *= mix(1.0, flicker, uGlitch);
  }

  vec3 rimGlow = mix(uColorSecondary, uColorPrimary, 0.45 + 0.55 * sin(uTime * 1.8)) * fresnel * (1.25 + uAudioAmplitude * 0.9);
  vec3 finalColor = baseCol + rimGlow + uColorPrimary * lattice * 0.45;

  float alpha = clamp(0.62 + fresnel * 0.36 + uPulseIntensity * 0.12, 0.0, 0.98);
  gl_FragColor = vec4(finalColor, alpha);
}
