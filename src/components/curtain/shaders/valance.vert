uniform float uTime;
uniform float uValanceLift;
uniform float uPlaneWidth;
uniform float uVisHeight;
uniform float uAssemblyHeight;

varying vec2 vUv;

void main() {
  vUv = uv;

  // Covers top band of viewport (z slightly in front of main parting panels) and lifts cleanly off-screen
  float topStart = uVisHeight * 0.505;
  float liftOffset = uValanceLift * (uAssemblyHeight + uVisHeight * 0.08);
  float bottomY = topStart - uAssemblyHeight + liftOffset;
  float topY = topStart + liftOffset;

  float x = (uv.x - 0.5) * uPlaneWidth;
  float y = mix(bottomY, topY, uv.y);
  // Subtle billowing forward wave as the valance sweeps upward
  float z = 0.2 + sin(uv.x * 9.0 + uTime * 2.5) * 0.015 * sin(uValanceLift * 3.14159265) * (1.0 - uv.y);

  gl_Position = projectionMatrix * modelViewMatrix * vec4(x, y, z, 1.0);
}
