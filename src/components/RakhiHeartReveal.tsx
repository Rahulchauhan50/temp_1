import type { ReactNode } from 'react';
import CinematicIntro from './intro/CinematicIntro';

interface RakhiHeartRevealProps {
  children: ReactNode;
  floating: boolean;
  isPlaying?: boolean;
  onAssetsReady?: () => void;
  onComplete: () => void;
}

export default function RakhiHeartReveal(props: RakhiHeartRevealProps) {
  return <CinematicIntro {...props} />;
}
