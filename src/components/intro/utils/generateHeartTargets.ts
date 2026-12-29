import * as THREE from 'three';

export const ART_SIZE = 512;
export const HEART_CX = 320.6;
export const HEART_CY = 318;
export const HEART_TILT_RAD = (-9 * Math.PI) / 180;

export function getLandedLayout(width: number, height: number) {
  const gardenH = Math.min(230, height * 0.29);
  const feetY = height - gardenH * 0.44;
  const minTopClear = height < 620 ? 86 : 112;
  const maxByHeight = (feetY - minTopClear) / (472 / ART_SIZE);
  const teddySize = Math.min(540, width * 1.21, maxByHeight);
  const teddyCY = feetY - (494 / ART_SIZE - 0.5) * teddySize;
  const earsTop = teddyCY - (0.5 - 22 / ART_SIZE) * teddySize;
  const gap = height < 620 ? 92 : 116;
  const buttonTop = Math.max(height < 620 ? 24 : 40, Math.round(earsTop - gap));
  return { teddySize, teddyCY, buttonTop };
}

const HEART_MASK_AREA = 31849;
const HEART_PALETTE = ['#be185d', '#db2777', '#ec4899', '#e11d64', '#f472a4'];

export interface HeartTarget {
  /** World-space XYZ on z=0 plane aligned pixel-for-pixel with teddy-frame.png */
  position: THREE.Vector3;
  /** Artwork pixel coordinate inside 512x512 (used for 2D fallback / resize redraw) */
  artX: number;
  artY: number;
  /** Exact world width of the 1024x384 quad so ink matches the cell */
  quadWorldW: number;
  /** Artwork-space quad width for 2D snapshot fallback */
  artWordW: number;
  tilt: number;
  colorHex: string;
  isCenter: boolean;
  /** Polar angle around heart center for coherent convergence */
  angle: number;
  ring: number;
}

export interface HeartTargetResult {
  targets: HeartTarget[];
  pxPerUnit: number;
  artToWorld: number;
  endVisibleW: number;
  endVisibleH: number;
}

export function extractMaskAlpha(maskImg: HTMLImageElement): Uint8Array {
  const c = document.createElement('canvas');
  c.width = ART_SIZE;
  c.height = ART_SIZE;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(maskImg, 0, 0, ART_SIZE, ART_SIZE);
  const rgba = ctx.getImageData(0, 0, ART_SIZE, ART_SIZE).data;
  const alpha = new Uint8Array(ART_SIZE * ART_SIZE);
  for (let i = 0; i < alpha.length; i++) {
    alpha[i] = rgba[i * 4 + 3];
  }
  return alpha;
}

function isOpaque(alpha: Uint8Array, ax: number, ay: number): boolean {
  const x = Math.round(ax);
  const y = Math.round(ay);
  if (x < 0 || x >= ART_SIZE || y < 0 || y >= ART_SIZE) return false;
  return alpha[y * ART_SIZE + x] > 110;
}

/**
 * Generates staggered heart targets directly inside the exact `teddy-heart-mask.png`
 * alpha silhouette and maps them to 3D world coordinates matching `getLandedLayout`.
 */
export function generateHeartTargets(
  maskAlpha: Uint8Array,
  viewportW: number,
  viewportH: number,
  fovDeg: number,
  endCameraZ: number,
  desiredCount: number,
  inkWidthRatio: number,
  inkHeightRatio: number,
  textureAspect: number,
): HeartTargetResult {
  const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5));
  const endVisibleH = 2 * endCameraZ * tanHalfFov;
  const endVisibleW = endVisibleH * (viewportW / Math.max(1, viewportH));
  const pxPerUnit = viewportH / endVisibleH;

  const { teddySize, teddyCY } = getLandedLayout(viewportW, viewportH);
  const artToPx = teddySize / ART_SIZE;
  const artToWorld = artToPx / pxPerUnit;

  // Solve cell spacing so the number of valid interior heart cells lands close to desiredCount
  const inkAspect = (inkWidthRatio * textureAspect) / Math.max(0.05, inkHeightRatio);
  const colSpacingFactor = 1.12;
  const rowSpacingFactor = 1.18;
  const rawCountEstimate = desiredCount / 0.84;
  const cellH = Math.sqrt(
    HEART_MASK_AREA / (rawCountEstimate * inkAspect * colSpacingFactor * rowSpacingFactor),
  );
  const cellW = cellH * inkAspect * colSpacingFactor;
  const inkArtH = cellH / rowSpacingFactor;
  const inkArtW = inkArtH * inkAspect;
  const quadArtW = inkArtW / Math.max(0.1, inkWidthRatio);
  const quadWorldW = quadArtW * artToWorld;

  const cos = Math.cos(HEART_TILT_RAD);
  const sin = Math.sin(HEART_TILT_RAD);
  const maxCols = Math.ceil(138 / cellW) + 1;
  const maxRows = Math.ceil(128 / cellH) + 1;

  const targets: HeartTarget[] = [];

  for (let row = -maxRows; row <= maxRows; row++) {
    const v = row * cellH;
    const stagger = Math.abs(row % 2) === 1 ? cellW * 0.5 : 0;
    for (let col = -maxCols; col <= maxCols; col++) {
      const u = col * cellW + stagger;
      const ax = HEART_CX + u * cos - v * sin;
      const ay = HEART_CY + u * sin + v * cos;

      // Require word center and inner corners to sit strictly inside the heart mask
      if (!isOpaque(maskAlpha, ax, ay)) continue;
      const halfW = inkArtW * 0.34;
      const halfH = inkArtH * 0.32;
      const insideChecks = [
        [ax + halfW * cos, ay + halfW * sin],
        [ax - halfW * cos, ay - halfW * sin],
        [ax - halfH * sin, ay + halfH * cos],
        [ax + halfH * sin, ay - halfH * cos],
      ];
      if (!insideChecks.every(([px, py]) => isOpaque(maskAlpha, px, py))) continue;

      const sx = viewportW * 0.5 + (ax - ART_SIZE * 0.5) * artToPx;
      const sy = teddyCY + (ay - ART_SIZE * 0.5) * artToPx;
      const wx = (sx - viewportW * 0.5) / pxPerUnit;
      const wy = -(sy - viewportH * 0.5) / pxPerUnit;

      const isCenter = row === 0 && col === 0;
      const hash = Math.abs(row * 17 + col * 31 + row * col * 7);
      const colorHex = isCenter ? HEART_PALETTE[1] : HEART_PALETTE[hash % HEART_PALETTE.length];
      const angle = Math.atan2(v, u);
      const ring = Math.hypot(u / 115, v / 102);

      targets.push({
        position: new THREE.Vector3(wx, wy, 0),
        artX: ax,
        artY: ay,
        quadWorldW,
        artWordW: inkArtW,
        tilt: HEART_TILT_RAD,
        colorHex,
        isCenter,
        angle,
        ring,
      });
    }
  }

  return { targets, pxPerUnit, artToWorld, endVisibleW, endVisibleH };
}
