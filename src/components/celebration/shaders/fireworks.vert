uniform float uPixelRatio;

attribute float aSize;
attribute float aAlpha;
attribute vec3 aColor;

varying vec3 vColor;
varying float vAlpha;
varying vec2 vWorldXY;

void main() {
  vColor = aColor;
  vAlpha = aAlpha;
  vWorldXY = position.xy;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  float dist = max(1.0, -mvPosition.z);
  gl_PointSize = clamp(aSize * uPixelRatio * (14.5 / dist), 1.2, 22.0);
  gl_Position = projectionMatrix * mvPosition;
}
