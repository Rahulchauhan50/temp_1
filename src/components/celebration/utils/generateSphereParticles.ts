import { animationConfig } from '../celebrationConfig';
import { createSeededRng } from './generateFlightPaths';

export interface SphereCloudData {
  count: number;
  cloudPositions: Float32Array;
  spherePositions: Float32Array;
  sphereColors: Float32Array;
  /** 1 = orbital halo particle that gently drifts, 0 = shell/core particle */
  orbitalFlags: Float32Array;
  shimmerPhases: Float32Array;
  delays: Float32Array;
  randoms: Float32Array;
}

function hexToRgb01(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/**
 * Builds the 3D Fibonacci particle sphere (70% surface shell, 25% cube-root internal volume,
 * 5% loosely orbiting outer halo) plus the initial scattered cloud, sorted vertically so
 * morph transitions stretch naturally from sphere -> head/shoulders -> portrait.
 */
export function generateSphereParticles(count: number): SphereCloudData {
  const cfg = animationConfig.sphere;
  const rng = createSeededRng(20270314);
  const palette = cfg.palette.map(hexToRgb01);

  const surfaceCount = Math.floor(count * cfg.surfaceRatio);
  const internalCount = Math.floor(count * cfg.internalRatio);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  interface TempPt {
    sx: number;
    sy: number;
    sz: number;
    orbital: number;
    r: number;
    g: number;
    b: number;
  }

  const pts: TempPt[] = new Array(count);
  for (let i = 0; i < count; i++) {
    let x = 0;
    let y = 0;
    let z = 0;
    let orbital = 0;

    if (i < surfaceCount) {
      // Uniform Fibonacci sphere shell with tiny organic jitter to prevent moire spirals
      const u = surfaceCount > 1 ? i / (surfaceCount - 1) : 0.5;
      const ny = Math.max(-1, Math.min(1, 1 - u * 2 + (rng() - 0.5) * 0.012));
      const rad = Math.sqrt(Math.max(0, 1 - ny * ny));
      const theta = goldenAngle * i + (rng() - 0.5) * 0.06;
      const shellR = 0.44 * (0.96 + rng() * 0.065);
      x = Math.cos(theta) * rad * shellR;
      y = ny * shellR;
      z = Math.sin(theta) * rad * shellR;
    } else if (i < surfaceCount + internalCount) {
      // Uniform volume via cube-root radial sampling
      const ny = rng() * 2 - 1;
      const rad = Math.sqrt(Math.max(0, 1 - ny * ny));
      const theta = rng() * Math.PI * 2;
      const volR = 0.41 * Math.cbrt(rng());
      x = Math.cos(theta) * rad * volR;
      y = ny * volR;
      z = Math.sin(theta) * rad * volR;
    } else {
      // Loose outer halo particles that drift & breathe around the orb
      const ny = rng() * 2 - 1;
      const rad = Math.sqrt(Math.max(0, 1 - ny * ny));
      const theta = rng() * Math.PI * 2;
      const haloR = 0.48 + rng() * 0.14;
      x = Math.cos(theta) * rad * haloR;
      y = ny * haloR;
      z = Math.sin(theta) * rad * haloR;
      orbital = 1;
    }

    const col = palette[Math.floor(rng() * palette.length)];
    pts[i] = { sx: x, sy: y, sz: z, orbital, r: col[0], g: col[1], b: col[2] };
  }

  // Coarse row-band spatial sort pairs upper sphere drones with hair/head & lower with shoulders
  pts.sort((a, b) => {
    const ya = Math.floor((a.sy + 0.7) * 28);
    const yb = Math.floor((b.sy + 0.7) * 28);
    if (ya !== yb) return ya - yb;
    return Math.atan2(a.sz, a.sx) - Math.atan2(b.sz, b.sx);
  });

  const cloudPositions = new Float32Array(count * 3);
  const spherePositions = new Float32Array(count * 3);
  const sphereColors = new Float32Array(count * 3);
  const orbitalFlags = new Float32Array(count);
  const shimmerPhases = new Float32Array(count);
  const delays = new Float32Array(count);
  const randoms = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const p = pts[i];
    const i3 = i * 3;
    spherePositions[i3] = p.sx;
    spherePositions[i3 + 1] = p.sy;
    spherePositions[i3 + 2] = p.sz;

    sphereColors[i3] = p.r;
    sphereColors[i3 + 1] = p.g;
    sphereColors[i3 + 2] = p.b;

    orbitalFlags[i] = p.orbital;

    // Wide initial scattered 3D cloud emerging from below, flanks, and deep space
    const fromBottom = rng() < 0.55;
    const ang = rng() * Math.PI * 2;
    const spread = 0.75 + rng() * 1.45;
    cloudPositions[i3] = Math.cos(ang) * spread;
    cloudPositions[i3 + 1] = fromBottom ? -1.05 - rng() * 1.15 : (rng() * 2 - 1) * 1.25;
    cloudPositions[i3 + 2] = (rng() * 2 - 1) * 1.5 - 0.35;

    shimmerPhases[i] = rng() * Math.PI * 2;
    delays[i] = rng() * 0.36;
    randoms[i] = rng();
  }

  return {
    count,
    cloudPositions,
    spherePositions,
    sphereColors,
    orbitalFlags,
    shimmerPhases,
    delays,
    randoms,
  };
}
