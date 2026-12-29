import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { introConfig } from '../../introConfig';
import TypographyParticles, { type IntroAnimState } from './TypographyParticles';
import { createWordTexture } from './utils/createWordTexture';
import type { WordParticleData } from './utils/generateTextField';

interface TypographyFieldProps {
  text: string;
  data: WordParticleData;
  animRef: React.RefObject<IntroAnimState>;
  endCameraZ: number;
}

export default function TypographyField({
  text,
  data,
  animRef,
  endCameraZ,
}: TypographyFieldProps) {
  const { gl } = useThree();

  const wordTex = useMemo(() => {
    return createWordTexture(
      text,
      introConfig.fontFamily,
      introConfig.fontWeight,
      gl.capabilities.getMaxAnisotropy(),
    );
  }, [text, gl]);

  useEffect(() => {
    return () => {
      wordTex.texture.dispose();
    };
  }, [wordTex]);

  return (
    <TypographyParticles
      data={data}
      texture={wordTex.texture}
      textAspect={wordTex.aspect}
      animRef={animRef}
      endCameraZ={endCameraZ}
    />
  );
}
