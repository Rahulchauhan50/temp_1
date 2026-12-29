uniform float uTime;
uniform float uCloudToSphere;
uniform float uMorph;
uniform float uRotation;
uniform float uTiltX;
uniform float uBreathing;
uniform float uPortraitBreathing;
uniform float uPixelRatio;
uniform float uShimmerIntensity;
uniform float uWavePos;
uniform float uWaveStrength;
uniform float uGroupScale;
uniform float uOpacity;
uniform float uEnableOrbital;
uniform float uSphereScale;
uniform vec3 uEnvColor;
uniform float uEnvStrength;

attribute vec3 aCloudPos;
attribute vec3 aSpherePos;
attribute vec3 aTargetPos;
attribute vec3 aSphereColor;
attribute vec3 aTargetColor;
// x: targetBrightness, y: delay, z: shimmerPhase, w: random
attribute vec4 aPack;
attribute float aSize;
attribute float aOrbital;
// 0.0 = locked core portrait, 0.5 = dispersed boundary, 1.0 = detached atmospheric aura
attribute float aRole;

varying vec3 vColor;
varying float vAlpha;
varying float vGlow;

mat3 rotY(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c);
}

mat3 rotX(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat3(1.0, 0.0, 0.0, 0.0, c, -s, 0.0, s, c);
}

void main() {
  float targetLum = aPack.x;
  float delay = aPack.y;
  float phase = aPack.z;
  float rnd = aPack.w;

  float c2s = clamp((uCloudToSphere - delay * 0.85) / max(1.0 - delay * 0.85, 0.001), 0.0, 1.0);
  float c2sE = c2s * c2s * (3.0 - 2.0 * c2s);

  float mp = clamp((uMorph - delay * 0.9) / max(1.0 - delay * 0.9, 0.001), 0.0, 1.0);
  float mpE = mp * mp * (3.0 - 2.0 * mp);

  // Rotating 3D sphere with halo orbital drift
  vec3 sLocal = aSpherePos * uBreathing * uSphereScale;
  if (aOrbital > 0.5 && uEnableOrbital > 0.5) {
    float orbitDrift = sin(uTime * (0.45 + rnd * 0.5) + phase) * 0.085;
    sLocal *= (1.0 + orbitDrift);
    sLocal.y += cos(uTime * 0.6 + phase) * 0.035;
  } else {
    sLocal *= (1.0 + sin(uTime * 0.85 + phase) * 0.008);
  }
  vec3 rotSphere = rotX(uTiltX) * (rotY(uRotation) * sLocal);

  float cArc = sin(c2sE * 3.14159265);
  vec3 cloudSwirl = vec3(
    sin(phase + rnd * 9.0) * 0.24,
    cos(phase * 1.2 + rnd * 7.0) * 0.2,
    sin(phase * 0.8) * 0.28
  ) * cArc;
  vec3 sphereState = mix(aCloudPos, rotSphere, c2sE) + cloudSwirl;

  // Gentle collective breathing scale applies smoothly to settled portrait
  vec3 targetPos = aTargetPos * mix(1.0, uPortraitBreathing, mpE);

  float mArc = sin(mpE * 3.14159265);
  float spiralAng = mArc * (rnd > 0.5 ? 1.0 : -1.0) * 0.55;
  vec3 midSwirl = vec3(
    cos(phase + spiralAng) * 0.14,
    sin(phase * 1.15 + spiralAng) * 0.12,
    sin(phase * 0.7 + rnd * 12.0) * 0.22
  ) * mArc;

  vec3 pos = mix(sphereState, targetPos, mpE) + midSwirl;

  // Role-aware living motion: core face stays razor-stable, boundary & aura gently drift
  float settled = smoothstep(0.88, 1.0, mpE);
  float isBoundary = smoothstep(0.25, 0.5, aRole) * (1.0 - smoothstep(0.55, 0.85, aRole));
  float isAura = smoothstep(0.75, 1.0, aRole);

  pos.x += sin(uTime * 0.85 + phase) * 0.0011 * settled;
  pos.y += cos(uTime * 0.74 + phase * 1.3) * 0.0011 * settled;

  if (isBoundary > 0.01) {
    pos.x += sin(uTime * (0.55 + rnd * 0.6) + phase) * 0.008 * isBoundary * settled;
    pos.y += (cos(uTime * (0.48 + rnd * 0.45) + phase) * 0.007 + sin(uTime * 0.3 + rnd * 8.0) * 0.006) * isBoundary * settled;
    pos.z += sin(uTime * 0.4 + phase * 1.7) * 0.012 * isBoundary * settled;
  }
  if (isAura > 0.01) {
    // Detached stardust floats gracefully upward and drifts gently sideways in 3D space
    float lift = mod(uTime * (0.045 + rnd * 0.04) + rnd, 1.0) - 0.5;
    pos.y += lift * 0.26 * isAura * settled;
    pos.x += sin(uTime * (0.35 + rnd * 0.4) + phase) * 0.055 * isAura * settled;
    pos.z += cos(uTime * 0.3 + phase * 1.4) * 0.06 * isAura * settled;
  }

  vec4 mvPosition = modelViewMatrix * vec4(pos * uGroupScale, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  float freq = 1.4 + rnd * 2.2;
  float shimmer = 1.0 + uShimmerIntensity * sin(uTime * freq + phase);
  float glint = pow(max(0.0, sin(uTime * 0.52 + rnd * 43.0)), 18.0) * 0.32;

  float sphereR = max(0.001, length(rotSphere.xy));
  float normZ = clamp(rotSphere.z / (0.45 * uSphereScale), -1.0, 1.0);
  float sphereRim = smoothstep(0.45, 1.0, clamp(sphereR / (0.45 * uSphereScale), 0.0, 1.0));
  float sphereDepth = mix(0.36, 1.0, (normZ + 1.0) * 0.5);
  float sphereGlow = (0.58 + sphereRim * 0.52) * sphereDepth * (aOrbital > 0.5 ? 0.85 : 1.0);

  // Subtle illumination wave primarily on core portrait
  float waveCoord = aTargetPos.y * 0.85 + aTargetPos.x * 0.35;
  float waveDist = abs(waveCoord - uWavePos);
  float waveBoost = exp(-waveDist * waveDist * 18.0) * uWaveStrength * settled * (1.0 - isAura);
  float portraitGlow = clamp(0.18 + targetLum * 0.88, 0.16, 1.06) * (1.0 + waveBoost * 0.4);

  float sphereSize = (aSize * 0.88 + 0.32) * (0.76 + sphereDepth * 0.45 + sphereRim * 0.2);
  float finalSize = mix(sphereSize, aSize, mpE);

  float dist = max(0.8, -mvPosition.z);
  float arcBoost = 1.0 + (cArc * 0.22 + mArc * 0.18);
  gl_PointSize = clamp(finalSize * uPixelRatio * (5.2 / dist) * arcBoost * (1.0 + waveBoost * 0.22), 1.05, 9.5);

  vec3 mixedCol = mix(aSphereColor, aTargetColor, mpE);
  // Subtle environmental firework tint reaches only detached aura & outer boundary particles (never core face!)
  float envMask = clamp((isAura * 0.85 + isBoundary * 0.32) * uEnvStrength * settled, 0.0, 0.55);
  mixedCol = mix(mixedCol, uEnvColor, envMask);
  // Sphere rim also picks up a gentle hint of nearby fireworks
  mixedCol = mix(mixedCol, uEnvColor, sphereRim * uEnvStrength * 0.2 * (1.0 - mpE));

  vColor = mix(mixedCol, vec3(1.0, 0.97, 0.95), clamp(waveBoost * 0.48 + glint * 0.65, 0.0, 0.7));
  vGlow = mix(sphereGlow, portraitGlow, mpE) * (shimmer + glint * 0.65);

  float sphereAlpha = (0.28 + sphereDepth * 0.56 + sphereRim * 0.16) * (aOrbital > 0.5 ? 0.72 : 1.0);
  // Detached aura particles softly fade in/out like fireflies
  float auraTwinkle = 0.48 + 0.52 * sin(uTime * (0.8 + rnd * 1.1) + phase);
  float portraitAlpha = (0.42 + targetLum * 0.56) * (1.0 + waveBoost * 0.18) * mix(1.0, auraTwinkle * 0.8, isAura);
  float launchFade = mix(0.65, 1.0, c2sE);
  vAlpha = launchFade * uOpacity * mix(sphereAlpha, portraitAlpha, mpE);
}
