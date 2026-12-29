uniform float uTime;
uniform float uOpen;
uniform float uSide;
uniform float uEnableTexture;
uniform float uEnableTrim;
uniform float uEnableSeamTrim;
uniform float uEnableLighting;
uniform float uAspect;

uniform vec3 uShadowColor;
uniform vec3 uDarkBurgundy;
uniform vec3 uBaseColor;
uniform vec3 uRichCrimson;
uniform vec3 uHighlightColor;
uniform vec3 uRoseHighlight;
uniform vec3 uTrimColor;
uniform vec3 uTrimHighlight;

varying vec2 vUv;
varying float vSeam;
varying vec3 vNormalView;
varying float vFoldCrest;

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec3 N = normalize(vNormalView);
  vec3 V = vec3(0.0, 0.0, 1.0);

  // Soft warm overhead stage spotlight angled gently across the vertical pleats
  float lightDrift = sin(uTime * 0.9) * 0.08 * uEnableLighting;
  vec3 keyDir = normalize(vec3(0.18 + lightDrift, 0.62, 0.76));
  vec3 rimDir = normalize(vec3(-0.38, 0.34, 0.86));

  float NdotL = clamp(dot(N, keyDir), 0.0, 1.0);
  float wrapKey = clamp((dot(N, keyDir) + 0.32) / 1.32, 0.0, 1.0);
  float NdotR = clamp(dot(N, rimDir), 0.0, 1.0);

  float fresnel = pow(clamp(1.0 - max(0.0, dot(N, V)), 0.0, 1.0), 2.35);
  float foldAO = smoothstep(0.05, 0.92, vFoldCrest);
  float deepCrevice = pow(1.0 - foldAO, 1.75);

  float velvetNap = 1.0;
  if (uEnableTexture > 0.5) {
    float grainFine = noise2(vec2(vSeam, vUv.y) * vec2(190.0, 220.0)) - 0.5;
    float weave = sin(vSeam * 280.0) * sin(vUv.y * 580.0) * 0.018;
    float mottle = (noise2(vec2(vSeam * 10.0, vUv.y * 12.0)) - 0.5) * 0.085;
    velvetNap = 1.0 + grainFine * 0.065 + weave + mottle;
  }

  // Exact royal burgundy velvet palette from recessed shadow to soft rose highlight
  vec3 velvet = mix(uShadowColor, uDarkBurgundy, smoothstep(0.0, 0.34, foldAO));
  velvet = mix(velvet, uBaseColor, smoothstep(0.24, 0.62, foldAO) * (0.55 + 0.45 * wrapKey));
  velvet = mix(velvet, uRichCrimson, smoothstep(0.42, 0.86, foldAO) * (0.38 + 0.62 * NdotL));

  float crestGlow = pow(smoothstep(0.55, 1.0, foldAO), 1.65) * (0.35 + 0.65 * NdotL);
  velvet = mix(velvet, uHighlightColor, crestGlow * 0.68);
  velvet = mix(velvet, uRoseHighlight, fresnel * (0.18 + 0.38 * foldAO) * NdotR);

  velvet *= mix(1.0, 0.38, deepCrevice);
  velvet *= velvetNap;

  // Approximate global viewport X coordinate across left/right halves for unified stage spotlight & vignette
  float globalX = uSide < 0.0 ? (0.5 - vSeam * 0.5) : (0.5 + vSeam * 0.5);

  if (uEnableLighting > 0.5) {
    vec2 spotCoord = vec2((globalX - 0.5) * 1.45, (vUv.y - 0.54) * 1.25);
    float spot = exp(-dot(spotCoord, spotCoord) * 2.1);
    float vignette = 1.0 - smoothstep(0.32, 0.94, length((vec2(globalX, vUv.y) - vec2(0.5, 0.48)) * vec2(1.18, 1.1)));
    float breathe = 1.0 + 0.055 * sin(uTime * 1.4 + uOpen * 3.14159);
    velvet *= (0.64 + 0.46 * vignette) * (0.86 + 0.34 * spot * breathe);
    velvet += vec3(0.06, 0.032, 0.012) * spot * foldAO * (0.65 + 0.35 * NdotL);
  }

  // Subtle vertical center-seam contact shadow while the panels are nearly closed
  float seamShadowWeight = (1.0 - smoothstep(0.02, 0.14, uOpen));
  float seamAO = (1.0 - smoothstep(0.0, 0.055, vSeam)) * 0.58 * seamShadowWeight;
  velvet *= (1.0 - seamAO);

  vec3 col = velvet;

  // Delicate thin royal gold trim along bottom hem & inner meeting seam edge
  float ux = vSeam * max(0.45, uAspect) * 12.0;
  float goldLight = (0.48 + 0.65 * foldAO) * (0.65 + 0.5 * NdotL);
  vec3 goldBase = mix(uTrimColor * 0.62, uTrimHighlight, clamp(goldLight * 0.88, 0.0, 1.0));

  if (uEnableTrim > 0.5) {
    float lowerHem = smoothstep(0.036, 0.040, vUv.y) * (1.0 - smoothstep(0.046, 0.052, vUv.y));
    float upperHairline = smoothstep(0.064, 0.0665, vUv.y) * (1.0 - smoothstep(0.0685, 0.071, vUv.y));

    float archPattern = abs(sin(ux * 3.14159265));
    float scallop = smoothstep(0.051, 0.0535, vUv.y - archPattern * 0.008)
      * (1.0 - smoothstep(0.0555, 0.058, vUv.y - archPattern * 0.008));
    float bead = (1.0 - smoothstep(0.08, 0.22, abs(fract(ux) - 0.5)))
      * (1.0 - smoothstep(0.002, 0.0055, abs(vUv.y - 0.046)));

    float ropeTwist = 0.76 + 0.24 * sin(ux * 32.0 + vUv.y * 220.0);
    float goldMask = clamp(lowerHem * 0.96 + upperHairline * 0.66 + scallop * 0.72 + bead * 0.8, 0.0, 1.0);
    col = mix(col, goldBase * ropeTwist, goldMask);

    // Subtle diamond filigree accent band above the hem
    float bandMask = smoothstep(0.078, 0.09, vUv.y) * (1.0 - smoothstep(0.118, 0.134, vUv.y));
    vec2 cell = vec2(fract(ux * 0.9) - 0.5, (vUv.y - 0.106) * 34.0);
    float diamond = 1.0 - smoothstep(0.28, 0.42, abs(cell.x) + abs(cell.y));
    col = mix(col, uTrimColor * (0.68 + 0.45 * foldAO), diamond * bandMask * 0.22);
  }

  // Thin vertical gold braid framing the inner parting seam as it opens
  if (uEnableSeamTrim > 0.5) {
    float seamW = clamp(0.0075 / max(0.75, uAspect * 0.85), 0.004, 0.009);
    float seamBraid = smoothstep(0.001, seamW * 0.4, vSeam) * (1.0 - smoothstep(seamW * 0.95, seamW * 1.45, vSeam));
    float braidBead = 0.8 + 0.2 * sin(vUv.y * 190.0);
    col = mix(col, goldBase * braidBead, seamBraid * 0.72);
  }

  // Smooth antialiased vertical seam edge and bottom hem
  float seamAlpha = smoothstep(0.0, 0.0035, vSeam);
  float hemAlpha = smoothstep(0.0, 0.004, vUv.y);
  float bottomLip = 1.0 - smoothstep(0.0, 0.024, vUv.y);
  col *= mix(1.0, 0.72, bottomLip * (1.0 - uEnableTrim * 0.5));

  gl_FragColor = vec4(col, seamAlpha * hemAlpha);
  #include <colorspace_fragment>
}
