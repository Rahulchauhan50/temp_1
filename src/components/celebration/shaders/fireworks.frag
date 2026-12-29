uniform float uProtectEnabled;
uniform vec2 uProtectCenter;
uniform vec2 uProtectRadius;

varying vec3 vColor;
varying float vAlpha;
varying vec2 vWorldXY;

void main() {
  if (vAlpha < 0.01) discard;
  vec2 c = gl_PointCoord - vec2(0.5);
  float d = length(c);
  if (d > 0.5) discard;

  // Soft elliptical exclusion dims sparks passing behind Rakhi's face so her eyes/smile stay crisp
  float protectMul = 1.0;
  if (uProtectEnabled > 0.5) {
    vec2 n = (vWorldXY - uProtectCenter) / max(vec2(0.1), uProtectRadius);
    float fd = length(n);
    protectMul = mix(0.18, 1.0, smoothstep(0.65, 1.25, fd));
  }

  float core = 1.0 - smoothstep(0.0, 0.34, d);
  float halo = (1.0 - smoothstep(0.06, 0.5, d)) * 0.78;
  vec3 vivid = vColor * (1.18 + 0.85 * core);
  gl_FragColor = vec4(vivid, clamp((core + halo) * vAlpha * protectMul, 0.0, 1.0));
}
