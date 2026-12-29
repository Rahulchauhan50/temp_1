import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ART_SIZE, getLandedLayout } from './utils/generateHeartTargets';

interface HeartFormationProps {
  maskImg: HTMLImageElement;
  viewportW: number;
  viewportH: number;
  pxPerUnit: number;
  blushOpacityRef: React.RefObject<number>;
}

/** Soft blush heart backing that fades in strictly AFTER particles have formed the silhouette. */
export default function HeartFormation({
  maskImg,
  viewportW,
  viewportH,
  pxPerUnit,
  blushOpacityRef,
}: HeartFormationProps) {
  const { texture, widthWorld, heightWorld, centerX, centerY } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = ART_SIZE;
    c.height = ART_SIZE;
    const ctx = c.getContext('2d')!;
    // Slight 1px underlap avoids any hairline gap under teddy-frame's dark-pink border
    for (const off of [-1, 0, 1]) {
      ctx.drawImage(maskImg, off, 0, ART_SIZE, ART_SIZE);
      ctx.drawImage(maskImg, 0, off, ART_SIZE, ART_SIZE);
    }
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#ffd6e5';
    ctx.fillRect(0, 0, ART_SIZE, ART_SIZE);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;

    const { teddySize, teddyCY } = getLandedLayout(viewportW, viewportH);
    const sizeWorld = teddySize / pxPerUnit;
    const cyWorld = -(teddyCY - viewportH * 0.5) / pxPerUnit;

    return {
      texture: tex,
      widthWorld: sizeWorld,
      heightWorld: sizeWorld,
      centerX: 0,
      centerY: cyWorld,
    };
  }, [maskImg, viewportW, viewportH, pxPerUnit]);

  const material = useMemo(() => {
    return new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    });
  }, [texture]);

  useEffect(() => {
    return () => {
      texture.dispose();
      material.dispose();
    };
  }, [texture, material]);

  useFrame(() => {
    material.opacity = blushOpacityRef.current ?? 0;
  });

  return (
    <mesh
      position={[centerX, centerY, -0.05]}
      material={material}
      renderOrder={1}
    >
      <planeGeometry args={[widthWorld, heightWorld]} />
    </mesh>
  );
}
