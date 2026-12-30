import { useCallback, useEffect, useRef, useState } from 'react';
import NewYearCelebration from './components/celebration/NewYearCelebration';
import { preloadAllPortraits } from './components/celebration/utils/generatePortraitParticles';
import { curtainConfig } from './components/curtain/curtainConfig';
import TheatreCurtain from './components/curtain/TheatreCurtain';
import IntroGate from './components/IntroGate';
import {
  isCelebrationAudioUnlocked,
  preloadCelebrationAudio,
  unlockCelebrationAudio,
} from './components/celebration/utils/celebrationAudio';
import { wishContent } from './content';
import { trackVisit } from './utils/trackVisit';

type AppStage =
  | 'LOADING'
  | 'CURTAIN_CLOSED'
  | 'CURTAIN_RISING'
  | 'CURTAIN_COMPLETE'
  | 'RAKHI_INTRO'
  | 'OPEN_BUTTON'
  | 'CELEBRATION';

export default function App() {
  const showCurtainInitially = curtainConfig.enabled && curtainConfig.playOnPageLoad;
  const [stage, setStage] = useState<AppStage>(showCurtainInitially ? 'LOADING' : 'RAKHI_INTRO');
  const [curtainMounted, setCurtainMounted] = useState<boolean>(showCurtainInitially);
  const [introAssetsReady, setIntroAssetsReady] = useState(false);
  const [rakhiPlaying, setRakhiPlaying] = useState<boolean>(!showCurtainInitially);
  const [opened, setOpened] = useState(false);
  const [destinationReady, setDestinationReady] = useState(false);
  const [introMounted, setIntroMounted] = useState(true);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const replayTimerRef = useRef<number | null>(null);

  const handleIntroAssetsReady = useCallback(() => {
    setIntroAssetsReady(true);
  }, []);

  const handleCurtainPhase = useCallback(
    (phase: 'CURTAIN_CLOSED' | 'CURTAIN_RISING' | 'CURTAIN_COMPLETE') => {
      setStage(phase);
    },
    [],
  );

  const handleCurtainHandoff = useCallback(() => {
    setRakhiPlaying(true);
    setStage('RAKHI_INTRO');
  }, []);

  const handleCurtainComplete = useCallback(() => {
    setCurtainMounted(false);
  }, []);

  useEffect(() => {
    trackVisit();
    preloadCelebrationAudio();
    preloadAllPortraits().catch(() => {
      // Handled gracefully if a portrait fails to decode
    });

    // Unlock audio on the very first touch/click/key anywhere (curtain, teddy, Open, or sky)
    const onGesture = () => {
      unlockCelebrationAudio();
      if (isCelebrationAudioUnlocked()) {
        window.removeEventListener('pointerdown', onGesture);
        window.removeEventListener('touchstart', onGesture);
        window.removeEventListener('keydown', onGesture);
      }
    };
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('touchstart', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture);

    return () => {
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('touchstart', onGesture);
      window.removeEventListener('keydown', onGesture);
      if (replayTimerRef.current !== null) {
        window.clearTimeout(replayTimerRef.current);
      }
    };
  }, []);

  const handlePrepareDestination = () => {
    if (destinationReady) return;
    setDestinationReady(true);
  };

  const handleOpen = () => {
    if (opened) return;
    setDestinationReady(true);
    setOpened(true);
    setIntroMounted(false);
    setStage('CELEBRATION');
  };

  const handleReplay = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (replayTimerRef.current !== null) {
      window.clearTimeout(replayTimerRef.current);
    }
    replayTimerRef.current = window.setTimeout(() => {
      setBurstTrigger((n) => n + 1);
    }, 260);
  };

  const handleScrollToMessage = () => {
    document.getElementById('message')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div
      data-stage={stage}
      className={`relative min-h-[100dvh] w-full bg-[linear-gradient(180deg,#030510_0%,#080B20_48%,#150D29_100%)] ${
        !opened ? 'h-[100dvh] overflow-hidden' : ''
      }`}
    >
      {introMounted && (
        <IntroGate
          herName={wishContent.herName}
          buttonLabel={wishContent.introButton}
          isPlaying={rakhiPlaying}
          closing={opened}
          onAssetsReady={handleIntroAssetsReady}
          onPrepareDestination={handlePrepareDestination}
          onOpen={handleOpen}
        />
      )}

      {curtainMounted && (
        <TheatreCurtain
          assetsReady={introAssetsReady}
          onPhaseChange={handleCurtainPhase}
          onHandoff={handleCurtainHandoff}
          onComplete={handleCurtainComplete}
        />
      )}

      <main
        aria-hidden={!opened}
        inert={!opened}
        className={`relative z-10 ${
          destinationReady ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        {/* Fullscreen 3D drone light show: portrait + Happy New Year + 2027 + fireworks */}
        <NewYearCelebration
          active={destinationReady}
          opened={opened}
          burstTrigger={burstTrigger}
          onScrollHintClick={handleScrollToMessage}
          memoriesLabel={wishContent.memoriesHeading}
        />

        {/* Existing personal message preserved below the fullscreen drone show */}
       

       

        <footer className="safe-bottom mx-auto flex w-full max-w-md flex-col items-center px-6 pb-16 pt-8 text-center">
          <div
            aria-hidden="true"
            className="mb-7 h-px w-24 bg-gradient-to-r from-transparent via-pink/55 to-transparent"
          />

          <p className="font-display max-w-[26ch] text-[clamp(1.6rem,7.2vw,2rem)] leading-snug italic text-ink">
            {wishContent.closingLine}
          </p>

          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.26em] text-pink-soft">
            — {wishContent.yourName}
          </p>

          <button
            type="button"
            data-no-firework
            onClick={handleReplay}
            className="mt-9 inline-flex min-h-12 cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-full border border-[#FFDCA8]/35 bg-white/[0.06] px-7 text-sm font-semibold tracking-[0.04em] text-[#FFF1CE] shadow-[0_10px_28px_rgba(0,0,0,0.3)] backdrop-blur-sm transition-all duration-150 hover:border-[#FFDCA8]/70 hover:bg-white/[0.12] active:scale-[0.97]"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
              className="text-[#FFDCA8]"
            >
              <path d="M12 2.5 14.2 9.8 21.5 12 14.2 14.2 12 21.5 9.8 14.2 2.5 12 9.8 9.8 12 2.5Z" />
            </svg>
            <span>{wishContent.replayButton}</span>
          </button>

          <p className="mt-10 text-[0.68rem] font-medium uppercase tracking-[0.22em] text-ink/55">
            Happy New Year {wishContent.year}
          </p>
        </footer>
      </main>
    </div>
  );
}
