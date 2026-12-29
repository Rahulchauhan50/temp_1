uniform float uEnableGlow;

varying vec3 vColor;
varying float vAlpha;
varying float vGlow;

void main() {
  vec2 c = gl_PointCoord - vec2(0.5);
  float d = length(c);
  if (d > 0.5) discard;

  // Pinpoint illuminated drone core + soft anti-aliased outer halo (zero square pixels)
  float core = 1.0 - smoothstep(0.0, 0.23, d);
  float halo = (1.0 - smoothstep(0.09, 0.5, d)) * mix(0.18, 0.38, uEnableGlow);
  float alpha = clamp((core + halo) * vAlpha, 0.0, 1.0);
  if (alpha < 0.01) discard;

  vec3 col = vColor * (0.68 + 0.45 * core) * vGlow;
  gl_FragColor = vec4(col, alpha);
}
