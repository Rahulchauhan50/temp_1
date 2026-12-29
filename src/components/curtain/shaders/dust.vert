uniform float uTime;
uniform float uPixelRatio;
uniform float uLift;

attribute float aSize;
attribute float aSpeed;
attribute float aPhase;
attribute float aBrightness;

varying float vAlpha;
varying float vShimmer;

void main() {
  vec3 pos = position;
  // Gentle slow floating drift + slight upward carry as the curtain lifts past
  pos.x += sin(uTime * (0.35 + aSpeed * 0.25) + aPhase) * 0.12;
  pos.y += mod(uTime * (0.045 + aSpeed * 0.045) + aPhase * 0.2, 1.0) * 0.28 + uLift * (0.28 + aSpeed * 0.22);

  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  float dist = max(0.8, -mvPosition.z);
  gl_PointSize = clamp(aSize * uPixelRatio * (18.5 / dist), 1.6, 15.0);

  vShimmer = 0.58 + 0.42 * sin(uTime * (1.8 + aSpeed * 1.9) + aPhase * 2.1);
  vAlpha = aBrightness;
  gl_Position = projectionMatrix * mvPosition;
}
