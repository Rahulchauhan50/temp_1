uniform float uMorph;
uniform float uTime;
uniform float uFieldReveal;
uniform float uCameraZ;
uniform float uFogStart;
uniform float uFogEnd;
uniform float uFogStrength;
uniform float uTextAspect;
uniform float uStretch;

attribute vec3 aInitialPos;
attribute vec3 aTargetPos;
attribute vec3 aArcOffset;
// x: delay (0..0.35), y: initRoll (rad), z: targetRoll (rad), w: driftPhase
attribute vec4 aParams;
// x: spaceScale (world width), y: heartScale (world width), z: baseOpacity, w: isHero (1 or 0)
attribute vec4 aMeta;
attribute vec3 aColor;

varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;
varying float vFog;
varying float vIsHero;

void main() {
  vUv = uv;
  vColor = aColor;
  vIsHero = aMeta.w;

  float delay = aParams.x;
  float span = max(0.05, 1.0 - delay);
  float localP = clamp((uMorph - delay) / span, 0.0, 1.0);
  float eased = localP * localP * (3.0 - 2.0 * localP);

  // Smooth curved 3D trajectory that hits exact endpoints at eased=0 and eased=1
  float arc = sin(eased * 3.14159265);
  vec3 pos = mix(aInitialPos, aTargetPos, eased) + aArcOffset * arc;

  // Subtle independent floating motion while suspended in 3D space
  float floatWeight = 1.0 - eased;
  float phase = aParams.w;
  if (aMeta.w > 0.5) {
    pos.y += sin(uTime * 1.65) * 0.05 * floatWeight;
    pos.x += cos(uTime * 1.1) * 0.02 * floatWeight;
  } else {
    pos.x += sin(uTime * 0.85 + phase) * 0.35 * floatWeight;
    pos.y += cos(uTime * 1.02 + phase * 1.3) * 0.32 * floatWeight;
    pos.z += sin(uTime * 0.65 + phase * 0.7) * 0.42 * floatWeight;
  }

  float angle = mix(aParams.y, aParams.z, eased);
  float wordW = mix(aMeta.x, aMeta.y, eased);
  float wordH = wordW / max(0.5, uTextAspect);

  // Subtle velocity-based horizontal stretch on near foreground words
  float depthToCam = max(0.25, uCameraZ - pos.z);
  float nearFactor = clamp(1.0 - (depthToCam - 6.0) / 38.0, 0.0, 1.0);
  float stretch = 1.0 + uStretch * nearFactor * (1.0 - aMeta.w) * floatWeight * 0.16;

  // Camera-facing billboard in view space keeps every word sharp and readable
  vec4 mvCenter = modelViewMatrix * vec4(pos, 1.0);
  float c = cos(angle);
  float s = sin(angle);
  vec2 scaled = vec2(position.x * wordW * stretch, position.y * wordH);
  vec2 rotated = vec2(scaled.x * c - scaled.y * s, scaled.x * s + scaled.y * c);
  mvCenter.xy += rotated;

  gl_Position = projectionMatrix * mvCenter;

  // Smooth fade as words approach the near plane so nothing pops harshly at the lens
  float nearFade = smoothstep(1.5, 7.5, depthToCam);
  float farFog = clamp((depthToCam - uFogStart) / max(1.0, uFogEnd - uFogStart), 0.0, 1.0);
  vFog = farFog * uFogStrength * floatWeight;

  float reveal = mix(uFieldReveal, 1.0, aMeta.w);
  float settledAlpha = mix(aMeta.z, 1.0, eased);
  float nearWeight = mix(nearFade, 1.0, max(aMeta.w, eased));
  float depthFade = 1.0 - farFog * 0.38 * uFogStrength * floatWeight;
  vAlpha = settledAlpha * reveal * nearWeight * depthFade;
}
