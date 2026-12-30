import {
  Component,
  useEffect,
  useRef,
  useState,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import { Canvas } from '@react-three/fiber';
import CelebrationCamera, { type CelebrationAnimState } from './CelebrationCamera';
import { animationConfig, celebrationConfig } from './celebrationConfig';
import Fireworks, { type EnvLightState } from './Fireworks';
import ParticlePortrait from './ParticlePortrait';
import ParticleTypography from './ParticleTypography';
import StarField from './StarField';
import {
  playCelebrationSound,
  preloadCelebrationAudio,
  stopCelebrationSound,
  unlockCelebrationAudio,
} from './utils/celebrationAudio';
import {
  getCachedPortraitSet,
  type ParticleCloudData,
} from './utils/generatePortraitParticles';

interface NewYearCelebrationProps {
  active: boolean;
  opened: boolean;
  burstTrigger: number;
  onScrollHintClick: () => void;
  memoriesLabel: string;
}

function supportsWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

function pickPortraitParticleCount(viewportW: number): number {
  const cores = navigator.hardwareConcurrency || 4;
  if (viewportW < 768) {
    return cores <= 4
      ? animationConfig.particles.lowEndCount
      : animationConfig.particles.mobileCount;
  }
  return animationConfig.particles.desktopCount;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smooth01(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / Math.max(1e-5, b - a));
  return t * t * (3 - 2 * t);
}

class CelebrationWebGLBoundary extends Component<
  { onError: () => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(_e: Error, _i: ErrorInfo) {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function FallbackParticleCanvas({ data }: { data: ParticleCloudData | null }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c || !data) return;
    const draw = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const scale = Math.min(h * 0.52, (w * 0.86) / Math.max(0.2, data.aspect));
      const cx = w * 0.5;
      const cy = h * 0.48;
      const step = Math.max(1, Math.floor(data.count / 15000));
      for (let i = 0; i < data.count; i += step) {
        const i3 = i * 3;
        const x = cx + data.targetPositions[i3] * scale;
        const y = cy - data.targetPositions[i3 + 1] * scale;
        const b = data.brightness[i];
        ctx.fillStyle = `rgba(255,244,228,${(0.28 + b * 0.65).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x, y, 0.6 + b * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    draw();
    window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
  }, [data]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 h-full w-full"
    />
  );
}

export default function NewYearCelebration({
  active,
  opened,
  burstTrigger,
  onScrollHintClick,
  memoriesLabel,
}: NewYearCelebrationProps) {
  const [viewport, setViewport] = useState({
    w: window.innerWidth,
    h: window.innerHeight,
  });
  const [webglOk, setWebglOk] = useState(() => supportsWebGL());
  const [portraits, setPortraits] = useState<ParticleCloudData[] | null>(null);
  const [localBurst, setLocalBurst] = useState(0);
  const [showScrollHint, setShowScrollHint] = useState(false);

  const glowRef = useRef<HTMLDivElement>(null);
  const envLightRef = useRef<EnvLightState>({ r: 0.45, g: 0.35, b: 0.85, strength: 0 });
  const lastAudioCycleRef = useRef(-1);
  const lastBurstTriggerRef = useRef(burstTrigger);

  const animRef = useRef<CelebrationAnimState>({
    time: 0,
    phase: 'INITIAL_CLOUD',
    holdCycleKey: -1,
    holdElapsed: 0,
    holdDuration: animationConfig.timing.portraitHoldDuration,
    cloudToSphere: 0,
    morph: 0,
    portraitIndex: 0,
    sphereRotation: 0,
    sphereTiltX: 0,
    sphereBreathing: 1,
    portraitOpacity: 0,
    portraitWavePos: -1.4,
    portraitWaveStrength: 0,
    greetingProgress: 0,
    greetingOpacity: 0,
    greetingWavePos: -2.0,
    greetingWaveStrength: 0,
    yearProgress: 0,
    yearOpacity: 0,
    yearWavePos: -2.0,
    yearWaveStrength: 0,
    fireworksActive: false,
    fireworksSoft: false,
    cameraPush: 0,
  });

  useEffect(() => {
    preloadCelebrationAudio();
  }, []);

  // Replay sound on the footer "Launch more fireworks" trigger when inside a portrait hold
  useEffect(() => {
    if (burstTrigger === lastBurstTriggerRef.current) return;
    lastBurstTriggerRef.current = burstTrigger;
    if (
      opened &&
      celebrationConfig.audio.playOnManualFirework &&
      animRef.current.phase === 'PORTRAIT_HOLD'
    ) {
      unlockCelebrationAudio();
      playCelebrationSound();
    }
  }, [burstTrigger, opened]);
  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    let alive = true;
    const count = pickPortraitParticleCount(window.innerWidth);
    getCachedPortraitSet(count)
      .then((data) => {
        if (alive) setPortraits(data);
      })
      .catch(() => {
        // Keep stars, fireworks & greeting alive if an image fails to load
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!opened) return;

    const state = animRef.current;
    const T = animationConfig.timing;
    const S = animationConfig.sphere;
    const numPortraits = Math.max(1, animationConfig.portraits.length);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tiltRad = (S.tiltAmplitudeDeg * Math.PI) / 180;

    if (reduced) {
      state.time = 10.5;
      state.cloudToSphere = 1;
      state.morph = 1;
      state.portraitIndex = 0;
      state.portraitOpacity = 1;
      state.portraitWaveStrength = 0;
      state.greetingProgress = 1;
      state.greetingOpacity = 1;
      state.yearProgress = 1;
      state.yearOpacity = 1;
      state.fireworksActive = false;
      state.cameraPush = 0.5;
      setShowScrollHint(true);
      return;
    }

    const tCloudEnd = T.initialCloudDuration; // 1.5
    const tSphereReady = tCloudEnd + T.initialSphereFormation; // 3.5
    const cycleDur =
      T.sphereHoldDuration +
      T.sphereToPortraitDuration +
      T.portraitHoldDuration +
      T.portraitToSphereDuration; // 13.0
    const sEnd = T.sphereHoldDuration; // 2.0
    const mInEnd = sEnd + T.sphereToPortraitDuration; // 4.5
    const holdEnd = mInEnd + T.portraitHoldDuration; // 10.5

    let hintShown = false;

    const evaluateAt = (simT: number) => {
      state.time = simT;
      state.sphereRotation = S.rotationSpeed * simT;
      state.sphereTiltX = Math.sin(simT * 0.42) * tiltRad;
      const bWave = 0.5 - 0.5 * Math.cos((simT * Math.PI * 2) / Math.max(0.5, S.breathingDuration));
      state.sphereBreathing = 1 + (S.breathingScale - 1) * bWave;

      if (simT < tCloudEnd) {
        state.phase = 'INITIAL_CLOUD';
        state.holdElapsed = 0;
        state.cloudToSphere = 0;
        state.morph = 0;
        state.portraitIndex = 0;
        state.portraitOpacity = smooth01(0, 0.75, simT);
        state.portraitWaveStrength = 0;
        state.fireworksSoft = false;
      } else if (simT < tSphereReady) {
        state.phase = 'CLOUD_TO_SPHERE';
        state.holdElapsed = 0;
        state.cloudToSphere = clamp01((simT - tCloudEnd) / Math.max(0.001, T.initialSphereFormation));
        state.morph = 0;
        state.portraitIndex = 0;
        state.portraitOpacity = 1;
        state.portraitWaveStrength = 0;
        state.fireworksSoft = false;
      } else {
        state.cloudToSphere = 1;
        state.portraitOpacity = 1;

        const rel = simT - tSphereReady;
        const cycleIdx = animationConfig.loop.enabled
          ? Math.floor(rel / cycleDur)
          : Math.min(numPortraits - 1, Math.floor(rel / cycleDur));
        const local = animationConfig.loop.enabled
          ? rel - cycleIdx * cycleDur
          : Math.min(cycleDur, rel - cycleIdx * cycleDur);

        state.portraitIndex = cycleIdx % numPortraits;
        state.holdDuration = T.portraitHoldDuration;

        if (local < sEnd) {
          state.phase = 'SPHERE_HOLD';
          state.holdElapsed = 0;
          state.morph = 0;
          state.portraitWaveStrength = 0;
          state.fireworksSoft = false;
        } else if (local < mInEnd) {
          state.phase = 'SPHERE_TO_PORTRAIT';
          state.holdElapsed = 0;
          state.morph = clamp01((local - sEnd) / Math.max(0.001, T.sphereToPortraitDuration));
          state.portraitWaveStrength = 0;
          state.fireworksSoft = true;
        } else if (local < holdEnd) {
          state.phase = 'PORTRAIT_HOLD';
          state.holdCycleKey = cycleIdx;
          state.holdElapsed = local - mInEnd;
          state.morph = 1;
          const holdU = state.holdElapsed / Math.max(0.001, T.portraitHoldDuration);
          state.portraitWavePos = -1.15 + holdU * 2.3;
          state.portraitWaveStrength = Math.sin(holdU * Math.PI) * 0.36;
          state.fireworksSoft = false;
        } else {
          state.phase = 'PORTRAIT_TO_SPHERE';
          state.holdElapsed = 0;
          state.morph = 1 - clamp01((local - holdEnd) / Math.max(0.001, T.portraitToSphereDuration));
          state.portraitWaveStrength = 0;
          state.fireworksSoft = true;
        }
      }

      const tGreetStart = tSphereReady + sEnd + T.sphereToPortraitDuration * 0.65;
      const tGreetEnd = tGreetStart + 2.0;
      const tYearStart = tGreetEnd - 0.8;
      const tYearEnd = tYearStart + 2.0;

      state.greetingProgress = clamp01((simT - tGreetStart) / 2.0);
      state.greetingOpacity = smooth01(tGreetStart - 0.05, tGreetStart + 0.45, simT);
      if (simT >= tGreetEnd - 0.3 && simT <= tGreetEnd + 0.8) {
        const u = clamp01((simT - (tGreetEnd - 0.3)) / 1.1);
        state.greetingWavePos = -2.2 + u * 4.4;
        state.greetingWaveStrength = Math.sin(u * Math.PI) * 0.55;
      } else {
        state.greetingWaveStrength = 0;
      }

      state.yearProgress = clamp01((simT - tYearStart) / 2.0);
      state.yearOpacity = smooth01(tYearStart - 0.05, tYearStart + 0.45, simT);
      if (simT >= tYearEnd - 0.3 && simT <= tYearEnd + 0.9) {
        const u = clamp01((simT - (tYearEnd - 0.3)) / 1.2);
        state.yearWavePos = -1.9 + u * 3.8;
        state.yearWaveStrength = Math.sin(u * Math.PI) * 0.65;
      } else if (simT > tYearEnd + 1.0) {
        const cyc = ((simT - tYearEnd) % 9.5) / 9.5;
        state.yearWavePos = -2.0 + cyc * 4.0;
        state.yearWaveStrength = Math.sin(cyc * Math.PI) * 0.24;
      } else {
        state.yearWaveStrength = 0;
      }

      // Strict synchronization: fireworks launch ONLY after completed portrait reveal delay & stop 1.5s before morph
      const fw = celebrationConfig.fireworks;
      state.fireworksActive =
        fw.triggerOnlyAfterPortrait
          ? state.phase === 'PORTRAIT_HOLD' &&
            state.holdElapsed >= fw.portraitRevealDelay &&
            state.holdDuration - state.holdElapsed > fw.stopBeforeMorph
          : true;

      // Play Lucky1.mp3 once per portrait reveal right as fireworks begin (silent during sphere/morph)
      if (
        celebrationConfig.audio.enabled &&
        state.phase === 'PORTRAIT_HOLD' &&
        state.fireworksActive &&
        state.holdCycleKey !== lastAudioCycleRef.current
      ) {
        if (celebrationConfig.audio.playOnEveryPortraitCycle || lastAudioCycleRef.current === -1) {
          lastAudioCycleRef.current = state.holdCycleKey;
          playCelebrationSound();
        }
      }
      state.cameraPush = smooth01(tCloudEnd, tGreetEnd, simT);

      // Update soft radial atmospheric glow reacted to active fireworks (zero React re-renders!)
      if (glowRef.current && celebrationConfig.background.enableAtmosphericGlow) {
        const env = envLightRef.current;
        const r = Math.round(62 + (celebrationConfig.background.enableFireworkLighting ? env.r * 95 * env.strength : 0));
        const g = Math.round(42 + (celebrationConfig.background.enableFireworkLighting ? env.g * 82 * env.strength : 0));
        const b = Math.round(138 + (celebrationConfig.background.enableFireworkLighting ? env.b * 90 * env.strength : 0));
        const a = 0.22 + (celebrationConfig.background.enableFireworkLighting ? env.strength * 0.16 : 0);
        glowRef.current.style.background = `radial-gradient(ellipse 56% 48% at 50% 45%, rgba(${r},${g},${b},${a.toFixed(3)}) 0%, rgba(22,13,50,0.14) 55%, transparent 82%)`;
      }

      if (!hintShown && simT >= tYearEnd - 0.2) {
        hintShown = true;
        setShowScrollHint(true);
      }
    };

    let rafId = 0;
    let simTime = 0;
    let lastNow = performance.now();
    let seeking = false;
    evaluateAt(0);

    const tick = (now: number) => {
      if (!document.hidden && !seeking) {
        const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
        simTime += dt;
        evaluateAt(simTime);
      }
      lastNow = now;
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__celebSeek = (t: number) => {
        seeking = true;
        simTime = Math.max(0, t);
        evaluateAt(simTime);
      };
    }

    // Unlock audio on tap/key if entered via the 8s auto-open without a prior gesture
    const onFirstGesture = () => unlockCelebrationAudio();
    const onVisibility = () => {
      if (document.hidden) stopCelebrationSound();
    };
    window.addEventListener('pointerdown', onFirstGesture, { passive: true });
    window.addEventListener('keydown', onFirstGesture);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
      document.removeEventListener('visibilitychange', onVisibility);
      stopCelebrationSound();
      if (import.meta.env.DEV) {
        delete (window as unknown as Record<string, unknown>).__celebSeek;
      }
    };
  }, [opened]);

  const aspect = viewport.w / Math.max(1, viewport.h);
  const isMobile = viewport.w < 768;

  return (
    <section
      onClick={() => {
        if (!opened) return;
        unlockCelebrationAudio();
        if (
          celebrationConfig.audio.playOnManualFirework &&
          animRef.current.phase === 'PORTRAIT_HOLD'
        ) {
          playCelebrationSound();
        }
        setLocalBurst((n) => n + 1);
      }}
      className="relative flex h-[100dvh] w-full flex-col items-center justify-end overflow-hidden bg-[linear-gradient(180deg,#020410_0%,#05091C_28%,#0B1030_56%,#160D32_80%,#241044_100%)]"
    >
      {/* Subtle atmospheric halo behind the portrait, reacting smoothly to nearby fireworks */}
      {celebrationConfig.background.enableAtmosphericGlow && (
        <div
          ref={glowRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_56%_48%_at_50%_45%,rgba(62,42,138,0.22)_0%,rgba(22,13,50,0.14)_55%,transparent_82%)]"
        />
      )}

      <h1 className="sr-only">
        {celebrationConfig.greeting.text} {celebrationConfig.greeting.year} Rakhi
      </h1>

      {active && webglOk ? (
        <div className="pointer-events-none absolute inset-0">
          <CelebrationWebGLBoundary onError={() => setWebglOk(false)}>
            <Canvas
              camera={{ fov: 48, near: 0.1, far: 30, position: [0, 0, 5.75] }}
              dpr={[1, 2]}
              gl={{
                alpha: true,
                antialias: true,
                powerPreference: 'high-performance',
              }}
              onCreated={({ gl }) => {
                gl.domElement.addEventListener('webglcontextlost', (e) => {
                  e.preventDefault();
                  setWebglOk(false);
                });
              }}
              className="!h-full !w-full"
            >
              <CelebrationCamera animRef={animRef} />
              <StarField isMobile={isMobile} />
              <Fireworks
                animRef={animRef}
                envLightRef={envLightRef}
                burstTrigger={burstTrigger + localBurst}
                aspect={aspect}
                isMobile={isMobile}
              />
              {portraits && portraits.length > 0 && (
                <ParticlePortrait
                  portraits={portraits}
                  animRef={animRef}
                  envLightRef={envLightRef}
                  aspect={aspect}
                />
              )}
              <ParticleTypography
                kind="greeting"
                aspect={aspect}
                isMobile={isMobile}
                animRef={animRef}
              />
              <ParticleTypography
                kind="year"
                aspect={aspect}
                isMobile={isMobile}
                animRef={animRef}
              />
            </Canvas>
          </CelebrationWebGLBoundary>
        </div>
      ) : active ? (
        <>
          <FallbackParticleCanvas data={portraits?.[0] ?? null} />
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-between py-12 text-center">
            <p className="font-display text-[clamp(2rem,8vw,3.4rem)] italic text-[#FFF1CE]">
              {celebrationConfig.greeting.text}
            </p>
            <p className="font-display text-[clamp(3.2rem,14vw,5.2rem)] font-semibold text-[#FFDCA8]">
              {celebrationConfig.greeting.year}
            </p>
          </div>
        </>
      ) : null}

      <button
        type="button"
        data-no-firework
        onClick={(e) => {
          e.stopPropagation();
          onScrollHintClick();
        }}
        className={`safe-bottom relative z-10 mb-3 inline-flex min-h-11 cursor-pointer touch-manipulation flex-col items-center justify-center gap-0.5 rounded-full px-5 text-[0.65rem] font-medium uppercase tracking-[0.24em] text-[#FFF1CE]/70 transition-opacity duration-700 hover:text-[#FFF8EE] ${
          showScrollHint ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <span>{memoriesLabel}</span>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="animate-scroll-cue text-[#FFDCA8]/80"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
    </section>
  );
}
