import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { introConfig } from '../../introConfig';
import vertShader from './shaders/typography.vert?raw';
import fragShader from './shaders/typography.frag?raw';
import type { WordParticleData } from './utils/generateTextField';

export interface IntroAnimState {
  time: number;
  morph: number;
  fieldReveal: number;
  camProgress: number;
  stretch: number;
  heroGlow: number;
}

interface TypographyParticlesProps {
  data: WordParticleData;
  texture: THREE.CanvasTexture;
  textAspect: number;
  animRef: React.RefObject<IntroAnimState>;
  endCameraZ: number;
}

export default function TypographyParticles({
  data,
  texture,
  textAspect,
  animRef,
  endCameraZ,
}: TypographyParticlesProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.setAttribute('aInitialPos', new THREE.InstancedBufferAttribute(data.initialPos, 3));
    geo.setAttribute('aTargetPos', new THREE.InstancedBufferAttribute(data.targetPos, 3));
    geo.setAttribute('aArcOffset', new THREE.InstancedBufferAttribute(data.arcOffset, 3));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(data.params, 4));
    geo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(data.meta, 4));
    geo.setAttribute('aColor', new THREE.InstancedBufferAttribute(data.colors, 3));
    return geo;
  }, [data]);

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: vertShader,
      fragmentShader: fragShader,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      uniforms: {
        uMap: { value: texture },
        uMorph: { value: 0 },
        uTime: { value: 0 },
        uFieldReveal: { value: 0 },
        uCameraZ: { value: data.startCameraZ },
        uFogStart: { value: 26 },
        uFogEnd: { value: endCameraZ + 38 },
        uFogStrength: { value: introConfig.enableAtmosphericDepth ? 0.65 : 0 },
        uFogColor: { value: new THREE.Vector3(1.0, 0.902, 0.941) }, // #ffe6f0 sRGB
        uTextAspect: { value: textAspect },
        uStretch: { value: 0 },
        uHeroGlow: { value: 1 },
        uSoftness: { value: 0 },
      },
    });
  }, [texture, data.startCameraZ, endCameraZ, textAspect]);

  // Initialize identity instance matrices once (all transforms live in vertex shader)
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const identity = new THREE.Matrix4();
    for (let i = 0; i < data.count; i++) {
      mesh.setMatrixAt(i, identity);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [data.count]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(({ camera }) => {
    const state = animRef.current;
    if (!state) return;
    const u = material.uniforms;
    u.uTime.value = state.time;
    u.uMorph.value = state.morph;
    u.uFieldReveal.value = state.fieldReveal;
    u.uCameraZ.value = camera.position.z;
    u.uStretch.value = introConfig.enableMotionBlur ? state.stretch : state.stretch * 0.45;
    u.uHeroGlow.value = state.heroGlow;
    u.uSoftness.value = introConfig.enableMotionBlur ? state.stretch * 0.5 : 0;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, data.count]}
      frustumCulled={false}
      renderOrder={2}
    />
  );
}
