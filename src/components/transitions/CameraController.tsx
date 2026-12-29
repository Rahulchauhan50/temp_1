import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getTunnelCenter, heartTunnelConfig, type CameraPath } from './transitionConfig';

export interface PortalAnimState {
  time: number;
  cameraZ: number;
  cameraSpeed: number;
  fieldOpacity: number;
  /** 0..1 overall morph progress (Phase 4 scatter -> heart contours) */
  morphProgress: number;
  /** 0..1 visibility of the hero "Rakhi" word seated at the vanishing point */
  heroOpacity: number;
  universeOpacity: number;
  radialBlur: number;
}

interface CameraControllerProps {
  animRef: React.RefObject<PortalAnimState>;
  path: CameraPath;
}

const MAX_ROLL_RAD = THREE.MathUtils.degToRad(1.8);

export default function CameraController({ animRef, path }: CameraControllerProps) {
  const { camera } = useThree();

  useFrame(() => {
    const state = animRef.current;
    if (!state) return;

    const z = state.cameraZ;
    const t = state.time;
    const { tEntryEnd, tWormholeEnd, tApproachWordEnd } = path.milestones;

    // Fade drift and roll smoothly to zero slightly before arrival so hero "Rakhi" enters rock-steady
    const entryEnv = THREE.MathUtils.smoothstep(t, tEntryEnd * 0.7, tEntryEnd + 0.5);
    const exitEnv = 1 - THREE.MathUtils.smoothstep(t, tWormholeEnd - 0.15, tApproachWordEnd - 0.28);
    const motionEnv = entryEnv * exitEnv;

    const spine = getTunnelCenter(z);
    const lookSpine = getTunnelCenter(z - 22);

    const driftScale = heartTunnelConfig.enableCameraDrift
      ? heartTunnelConfig.cameraDriftIntensity * motionEnv
      : 0;
    const driftX = (Math.sin(t * 0.9) * 2.2 + Math.cos(t * 0.43) * 1.1) * driftScale;
    const driftY = (Math.cos(t * 0.75) * 1.7 + Math.sin(t * 0.37) * 0.9) * driftScale;
    const roll = Math.sin(t * 0.65) * MAX_ROLL_RAD * motionEnv;

    camera.position.set(spine.x + driftX, spine.y + driftY, z);

    // Gently look ahead down the curved spine, snapping dead-center onto heroZ as we arrive
    const heroSpine = getTunnelCenter(path.heroZ);
    const lookX = THREE.MathUtils.lerp(heroSpine.x, lookSpine.x, motionEnv);
    const lookY = THREE.MathUtils.lerp(heroSpine.y, lookSpine.y, motionEnv);
    const lookZ = THREE.MathUtils.lerp(path.heroZ, z - 22, motionEnv);
    camera.lookAt(lookX, lookY, lookZ);
    camera.rotateZ(roll);
    camera.updateMatrixWorld();
  });

  return null;
}
