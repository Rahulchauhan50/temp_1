import * as THREE from 'three';

export interface WordTextureResult {
  texture: THREE.CanvasTexture;
  aspect: number;
  inkWidthRatio: number;
  inkHeightRatio: number;
}

/** Renders ONE high-resolution white word texture shared across all instanced particles. */
export function createWordTexture(
  text: string,
  fontFamily: string,
  fontWeight: number,
  maxAnisotropy = 4,
): WordTextureResult {
  const width = 1024;
  const height = 384;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    const fallback = new THREE.CanvasTexture(canvas);
    return { texture: fallback, aspect: width / height, inkWidthRatio: 0.8, inkHeightRatio: 0.7 };
  }

  // Fit font cleanly with comfortable anti-aliasing margin inside 1024x384
  const probeSize = 200;
  ctx.font = `${fontWeight} ${probeSize}px ${fontFamily}`;
  ctx.textRendering = 'geometricPrecision';
  const probe = ctx.measureText(text);
  const probeW = Math.max(10, probe.actualBoundingBoxLeft + probe.actualBoundingBoxRight);
  const probeH = Math.max(10, probe.actualBoundingBoxAscent + probe.actualBoundingBoxDescent);

  const scale = Math.min((width * 0.88) / probeW, (height * 0.76) / probeH);
  const fontSize = probeSize * scale;

  ctx.clearRect(0, 0, width, height);
  ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
  ctx.textRendering = 'geometricPrecision';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  const m = ctx.measureText(text);
  const inkW = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  const inkH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  const drawX = (width - inkW) * 0.5 + m.actualBoundingBoxLeft;
  const drawY = (height - inkH) * 0.5 + m.actualBoundingBoxAscent;

  // White alpha mask; exact rose/magenta sRGB tint comes from per-instance GLSL color
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, drawX, drawY);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  texture.needsUpdate = true;

  return {
    texture,
    aspect: width / height,
    inkWidthRatio: inkW / width,
    inkHeightRatio: inkH / height,
  };
}
