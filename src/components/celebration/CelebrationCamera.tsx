import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

export type CelebrationPhase =
  | 'INITIAL_CLOUD'
  | 'CLOUD_TO_SPHERE'
  | 'SPHERE_HOLD'
  | 'SPHERE_TO_PORTRAIT'
  | 'PORTRAIT_HOLD'
  | 'PORTRAIT_TO_SPHERE';

export interface CelebrationAnimState {
  time: number;
  phase: CelebrationPhase;
  holdCycleKey: number;
  holdElapsed: number;
  holdDuration: number;
  cloudToSphere: number;
  morph: number;
  portraitIndex: number;
  sphereRotation: number;
  sphereTiltX: number;
  sphereBreathing: number;
  portraitOpacity: number;
  portraitWavePos: number;
  portraitWaveStrength: number;
  greetingProgress: number;
  greetingOpacity: number;
  greetingWavePos: number;
  greetingWaveStrength: number;
  yearProgress: number;
  yearOpacity: number;
  yearWavePos: number;
  yearWaveStrength: number;
  fireworksActive: boolean;
  fireworksSoft: boolean;
  cameraPush: number;
}

interface CelebrationCameraProps {
  animRef: React.RefObject<CelebrationAnimState>;
}

/** Calm front-facing perspective camera with a gentle breathing drift and initial push-in. */
export default function CelebrationCamera({ animRef }: CelebrationCameraProps) {
  const { camera } = useThree();

  useFrame(() => {
    const s = animRef.current;
    if (!s) return;

    const z = THREE.MathUtils.lerp(5.75, 5.25, s.cameraPush);
    const breathX = Math.sin(s.time * 0.22) * 0.045 * s.cameraPush;
    const breathY = Math.cos(s.time * 0.18) * 0.03 * s.cameraPush;

    camera.position.set(breathX, breathY, z);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
  });

  return null;
}
