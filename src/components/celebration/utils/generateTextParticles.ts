import { createSeededRng, generateDroneFlightPath } from './generateFlightPaths';
import type { ParticleCloudData } from './generatePortraitParticles';

function hexToRgb01(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/**
 * Renders greeting typography onto an offscreen canvas and adaptively samples illuminated
 * particle positions matching its exact letterforms in normalized world height = 1.0 space.
 */
export function generateTextParticles(
  text: string,
  fontFamily: string,
  fontWeight: number,
  fontStyle: 'normal' | 'italic',
  particleCount: number,
  colorHex: string,
  particleSize: number,
  seed: number,
): ParticleCloudData {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 360;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  if (!ctx) {
    const empty = new Float32Array(0);
    return {
      count: 0,
      aspect: 4,
      startPositions: empty,
      targetPositions: empty,
      curveOffsets: empty,
      colors: empty,
      brightness: empty,
      sizes: empty,
      roles: empty,
      delays: empty,
      shimmerPhases: empty,
      randoms: empty,
    };
  }

  let fontPx = 220;
  const stylePrefix = fontStyle === 'italic' ? 'italic ' : '';
  ctx.font = `${stylePrefix}${fontWeight} ${fontPx}px ${fontFamily}`;
  const m0 = ctx.measureText(text);
  const fitScale = Math.min(1440 / Math.max(10, m0.width), 250 / fontPx);
  fontPx = Math.max(48, Math.floor(fontPx * fitScale));

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = `${stylePrefix}${fontWeight} ${fontPx}px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.textRendering = 'geometricPrecision';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, canvas.width * 0.5, canvas.height * 0.5);

  const img = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const w = canvas.width;
  const h = canvas.height;

  // Tightly crop active ink so typography scales cleanly across narrow 320px phones & desktop
  let minX = w;
  let maxX = 0;
  let minY = h;
  let maxY = 0;
  const litX: number[] = [];
  const litY: number[] = [];
  const litA: number[] = [];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = img[(y * w + x) * 4 + 3];
      if (a > 70) {
        litX.push(x);
        litY.push(y);
        litA.push(a / 255);
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const cropW = Math.max(1, maxX - minX + 1);
  const cropH = Math.max(1, maxY - minY + 1);
  const aspect = cropW / cropH;
  const rng = createSeededRng(seed);

  const startPositions = new Float32Array(particleCount * 3);
  const targetPositions = new Float32Array(particleCount * 3);
  const curveOffsets = new Float32Array(particleCount * 3);
  const colors = new Float32Array(particleCount * 3);
  const brightness = new Float32Array(particleCount);
  const sizes = new Float32Array(particleCount);
  const delays = new Float32Array(particleCount);
  const shimmerPhases = new Float32Array(particleCount);
  const randoms = new Float32Array(particleCount);

  const [cr, cg, cb] = hexToRgb01(colorHex);
  const nLit = Math.max(1, litX.length);

  for (let i = 0; i < particleCount; i++) {
    const pick = Math.floor(rng() * nLit);
    const px = litX[pick] + (rng() - 0.5) * 0.9;
    const py = litY[pick] + (rng() - 0.5) * 0.9;

    const tx = (px - minX) / cropH - aspect * 0.5;
    const ty = 0.5 - (py - minY) / cropH;
    const tz = (rng() - 0.5) * 0.04;

    const flight = generateDroneFlightPath(tx, ty, 0, rng, 'text');
    const i3 = i * 3;
    startPositions[i3] = flight.startX;
    startPositions[i3 + 1] = flight.startY;
    startPositions[i3 + 2] = flight.startZ;

    targetPositions[i3] = tx;
    targetPositions[i3 + 1] = ty;
    targetPositions[i3 + 2] = tz;

    curveOffsets[i3] = flight.curveX;
    curveOffsets[i3 + 1] = flight.curveY;
    curveOffsets[i3 + 2] = flight.curveZ;

    const spark = rng() < 0.14 ? 0.15 : 0;
    colors[i3] = Math.min(1, cr + spark);
    colors[i3 + 1] = Math.min(1, cg + spark * 0.85);
    colors[i3 + 2] = Math.min(1, cb + spark * 0.65);

    brightness[i] = 0.72 + litA[pick] * 0.28;
    sizes[i] = particleSize * (0.72 + rng() * 0.55);
    delays[i] = flight.delay;
    shimmerPhases[i] = rng() * Math.PI * 2;
    randoms[i] = rng();
  }

  return {
    count: particleCount,
    aspect,
    startPositions,
    targetPositions,
    curveOffsets,
    colors,
    brightness,
    sizes,
    roles: new Float32Array(particleCount),
    delays,
    shimmerPhases,
    randoms,
  };
}
