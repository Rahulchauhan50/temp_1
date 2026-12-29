/** Deterministic PRNG so the portrait & typography particle layouts stay identical across renders. */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface FlightPathSample {
  startX: number;
  startY: number;
  startZ: number;
  curveX: number;
  curveY: number;
  curveZ: number;
  delay: number;
}

/**
 * Generates coordinated drone launch origins (mostly below the viewport, some from deep sides),
 * smooth curved mid-flight arc vectors, and staggered arrival delays so silhouettes resolve first
 * and fine facial features lock crisply into place.
 */
export function generateDroneFlightPath(
  targetX: number,
  targetY: number,
  edgeStrength: number,
  rng: () => number,
  mode: 'portrait' | 'text',
): FlightPathSample {
  if (mode === 'text') {
    const angle = rng() * Math.PI * 2;
    const dist = 0.8 + rng() * 2.1;
    const fromBelow = rng() < 0.6;
    return {
      startX: targetX * 1.4 + Math.cos(angle) * dist,
      startY: fromBelow ? -1.2 - rng() * 1.6 : targetY + (rng() * 2 - 1) * 1.4,
      startZ: -1.8 + rng() * 2.8,
      curveX: (rng() * 2 - 1) * 0.55,
      curveY: (rng() * 2 - 1) * 0.4 + 0.15,
      curveZ: (rng() * 2 - 1) * 0.65,
      // Subtle left-to-right + staggered wave
      delay: Math.min(0.45, Math.max(0, (targetX + 1.0) * 0.1 + rng() * 0.24)),
    };
  }

  const fromSide = rng() < 0.2;
  const startX = fromSide
    ? (rng() < 0.5 ? -1 : 1) * (1.25 + rng() * 1.55)
    : targetX * (0.9 + rng() * 1.35) + (rng() * 2 - 1) * 0.75;
  const startY = fromSide
    ? -0.9 + rng() * 2.0
    : -1.35 - rng() * 1.85;
  const startZ = fromSide
    ? -3.0 + rng() * 2.4
    : -1.8 + rng() * 2.6;

  // Fine high-edge facial features settle slightly later for the emotional reveal crescendo
  const radial = Math.hypot(targetX * 1.15, targetY - 0.08);
  const edgeBias = edgeStrength * 0.08;
  const delay = Math.max(
    0,
    Math.min(0.48, 0.04 + (1 - Math.min(1, radial * 1.1)) * 0.14 + edgeBias + rng() * 0.22),
  );

  return {
    startX,
    startY,
    startZ,
    curveX: (rng() * 2 - 1) * 0.52,
    curveY: 0.12 + rng() * 0.42,
    curveZ: (rng() * 2 - 1) * 0.75 + 0.2,
    delay,
  };
}
