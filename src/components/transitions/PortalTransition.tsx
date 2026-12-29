import {
  Component,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import { Canvas } from '@react-three/fiber';
import { gsap } from 'gsap';
import type { PortalAnimState } from './CameraController';
import FinalWordPortal from './FinalWordPortal';
import type { OpenPortalGeometry } from './OpenButton';
import {
  buildCameraPath,
  heartTunnelConfig,
  portalConfig,
} from './transitionConfig';
import TypographyUniverse from './TypographyUniverse';

interface PortalTransitionProps {
  name: string;
  buttonLabel: string;
  geometry: OpenPortalGeometry;
  onPortalEntered: () => void;
  onPrepareDestination: () => void;
  onScreen1Transform: (style: {
    vbX: number;
    vbY: number;
    scale: number;
    dim: number;
    hidden: boolean;
  }) => void;
  onComplete: () => void;
}

function supportsWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

class PortalWebGLBoundary extends Component<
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

function parsePolygonPoints(pathStr: string): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  const matches = pathStr.matchAll(/[ML]\s*(-?[\d.]+)\s+(-?[\d.]+)/g);
  for (const m of matches) {
    pts.push([parseFloat(m[1]), parseFloat(m[2])]);
  }
  return pts;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smooth01(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-5, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export default function PortalTransition({
  name,
  buttonLabel,
  geometry,
  onPortalEntered,
  onPrepareDestination,
  onScreen1Transform,
  onComplete,
}: PortalTransitionProps) {
  const [viewport, setViewport] = useState({
    w: window.innerWidth,
    h: window.innerHeight,
  });
  const [webglOk, setWebglOk] = useState(() => supportsWebGL());
  const [renderUniverse, setRenderUniverse] = useState(true);

  const [finalStage, setFinalStage] = useState({
    visible: false,
    opacity: 0,
    holeReveal: 0,
    zoomProgress: 0,
  });
  const [oOverlay, setOOverlay] = useState({
    visible: true,
    zoomScale: 1,
    focusT: 0,
    opacity: 1,
    pillPress: 1,
    clipFull: false,
  });

  const path = useMemo(() => buildCameraPath(), []);
  const bgRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<PortalAnimState>({
    time: 0,
    cameraZ: 0,
    cameraSpeed: 0,
    fieldOpacity: 1,
    morphProgress: 0,
    heroOpacity: 0,
    universeOpacity: 1,
    radialBlur: 0,
  });

  const enteredRef = useRef(false);
  const preparedRef = useRef(false);
  const finishedRef = useRef(false);
  const intentionalUnmountRef = useRef(false);
  const callbacksRef = useRef({
    onPortalEntered,
    onPrepareDestination,
    onScreen1Transform,
    onComplete,
  });

  useEffect(() => {
    callbacksRef.current = {
      onPortalEntered,
      onPrepareDestination,
      onScreen1Transform,
      onComplete,
    };
  }, [onPortalEntered, onPrepareDestination, onScreen1Transform, onComplete]);

  const baseOPoly = useMemo(
    () => parsePolygonPoints(geometry.oPolygonPath),
    [geometry.oPolygonPath],
  );

  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const callEntered = () => {
      if (!enteredRef.current) {
        enteredRef.current = true;
        callbacksRef.current.onPortalEntered();
      }
    };
    const callPrepare = () => {
      if (!preparedRef.current) {
        preparedRef.current = true;
        callbacksRef.current.onPrepareDestination();
      }
    };
    const callComplete = () => {
      if (!finishedRef.current) {
        finishedRef.current = true;
        intentionalUnmountRef.current = true;
        setRenderUniverse(false);
        callbacksRef.current.onComplete();
      }
    };

    if (reducedMotion || !webglOk) {
      if (preparedRef.current && !reducedMotion) return;
      callEntered();
      callPrepare();
      intentionalUnmountRef.current = true;
      setRenderUniverse(false);
      setOOverlay((prev) => ({ ...prev, visible: false, clipFull: true }));
      setFinalStage({ visible: true, opacity: 1, holeReveal: 1, zoomProgress: 0 });
      const proxy = { opacity: 1 };
      const tl = gsap.timeline({ onComplete: callComplete });
      tl.to({}, { duration: 0.35 }).to(proxy, {
        opacity: 0,
        duration: 0.45,
        ease: 'power2.out',
        onUpdate: () =>
          setFinalStage({
            visible: true,
            opacity: proxy.opacity,
            holeReveal: 1,
            zoomProgress: 0,
          }),
      });
      return () => {
        tl.kill();
      };
    }

    enteredRef.current = false;
    preparedRef.current = false;
    finishedRef.current = false;
    intentionalUnmountRef.current = false;

    const m = path.milestones;
    const vCruise =
      heartTunnelConfig.heartSpacing *
      heartTunnelConfig.heartsPerSecond *
      (heartTunnelConfig.speedMultiplier / 1.5);
    const state = animRef.current;

    // Single time-driven update eliminates competing ease curves and keeps seek 100% deterministic
    const syncUI = (t: number) => {
      const z = path.sampleZ(t);
      const speed = path.sampleSpeed(t);

      state.time = t;
      state.cameraZ = z;
      state.cameraSpeed = speed;
      state.radialBlur = heartTunnelConfig.enableRadialBlur
        ? heartTunnelConfig.radialBlurIntensity * clamp01((speed - 12) / Math.max(1, vCruise - 12))
        : 0;

      // Ambient field stays lush through Phase 3, thins to outer depth during wormhole, clears by hero arrival
      const thinToAmbient = 1 - 0.76 * smooth01(m.tFlightEnd - 0.08, m.tMorphEnd + 0.3, t);
      const clearBeforeHero = 1 - smooth01(m.tWormholeEnd - 0.55, m.tWormholeEnd + 0.25, t);
      state.fieldOpacity = thinToAmbient * clearBeforeHero;

      // Phase 4: scattered words smoothly condense into heart contours while camera keeps cruising
      state.morphProgress = smooth01(m.tFlightEnd - 0.15, m.tMorphEnd + 0.2, t);

      // Final hero "Rakhi" lives at the vanishing point from the start and emerges while final hearts pass
      state.heroOpacity = smooth01(m.tWormholeEnd - 1.55, m.tWormholeEnd - 0.35, t);
      state.universeOpacity = 1;

      // Phases 1-3: 'O' button approach & entry with shared clamped viewBox (zero black edges)
      const pressIn = t < 0.11 ? smooth01(0, 0.11, t) : 1 - smooth01(0.11, m.tPressEnd, t);
      const pillPress = 1 - 0.06 * pressIn;
      const oFocus = smooth01(m.tPressEnd, m.tApproachEnd - 0.06, t);
      let oZoom = 1;
      if (t >= m.tPressEnd && t < m.tApproachEnd) {
        const u = (t - m.tPressEnd) / Math.max(0.001, m.tApproachEnd - m.tPressEnd);
        oZoom = lerp(1, 6.5, u * u);
      } else if (t >= m.tApproachEnd && t < m.tEntryEnd) {
        const u = (t - m.tApproachEnd) / Math.max(0.001, m.tEntryEnd - m.tApproachEnd);
        oZoom = lerp(6.5, 195, u * u * u);
      } else if (t >= m.tEntryEnd) {
        oZoom = 195;
      }
      const oOpacity = 1 - smooth01(m.tEntryEnd - 0.12, m.tEntryEnd, t);
      const s1Dim =
        t < m.tPressEnd
          ? lerp(0, 0.38, smooth01(0, m.tPressEnd, t))
          : lerp(0.38, 0.62, smooth01(m.tPressEnd, m.tApproachEnd, t));

      const vwNow = window.innerWidth;
      const vhNow = window.innerHeight;
      const oVBWNow = vwNow / oZoom;
      const oVBHNow = vhNow / oZoom;
      const rawFocusX = vwNow * 0.5 + (geometry.oCenterX - vwNow * 0.5) * oFocus;
      const rawFocusY = vhNow * 0.5 + (geometry.oCenterY - vhNow * 0.5) * oFocus;
      const clampedVBX = Math.max(0, Math.min(vwNow - oVBWNow, rawFocusX - oVBWNow * 0.5));
      const clampedVBY = Math.max(0, Math.min(vhNow - oVBHNow, rawFocusY - oVBHNow * 0.5));

      callbacksRef.current.onScreen1Transform({
        vbX: clampedVBX,
        vbY: clampedVBY,
        scale: oZoom,
        dim: s1Dim,
        hidden: t >= m.tEntryEnd + 0.04,
      });

      // Atmosphere shifts smoothly: button magenta -> wormhole dark purple -> exact FinalWordPortal navy
      if (bgRef.current) {
        let r1: number;
        let g1: number;
        let b1: number;
        let r2: number;
        let g2: number;
        let b2: number;
        if (t < m.tMorphEnd) {
          const k = smooth01(m.tEntryEnd - 0.15, m.tMorphEnd, t);
          r1 = Math.round(lerp(166, 47, k));
          g1 = Math.round(lerp(28, 20, k));
          b1 = Math.round(lerp(99, 66, k));
          r2 = Math.round(lerp(93, 22, k));
          g2 = Math.round(lerp(18, 15, k));
          b2 = Math.round(lerp(70, 48, k));
        } else {
          const k = smooth01(m.tWormholeEnd - 0.65, m.tApproachWordEnd - 0.05, t);
          r1 = Math.round(lerp(47, 3, k));
          g1 = Math.round(lerp(20, 5, k));
          b1 = Math.round(lerp(66, 16, k));
          r2 = Math.round(lerp(22, 21, k));
          g2 = Math.round(lerp(15, 13, k));
          b2 = Math.round(lerp(48, 41, k));
        }
        bgRef.current.style.background = `linear-gradient(180deg, rgb(${r1},${g1},${b1}) 0%, rgb(${r2},${g2},${b2}) 100%)`;
      }

      if (t >= m.tEntryEnd + 0.04) callEntered();
      if (t >= m.tWormholeEnd + 0.15) callPrepare();

      // Dispose WebGL right after the opaque vector "Rakhi" takes over 1:1
      if (t >= m.tApproachWordEnd + 0.05) {
        if (!intentionalUnmountRef.current) {
          intentionalUnmountRef.current = true;
          setRenderUniverse(false);
        }
      }

      setOOverlay({
        visible: t < m.tEntryEnd + 0.06,
        zoomScale: oZoom,
        focusT: oFocus,
        opacity: oOpacity,
        pillPress,
        clipFull: t >= m.tEntryEnd - 0.08,
      });

      // Exact opaque handoff at tApproachWordEnd prevents moon/Screen 2 bleeding outside 'a'
      const finalVisible = t >= m.tApproachWordEnd - 0.02;
      const holeReveal = smooth01(m.tApproachWordEnd - 0.02, m.tApproachWordEnd + 0.18, t);
      const aZoom = clamp01(
        (t - m.tApproachWordEnd) / Math.max(0.001, m.tLetterEnd - m.tApproachWordEnd),
      );
      const finalOpacity = 1 - smooth01(m.tLetterEnd, m.tTotal, t);

      setFinalStage({
        visible: finalVisible,
        opacity: finalOpacity,
        holeReveal,
        zoomProgress: aZoom,
      });
    };

    const clock = { t: 0 };
    syncUI(0);
    const tl = gsap.timeline({ onComplete: callComplete });
    tl.to(clock, {
      t: m.tTotal,
      duration: m.tTotal,
      ease: 'none',
      onUpdate: () => syncUI(clock.t),
    });

    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__portalSeek = (t: number) => {
        tl.pause();
        const clamped = Math.max(0, Math.min(m.tTotal, t));
        tl.time(clamped, false);
        clock.t = clamped;
        intentionalUnmountRef.current = clamped >= m.tApproachWordEnd + 0.05;
        setRenderUniverse(clamped < m.tApproachWordEnd + 0.05);
        syncUI(clamped);
      };
    }

    const onVisibility = () => {
      if (!finishedRef.current) tl.paused(document.hidden);
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      tl.kill();
      if (import.meta.env.DEV) {
        delete (window as unknown as Record<string, unknown>).__portalSeek;
      }
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [webglOk, geometry, path]);

  const { w: vw, h: vh } = viewport;
  const btn = geometry.buttonRect;
  const btnCX = btn.left + btn.width * 0.5;
  const btnCY = btn.top + btn.height * 0.5;
  const oVBW = vw / oOverlay.zoomScale;
  const oVBH = vh / oOverlay.zoomScale;
  const rawFocusX = vw * 0.5 + (geometry.oCenterX - vw * 0.5) * oOverlay.focusT;
  const rawFocusY = vh * 0.5 + (geometry.oCenterY - vh * 0.5) * oOverlay.focusT;
  const oVBX = Math.max(0, Math.min(vw - oVBW, rawFocusX - oVBW * 0.5));
  const oVBY = Math.max(0, Math.min(vh - oVBH, rawFocusY - oVBH * 0.5));

  const clipPathCss = useMemo(() => {
    if (oOverlay.clipFull || !oOverlay.visible || baseOPoly.length === 0) return 'none';
    const coords = baseOPoly.map(([px, py]) => {
      const sx = (px - oVBX) * oOverlay.zoomScale;
      const sy = (py - oVBY) * oOverlay.zoomScale;
      return `${sx.toFixed(1)}px ${sy.toFixed(1)}px`;
    });
    return `polygon(${coords.join(',')})`;
  }, [baseOPoly, oVBX, oVBY, oOverlay.zoomScale, oOverlay.clipFull, oOverlay.visible]);

  return (
    <div
      data-no-firework
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      {/* Layer 1: Continuous 3D universe + wormhole + distant hero word clipped to 'O' during entry */}
      {renderUniverse && webglOk && (
        <div
          ref={bgRef}
          style={{
            background: 'linear-gradient(180deg, #a61c63 0%, #5d1246 100%)',
            clipPath: clipPathCss,
          }}
          className="fixed inset-0 z-10"
        >
          <PortalWebGLBoundary onError={() => setWebglOk(false)}>
            <Canvas
              camera={{
                fov: portalConfig.cameraFov,
                near: 0.15,
                far: 260,
                position: [0, 0, 0],
              }}
              dpr={[1, 2]}
              gl={{
                alpha: true,
                antialias: true,
                powerPreference: 'high-performance',
              }}
              onCreated={({ gl }) => {
                gl.domElement.addEventListener('webglcontextlost', (e) => {
                  if (intentionalUnmountRef.current || preparedRef.current) return;
                  e.preventDefault();
                  setWebglOk(false);
                });
              }}
              className="!fixed !inset-0 !h-full !w-full"
            >
              <TypographyUniverse
                text={name}
                isMobile={vw < 768}
                viewportW={vw}
                viewportH={vh}
                path={path}
                animRef={animRef}
              />
            </Canvas>
          </PortalWebGLBoundary>
        </div>
      )}

      {/* Layer 2: Crisp vector 'Open' pill overlay (with exact 'O' hole punched clear) */}
      {oOverlay.visible && (
        <div
          style={{ opacity: oOverlay.opacity }}
          className="fixed inset-0 z-20 overflow-hidden"
        >
          <svg
            viewBox={`${oVBX.toFixed(2)} ${oVBY.toFixed(2)} ${oVBW.toFixed(2)} ${oVBH.toFixed(2)}`}
            preserveAspectRatio="xMidYMid slice"
            className="block h-full w-full"
          >
            <defs>
              <linearGradient id="o-portal-pill-grad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ec4899" />
                <stop offset="52%" stopColor="#db2777" />
                <stop offset="100%" stopColor="#be185d" />
              </linearGradient>
              <mask id="o-portal-hole-mask">
                <rect
                  x={btn.left - 8}
                  y={btn.top - 8}
                  width={btn.width + 16}
                  height={btn.height + 16}
                  fill="white"
                />
                <path d={geometry.oPolygonPath} fill="black" />
              </mask>
            </defs>

            <g
              mask="url(#o-portal-hole-mask)"
              transform={`translate(${btnCX} ${btnCY}) scale(${oOverlay.pillPress}) translate(${-btnCX} ${-btnCY})`}
            >
              <rect
                x={btn.left}
                y={btn.top}
                width={btn.width}
                height={btn.height}
                rx={btn.height * 0.5}
                ry={btn.height * 0.5}
                fill="url(#o-portal-pill-grad)"
              />
              <text
                x={geometry.labelStartX}
                y={geometry.labelBaselineY}
                textAnchor="start"
                dominantBaseline="alphabetic"
                fontFamily={geometry.labelFontFamily}
                fontWeight={geometry.labelFontWeight}
                fontSize={geometry.labelFontSizePx}
                letterSpacing={`${geometry.labelLetterSpacingPx}px`}
                fill="#ffffff"
              >
                {buttonLabel}
              </text>
              <path
                d={geometry.oPolygonPath}
                fill="none"
                stroke="#fbcfe8"
                strokeWidth={Math.max(0.4, 0.85 / Math.max(1, oOverlay.zoomScale * 0.4))}
                strokeOpacity={Math.min(0.85, 0.3 + oOverlay.focusT * 0.55)}
              />
            </g>
          </svg>
        </div>
      )}

      {/* Layer 3: Opaque vector "Rakhi" handoff & 'a' portal revealing live Screen 2 strictly inside 'a' */}
      {finalStage.visible && (
        <FinalWordPortal
          word={name}
          viewportW={vw}
          viewportH={vh}
          stageOpacity={finalStage.opacity}
          holeReveal={finalStage.holeReveal}
          zoomProgress={finalStage.zoomProgress}
        />
      )}
    </div>
  );
}
