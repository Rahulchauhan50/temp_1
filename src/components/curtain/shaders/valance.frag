uniform float uTime;
uniform float uAspect;
uniform float uSwagCount;
uniform float uValanceH;
uniform float uSwagDrop;
uniform float uJabotDrop;
uniform float uEnableTexture;
uniform float uEnableSwagTrim;
uniform float uEnableLighting;

uniform vec3 uShadowColor;
uniform vec3 uDarkBurgundy;
uniform vec3 uBaseColor;
uniform vec3 uRichCrimson;
uniform vec3 uHighlightColor;
uniform vec3 uRoseHighlight;
uniform vec3 uTrimColor;
uniform vec3 uTrimHighlight;

varying vec2 vUv;

const float PI = 3.14159265359;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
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

vec3 shadeVelvet(float foldVal, vec2 uv, float lightBias) {
  float ao = smoothstep(0.04, 0.94, foldVal);
  float crevice = pow(1.0 - ao, 1.65);

  vec3 col = mix(uShadowColor, uDarkBurgundy, smoothstep(0.0, 0.34, ao));
  col = mix(col, uBaseColor, smoothstep(0.22, 0.62, ao) * (0.58 + 0.42 * lightBias));
  col = mix(col, uRichCrimson, smoothstep(0.42, 0.88, ao) * (0.42 + 0.58 * lightBias));
  col = mix(col, uHighlightColor, pow(smoothstep(0.56, 1.0, ao), 1.55) * 0.66 * lightBias);
  col = mix(col, uRoseHighlight, pow(smoothstep(0.75, 1.0, ao), 2.1) * 0.24 * lightBias);
  col *= mix(1.0, 0.34, crevice);

  if (uEnableTexture > 0.5) {
    float g = (noise2(uv * vec2(260.0, 140.0)) - 0.5) * 0.06;
    col *= (1.0 + g);
  }
  return col;
}

void main() {
  // d = 0 at very top edge of screen, d = 1 at bottom of valance assembly
  float d = 1.0 - vUv.y;
  float x = vUv.x;

  // Soft stage spotlight across top center matching the main drapes
  float spot = 1.0;
  if (uEnableLighting > 0.5) {
    float cx = (x - 0.5) * 1.45;
    spot = 0.78 + 0.36 * exp(-cx * cx * 2.2) * (1.0 + 0.04 * sin(uTime * 1.3));
  }

  vec3 outCol = vec3(0.0);
  float outAlpha = 0.0;

  // --- Layer 1 (Back): Cascading side jabot tails on far left & far right ---
  float edgeDist = min(x, 1.0 - x);
  float jabotWidth = uAspect < 0.75 ? 0.14 : 0.095;
  if (edgeDist < jabotWidth * 1.15) {
    float jt = clamp(edgeDist / jabotWidth, 0.0, 1.0);
    // Tapered cascading hem curving upward toward the inner side
    float jabotHem = uValanceH + uJabotDrop * pow(1.0 - jt, 0.85)
      + sin(jt * 11.0) * 0.018;
    float jMask = (1.0 - smoothstep(jabotHem - 0.012, jabotHem + 0.008, d))
      * (1.0 - smoothstep(0.92, 1.04, jt));
    if (jMask > 0.001) {
      float jFold = sin((edgeDist / max(0.01, jabotWidth)) * 4.5 * PI + d * 2.8) * 0.5 + 0.5;
      vec3 jCol = shadeVelvet(jFold, vec2(x * 1.6, d), 0.76) * spot * 0.88;
      if (uEnableSwagTrim > 0.5) {
        float trim = smoothstep(jabotHem - 0.036, jabotHem - 0.026, d)
          * (1.0 - smoothstep(jabotHem - 0.016, jabotHem - 0.008, d));
        jCol = mix(jCol, mix(uTrimColor * 0.65, uTrimHighlight, jFold * 0.85), trim * 0.82);
      }
      outCol = mix(outCol, jCol, jMask);
      outAlpha = max(outAlpha, jMask);
    }
    // Soft shadow cast downward from jabots onto main drapes
    float jShadow = smoothstep(jabotHem + 0.08, jabotHem, d) * (1.0 - smoothstep(0.9, 1.05, jt)) * 0.42;
    outAlpha = max(outAlpha, jShadow * (1.0 - jMask));
  }

  // --- Layer 2 (Middle): Iconic scalloped swags (festoons) with concentric curved folds ---
  float n = max(2.0, uSwagCount);
  float sPos = x * n;
  float idx = floor(sPos);
  // Check neighboring swags so overlapping scalloped edges layer cleanly like real theatre drapery
  for (int o = -1; o <= 1; o++) {
    float si = idx + float(o);
    if (si < -0.5 || si >= n + 0.5) continue;
    float localX = sPos - si;
    // Slight horizontal overlap widens each festoon naturally
    float uSwag = (localX - 0.5) / 1.08 + 0.5;
    if (uSwag < 0.0 || uSwag > 1.0) continue;

    float arch = pow(max(0.0, sin(uSwag * PI)), 0.76);
    float gentleRipple = sin(uTime * 1.9 + si * 1.7 + uSwag * 6.0) * 0.008;
    float bottomEdge = uValanceH * 0.86 + uSwagDrop * arch + gentleRipple;

    // Soft cast shadow just below each festoon arch onto the main panels underneath
    float dropShadow = smoothstep(bottomEdge + 0.075, bottomEdge, d) * 0.48 * arch;
    if (dropShadow > 0.001 && d > bottomEdge - 0.01) {
      outCol = mix(outCol, vec3(0.04, 0.0, 0.015), dropShadow * (1.0 - outAlpha * 0.6));
      outAlpha = max(outAlpha, dropShadow);
    }

    float mask = 1.0 - smoothstep(bottomEdge - 0.014, bottomEdge + 0.005, d);
    if (mask > 0.001) {
      // Normalized depth along the swag creates authentic concentric U-shaped festoon pleats
      float tArch = clamp((d - uValanceH * 0.5) / max(0.04, bottomEdge - uValanceH * 0.5), 0.0, 1.0);
      float foldWave = sin(tArch * 5.5 * 2.0 * PI + sin(uSwag * PI) * 0.6) * 0.5 + 0.5;
      float gatherShade = smoothstep(0.0, 0.25, uSwag) * smoothstep(1.0, 0.75, uSwag);
      float lightBias = 0.65 + 0.35 * gatherShade * (0.7 + 0.3 * sin(tArch * PI));
      vec3 swagCol = shadeVelvet(foldWave, vec2(uSwag, tArch), lightBias) * spot;

      // Darken corners where adjacent festoons tuck tightly into each other
      float tuckAO = 1.0 - 0.45 * pow(max(0.0, 1.0 - gatherShade), 1.6);
      swagCol *= tuckAO;

      // Thin antique gold trim curving smoothly along the bottom festoon rim
      if (uEnableSwagTrim > 0.5) {
        float trimBand = smoothstep(bottomEdge - 0.044, bottomEdge - 0.032, d)
          * (1.0 - smoothstep(bottomEdge - 0.018, bottomEdge - 0.008, d));
        float trimLine = smoothstep(bottomEdge - 0.062, bottomEdge - 0.056, d)
          * (1.0 - smoothstep(bottomEdge - 0.050, bottomEdge - 0.044, d));
        float gMask = clamp(trimBand * 0.92 + trimLine * 0.55, 0.0, 1.0);
        vec3 gCol = mix(uTrimColor * 0.64, uTrimHighlight, 0.45 + 0.55 * foldWave * gatherShade);
        swagCol = mix(swagCol, gCol, gMask);
      }

      // Crisp dark inner shadow edge right along the overlapping lower swag lip
      float lipShade = 1.0 - smoothstep(bottomEdge - 0.012, bottomEdge + 0.002, d);
      swagCol *= mix(0.76, 1.0, lipShade);

      outCol = mix(outCol, swagCol, mask);
      outAlpha = max(outAlpha, mask);
    }
  }

  // --- Layer 3 (Front): Straight pleated top valance pelmet ---
  float pelmetEdge = uValanceH + sin(x * 46.0 + uTime * 1.1) * 0.004;
  float pelmetShadow = smoothstep(pelmetEdge + 0.06, pelmetEdge, d) * 0.54;
  if (pelmetShadow > 0.001 && d > pelmetEdge - 0.01) {
    outCol = mix(outCol, vec3(0.03, 0.0, 0.01), pelmetShadow);
    outAlpha = max(outAlpha, pelmetShadow);
  }

  float pMask = 1.0 - smoothstep(pelmetEdge - 0.01, pelmetEdge + 0.006, d);
  if (pMask > 0.001) {
    float pFreq = (uAspect < 0.75 ? 18.0 : 30.0) * 2.0 * PI;
    float pFold = (sin(x * pFreq) * 0.78 + sin(x * pFreq * 2.0 + 1.1) * 0.22) * 0.5 + 0.5;
    vec3 pCol = shadeVelvet(pFold, vec2(x * 2.0, d * 2.0), 0.92) * spot;

    if (uEnableSwagTrim > 0.5) {
      float pTrim = smoothstep(pelmetEdge - 0.034, pelmetEdge - 0.025, d)
        * (1.0 - smoothstep(pelmetEdge - 0.015, pelmetEdge - 0.008, d));
      pCol = mix(pCol, mix(uTrimColor * 0.65, uTrimHighlight, pFold * 0.85), pTrim * 0.88);
    }

    outCol = mix(outCol, pCol, pMask);
    outAlpha = max(outAlpha, pMask);
  }

  if (outAlpha < 0.01) discard;
  gl_FragColor = vec4(outCol, clamp(outAlpha, 0.0, 1.0));
  #include <colorspace_fragment>
}
