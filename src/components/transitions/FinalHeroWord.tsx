import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { PortalAnimState } from './CameraController';
import { getTunnelCenter, heartTunnelConfig, type CameraPath } from './transitionConfig';

interface FinalHeroWordProps {
  word: string;
  viewportW: number;
  viewportH: number;
  path: CameraPath;
  animRef: React.RefObject<PortalAnimState>;
}

const TEX_W = 2048;
const TEX_H = 768;
const FONT_FAMILY = '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
const FONT_WEIGHT = 600;

/**
 * Renders the destination "Rakhi" word physically inside the tunnel vanishing point
 * so it grows naturally by perspective and matches FinalWordPortal's SVG 1:1 at handoff.
 */
export default function FinalHeroWord({
  word,
  viewportW,
  viewportH,
  path,
  animRef,
}: FinalHeroWordProps) {
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const { camera } = useThree();

  const { texture, meshW, meshH } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = TEX_W;
    canvas.height = TEX_H;
    const ctx = canvas.getContext('2d');

    const probePx = 320;
    let drawFontPx = 320;
    let drawWordW = 1200;
    let ascent = probePx * 0.74;
    let descent = probePx * 0.02;

    if (ctx) {
      ctx.font = `${FONT_WEIGHT} ${probePx}px ${FONT_FAMILY}`;
      ctx.textRendering = 'geometricPrecision';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      const probe = ctx.measureText(word);
      const rawW = Math.max(10, probe.width);
      drawFontPx = Math.min(360, (1520 / rawW) * probePx);

      ctx.font = `${FONT_WEIGHT} ${drawFontPx}px ${FONT_FAMILY}`;
      const m = ctx.measureText(word);
      drawWordW = Math.max(10, m.width);
      ascent = m.actualBoundingBoxAscent || drawFontPx * 0.74;
      descent = m.actualBoundingBoxDescent || 0;

      // Exact ink-center vertical alignment matching FinalWordPortal.tsx
      const baselineY = TEX_H * 0.5 + (ascent - descent) * 0.5;
      const grad = ctx.createLinearGradient(
        TEX_W * 0.5 - drawWordW * 0.5,
        0,
        TEX_W * 0.5 + drawWordW * 0.5,
        TEX_H * 0.4,
      );
      grad.addColorStop(0, '#fff5f8');
      grad.addColorStop(0.48, '#fbcfe8');
      grad.addColorStop(1, '#f472a4');

      ctx.clearRect(0, 0, TEX_W, TEX_H);
      ctx.save();
      ctx.shadowColor = 'rgba(244, 114, 164, 0.78)';
      ctx.shadowBlur = drawFontPx * 0.16;
      ctx.fillStyle = grad;
      ctx.fillText(word, TEX_W * 0.5, baselineY);
      ctx.restore();

      // Crisp second pass without blur so letter edges match pure vector SVG
      ctx.fillStyle = grad;
      ctx.fillText(word, TEX_W * 0.5, baselineY);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;

    // Match FinalWordPortal's targetWordW = min(viewportW * 0.8, 620) at heroDistance
    const targetWordW = Math.min(viewportW * 0.8, 620);
    const visH = 2 * path.heroDistance * Math.tan(THREE.MathUtils.degToRad(heartTunnelConfig.cameraFov * 0.5));
    const pxPerUnit = Math.max(1, viewportH) / visH;
    const screenCanvasW = (targetWordW / Math.max(1, drawWordW)) * TEX_W;
    const worldW = screenCanvasW / pxPerUnit;
    const worldH = worldW * (TEX_H / TEX_W);

    return { texture: tex, meshW: worldW, meshH: worldH };
  }, [word, viewportW, viewportH, path.heroDistance]);

  const spine = useMemo(() => getTunnelCenter(path.heroZ), [path.heroZ]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  useFrame(() => {
    const mat = matRef.current;
    const state = animRef.current;
    if (!mat || !state) return;
    const depth = camera.position.z - path.heroZ;
    mat.opacity = depth > 0.5 ? state.heroOpacity * state.universeOpacity : 0;
  });

  return (
    <mesh position={[spine.x, spine.y, path.heroZ]} renderOrder={3} frustumCulled={false}>
      <planeGeometry args={[meshW, meshH]} />
      <meshBasicMaterial
        ref={matRef}
        map={texture}
        transparent
        depthWrite={false}
        depthTest={false}
        opacity={0}
        toneMapped={false}
      />
    </mesh>
  );
}
