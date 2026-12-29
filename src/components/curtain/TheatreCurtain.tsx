import {
  Component,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { gsap } from 'gsap';
import * as THREE from 'three';
import { curtainConfig } from './curtainConfig';
import curtainFrag from './shaders/curtain.frag?raw';
import curtainVert from './shaders/curtain.vert?raw';
import dustFrag from './shaders/dust.frag?raw';
import dustVert from './shaders/dust.vert?raw';
import valanceFrag from './shaders/valance.frag?raw';
import valanceVert from './shaders/valance.vert?raw';

interface CurtainAnimState {
  time: number;
  open: number;
  compression: number;
  waveStrength: number;
  valanceLift: number;
  dustOpacity: number;
}

interface TheatreCurtainProps {
  /** Signals when initial opening scene assets underneath are decoded/ready */
  assetsReady: boolean;
  /** Fires at handoff (3.2s) so the Rakhi intro begins smoothly while dust fades out */
  onHandoff: () => void;
  /** Fires at full completion (3.5s) to unmount and dispose curtain GPU resources */
  onComplete: () => void;
  /** Optional state observer for application-level sequence tracking */
  onPhaseChange?: (phase: 'CURTAIN_CLOSED' | 'CURTAIN_RISING' | 'CURTAIN_COMPLETE') => void;
}

function supportsWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

class CurtainWebGLBoundary extends Component<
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

function makePanelMaterial(side: -1 | 1, foldCount: number) {
  return new THREE.ShaderMaterial({
    vertexShader: curtainVert,
    fragmentShader: curtainFrag,
    transparent: true,
    depthWrite: true,
    depthTest: true,
    uniforms: {
      uTime: { value: 0 },
      uOpen: { value: 0 },
      uSide: { value: side },
      uCompression: { value: 0 },
      uFoldDepth: { value: curtainConfig.foldDepth },
      uFoldFrequency: { value: foldCount },
      uWaveStrength: { value: 0 },
      uPlaneWidth: { value: 8.2 },
      uPlaneHeight: { value: 4.9 },
      uVisHeight: { value: 4.58 },
      uAspect: { value: 1.0 },
      uEnableTexture: { value: curtainConfig.enableVelvetTexture ? 1.0 : 0.0 },
      uEnableTrim: { value: curtainConfig.enableGoldenTrim ? 1.0 : 0.0 },
      uEnableSeamTrim: { value: curtainConfig.enableInnerSeamTrim ? 1.0 : 0.0 },
      uEnableLighting: { value: curtainConfig.enableDynamicLighting ? 1.0 : 0.0 },
      uShadowColor: { value: new THREE.Color(curtainConfig.shadowColor) },
      uDarkBurgundy: { value: new THREE.Color(curtainConfig.darkBurgundy) },
      uBaseColor: { value: new THREE.Color(curtainConfig.baseColor) },
      uRichCrimson: { value: new THREE.Color(curtainConfig.richCrimson) },
      uHighlightColor: { value: new THREE.Color(curtainConfig.highlightColor) },
      uRoseHighlight: { value: new THREE.Color(curtainConfig.roseHighlight) },
      uTrimColor: { value: new THREE.Color(curtainConfig.trimColor) },
      uTrimHighlight: { value: new THREE.Color(curtainConfig.trimHighlight) },
    },
  });
}

interface CurtainSceneProps {
  animRef: React.RefObject<CurtainAnimState>;
  isMobile: boolean;
  onFirstFrame: () => void;
}

function SplitVelvetCurtainScene({ animRef, isMobile, onFirstFrame }: CurtainSceneProps) {
  const { gl, camera, size } = useThree();
  const paintedRef = useRef(false);

  const panelSegX = isMobile ? 48 : 96;
  const panelSegY = isMobile ? 60 : 96;
  const foldCount = isMobile ? curtainConfig.mobileFoldCount : curtainConfig.desktopFoldCount;
  const swagCount = isMobile ? curtainConfig.mobileSwagCount : curtainConfig.desktopSwagCount;
  const dustCount = isMobile ? curtainConfig.mobileDustCount : curtainConfig.desktopDustCount;

  const { panelGeo, leftMat, rightMat, valanceGeo, valanceMat } = useMemo(() => {
    const pGeo = new THREE.PlaneGeometry(1, 1, panelSegX, panelSegY);
    const lMat = makePanelMaterial(-1, foldCount);
    const rMat = makePanelMaterial(1, foldCount);

    const vGeo = new THREE.PlaneGeometry(1, 1, isMobile ? 64 : 120, 24);
    const vMat = new THREE.ShaderMaterial({
      vertexShader: valanceVert,
      fragmentShader: valanceFrag,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      uniforms: {
        uTime: { value: 0 },
        uValanceLift: { value: 0 },
        uPlaneWidth: { value: 9.2 },
        uVisHeight: { value: 4.58 },
        uAssemblyHeight: { value: 2.0 },
        uAspect: { value: 1.0 },
        uSwagCount: { value: swagCount },
        uValanceH: { value: 0.25 },
        uSwagDrop: { value: 0.44 },
        uJabotDrop: { value: 0.64 },
        uEnableTexture: { value: curtainConfig.enableVelvetTexture ? 1.0 : 0.0 },
        uEnableSwagTrim: { value: curtainConfig.enableSwagTrim ? 1.0 : 0.0 },
        uEnableLighting: { value: curtainConfig.enableDynamicLighting ? 1.0 : 0.0 },
        uShadowColor: { value: new THREE.Color(curtainConfig.shadowColor) },
        uDarkBurgundy: { value: new THREE.Color(curtainConfig.darkBurgundy) },
        uBaseColor: { value: new THREE.Color(curtainConfig.baseColor) },
        uRichCrimson: { value: new THREE.Color(curtainConfig.richCrimson) },
        uHighlightColor: { value: new THREE.Color(curtainConfig.highlightColor) },
        uRoseHighlight: { value: new THREE.Color(curtainConfig.roseHighlight) },
        uTrimColor: { value: new THREE.Color(curtainConfig.trimColor) },
        uTrimHighlight: { value: new THREE.Color(curtainConfig.trimHighlight) },
      },
    });

    return { panelGeo: pGeo, leftMat: lMat, rightMat: rMat, valanceGeo: vGeo, valanceMat: vMat };
  }, [panelSegX, panelSegY, foldCount, swagCount, isMobile]);

  const { dustGeo, dustMat } = useMemo(() => {
    const positions = new Float32Array(dustCount * 3);
    const sizes = new Float32Array(dustCount);
    const speeds = new Float32Array(dustCount);
    const phases = new Float32Array(dustCount);
    const brightness = new Float32Array(dustCount);

    for (let i = 0; i < dustCount; i++) {
      const i3 = i * 3;
      positions[i3] = (Math.random() - 0.5) * 7.8;
      positions[i3 + 1] = (Math.random() - 0.5) * 4.8;
      positions[i3 + 2] = 0.35 + Math.random() * 0.5;
      sizes[i] = 2.4 + Math.random() * 3.6;
      speeds[i] = 0.4 + Math.random() * 0.9;
      phases[i] = Math.random() * Math.PI * 2;
      brightness[i] = 0.35 + Math.random() * 0.6;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aBrightness', new THREE.BufferAttribute(brightness, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: dustVert,
      fragmentShader: dustFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) },
        uLift: { value: 0 },
        uOpacity: { value: 0 },
        uGoldColor: { value: new THREE.Color(curtainConfig.trimColor) },
        uGoldHighlight: { value: new THREE.Color(curtainConfig.trimHighlight) },
      },
    });
    return { dustGeo: geo, dustMat: mat };
  }, [dustCount, gl]);

  useEffect(() => {
    return () => {
      panelGeo.dispose();
      leftMat.dispose();
      rightMat.dispose();
      valanceGeo.dispose();
      valanceMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
    };
  }, [panelGeo, leftMat, rightMat, valanceGeo, valanceMat, dustGeo, dustMat]);

  useFrame(() => {
    const s = animRef.current;
    if (!s) return;

    const cam = camera as THREE.PerspectiveCamera;
    const visH = 2 * cam.position.z * Math.tan(THREE.MathUtils.degToRad((cam.fov || 34) * 0.5));
    const aspect = size.width / Math.max(1, size.height);
    const visW = visH * aspect;

    const syncPanel = (mat: THREE.ShaderMaterial) => {
      mat.uniforms.uPlaneWidth.value = visW;
      mat.uniforms.uPlaneHeight.value = visH * 1.095;
      mat.uniforms.uVisHeight.value = visH;
      mat.uniforms.uAspect.value = aspect;
      mat.uniforms.uTime.value = s.time;
      mat.uniforms.uOpen.value = s.open;
      mat.uniforms.uCompression.value = s.compression;
      mat.uniforms.uWaveStrength.value = s.waveStrength;
    };
    syncPanel(leftMat);
    syncPanel(rightMat);

    // Top valance + scalloped swags + side jabots band (42% height accommodates full drop shadow)
    const assemblyH = visH * 0.44;
    valanceMat.uniforms.uTime.value = s.time;
    valanceMat.uniforms.uValanceLift.value = curtainConfig.liftValanceOnExit ? s.valanceLift : 0;
    valanceMat.uniforms.uPlaneWidth.value = visW * 1.04;
    valanceMat.uniforms.uVisHeight.value = visH;
    valanceMat.uniforms.uAssemblyHeight.value = assemblyH;
    valanceMat.uniforms.uAspect.value = aspect;
    valanceMat.uniforms.uValanceH.value = curtainConfig.valanceHeightRatio / 0.44;
    valanceMat.uniforms.uSwagDrop.value = curtainConfig.swagDropRatio / 0.44;
    valanceMat.uniforms.uJabotDrop.value = curtainConfig.sideJabotDropRatio / 0.44;

    dustMat.uniforms.uTime.value = s.time;
    dustMat.uniforms.uPixelRatio.value = Math.min(gl.getPixelRatio(), 2);
    dustMat.uniforms.uLift.value = s.open * 0.55;
    dustMat.uniforms.uOpacity.value = curtainConfig.enableGoldenDust ? s.dustOpacity : 0;

    if (!paintedRef.current) {
      paintedRef.current = true;
      onFirstFrame();
    }
  });

  return (
    <>
      <mesh geometry={panelGeo} material={leftMat} frustumCulled={false} renderOrder={1} />
      <mesh geometry={panelGeo} material={rightMat} frustumCulled={false} renderOrder={1} />
      <mesh geometry={valanceGeo} material={valanceMat} frustumCulled={false} renderOrder={2} />
      {curtainConfig.enableGoldenDust && (
        <points geometry={dustGeo} material={dustMat} frustumCulled={false} renderOrder={3} />
      )}
    </>
  );
}

/**
 * Full-viewport center-parting royal velvet theatre curtain with top pleated valance,
 * layered scalloped swags, side cascades, delicate gold trim, and shimmering golden dust.
 * Panels part from the exact middle outward while the valance/swags lift cleanly off-screen.
 */
export default function TheatreCurtain({
  assetsReady,
  onHandoff,
  onComplete,
  onPhaseChange,
}: TheatreCurtainProps) {
  const [webglOk, setWebglOk] = useState(() => supportsWebGL());
  const [firstFrameReady, setFirstFrameReady] = useState(false);
  const [interactiveBlock, setInteractiveBlock] = useState(true);
  const [fallbackOpen, setFallbackOpen] = useState(0);
  const [fallbackValanceLift, setFallbackValanceLift] = useState(0);
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);

  const animRef = useRef<CurtainAnimState>({
    time: 0,
    open: 0,
    compression: 0,
    waveStrength: 0,
    valanceLift: 0,
    dustOpacity: 0,
  });
  const handoffFiredRef = useRef(false);
  const doneFiredRef = useRef(false);
  const [canStart, setCanStart] = useState(assetsReady);

  const notifyHandoff = useEffectEvent(onHandoff);
  const notifyComplete = useEffectEvent(onComplete);
  const notifyPhase = useEffectEvent((p: 'CURTAIN_CLOSED' | 'CURTAIN_RISING' | 'CURTAIN_COMPLETE') => {
    onPhaseChange?.(p);
  });

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prevHtml = html.style.overflow;
    const prevBody = body.style.overflow;
    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    return () => {
      html.style.overflow = prevHtml;
      body.style.overflow = prevBody;
    };
  }, []);

  useEffect(() => {
    if (canStart) return;
    if (assetsReady) {
      setCanStart(true);
      return;
    }
    const timer = window.setTimeout(
      () => setCanStart(true),
      curtainConfig.assetWaitTimeout * 1000,
    );
    return () => window.clearTimeout(timer);
  }, [assetsReady, canStart]);

  const fireHandoff = () => {
    if (handoffFiredRef.current) return;
    handoffFiredRef.current = true;
    setInteractiveBlock(false);
    notifyPhase('CURTAIN_COMPLETE');
    notifyHandoff();
  };

  const fireComplete = () => {
    if (doneFiredRef.current) return;
    doneFiredRef.current = true;
    fireHandoff();
    notifyComplete();
  };

  // Master 3.5s GSAP timeline (StrictMode-safe)
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!curtainConfig.enabled) {
      fireComplete();
      return;
    }
    if (!canStart) return;

    const state = animRef.current;
    state.time = 0;
    state.open = 0;
    state.compression = 0;
    state.waveStrength = 0;
    state.valanceLift = 0;
    state.dustOpacity = 0;
    handoffFiredRef.current = false;
    doneFiredRef.current = false;
    notifyPhase('CURTAIN_CLOSED');

    if (reduced) {
      const quick = gsap.to(state, {
        open: 1,
        valanceLift: 1,
        duration: 0.35,
        ease: 'power2.out',
        onUpdate: () => {
          setFallbackOpen(state.open);
          setFallbackValanceLift(state.valanceLift);
        },
        onComplete: fireComplete,
      });
      return () => {
        quick.kill();
      };
    }

    const tHold = curtainConfig.initialHold; // 0.5
    const tRiseStart = tHold + curtainConfig.anticipationDuration; // 1.0
    const tBeginEnd = tRiseStart + 0.5; // 1.5
    const tMainEnd = tBeginEnd + 1.3; // 2.8
    const tClear = tRiseStart + curtainConfig.riseDuration; // 3.2
    const tDone = tClear + curtainConfig.handoffDuration; // 3.5

    const tl = gsap.timeline({
      onUpdate() {
        state.time = this.time();
        if (!webglOk) {
          setFallbackOpen(state.open);
          setFallbackValanceLift(state.valanceLift);
        }
      },
    });

    // Phase 2 — Anticipation (0.5–1.0s): soft seam ripple & golden dust appear
    tl.to(state, { waveStrength: curtainConfig.waveStrength * 0.65, duration: 0.5, ease: 'sine.inOut' }, tHold);
    tl.to(state, { dustOpacity: 0.68, duration: 0.5, ease: 'power1.out' }, tHold);

    // Phase 3 — Seam Parts Open (1.0–1.5s): vertical center slit widens gently over 'Rakhi'
    tl.call(() => notifyPhase('CURTAIN_RISING'), [], tRiseStart);
    tl.to(state, { open: 0.18, compression: 0.28, duration: 0.5, ease: 'power2.in' }, tRiseStart);
    tl.to(state, { waveStrength: curtainConfig.waveStrength, duration: 0.4, ease: 'power2.out' }, tRiseStart);
    tl.to(state, { dustOpacity: 0.94, duration: 0.45, ease: 'power1.out' }, tRiseStart);

    // Phase 4 — Main Parting Sweep (1.5–2.8s): panels gather outward in accordion pleats
    tl.to(state, { open: 0.9, compression: 0.95, duration: 1.3, ease: 'power2.inOut' }, tBeginEnd);

    // Top valance & scalloped swags lift cleanly off-screen during final stage (never pinned!)
    if (curtainConfig.liftValanceOnExit) {
      tl.to(state, { valanceLift: 1.0, duration: 0.8, ease: 'power2.inOut' }, 2.4);
    }

    // Phase 5 — Final Clearance (2.8–3.2s): settle completely outside viewport edges
    tl.to(state, { open: 1.0, compression: 0.0, waveStrength: 0.0, duration: Math.max(0.2, tClear - tMainEnd), ease: 'power2.out' }, tMainEnd);

    // Phase 6 — Handoff (3.2–3.5s): start Rakhi intro from frame 0 while dust fades out
    tl.call(fireHandoff, [], tClear);
    tl.to(state, { dustOpacity: 0.0, duration: curtainConfig.handoffDuration, ease: 'power2.out' }, tClear);
    tl.call(fireComplete, [], tDone);

    const onVisibility = () => {
      if (!doneFiredRef.current) tl.paused(document.hidden);
    };
    document.addEventListener('visibilitychange', onVisibility);

    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__curtainSeek = (t: number) => {
        tl.pause();
        const clamped = Math.max(0, Math.min(tDone, t));
        tl.time(clamped, false);
        state.time = clamped;
        setInteractiveBlock(clamped < tClear);
        if (!webglOk) {
          setFallbackOpen(state.open);
          setFallbackValanceLift(state.valanceLift);
        }
      };
    }

    return () => {
      tl.kill();
      document.removeEventListener('visibilitychange', onVisibility);
      if (import.meta.env.DEV) {
        delete (window as unknown as Record<string, unknown>).__curtainSeek;
      }
    };
  }, [canStart, webglOk]);

  return (
    <div
      data-no-firework
      aria-hidden="true"
      className={`fixed inset-x-0 top-0 z-50 h-[100dvh] w-full overflow-hidden ${
        interactiveBlock ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      {/* Matching royal burgundy CSS split-panel placeholder visible at 0ms until WebGL paints frame 1 */}
      {!firstFrameReady && webglOk && (
        <div
          className="absolute inset-0"
          style={{
            backgroundColor: curtainConfig.shadowColor,
            backgroundImage:
              'linear-gradient(90deg, transparent 48.2%, rgba(20,2,8,0.8) 50%, transparent 51.8%), radial-gradient(ellipse 70% 55% at 50% 42%, rgba(197,44,89,0.28) 0%, transparent 72%), repeating-linear-gradient(90deg, #21030D 0%, #470719 1.6%, #790D2C 3.6%, #A4163F 4.8%, #790D2C 6.0%, #21030D 8.33%)',
          }}
        />
      )}

      {webglOk ? (
        <CurtainWebGLBoundary onError={() => setWebglOk(false)}>
          <Canvas
            camera={{ fov: 34, near: 0.5, far: 24, position: [0, 0, 7.5] }}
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
            <SplitVelvetCurtainScene
              animRef={animRef}
              isMobile={isMobile}
              onFirstFrame={() => setFirstFrameReady(true)}
            />
          </Canvas>
        </CurtainWebGLBoundary>
      ) : (
        /* Lightweight non-WebGL center-parting velvet CSS fallback */
        <div className="absolute inset-0 overflow-hidden">
          <div
            className="absolute inset-y-0 left-0 w-[51%] will-change-transform"
            style={{
              transform: `translate3d(${(-fallbackOpen * 105).toFixed(2)}%, 0, 0)`,
              backgroundColor: curtainConfig.shadowColor,
              backgroundImage:
                'repeating-linear-gradient(90deg, #21030D 0%, #470719 4%, #790D2C 9%, #A4163F 12%, #790D2C 15%, #21030D 20%)',
            }}
          />
          <div
            className="absolute inset-y-0 right-0 w-[51%] will-change-transform"
            style={{
              transform: `translate3d(${(fallbackOpen * 105).toFixed(2)}%, 0, 0)`,
              backgroundColor: curtainConfig.shadowColor,
              backgroundImage:
                'repeating-linear-gradient(90deg, #21030D 0%, #470719 4%, #790D2C 9%, #A4163F 12%, #790D2C 15%, #21030D 20%)',
            }}
          />
          <div
            className="absolute inset-x-0 top-0 h-[12%] will-change-transform shadow-[0_12px_28px_rgba(0,0,0,0.65)]"
            style={{
              transform: `translate3d(0, ${(-fallbackValanceLift * 140).toFixed(2)}%, 0)`,
              backgroundColor: curtainConfig.darkBurgundy,
              backgroundImage:
                'repeating-linear-gradient(90deg, #21030D 0%, #790D2C 2.2%, #A4163F 3.5%, #21030D 5%)',
              borderBottom: `3px solid ${curtainConfig.trimColor}`,
            }}
          />
        </div>
      )}
    </div>
  );
}
