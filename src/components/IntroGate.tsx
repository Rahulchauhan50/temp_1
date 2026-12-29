import { useCallback, useRef, useState } from 'react';
import RakhiHeartReveal from './RakhiHeartReveal';
import OpenButton, { type OpenPortalGeometry } from './transitions/OpenButton';
import PortalTransition from './transitions/PortalTransition';

interface IntroGateProps {
  herName: string;
  buttonLabel: string;
  isPlaying?: boolean;
  closing: boolean;
  onAssetsReady?: () => void;
  onPrepareDestination: () => void;
  onOpen: () => void;
}

export default function IntroGate({
  herName,
  buttonLabel,
  isPlaying = true,
  closing,
  onAssetsReady,
  onPrepareDestination,
  onOpen,
}: IntroGateProps) {
  const screen1Ref = useRef<HTMLDivElement | null>(null);
  const dimRef = useRef<HTMLDivElement | null>(null);
  const [revealDone, setRevealDone] = useState(false);
  const [portalGeo, setPortalGeo] = useState<OpenPortalGeometry | null>(null);
  const [screen1Hidden, setScreen1Hidden] = useState(false);

  const isTransitioning = portalGeo !== null;
  const canOpen = revealDone && !closing && !isTransitioning;

  const handleActivate = (geometry: OpenPortalGeometry) => {
    if (!canOpen) return;
    setPortalGeo(geometry);
  };

  const handleScreen1Transform = useCallback(
    (s: { vbX: number; vbY: number; scale: number; dim: number; hidden: boolean }) => {
      const el = screen1Ref.current;
      if (el) {
        el.style.transformOrigin = '0 0';
        el.style.transform = `translate3d(${(-s.vbX * s.scale).toFixed(2)}px, ${(-s.vbY * s.scale).toFixed(2)}px, 0) scale(${s.scale.toFixed(4)})`;
      }
      if (dimRef.current) {
        dimRef.current.style.opacity = `${s.dim.toFixed(3)}`;
      }
      if (s.hidden) {
        setScreen1Hidden(true);
      }
    },
    [],
  );

  const handlePortalEntered = useCallback(() => {
    setScreen1Hidden(true);
  }, []);

  return (
    <>
      {!screen1Hidden && (
        <div
          data-no-firework
          role="dialog"
          aria-modal="true"
          aria-label={`New Year surprise for ${herName}`}
          className={`fixed inset-x-0 top-0 z-30 h-[100dvh] overflow-hidden bg-canvas transition-opacity duration-500 ${
            closing ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
        >
          <div ref={screen1Ref} className="absolute inset-0 will-change-transform">
            <RakhiHeartReveal
              floating={canOpen}
              isPlaying={isPlaying}
              onAssetsReady={onAssetsReady}
              onComplete={() => setRevealDone(true)}
            >
              <OpenButton
                label={buttonLabel}
                disabled={!revealDone}
                activated={isTransitioning}
                hidden={isTransitioning}
                onActivate={handleActivate}
              />
            </RakhiHeartReveal>
            <div
              ref={dimRef}
              aria-hidden="true"
              className="pointer-events-none fixed inset-0 z-35 bg-[#090c22] opacity-0"
            />
          </div>
        </div>
      )}

      {portalGeo && (
        <PortalTransition
          name={herName}
          buttonLabel={buttonLabel}
          geometry={portalGeo}
          onPortalEntered={handlePortalEntered}
          onPrepareDestination={onPrepareDestination}
          onScreen1Transform={handleScreen1Transform}
          onComplete={onOpen}
        />
      )}
    </>
  );
}
