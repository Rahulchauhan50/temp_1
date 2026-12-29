import { wishContent } from '../../content';

// All durations are in seconds.
export const heartTunnelConfig = {
  // Exact 6 seconds of continuous high-speed wormhole travel (excluding entry/morph/exit phases).
  duration: 6.0,
  speedMultiplier: 1.5,

  heartLayers: 30,
  visibleHeartLayers: 9,
  wordsPerHeart: 56,

  heartSpacing: 8,
  // 1.5x the previous 6 hearts/s -> 9 hearts/s (72 u/s, ~54 heart crossings in 6s)
  heartsPerSecond: 9,

  cameraFov: 60,

  enableInfiniteRecycling: true,
  enableDepthOpacity: true,
  enableCameraDrift: true,
  enableTunnelCurvature: true,
  enableRadialBlur: true,

  cameraDriftIntensity: 0.14,
  tunnelCurvatureIntensity: 0.12,
  radialBlurIntensity: 0.036,

  entranceMorphDuration: 0.6,
  exitTransitionDuration: 0.8,

  finalWord: wishContent.herName,
};

export const portalConfig = {
  text: wishContent.herName,

  buttonPressDuration: 0.3,
  buttonApproachDuration: 0.6,
  portalEntryDuration: 0.4,
  typographyFlightDuration: 1.5,
  morphDuration: 0.5,
  wormholeDuration: heartTunnelConfig.duration, // 6.0s default
  finalApproachDuration: 0.7,
  letterPortalDuration: 0.7,
  destinationRevealDuration: 0.3,

  cameraFov: heartTunnelConfig.cameraFov,
  tunnelCruiseSpeed:
    heartTunnelConfig.heartSpacing *
    heartTunnelConfig.heartsPerSecond *
    (heartTunnelConfig.speedMultiplier / 1.5),

  mobileParticleCount: 620,
  desktopParticleCount: 1500,

  breathingDuration: 1.8,
  breathingScale: 1.07,
  shimmerInterval: 3.2,
  sparkleCount: 5,

  enablePulseRing: true,
  enablePointerHint: true,
  leftPointerEmoji: '👉',
  rightPointerEmoji: '👈',
  autoOpenEnabled: true,
  autoOpenDelaySeconds: 8,

  enableBloom: true,
  enableCameraDrift: heartTunnelConfig.enableCameraDrift,

  destinationPortalLetter: 'a',
};

export interface PortalMilestones {
  tPressEnd: number;     // 0.3
  tApproachEnd: number;  // 0.9
  tEntryEnd: number;     // 1.3
  tFlightEnd: number;    // 2.8
  tMorphEnd: number;     // 3.3
  tWormholeEnd: number;  // 7.3 (scales with heartTunnelConfig.duration)
  tApproachWordEnd: number; // 8.0
  tLetterEnd: number;    // 8.7
  tTotal: number;        // 9.0
}

export function getPortalMilestones(): PortalMilestones {
  const tPressEnd = portalConfig.buttonPressDuration;
  const tApproachEnd = tPressEnd + portalConfig.buttonApproachDuration;
  const tEntryEnd = tApproachEnd + portalConfig.portalEntryDuration;
  const tFlightEnd = tEntryEnd + portalConfig.typographyFlightDuration;
  const tMorphEnd = tFlightEnd + portalConfig.morphDuration;
  const tWormholeEnd = tMorphEnd + heartTunnelConfig.duration;
  const tApproachWordEnd = tWormholeEnd + portalConfig.finalApproachDuration;
  const tLetterEnd = tApproachWordEnd + portalConfig.letterPortalDuration;
  const tTotal = tLetterEnd + portalConfig.destinationRevealDuration;
  return {
    tPressEnd,
    tApproachEnd,
    tEntryEnd,
    tFlightEnd,
    tMorphEnd,
    tWormholeEnd,
    tApproachWordEnd,
    tLetterEnd,
    tTotal,
  };
}

/** Shared centerline curve so the camera, hearts, particles, and hero word share one wormhole spine. */
export function getTunnelCenter(z: number): { x: number; y: number } {
  if (!heartTunnelConfig.enableTunnelCurvature) return { x: 0, y: 0 };
  const k = heartTunnelConfig.tunnelCurvatureIntensity;
  return {
    x: Math.sin(z * 0.022) * 8.5 * k + Math.cos(z * 0.009) * 4.0 * k,
    y: Math.cos(z * 0.018) * 6.0 * k - Math.sin(z * 0.011) * 3.0 * k,
  };
}

function smooth01(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

/** Continuous forward speed (-dZ/dt >= 0) with matched velocities across every milestone. */
export function getCameraSpeed(t: number, m: PortalMilestones): number {
  // Cruise speed scales cleanly if speedMultiplier or heartsPerSecond is customized
  const vCruise =
    heartTunnelConfig.heartSpacing *
    heartTunnelConfig.heartsPerSecond *
    (heartTunnelConfig.speedMultiplier / 1.5);
  if (t <= 0) return 0;
  if (t < m.tPressEnd) {
    return 2.5 * smooth01(t / m.tPressEnd);
  }
  if (t < m.tEntryEnd) {
    const u = (t - m.tPressEnd) / Math.max(0.001, m.tEntryEnd - m.tPressEnd);
    return 2.5 + (vCruise * 0.68 - 2.5) * u * u;
  }
  if (t < m.tFlightEnd) {
    const u = (t - m.tEntryEnd) / Math.max(0.001, m.tFlightEnd - m.tEntryEnd);
    return vCruise * 0.68 + vCruise * 0.32 * smooth01(u);
  }
  if (t < m.tWormholeEnd) {
    return vCruise;
  }
  if (t < m.tApproachWordEnd) {
    const u = (t - m.tWormholeEnd) / Math.max(0.001, m.tApproachWordEnd - m.tWormholeEnd);
    // Smooth cosine deceleration down to gentle approach speed (never dead-stops)
    return 5.5 + (vCruise - 5.5) * (0.5 + 0.5 * Math.cos(Math.PI * u));
  }
  return 5.5;
}

export interface CameraPath {
  milestones: PortalMilestones;
  sampleDt: number;
  zSamples: Float32Array;
  vSamples: Float32Array;
  /** Exact Z where the 3D hero word sits so perspective matches FinalWordPortal at tApproachWordEnd */
  heroDistance: number;
  heroZ: number;
  /** Z where the very first heart arrives in front of the viewer and where the last heart stops */
  firstHeartZ: number;
  lastHeartZ: number;
  sampleZ: (t: number) => number;
  sampleSpeed: (t: number) => number;
}

/** Pre-integrates the C1-continuous velocity profile into a deterministic camera Z(t) lookup. */
export function buildCameraPath(): CameraPath {
  const milestones = getPortalMilestones();
  const sampleDt = 0.005;
  const maxT = milestones.tTotal + 0.05;
  const n = Math.ceil(maxT / sampleDt) + 1;
  const zSamples = new Float32Array(n);
  const vSamples = new Float32Array(n);

  vSamples[0] = getCameraSpeed(0, milestones);
  zSamples[0] = 0;
  for (let i = 1; i < n; i++) {
    const t = i * sampleDt;
    const v = getCameraSpeed(t, milestones);
    vSamples[i] = v;
    zSamples[i] = zSamples[i - 1] - 0.5 * (vSamples[i - 1] + v) * sampleDt;
  }

  const sampleZ = (t: number): number => {
    const f = Math.max(0, Math.min(n - 1, t / sampleDt));
    const i0 = Math.floor(f);
    const i1 = Math.min(n - 1, i0 + 1);
    const frac = f - i0;
    return zSamples[i0] + (zSamples[i1] - zSamples[i0]) * frac;
  };

  const sampleSpeed = (t: number): number => {
    const f = Math.max(0, Math.min(n - 1, t / sampleDt));
    const i0 = Math.floor(f);
    const i1 = Math.min(n - 1, i0 + 1);
    const frac = f - i0;
    return vSamples[i0] + (vSamples[i1] - vSamples[i0]) * frac;
  };

  const heroDistance = 12;
  const heroZ = sampleZ(milestones.tApproachWordEnd) - heroDistance;
  // First heart sits ahead at morph completion; last heart passes the lens ~0.42s before hero arrival
  const firstHeartZ = sampleZ(milestones.tMorphEnd) - 18;
  const lastHeartZ = sampleZ(milestones.tWormholeEnd + 0.34);

  return {
    milestones,
    sampleDt,
    zSamples,
    vSamples,
    heroDistance,
    heroZ,
    firstHeartZ,
    lastHeartZ,
    sampleZ,
    sampleSpeed,
  };
}
