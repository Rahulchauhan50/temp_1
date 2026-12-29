import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { createWordTexture } from '../intro/utils/createWordTexture';
import CameraController, { type PortalAnimState } from './CameraController';
import FinalHeroWord from './FinalHeroWord';
import RecursiveHeartPortals from './RecursiveHeartPortals';
import { portalConfig, type CameraPath } from './transitionConfig';
import TypographyParticleField from './TypographyParticleField';

interface TypographyUniverseProps {
  text: string;
  isMobile: boolean;
  viewportW: number;
  viewportH: number;
  path: CameraPath;
  animRef: React.RefObject<PortalAnimState>;
}

export default function TypographyUniverse({
  text,
  isMobile,
  viewportW,
  viewportH,
  path,
  animRef,
}: TypographyUniverseProps) {
  const { gl, size } = useThree();
  const aspect = size.width / Math.max(1, size.height);

  const wordTex = useMemo(() => {
    return createWordTexture(
      text,
      '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
      600,
      gl.capabilities.getMaxAnisotropy(),
    );
  }, [text, gl]);

  useEffect(() => {
    return () => {
      wordTex.texture.dispose();
    };
  }, [wordTex]);

  const count = isMobile
    ? portalConfig.mobileParticleCount
    : portalConfig.desktopParticleCount;

  return (
    <>
      <CameraController animRef={animRef} path={path} />
      <TypographyParticleField
        texture={wordTex.texture}
        textAspect={wordTex.aspect}
        count={count}
        animRef={animRef}
      />
      <RecursiveHeartPortals
        texture={wordTex.texture}
        textAspect={wordTex.aspect}
        aspect={aspect}
        isMobile={isMobile}
        path={path}
        animRef={animRef}
      />
      <FinalHeroWord
        word={text}
        viewportW={viewportW}
        viewportH={viewportH}
        path={path}
        animRef={animRef}
      />
    </>
  );
}
