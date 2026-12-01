uniform float uTime;
uniform vec3 uGridColor;
uniform vec3 uAccentColor;
uniform float uPulseSpeed;

varying vec2 vUv;
varying vec3 vWorldPos;

float gridLine(vec2 coord, float scale, float width) {
  vec2 p = coord * scale;
  vec2 grid = abs(fract(p - 0.5) - 0.5) / max(fwidth(p), vec2(0.0001));
  float line = min(grid.x, grid.y);
  return 1.0 - min(line / width, 1.0);
}

void main() {
  float dist = length(vWorldPos.xz);
  float radialFade = exp(-dist * 0.085);

  float majorGrid = gridLine(vWorldPos.xz, 0.45, 1.35);
  float minorGrid = gridLine(vWorldPos.xz, 1.8, 1.0) * 0.32;

  float ringWave = exp(-pow(fract(dist * 0.11 - uTime * uPulseSpeed * 0.16) - 0.5, 2.0) * 90.0);
  float centerAperture = smoothstep(4.2, 1.8, dist) * 0.35;

  vec3 col = uGridColor * (majorGrid * 0.65 + minorGrid) + uAccentColor * (ringWave * 0.85 + centerAperture);
  float alpha = clamp((majorGrid * 0.45 + minorGrid * 0.25 + ringWave * 0.42 + centerAperture * 0.5) * radialFade, 0.0, 0.82);

  gl_FragColor = vec4(col, alpha);
}
