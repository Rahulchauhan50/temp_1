uniform float uOpacity;
uniform vec3 uGoldColor;
uniform vec3 uGoldHighlight;

varying float vAlpha;
varying float vShimmer;

void main() {
  vec2 c = gl_PointCoord - vec2(0.5);
  float d = length(c);
  if (d > 0.5) discard;

  float core = 1.0 - smoothstep(0.0, 0.28, d);
  float halo = (1.0 - smoothstep(0.04, 0.5, d)) * 0.72;
  vec3 col = mix(uGoldColor * 0.92, uGoldHighlight, core);
  gl_FragColor = vec4(col, clamp((core + halo) * vAlpha * vShimmer * uOpacity * 1.25, 0.0, 1.0));
  #include <colorspace_fragment>
}
