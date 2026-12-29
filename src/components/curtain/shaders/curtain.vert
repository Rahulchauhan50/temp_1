uniform float uTime;
uniform float uOpen;
uniform float uSide;
uniform float uCompression;
uniform float uFoldDepth;
uniform float uFoldFrequency;
uniform float uWaveStrength;
uniform float uPlaneWidth;
uniform float uPlaneHeight;
uniform float uVisHeight;

varying vec2 vUv;
varying float vSeam;
varying vec3 vNormalView;
varying float vFoldCrest;

const float PI = 3.14159265359;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float foldProfile(float seamT, float v, out float crest) {
  // Subtle organic per-fold spacing & depth irregularity so pleats never look stamped
  float irregular = valueNoise(vec2(seamT * 5.2 + (uSide * 1.7 + 4.3), v * 1.4 + 2.1)) - 0.5;
  float phaseWarp = irregular * 0.42;
  float sFreq = seamT * uFoldFrequency * 2.0 * PI + phaseWarp;

  float primaryFold = sin(sFreq);
  float secondaryFold = sin(sFreq * 2.08 + 1.15) * 0.26;
  float subtleFold = sin(sFreq * 4.2 + 2.2) * 0.07;

  float organic = (valueNoise(vec2(seamT * 3.6 + uTime * 0.04, v * 2.8)) - 0.5) * 0.2;

  float raw = primaryFold + secondaryFold + subtleFold + organic;
  crest = clamp(raw * 0.5 + 0.5, 0.0, 1.0);
  return raw;
}

vec3 computePanelPos(vec2 uv, out float crest, out float seamT) {
  // s = 0 at the inner center seam, s = 1 at the outer edge
  seamT = uSide < 0.0 ? (1.0 - uv.x) : uv.x;

  float openEnv = sin(clamp(uOpen, 0.0, 1.0) * PI);
  float lower = 1.0 - uv.y;

  // Lower drape trails slightly behind the overhead track pull for classic weighted parting curve
  float trailLag = (0.14 * pow(lower, 1.15) + sin(uv.y * PI) * 0.035) * openEnv;
  float localOpen = clamp(uOpen - trailLag, 0.0, 1.0);

  // Subtle overlap at x = 0 when closed so zero bright seam slit ever flashes
  float innerStart = -0.008 * uPlaneWidth;
  float innerEnd = 0.58 * uPlaneWidth;
  float curInner = mix(innerStart, innerEnd, localOpen);

  float outerStart = 0.56 * uPlaneWidth;
  float outerEnd = 0.68 * uPlaneWidth;
  float curOuter = mix(outerStart, outerEnd, smoothstep(0.32, 1.0, uOpen));

  // Accordion horizontal compression concentrates pleats toward the outer wall as panels part
  float gatherPow = 1.0 + uCompression * 0.58 * openEnv;
  float sGathered = 1.0 - pow(max(0.0, 1.0 - seamT), gatherPow);

  // Gentle traveling silk/velvet ripple along the inner seam & hem during anticipation and parting
  float ripple = sin(uv.y * 9.5 - uTime * 3.2 + uSide * 0.35)
    * uWaveStrength * (0.28 + 0.72 * openEnv) * (1.0 - seamT * 0.72);

  float x = uSide * (mix(curInner, curOuter, sGathered) - ripple * uPlaneWidth * 0.22);

  // Full vertical coverage with gentle hem undulation
  float hemWave = sin(seamT * 7.5 + uTime * 2.6) * uWaveStrength * 0.32 * openEnv * lower;
  float yBottom = -uVisHeight * 0.535;
  float yTop = uVisHeight * 0.56;
  float y = mix(yBottom, yTop, uv.y) + hemWave * uPlaneHeight;

  // Vertical pleat Z-depth softens slightly right at the bottom hem and deepens subtly when gathering
  float rawFold = foldProfile(seamT, uv.y, crest);
  float hemSoften = mix(0.55, 1.0, smoothstep(0.0, 0.08, uv.y));
  float depthScale = uFoldDepth * hemSoften * (0.94 + 0.14 * lower) * (1.0 + 0.26 * uCompression * openEnv);
  float swayZ = sin(uv.y * 6.0 - uTime * 2.1 + seamT * 3.0) * uWaveStrength * 0.65 * openEnv * (1.0 - seamT * 0.5);
  float z = rawFold * depthScale + swayZ;

  return vec3(x, y, z);
}

void main() {
  vUv = uv;

  float crest = 0.5;
  float seamT = 0.0;
  vec3 displaced = computePanelPos(uv, crest, seamT);

  // Finite-difference displaced normals pointing +Z toward camera for both left & right panels
  float eps = 0.005;
  float cU = 0.0;
  float sU = 0.0;
  vec3 pU = computePanelPos(vec2(min(1.0, uv.x + eps), uv.y), cU, sU);
  vec3 pU0 = computePanelPos(vec2(max(0.0, uv.x - eps), uv.y), cU, sU);
  vec3 pV = computePanelPos(vec2(uv.x, min(1.0, uv.y + eps)), cU, sU);
  vec3 pV0 = computePanelPos(vec2(uv.x, max(0.0, uv.y - eps)), cU, sU);

  vec3 objNormal = cross(pU - pU0, pV - pV0);
  objNormal.x *= 1.85;
  objNormal.y *= 1.25;
  objNormal = normalize(objNormal);

  vNormalView = normalize(normalMatrix * objNormal);
  vFoldCrest = crest;
  vSeam = seamT;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
}
