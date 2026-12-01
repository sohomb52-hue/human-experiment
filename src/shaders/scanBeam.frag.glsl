uniform float uTime;
uniform vec3 uBeamColor;
uniform float uIntensity;

varying vec2 vUv;
varying vec3 vWorldPos;

void main() {
  float scan = 0.5 + 0.5 * sin(vUv.y * 42.0 - uTime * 3.8);
  float edgeFade = sin(vUv.y * 3.14159265);
  float arcMask = 0.65 + 0.35 * sin(vUv.x * 12.56637 + uTime * 2.2);

  float alpha = edgeFade * (0.14 + scan * 0.22) * arcMask * uIntensity;
  vec3 col = uBeamColor * (0.9 + scan * 0.6);

  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.72));
}
