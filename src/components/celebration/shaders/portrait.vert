uniform float uTime;
uniform float uProgress;
uniform float uOpacity;
uniform float uPixelRatio;
uniform float uShimmerIntensity;
uniform float uWavePos;
uniform float uWaveStrength;
uniform float uGroupScale;

attribute vec3 aStartPosition;
attribute vec3 aTargetPosition;
attribute vec3 aCurveOffset;
attribute vec3 aColor;
attribute float aBrightness;
attribute float aSize;
attribute float aDelay;
attribute float aShimmerPhase;
attribute float aRandom;

varying vec3 vColor;
varying float vAlpha;
varying float vGlow;

void main() {
  float localP = clamp((uProgress - aDelay) / max(1.0 - aDelay, 0.001), 0.0, 1.0);
  // Smooth ease-out landing so drones decelerate delicately into exact facial positions
  float eased = 1.0 - pow(1.0 - localP, 3.0);

  vec3 pos = mix(aStartPosition, aTargetPosition, eased);

  // Curved drone trajectory + subtle mid-flight turbulence that settles to exactly 0 at landing
  float arc = sin(localP * 3.14159265);
  float turb = pow(1.0 - localP, 1.6);
  pos += aCurveOffset * arc * 0.55;
  pos.x += sin(uTime * 1.9 + aRandom * 18.0) * 0.06 * turb;
  pos.y += cos(uTime * 1.6 + aRandom * 23.0) * 0.06 * turb;
  pos.z += sin(uTime * 1.2 + aRandom * 14.0) * 0.12 * turb;

  // Living micro-drift once settled (tiny enough to never distort facial likeness)
  float settled = smoothstep(0.92, 1.0, localP);
  pos.x += sin(uTime * 0.9 + aShimmerPhase) * 0.0016 * settled;
  pos.y += cos(uTime * 0.78 + aShimmerPhase * 1.3) * 0.0016 * settled;

  vec3 worldPos = pos * uGroupScale;
  vec4 mvPosition = modelViewMatrix * vec4(worldPos, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  // Independent subtle drone shimmer + occasional soft glint
  float freq = 1.4 + aRandom * 2.2;
  float shimmer = 1.0 + uShimmerIntensity * sin(uTime * freq + aShimmerPhase) * settled;
  float glint = pow(max(0.0, sin(uTime * 0.55 + aRandom * 41.0)), 18.0) * 0.28 * settled;

  // Synchronized bottom-to-top / diagonal illumination wave
  float waveCoord = aTargetPosition.y * 0.85 + aTargetPosition.x * 0.35;
  float waveDist = abs(waveCoord - uWavePos);
  float waveBoost = exp(-waveDist * waveDist * 18.0) * uWaveStrength * settled;

  // Scale point size consistently with perspective distance and device pixel ratio
  float dist = max(0.8, -mvPosition.z);
  float flightBoost = 1.0 + arc * 0.35;
  gl_PointSize = clamp(aSize * uPixelRatio * (5.2 / dist) * flightBoost * (1.0 + waveBoost * 0.25), 1.05, 9.5);

  vColor = mix(aColor, vec3(1.0, 0.97, 0.93), clamp(waveBoost * 0.5 + glint, 0.0, 0.7));
  // True photographic tonal range keeps skin sculpted, necklace detailed & highlights luminous
  vGlow = clamp(0.1 + aBrightness * 0.96, 0.08, 1.18) * (shimmer + glint + waveBoost * 0.45);

  // Fade launched drones in softly right as they start rising
  float launchFade = smoothstep(0.0, 0.14, localP);
  vAlpha = launchFade * uOpacity * (0.24 + aBrightness * 0.68) * (1.0 + waveBoost * 0.22);
}
