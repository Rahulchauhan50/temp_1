import {
  Component,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { gsap } from 'gsap';
import { introConfig as config } from '../../introConfig';
import FlowerShower from '../FlowerShower';
import GrowingFlowers from '../GrowingFlowers';
import NightSky from '../NightSky';
import CameraController from './CameraController';
import HeartFormation from './HeartFormation';
import TypographyField from './TypographyField';
import type { IntroAnimState } from './TypographyParticles';
import {
  ART_SIZE,
  extractMaskAlpha,
  generateHeartTargets,
  getLandedLayout,
  type HeartTarget,
} from './utils/generateHeartTargets';
import { generateTextField } from './utils/generateTextField';

interface CinematicIntroProps {
  children: ReactNode;
  floating: boolean;
  isPlaying?: boolean;
  onAssetsReady?: () => void;
  onComplete: () => void;
}

const SESSION_KEY = 'wish:heart-intro';

function alreadyPlayed(): boolean {
  try {
    return config.playOncePerSession && sessionStorage.getItem(SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function supportsWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

async function loadImage(file: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = import.meta.env.BASE_URL + file;
  await img.decode();
  return img;
}

async function loadFont(): Promise<void> {
  const probe = `${config.fontWeight} 100px ${config.fontFamily}`;
  try {
    await document.fonts.load(probe, config.text);
  } catch {
    // System fallback keeps animation running even when network fonts are slow.
  }
}

/** Measures the rendered word's exact ink ratios so 3D quads match heart cells cleanly. */
function measureInkMetrics(text: string) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 384;
  const ctx = c.getContext('2d');
  if (!ctx) {
    return { aspect: 1024 / 384, inkWidthRatio: 0.78, inkHeightRatio: 0.68 };
  }
  const probeSize = 200;
  ctx.font = `${config.fontWeight} ${probeSize}px ${config.fontFamily}`;
  ctx.textRendering = 'geometricPrecision';
  const p = ctx.measureText(text);
  const pW = Math.max(10, p.actualBoundingBoxLeft + p.actualBoundingBoxRight);
  const pH = Math.max(10, p.actualBoundingBoxAscent + p.actualBoundingBoxDescent);
  const scale = Math.min((1024 * 0.88) / pW, (384 * 0.76) / pH);
  return {
    aspect: 1024 / 384,
    inkWidthRatio: (pW * scale) / 1024,
    inkHeightRatio: (pH * scale) / 384,
  };
}

function drawStaticHeart2D(
  canvas: HTMLCanvasElement,
  maskImg: HTMLImageElement,
  targets: HeartTarget[],
  width: number,
  height: number,
) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const { teddySize, teddyCY } = getLandedLayout(width, height);
  const artToPx = teddySize / ART_SIZE;
  const left = width * 0.5 - teddySize * 0.5;
  const top = teddyCY - teddySize * 0.5;

  // Draw crisp blush heart interior using 1px underlap matching the WebGL backing
  const blush = document.createElement('canvas');
  blush.width = ART_SIZE;
  blush.height = ART_SIZE;
  const bCtx = blush.getContext('2d');
  if (bCtx) {
    for (const off of [-1, 0, 1]) {
      bCtx.drawImage(maskImg, off, 0, ART_SIZE, ART_SIZE);
      bCtx.drawImage(maskImg, 0, off, ART_SIZE, ART_SIZE);
    }
    bCtx.globalCompositeOperation = 'source-in';
    bCtx.fillStyle = '#ffd6e5';
    bCtx.fillRect(0, 0, ART_SIZE, ART_SIZE);
    ctx.drawImage(blush, left, top, teddySize, teddySize);
  }

  // Draw exact same target words inside the heart
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.textRendering = 'geometricPrecision';
  for (const t of targets) {
    const sx = left + t.artX * artToPx;
    const sy = top + t.artY * artToPx;
    const wordPx = t.artWordW * artToPx;
    const fontPx = wordPx / 2.65;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(t.tilt);
    ctx.font = `${config.fontWeight} ${Math.max(2.5, fontPx)}px ${config.fontFamily}`;
    ctx.fillStyle = t.colorHex;
    ctx.fillText(config.text, 0, 0);
    ctx.restore();
  }
}

interface SnapshotBridgeProps {
  requestRef: React.RefObject<((glCanvas: HTMLCanvasElement) => void) | null>;
}

function SnapshotBridge({ requestRef }: SnapshotBridgeProps) {
  const { gl, scene, camera } = useThree();
  useFrame(() => {
    const cb = requestRef.current;
    if (!cb) return;
    requestRef.current = null;
    gl.render(scene, camera);
    cb(gl.domElement);
  });
  return null;
}

class WebGLErrorBoundary extends Component<
  { fallback: () => void; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(_err: Error, _info: ErrorInfo) {
    this.props.fallback();
  }

  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

export default function CinematicIntro({
  children,
  floating,
  isPlaying = true,
  onAssetsReady,
  onComplete,
}: CinematicIntroProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const pinkBgRef = useRef<HTMLDivElement>(null);
  const haloRef = useRef<HTMLDivElement>(null);
  const teddyImgRef = useRef<HTMLImageElement>(null);
  const snapCanvasRef = useRef<HTMLCanvasElement>(null);
  const gardenRef = useRef<HTMLDivElement>(null);
  const buttonLayerRef = useRef<HTMLDivElement>(null);

  const animRef = useRef<IntroAnimState>({
    time: 0,
    morph: 0,
    fieldReveal: 0,
    camProgress: 0,
    stretch: 0,
    heroGlow: 1,
  });
  const blushOpacityRef = useRef(0);
  const snapshotCallbackRef = useRef<((glCanvas: HTMLCanvasElement) => void) | null>(null);
  const completedRef = useRef(false);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const isPlayingRef = useRef(isPlaying);
  const devSeekingRef = useRef(false);
  isPlayingRef.current = isPlaying;

  const [assets, setAssets] = useState<{
    frame: HTMLImageElement;
    mask: HTMLImageElement;
    maskAlpha: Uint8Array;
    width: number;
    height: number;
    instant: boolean;
    webgl: boolean;
  } | null>(null);
  const [mountCanvas, setMountCanvas] = useState(true);
  const [flowersActive, setFlowersActive] = useState(false);
  const [showerActive, setShowerActive] = useState(false);

  const notifyComplete = useEffectEvent(onComplete);
  const notifyAssetsReady = useEffectEvent(() => {
    onAssetsReady?.();
  });

  // Build deterministic 3D field & heart targets once assets + viewport are locked
  const sceneData = useMemo(() => {
    if (!assets) return null;
    const isMobile = assets.width < 768;
    const desiredCount = isMobile
      ? config.mobileParticleCount
      : config.desktopParticleCount;
    const ink = measureInkMetrics(config.text);
    const heart = generateHeartTargets(
      assets.maskAlpha,
      assets.width,
      assets.height,
      config.cameraFov,
      config.cameraTravelDistance,
      desiredCount,
      ink.inkWidthRatio,
      ink.inkHeightRatio,
      ink.aspect,
    );
    const particles = generateTextField(
      heart.targets,
      assets.width,
      assets.height,
      config.cameraFov,
      config.cameraTravelDistance,
      ink.inkWidthRatio,
      ink.inkHeightRatio,
      ink.aspect,
      config.maxParticleRotation,
      config.particleStagger,
    );
    return { heart, particles };
  }, [assets]);

  // Apply exact landed teddy box & button position matching existing design
  const applyLayoutStyles = (w: number, h: number) => {
    const { teddySize, teddyCY, buttonTop } = getLandedLayout(w, h);
    if (teddyImgRef.current) {
      teddyImgRef.current.style.width = `${teddySize}px`;
      teddyImgRef.current.style.height = `${teddySize}px`;
      teddyImgRef.current.style.left = `${(w - teddySize) * 0.5}px`;
      teddyImgRef.current.style.top = `${teddyCY - teddySize * 0.5}px`;
    }
    if (haloRef.current) {
      haloRef.current.style.backgroundImage = `radial-gradient(circle ${teddySize * 0.64}px at 50% ${teddyCY}px, rgba(255,240,248,.42) 12.5%, rgba(244,114,164,.18) 60.625%, transparent)`;
    }
    if (buttonLayerRef.current) {
      buttonLayerRef.current.style.top = `max(${buttonTop}px, calc(env(safe-area-inset-top) + 16px))`;
    }
  };

  // Initial asset & font preload
  useLayoutEffect(() => {
    let disposed = false;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const w = rootRef.current?.clientWidth || window.innerWidth;
    const h = rootRef.current?.clientHeight || window.innerHeight;
    applyLayoutStyles(w, h);

    Promise.all([loadImage('teddy-frame.png'), loadImage('teddy-heart-mask.png'), loadFont()])
      .then(([frame, mask]) => {
        if (disposed) return;
        const instant =
          motion.matches || !config.enableIntro || alreadyPlayed() || !supportsWebGL();
        setAssets({
          frame,
          mask,
          maskAlpha: extractMaskAlpha(mask),
          width: rootRef.current?.clientWidth || window.innerWidth,
          height: rootRef.current?.clientHeight || window.innerHeight,
          instant,
          webgl: !instant && supportsWebGL(),
        });
        notifyAssetsReady();
      })
      .catch(() => {
        if (!disposed) {
          notifyAssetsReady();
          setMountCanvas(false);
          setFlowersActive(true);
          setShowerActive(true);
          if (pinkBgRef.current) pinkBgRef.current.style.opacity = '0';
          if (teddyImgRef.current) teddyImgRef.current.style.opacity = '1';
          if (buttonLayerRef.current) buttonLayerRef.current.style.opacity = '1';
          notifyComplete();
        }
      });

    return () => {
      disposed = true;
    };
  }, []);

  // Finalize cleanly into resting 2D heart + teddy + night sky & dispose WebGL
  const finalize = (instant: boolean) => {
    if (completedRef.current) return;
    completedRef.current = true;

    if (pinkBgRef.current) pinkBgRef.current.style.opacity = '0';
    if (teddyImgRef.current) teddyImgRef.current.style.opacity = '1';
    if (buttonLayerRef.current) {
      buttonLayerRef.current.style.opacity = '1';
      buttonLayerRef.current.style.transform = 'none';
    }
    if (instant && gardenRef.current) {
      gardenRef.current.classList.add('intro-static');
    }

    setFlowersActive(true);
    setShowerActive(true);
    setMountCanvas(false);

    if (config.playOncePerSession && !instant) {
      try {
        sessionStorage.setItem(SESSION_KEY, '1');
      } catch {
        // Ignore disabled storage
      }
    }
    notifyComplete();
  };

  // Master GSAP timeline orchestrating all 6 phases cleanly over 8.5s
  useEffect(() => {
    if (!assets || !sceneData) return;

    applyLayoutStyles(assets.width, assets.height);

    const drawFallback = () => {
      const snap = snapCanvasRef.current;
      if (!snap) return;
      drawStaticHeart2D(
        snap,
        assets.mask,
        sceneData.heart.targets,
        window.innerWidth,
        window.innerHeight,
      );
      snap.style.opacity = '1';
    };

    if (assets.instant || !assets.webgl) {
      drawFallback();
      if (isPlayingRef.current) {
        finalize(true);
      }
      return;
    }

    const state = animRef.current;
    // Reset cleanly for React Strict Mode remounts
    state.time = 0;
    state.morph = 0;
    state.fieldReveal = 0;
    state.camProgress = 0;
    state.stretch = 0;
    state.heroGlow = 1;
    blushOpacityRef.current = 0;
    completedRef.current = false;

    const tHoldEnd = config.heroHoldDuration; // 1.0
    const tPullEnd = tHoldEnd + config.rapidPullbackDuration; // 3.5
    const tSpaceEnd = tPullEnd + config.spaceTravelDuration; // 4.5
    const tHeartEnd = tSpaceEnd + config.heartFormationDuration; // 6.5
    const tTeddyEnd = tHeartEnd + config.teddyRevealDuration; // 8.0
    const tTotal = tTeddyEnd + config.buttonRevealDuration; // 8.5

    const pinkBg = pinkBgRef.current;
    const teddyImg = teddyImgRef.current;
    const button = buttonLayerRef.current;
    if (pinkBg) pinkBg.style.opacity = '1';
    if (teddyImg) teddyImg.style.opacity = '0';
    if (button) button.style.opacity = '0';

    const tl = gsap.timeline({
      paused: !isPlayingRef.current,
      onUpdate() {
        state.time = this.time();
      },
    });
    tlRef.current = tl;

    // Phase 1 -> Phase 2: reveal surrounding 3D words swiftly as camera surges backward
    tl.to(state, { fieldReveal: 1, duration: 0.35, ease: 'power2.out' }, Math.max(0.75, tHoldEnd - 0.08));
    tl.to(state, { heroGlow: 0, duration: 0.9, ease: 'power2.out' }, tHoldEnd);

    // Real perspective camera translation along +Z: snappy takeoff -> fast pullback -> cruise -> settle
    tl.to(state, { camProgress: 0.58, duration: config.rapidPullbackDuration, ease: 'power2.out' }, tHoldEnd);
    tl.to(state, { camProgress: 0.78, duration: config.spaceTravelDuration, ease: 'none' }, tPullEnd);
    tl.to(state, { camProgress: 0.95, duration: config.heartFormationDuration, ease: 'power2.out' }, tSpaceEnd);
    tl.to(state, { camProgress: 1.0, duration: config.teddyRevealDuration, ease: 'sine.out' }, tHeartEnd);

    // Subtle velocity stretch cue during peak camera speed
    tl.to(state, { stretch: 1, duration: config.rapidPullbackDuration * 0.42, ease: 'power2.out' }, tHoldEnd + 0.15);
    tl.to(state, { stretch: 0, duration: config.rapidPullbackDuration * 0.58, ease: 'power2.inOut' }, tHoldEnd + config.rapidPullbackDuration * 0.55);

    // Phase 4: staggered particle morphing into exact teddy heart coordinates
    tl.to(state, { morph: 1, duration: config.heartFormationDuration, ease: 'power2.inOut' }, tSpaceEnd);

    // Fade soft blush heart backing strictly after the particles already outline the heart
    tl.to(blushOpacityRef, { current: 1, duration: 0.85, ease: 'power2.out' }, tHeartEnd - 0.45);

    // Phase 5: crossfade pink sky -> moonlit night sky & reveal teddy frame around formed heart
    if (pinkBg) {
      tl.to(pinkBg, { opacity: 0, duration: 1.25, ease: 'power2.inOut' }, tHeartEnd);
    }
    if (teddyImg) {
      tl.to(teddyImg, { opacity: 1, duration: 1.25, ease: 'power2.out' }, tHeartEnd + 0.08);
    }
    tl.call(() => setFlowersActive(true), [], tHeartEnd + 0.12);
    tl.call(() => setShowerActive(true), [], tHeartEnd + 0.72);

    // Phase 6: fade in existing Open button cleanly & hand off to static resting canvas
    if (button) {
      tl.fromTo(
        button,
        { opacity: 0, scale: 0.94 },
        { opacity: 1, scale: 1, duration: config.buttonRevealDuration, ease: 'power2.out' },
        tTeddyEnd,
      );
    }

    tl.call(
      () => {
        if (completedRef.current) return;
        const snap = snapCanvasRef.current;
        if (snap) {
          snapshotCallbackRef.current = (glCanvas) => {
            const w = window.innerWidth;
            const h = window.innerHeight;
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            snap.width = Math.round(w * dpr);
            snap.height = Math.round(h * dpr);
            snap.style.width = `${w}px`;
            snap.style.height = `${h}px`;
            const sCtx = snap.getContext('2d');
            if (sCtx) {
              sCtx.setTransform(1, 0, 0, 1, 0, 0);
              sCtx.clearRect(0, 0, snap.width, snap.height);
              sCtx.drawImage(glCanvas, 0, 0, snap.width, snap.height);
              snap.style.opacity = '1';
            }
            finalize(false);
          };
          // Safety net in case WebGL frame callback doesn't fire (e.g. background tab)
          window.setTimeout(() => {
            if (!completedRef.current) {
              snapshotCallbackRef.current = null;
              drawFallback();
              finalize(false);
            }
          }, 180);
        } else {
          finalize(false);
        }
      },
      [],
      tTotal,
    );

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotion = () => {
      if (motion.matches && !completedRef.current) {
        tl.kill();
        drawFallback();
        finalize(true);
      }
    };
    const onVisibility = () => {
      if (!completedRef.current) tl.paused(document.hidden || !isPlayingRef.current);
    };

    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__introSeek = (t: number) => {
        devSeekingRef.current = true;
        tl.pause();
        tl.time(t, false);
        state.time = t;
        setFlowersActive(t >= tHeartEnd + 0.12);
        setShowerActive(t >= tHeartEnd + 0.72);
      };
    }

    motion.addEventListener('change', onMotion);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      tl.kill();
      tlRef.current = null;
      devSeekingRef.current = false;
      snapshotCallbackRef.current = null;
      if (import.meta.env.DEV) {
        delete (window as unknown as Record<string, unknown>).__introSeek;
      }
      motion.removeEventListener('change', onMotion);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [assets, sceneData]);

  // Resume existing Rakhi timeline seamlessly from frame 0 once the curtain clears the viewport
  useEffect(() => {
    if (!isPlaying || completedRef.current) return;
    if (assets && (assets.instant || !assets.webgl)) {
      finalize(true);
      return;
    }
    if (!devSeekingRef.current && !document.hidden) {
      tlRef.current?.play();
    }
  }, [isPlaying, assets]);

  // Keep teddy frame, halo, button, and resting 2D heart aligned if the phone rotates/resizes
  useEffect(() => {
    if (!assets) return;
    const onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      applyLayoutStyles(w, h);
      if (completedRef.current && snapCanvasRef.current && assets.mask) {
        const ink = measureInkMetrics(config.text);
        const count = w < 768 ? config.mobileParticleCount : config.desktopParticleCount;
        const resizedHeart = generateHeartTargets(
          assets.maskAlpha,
          w,
          h,
          config.cameraFov,
          config.cameraTravelDistance,
          count,
          ink.inkWidthRatio,
          ink.inkHeightRatio,
          ink.aspect,
        );
        drawStaticHeart2D(snapCanvasRef.current, assets.mask, resizedHeart.targets, w, h);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [assets]);

  const handleWebGLFallback = () => {
    if (!assets || !sceneData || completedRef.current) return;
    const snap = snapCanvasRef.current;
    if (snap) {
      drawStaticHeart2D(
        snap,
        assets.mask,
        sceneData.heart.targets,
        window.innerWidth,
        window.innerHeight,
      );
      snap.style.opacity = '1';
    }
    finalize(true);
  };

  return (
    <div ref={rootRef} className="fixed inset-0 overflow-hidden">
      {/* Existing moonlit night sky, twinkling stars, moon, and showering flowers */}
      <div className="pointer-events-none absolute inset-0 z-0 bg-[linear-gradient(180deg,#090c22_0%,#15193a_54%,#291c3e_100%)]">
        <NightSky />
        <FlowerShower active={showerActive} />
        <div ref={haloRef} className="absolute inset-0" />
      </div>

      {/* Soft romantic blush backdrop during 3D flight; fades out cleanly in Phase 5 */}
      <div
        ref={pinkBgRef}
        className="pointer-events-none absolute inset-0 z-[5] bg-[radial-gradient(circle_at_50%_46%,#fff7fb_0%,#ffe6f0_56%,#ffd2e4_100%)]"
      />

      {/* Unified floating teddy + 3D heart layer */}
      <div
        className={`pointer-events-none fixed inset-0 z-10 ${
          floating ? 'animate-teddy-float' : ''
        }`}
      >
        {mountCanvas && assets?.webgl && sceneData && (
          <WebGLErrorBoundary fallback={handleWebGLFallback}>
            <Canvas
              camera={{
                fov: config.cameraFov,
                near: 0.25,
                far: 320,
                position: [0, 0, sceneData.particles.startCameraZ],
              }}
              dpr={[1, 2]}
              gl={{
                alpha: true,
                antialias: true,
                powerPreference: 'high-performance',
              }}
              onCreated={({ gl }) => {
                gl.domElement.addEventListener('webglcontextlost', (e) => {
                  e.preventDefault();
                  handleWebGLFallback();
                });
              }}
              className="!fixed !inset-0 !h-full !w-full"
            >
              <CameraController
                startZ={sceneData.particles.startCameraZ}
                endZ={config.cameraTravelDistance}
                animRef={animRef}
              />
              <HeartFormation
                maskImg={assets.mask}
                viewportW={assets.width}
                viewportH={assets.height}
                pxPerUnit={sceneData.heart.pxPerUnit}
                blushOpacityRef={blushOpacityRef}
              />
              <TypographyField
                text={config.text}
                data={sceneData.particles}
                animRef={animRef}
                endCameraZ={config.cameraTravelDistance}
              />
              <SnapshotBridge requestRef={snapshotCallbackRef} />
            </Canvas>
          </WebGLErrorBoundary>
        )}

        {/* Exact resting 2D snapshot (takes over seamlessly once WebGL disposes) */}
        <canvas
          ref={snapCanvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
        />

        {/* Existing teddy frame sits strictly ON TOP so white paws overlap the 3D heart */}
        <img
          ref={teddyImgRef}
          src={`${import.meta.env.BASE_URL}teddy-frame.png`}
          alt=""
          aria-hidden="true"
          draggable={false}
          style={{ maxWidth: 'none', maxHeight: 'none' }}
          className="pointer-events-none absolute max-w-none select-none opacity-0"
        />
      </div>

      <div ref={gardenRef} className="pointer-events-none absolute inset-0 z-20">
        <GrowingFlowers active={flowersActive} />
      </div>

      <div
        ref={buttonLayerRef}
        className="absolute inset-x-0 z-40 flex justify-center px-6 opacity-0"
      >
        {children}
      </div>
    </div>
  );
}
