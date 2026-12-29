import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { introConfig } from '../../introConfig';
import type { IntroAnimState } from './TypographyParticles';

interface CameraControllerProps {
  startZ: number;
  endZ: number;
  animRef: React.RefObject<IntroAnimState>;
}

const MAX_ROLL_RAD = THREE.MathUtils.degToRad(introConfig.maxCameraRoll);

export default function CameraController({
  startZ,
  endZ,
  animRef,
}: CameraControllerProps) {
  const { camera } = useThree();

  useFrame(() => {
    const state = animRef.current;
    if (!state) return;

    const p = state.camProgress;
    // Physical world-space translation along +Z (PerspectiveCamera, never zoom/FOV cheating)
    const z = THREE.MathUtils.lerp(startZ, endZ, p);

    // Subtle cinematic drift & roll during travel that settles precisely to (0, 0, 0) at end
    const envelope = Math.sin(THREE.MathUtils.clamp(p, 0, 1) * Math.PI);
    const driftScale = introConfig.enableParallax ? envelope : 0;
    const x = Math.sin(p * Math.PI * 1.45) * 1.1 * driftScale;
    const y = -Math.sin(p * Math.PI * 1.15) * 0.65 * driftScale;
    const roll = Math.sin(p * Math.PI * 1.8) * MAX_ROLL_RAD * driftScale;

    camera.position.set(x, y, z);
    camera.rotation.set(0, 0, roll);
    camera.updateMatrixWorld();
  });

  return null;
}
