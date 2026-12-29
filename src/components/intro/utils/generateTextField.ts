import * as THREE from 'three';
import type { HeartTarget } from './generateHeartTargets';

export interface WordParticleData {
  count: number;
  initialPos: Float32Array;
  targetPos: Float32Array;
  arcOffset: Float32Array;
  /** x: delay (0..maxStagger), y: initRoll (rad), z: targetRoll (rad), w: driftPhase */
  params: Float32Array;
  /** x: spaceQuadW, y: heartQuadW, z: baseOpacity, w: isHero */
  meta: Float32Array;
  colors: Float32Array;
  startCameraZ: number;
  heroSpaceQuadW: number;
}

/** Deterministic PRNG so React Strict Mode / re-renders never reshuffle the 3D field. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToSrgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function generateTextField(
  targets: HeartTarget[],
  viewportW: number,
  viewportH: number,
  fovDeg: number,
  endCameraZ: number,
  inkWidthRatio: number,
  inkHeightRatio: number,
  textureAspect: number,
  maxParticleRotationDeg: number,
  maxStagger: number,
): WordParticleData {
  const count = targets.length;
  const rng = mulberry32(20270101);
  const aspect = viewportW / Math.max(1, viewportH);
  const isMobile = viewportW < 768;
  const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5));

  // Consistent world-space word width during space travel; apparent size comes from real perspective
  const heroInkW = isMobile ? 3.2 : 3.9;
  const heroSpaceQuadW = heroInkW / Math.max(0.1, inkWidthRatio);
  const heroInkH = (heroSpaceQuadW / textureAspect) * inkHeightRatio;

  // Position start camera so the hero word at (0,0,0) spans ~70% width cleanly on both mobile & desktop
  const startCameraZ = Math.max(
    2.8,
    (heroInkW / 0.7) / (2 * tanHalfFov * aspect),
    (heroInkH / 0.5) / (2 * tanHalfFov),
  );

  // Pair targets cleanly with sorted particles: keep exact center heart cell for the hero word
  const centerIdx = targets.findIndex((t) => t.isCenter);
  const heroTarget = centerIdx >= 0 ? targets[centerIdx] : targets[Math.floor(count / 2)];
  const nonHeroTargets = targets.filter((t) => t !== heroTarget);

  // Sort heart targets by polar angle within soft rings so words converge organically without tangling
  nonHeroTargets.sort((a, b) => {
    const bandA = Math.round(a.ring * 2.5);
    const bandB = Math.round(b.ring * 2.5);
    if (bandA !== bandB) return bandA - bandB;
    return a.angle - b.angle;
  });

  // Generate independent 3D positions spanning BEHIND, AROUND, and AHEAD of the camera pullback path
  interface RawSpacePoint {
    x: number;
    y: number;
    z: number;
    angle: number;
    distNorm: number;
    opacity: number;
    roll: number;
    phase: number;
  }

  const spacePoints: RawSpacePoint[] = [];
  const maxRotRad = THREE.MathUtils.degToRad(maxParticleRotationDeg);
  const nonHeroCount = nonHeroTargets.length;

  for (let i = 0; i < nonHeroCount; i++) {
    // 3 continuous depth distributions: foreground (behind start cam), middle, background
    const bucket = rng();
    let z: number;
    if (bucket < 0.34) {
      // Foreground words placed BEHIND startCameraZ so they rush past viewport edges right on pullback
      z = startCameraZ + 3 + rng() * Math.max(12, endCameraZ - startCameraZ - 14);
    } else if (bucket < 0.78) {
      // Rich middle ground volume filling center & mid layers
      z = -18 + rng() * 48;
    } else {
      // Far background creating deep atmospheric parallax
      z = -52 + rng() * 34;
    }

    // Envelope matches perspective frustum at depth from final camera
    const distFromEnd = Math.max(12, endCameraZ - z);
    const halfH = distFromEnd * tanHalfFov * 1.12;
    const halfW = halfH * Math.max(aspect, 0.7);

    // Narrow lens corridor keeps center legible without creating an empty donut hole
    const corridor = z > startCameraZ - 2 ? 2.1 + 0.025 * Math.max(0, z - startCameraZ) : 1.5;

    let x = 0;
    let y = 0;
    for (let attempt = 0; attempt < 8; attempt++) {
      const ang = rng() * Math.PI * 2;
      const rad = Math.sqrt(rng());
      const tx = Math.cos(ang) * halfW * rad;
      const ty = Math.sin(ang) * halfH * rad;
      if (Math.hypot(tx, ty) >= corridor || attempt === 7) {
        x = tx;
        y = ty;
        break;
      }
    }

    // Slight clearance right next to hero word at z near 0 so phase 1 stays crisp
    if (Math.abs(z) < 4.5 && Math.abs(x) < heroInkW * 0.92 && Math.abs(y) < heroInkH * 1.45) {
      y += y >= 0 ? heroInkH * 1.65 : -heroInkH * 1.65;
    }

    const angle = Math.atan2(y, x);
    const distNorm = Math.min(1, Math.hypot(x / Math.max(1, halfW), y / Math.max(1, halfH)));
    const opacity = 0.68 + rng() * 0.32;
    const roll = (rng() * 2 - 1) * maxRotRad;
    const phase = rng() * Math.PI * 2;

    spacePoints.push({ x, y, z, angle, distNorm, opacity, roll, phase });
  }

  // Sort space points similarly by polar angle/ring so streams glide smoothly into the heart
  spacePoints.sort((a, b) => {
    const bandA = Math.round(a.distNorm * 2.5);
    const bandB = Math.round(b.distNorm * 2.5);
    if (bandA !== bandB) return bandA - bandB;
    return a.angle - b.angle;
  });

  const initialPos = new Float32Array(count * 3);
  const targetPos = new Float32Array(count * 3);
  const arcOffset = new Float32Array(count * 3);
  const params = new Float32Array(count * 4);
  const meta = new Float32Array(count * 4);
  const colors = new Float32Array(count * 3);

  // Instance 0 = the Hero Word "Rakhi"
  {
    initialPos[0] = 0;
    initialPos[1] = 0;
    initialPos[2] = 0;

    targetPos[0] = heroTarget.position.x;
    targetPos[1] = heroTarget.position.y;
    targetPos[2] = heroTarget.position.z;

    arcOffset[0] = 0;
    arcOffset[1] = 2.4;
    arcOffset[2] = 6.0;

    params[0] = 0; // delay
    params[1] = 0; // initRoll
    params[2] = heroTarget.tilt;
    params[3] = 0; // phase

    meta[0] = heroSpaceQuadW;
    meta[1] = heroTarget.quadWorldW;
    meta[2] = 1.0;
    meta[3] = 1.0; // isHero

    const [r, g, b] = hexToSrgb('#db2777');
    colors[0] = r;
    colors[1] = g;
    colors[2] = b;
  }

  for (let i = 0; i < nonHeroCount; i++) {
    const out = i + 1;
    const sp = spacePoints[i];
    const tgt = nonHeroTargets[i];

    const i3 = out * 3;
    const i4 = out * 4;

    initialPos[i3] = sp.x;
    initialPos[i3 + 1] = sp.y;
    initialPos[i3 + 2] = sp.z;

    targetPos[i3] = tgt.position.x;
    targetPos[i3 + 1] = tgt.position.y;
    targetPos[i3 + 2] = tgt.position.z;

    // Curved mid-flight displacement perpendicular to travel direction (zero at start & end)
    const swirlAngle = sp.angle + Math.PI * 0.5;
    const arcMag = 4 + rng() * 10;
    arcOffset[i3] = Math.cos(swirlAngle) * arcMag;
    arcOffset[i3 + 1] = Math.sin(swirlAngle) * arcMag * 0.7;
    arcOffset[i3 + 2] = (rng() - 0.5) * 14;

    // Controlled organic stagger (inner slightly faster, outer trailing softly)
    const stagger = Math.min(maxStagger, (rng() * 0.65 + tgt.ring * 0.35) * maxStagger);
    params[i4] = stagger;
    params[i4 + 1] = sp.roll;
    params[i4 + 2] = tgt.tilt;
    params[i4 + 3] = sp.phase;

    meta[i4] = heroSpaceQuadW;
    meta[i4 + 1] = tgt.quadWorldW;
    meta[i4 + 2] = sp.opacity;
    meta[i4 + 3] = 0.0;

    const [r, g, b] = hexToSrgb(tgt.colorHex);
    colors[i3] = r;
    colors[i3 + 1] = g;
    colors[i3 + 2] = b;
  }

  return {
    count,
    initialPos,
    targetPos,
    arcOffset,
    params,
    meta,
    colors,
    startCameraZ,
    heroSpaceQuadW,
  };
}
