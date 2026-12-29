import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { CelebrationAnimState } from './CelebrationCamera';
import { animationConfig } from './celebrationConfig';
import type { EnvLightState } from './Fireworks';
import morphFrag from './shaders/morph.frag?raw';
import morphVert from './shaders/morph.vert?raw';
import type { ParticleCloudData } from './utils/generatePortraitParticles';
import { generateSphereParticles } from './utils/generateSphereParticles';

interface ParticlePortraitProps {
  portraits: ParticleCloudData[];
  animRef: React.RefObject<CelebrationAnimState>;
  envLightRef: React.RefObject<EnvLightState>;
  aspect: number;
}

/**
 * Single persistent THREE.Points GPU particle system morphing continuously:
 * cloud -> rotating 3D pink/lavender sphere -> Portrait 1 (core+boundary+aura) -> sphere -> Portrait 2 -> repeat.
 */
export default function ParticlePortrait({
  portraits,
  animRef,
  envLightRef,
  aspect,
}: ParticlePortraitProps) {
  const { gl, camera } = useThree();
  const activeIdxRef = useRef(0);

  const count = portraits[0]?.count || 0;
  const sphereData = useMemo(() => generateSphereParticles(count), [count]);

  const packedArrays = useMemo(() => {
    return portraits.map((p) => {
      const pack = new Float32Array(p.count * 4);
      for (let i = 0; i < p.count; i++) {
        const i4 = i * 4;
        pack[i4] = p.brightness[i];
        pack[i4 + 1] = sphereData.delays[i];
        pack[i4 + 2] = sphereData.shimmerPhases[i];
        pack[i4 + 3] = sphereData.randoms[i];
      }
      return pack;
    });
  }, [portraits, sphereData]);

  const { geometry, material } = useMemo(() => {
    const first = portraits[0];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(first.targetPositions), 3));
    geo.setAttribute('aCloudPos', new THREE.BufferAttribute(sphereData.cloudPositions, 3));
    geo.setAttribute('aSpherePos', new THREE.BufferAttribute(sphereData.spherePositions, 3));
    geo.setAttribute('aTargetPos', new THREE.BufferAttribute(new Float32Array(first.targetPositions), 3));
    geo.setAttribute('aSphereColor', new THREE.BufferAttribute(sphereData.sphereColors, 3));
    geo.setAttribute('aTargetColor', new THREE.BufferAttribute(new Float32Array(first.colors), 3));
    geo.setAttribute('aPack', new THREE.BufferAttribute(new Float32Array(packedArrays[0]), 4));
    geo.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(first.sizes), 1));
    geo.setAttribute('aOrbital', new THREE.BufferAttribute(sphereData.orbitalFlags, 1));
    geo.setAttribute('aRole', new THREE.BufferAttribute(new Float32Array(first.roles), 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: morphVert,
      fragmentShader: morphFrag,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uCloudToSphere: { value: 0 },
        uMorph: { value: 0 },
        uRotation: { value: 0 },
        uTiltX: { value: 0 },
        uBreathing: { value: 1 },
        uPortraitBreathing: { value: 1 },
        uPixelRatio: { value: gl.getPixelRatio() },
        uShimmerIntensity: { value: animationConfig.particles.shimmerIntensity },
        uWavePos: { value: -1.4 },
        uWaveStrength: { value: 0 },
        uGroupScale: { value: 2.5 },
        uOpacity: { value: animationConfig.particles.particleOpacity },
        uEnableOrbital: { value: animationConfig.sphere.enableOrbitalMovement ? 1.0 : 0.0 },
        uSphereScale: { value: 1.0 },
        uEnableGlow: { value: animationConfig.particles.enableBloom ? 1.0 : 0.0 },
        uEnvColor: { value: new THREE.Color(1, 0.9, 0.95) },
        uEnvStrength: { value: 0 },
      },
    });

    return { geometry: geo, material: mat };
  }, [portraits, sphereData, packedArrays, gl]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  const maxAspect = useMemo(
    () => portraits.reduce((m, p) => Math.max(m, p.aspect), 0.6),
    [portraits],
  );
  const scale = useMemo(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const visH = 2 * 5.25 * Math.tan(THREE.MathUtils.degToRad((cam.fov || 48) * 0.5));
    const visW = visH * aspect;
    const byH = visH * (aspect < 0.7 ? 0.57 : 0.53);
    const byW = (visW * 0.9) / Math.max(0.2, maxAspect);
    return Math.min(byH, byW);
  }, [camera, aspect, maxAspect]);

  const yOffset = aspect < 0.7 ? 0.14 : 0.16;
  const sphereScale = aspect < 0.7 ? 0.86 : 0.96;

  useFrame(() => {
    const s = animRef.current;
    if (!s || portraits.length === 0) return;

    const desiredIdx = s.portraitIndex % portraits.length;
    if (desiredIdx !== activeIdxRef.current) {
      const next = portraits[desiredIdx];
      const posAttr = geometry.getAttribute('aTargetPos') as THREE.BufferAttribute;
      const colAttr = geometry.getAttribute('aTargetColor') as THREE.BufferAttribute;
      const packAttr = geometry.getAttribute('aPack') as THREE.BufferAttribute;
      const sizeAttr = geometry.getAttribute('aSize') as THREE.BufferAttribute;
      const roleAttr = geometry.getAttribute('aRole') as THREE.BufferAttribute;
      (posAttr.array as Float32Array).set(next.targetPositions);
      (colAttr.array as Float32Array).set(next.colors);
      (packAttr.array as Float32Array).set(packedArrays[desiredIdx]);
      (sizeAttr.array as Float32Array).set(next.sizes);
      (roleAttr.array as Float32Array).set(next.roles);
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
      packAttr.needsUpdate = true;
      sizeAttr.needsUpdate = true;
      roleAttr.needsUpdate = true;
      activeIdxRef.current = desiredIdx;
    }

    const u = material.uniforms;
    u.uTime.value = s.time;
    u.uCloudToSphere.value = s.cloudToSphere;
    u.uMorph.value = s.morph;
    u.uRotation.value = s.sphereRotation;
    u.uTiltX.value = s.sphereTiltX;
    u.uBreathing.value = s.sphereBreathing;
    const pBreathDur = animationConfig.particles.breathingDuration;
    const pBreathAmp = animationConfig.particles.breathingScale - 1;
    u.uPortraitBreathing.value =
      1 + pBreathAmp * (0.5 - 0.5 * Math.cos((s.time * Math.PI * 2) / Math.max(1, pBreathDur)));
    u.uPixelRatio.value = gl.getPixelRatio();
    u.uWavePos.value = s.portraitWavePos;
    u.uWaveStrength.value = s.portraitWaveStrength;
    u.uGroupScale.value = scale;
    u.uOpacity.value = s.portraitOpacity * animationConfig.particles.particleOpacity;
    u.uSphereScale.value = sphereScale;

    const env = envLightRef.current;
    if (env) {
      (u.uEnvColor.value as THREE.Color).setRGB(env.r, env.g, env.b);
      u.uEnvStrength.value = env.strength;
    }
  });

  return (
    <points
      geometry={geometry}
      material={material}
      position={[0, yOffset, 0]}
      frustumCulled={false}
      renderOrder={2}
    />
  );
}
