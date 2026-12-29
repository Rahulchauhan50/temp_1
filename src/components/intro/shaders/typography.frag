uniform sampler2D uMap;
uniform vec3 uFogColor;
uniform float uHeroGlow;
uniform float uSoftness;

varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;
varying float vFog;
varying float vIsHero;

void main() {
  vec4 tex = texture2D(uMap, vUv);
  float cov = tex.a;
  if (cov < 0.02 || vAlpha < 0.01) discard;

  // Subtle soft glow halo around the opening hero word
  vec3 tint = mix(vColor, uFogColor, vFog);
  if (vIsHero > 0.5 && uHeroGlow > 0.01) {
    tint = mix(tint, vec3(0.95, 0.36, 0.62), 0.14 * uHeroGlow);
  }

  float alpha = cov * vAlpha * (1.0 - uSoftness * 0.12);
  gl_FragColor = vec4(tint, alpha);
}
