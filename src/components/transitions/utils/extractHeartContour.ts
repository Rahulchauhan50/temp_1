import { HEART_TILT_RAD } from '../../intro/utils/generateHeartTargets';

export interface HeartContourPoint {
  /** Normalized [-1..1] coordinates matching the teddy heart proportions & -9deg tilt, Y-up */
  x: number;
  y: number;
  nx: number;
  ny: number;
  angle: number;
}

/**
 * Smooth parametric heart resampled at exact equal arc-length intervals so
 * typography words space evenly around both the top lobes and bottom apex.
 */
export function buildPortalHeartContour(sampleCount = 56): HeartContourPoint[] {
  const denseN = 1024;
  const rawX = new Float32Array(denseN + 1);
  const rawY = new Float32Array(denseN + 1);
  const arc = new Float32Array(denseN + 1);

  const ct = Math.cos(HEART_TILT_RAD);
  const st = Math.sin(HEART_TILT_RAD);
  const aspectX = 1.06;
  const aspectY = 0.96;

  for (let i = 0; i <= denseN; i++) {
    const t = (Math.PI * 2 * i) / denseN;
    const x0 = ((16 * Math.sin(t) ** 3) / 16) * aspectX;
    const y0 =
      ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 15) *
      aspectY;
    const rx = x0 * ct - y0 * st;
    const ry = x0 * st + y0 * ct;
    rawX[i] = rx;
    rawY[i] = ry;
    if (i > 0) {
      arc[i] = arc[i - 1] + Math.hypot(rx - rawX[i - 1], ry - rawY[i - 1]);
    }
  }

  const totalLen = arc[denseN];
  const pts: HeartContourPoint[] = [];
  let cursor = 0;

  for (let k = 0; k < sampleCount; k++) {
    const targetS = (k / sampleCount) * totalLen;
    while (cursor < denseN - 1 && arc[cursor + 1] < targetS) {
      cursor++;
    }
    const segLen = Math.max(1e-6, arc[cursor + 1] - arc[cursor]);
    const frac = (targetS - arc[cursor]) / segLen;
    const x = rawX[cursor] + (rawX[cursor + 1] - rawX[cursor]) * frac;
    const y = rawY[cursor] + (rawY[cursor + 1] - rawY[cursor]) * frac;
    const len = Math.max(0.001, Math.hypot(x, y));
    pts.push({ x, y, nx: x / len, ny: y / len, angle: Math.atan2(y, x) });
  }

  return pts;
}
