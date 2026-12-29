import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { celebrationConfig } from './celebrationConfig';
import fireworksFrag from './shaders/fireworks.frag?raw';
import fireworksVert from './shaders/fireworks.vert?raw';
import { createSeededRng } from './utils/generateFlightPaths';

interface StarFieldProps {
  isMobile: boolean;
}

/** Twinkling distant starfield plus gentle upward-drifting atmospheric stardust motes. */
export default function StarField({ isMobile }: StarFieldProps) {
  const { gl } = useThree();
  const baseAlphaRef = useRef<Float32Array | null>(null);
  const baseYRef = useRef<Float32Array | null>(null);
  const phasesRef = useRef<Float32Array | null>(null);
  const isDustRef = useRef<Uint8Array | null>(null);

  const starCount = celebrationConfig.background.enableStars
    ? isMobile
      ? celebrationConfig.background.starCountMobile
      : celebrationConfig.background.starCountDesktop
    : 0;
  const dustCount = celebrationConfig.background.enableStardust
    ? isMobile
      ? celebrationConfig.background.stardustCountMobile
      : celebrationConfig.background.stardustCountDesktop
    : 0;
  const count = starCount + dustCount;

  const { geometry, material } = useMemo(() => {
    const rng = createSeededRng(42027);
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const alphas = new Float32Array(count);
    const baseAlphas = new Float32Array(count);
    const baseY = new Float32Array(count);
    const phases = new Float32Array(count);
    const isDust = new Uint8Array(count);

    for (let i = 0; i < count; i++) {
      const dust = i >= starCount;
      isDust[i] = dust ? 1 : 0;
      const i3 = i * 3;
      positions[i3] = (rng() * 2 - 1) * (dust ? 8.5 : 14);
      const y = (rng() * 2 - 1) * (dust ? 5.5 : 10);
      positions[i3 + 1] = y;
      baseY[i] = y;
      positions[i3 + 2] = dust ? -1.4 - rng() * 2.2 : -3.8 - rng() * 5.0;

      if (dust) {
        const tint = rng();
        colors[i3] = tint < 0.4 ? 1.0 : tint < 0.7 ? 0.85 : 1.0;
        colors[i3 + 1] = tint < 0.4 ? 0.84 : tint < 0.7 ? 0.88 : 0.94;
        colors[i3 + 2] = tint < 0.4 ? 0.94 : tint < 0.7 ? 1.0 : 0.82;
        sizes[i] = 2.0 + rng() * 3.4;
        baseAlphas[i] = 0.22 + rng() * 0.36;
      } else {
        const warm = rng();
        colors[i3] = 0.94 + warm * 0.06;
        colors[i3 + 1] = 0.92 + warm * 0.04;
        colors[i3 + 2] = warm > 0.6 ? 0.88 : 1.0;
        sizes[i] = 1.6 + rng() * 2.4;
        baseAlphas[i] = 0.4 + rng() * 0.52;
      }
      alphas[i] = baseAlphas[i];
      phases[i] = rng() * Math.PI * 2;
    }

    baseAlphaRef.current = baseAlphas;
    baseYRef.current = baseY;
    phasesRef.current = phases;
    isDustRef.current = isDust;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: fireworksVert,
      fragmentShader: fireworksFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uPixelRatio: { value: gl.getPixelRatio() },
        uProtectEnabled: { value: 0 },
        uProtectCenter: { value: new THREE.Vector2(0, 0) },
        uProtectRadius: { value: new THREE.Vector2(1, 1) },
      },
    });
    return { geometry: geo, material: mat };
  }, [count, starCount, gl]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(({ clock }) => {
    const base = baseAlphaRef.current;
    const baseY = baseYRef.current;
    const phases = phasesRef.current;
    const isDust = isDustRef.current;
    if (!base || !baseY || !phases || !isDust) return;

    const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
    const posArr = posAttr.array as Float32Array;
    const alphaAttr = geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
    const alphaArr = alphaAttr.array as Float32Array;
    const t = clock.elapsedTime;

    for (let i = 0; i < count; i++) {
      if (isDust[i]) {
        const yOff = ((t * (0.14 + (i % 5) * 0.04) + phases[i]) % 11.0) - 5.5;
        posArr[i * 3 + 1] = yOff;
        alphaArr[i] = base[i] * (0.45 + 0.55 * Math.sin(t * 0.9 + phases[i]));
      } else {
        alphaArr[i] = base[i] * (0.68 + 0.32 * Math.sin(t * (0.9 + (i % 7) * 0.22) + phases[i]));
      }
    }
    posAttr.needsUpdate = true;
    alphaAttr.needsUpdate = true;
    material.uniforms.uPixelRatio.value = gl.getPixelRatio();
  });

  if (count === 0) return null;

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={0} />;
}
