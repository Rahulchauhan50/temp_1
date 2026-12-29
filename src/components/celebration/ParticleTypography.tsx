import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { CelebrationAnimState } from './CelebrationCamera';
import { celebrationConfig } from './celebrationConfig';
import portraitFrag from './shaders/portrait.frag?raw';
import portraitVert from './shaders/portrait.vert?raw';
import { generateTextParticles } from './utils/generateTextParticles';

interface ParticleTypographyProps {
  kind: 'greeting' | 'year';
  aspect: number;
  isMobile: boolean;
  animRef: React.RefObject<CelebrationAnimState>;
}

/**
 * Independent illuminated drone-particle layer forming "Happy New Year" above the portrait
 * or large champagne-gold "2027" below it without dismantling Rakhi's portrait.
 */
export default function ParticleTypography({
  kind,
  aspect,
  isMobile,
  animRef,
}: ParticleTypographyProps) {
  const { gl, camera } = useThree();
  const isYear = kind === 'year';

  const data = useMemo(() => {
    const cfg = celebrationConfig.greeting;
    const count = isYear
      ? isMobile
        ? cfg.mobileYearParticleCount
        : cfg.desktopYearParticleCount
      : isMobile
        ? cfg.mobileTextParticleCount
        : cfg.desktopTextParticleCount;

    return generateTextParticles(
      isYear ? cfg.year : cfg.text,
      '"Cormorant Garamond", Georgia, serif',
      isYear ? 600 : 500,
      isYear ? 'normal' : 'italic',
      count,
      isYear ? cfg.yearColor : cfg.textColor,
      isYear ? 2.35 : 1.95,
      isYear ? 202702 : 202701,
    );
  }, [isYear, isMobile]);

  const { geometry, material } = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(data.targetPositions, 3));
    geo.setAttribute('aStartPosition', new THREE.BufferAttribute(data.startPositions, 3));
    geo.setAttribute('aTargetPosition', new THREE.BufferAttribute(data.targetPositions, 3));
    geo.setAttribute('aCurveOffset', new THREE.BufferAttribute(data.curveOffsets, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(data.colors, 3));
    geo.setAttribute('aBrightness', new THREE.BufferAttribute(data.brightness, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(data.sizes, 1));
    geo.setAttribute('aDelay', new THREE.BufferAttribute(data.delays, 1));
    geo.setAttribute('aShimmerPhase', new THREE.BufferAttribute(data.shimmerPhases, 1));
    geo.setAttribute('aRandom', new THREE.BufferAttribute(data.randoms, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: portraitVert,
      fragmentShader: portraitFrag,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uOpacity: { value: 0.92 },
        uPixelRatio: { value: gl.getPixelRatio() },
        uShimmerIntensity: { value: 0.08 },
        uWavePos: { value: -2.0 },
        uWaveStrength: { value: 0 },
        uGroupScale: { value: 0.6 },
        uEnableGlow: { value: 1.0 },
      },
    });
    return { geometry: geo, material: mat };
  }, [data, gl]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  const { scale, yPos } = useMemo(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const visH = 2 * 5.25 * Math.tan(THREE.MathUtils.degToRad((cam.fov || 48) * 0.5));
    const visW = visH * aspect;

    if (isYear) {
      const byW = (visW * (aspect < 0.7 ? 0.62 : 0.3)) / Math.max(0.5, data.aspect);
      const byH = visH * 0.125;
      return {
        scale: Math.min(byW, byH),
        yPos: -visH * (aspect < 0.7 ? 0.325 : 0.34),
      };
    }
    const byW = (visW * (aspect < 0.7 ? 0.86 : 0.5)) / Math.max(0.5, data.aspect);
    const byH = visH * 0.1;
    return {
      scale: Math.min(byW, byH),
      yPos: visH * (aspect < 0.7 ? 0.37 : 0.395),
    };
  }, [camera, aspect, data.aspect, isYear]);

  useFrame(() => {
    const s = animRef.current;
    if (!s) return;
    const u = material.uniforms;
    u.uTime.value = s.time;
    u.uProgress.value = isYear ? s.yearProgress : s.greetingProgress;
    u.uOpacity.value = (isYear ? s.yearOpacity : s.greetingOpacity) * 0.9;
    u.uPixelRatio.value = gl.getPixelRatio();
    u.uWavePos.value = isYear ? s.yearWavePos : s.greetingWavePos;
    u.uWaveStrength.value = isYear ? s.yearWaveStrength : s.greetingWaveStrength;
    u.uGroupScale.value = scale;
  });

  return (
    <points
      geometry={geometry}
      material={material}
      position={[0, yPos, 0.06]}
      frustumCulled={false}
      renderOrder={3}
    />
  );
}
