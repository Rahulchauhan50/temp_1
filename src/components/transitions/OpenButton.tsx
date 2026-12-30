import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';
import { unlockCelebrationAudio } from '../celebration/utils/celebrationAudio';
import OpenButtonEffects from './OpenButtonEffects';
import { portalConfig } from './transitionConfig';
import {
  measureLetterCounter,
  polygonToSvgPath,
} from './utils/measureLetterCounter';

export interface OpenPortalGeometry {
  buttonRect: DOMRect;
  /** Exact center of the 'O' counter in viewport CSS pixels */
  oCenterX: number;
  oCenterY: number;
  oRx: number;
  oRy: number;
  /** Counter polygon in viewport CSS pixels */
  oPolygonPath: string;
  /** Label start/baseline metrics for 0px SVG match during camera approach */
  labelStartX: number;
  labelBaselineY: number;
  labelFontSizePx: number;
  labelFontFamily: string;
  labelFontWeight: number;
  labelLetterSpacingPx: number;
}

interface OpenButtonProps {
  label: string;
  disabled: boolean;
  activated: boolean;
  hidden: boolean;
  onActivate: (geometry: OpenPortalGeometry) => void;
}

export default function OpenButton({
  label,
  disabled,
  activated,
  hidden,
  onActivate,
}: OpenButtonProps) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const labelRef = useRef<HTMLSpanElement | null>(null);
  const rippleRef = useRef<HTMLSpanElement | null>(null);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [oOffset, setOOffset] = useState<{
    x: number;
    y: number;
    rx: number;
    ry: number;
  } | null>(null);

  const computeGeometry = (): OpenPortalGeometry | null => {
    const btn = buttonRef.current;
    const lbl = labelRef.current;
    if (!btn || !lbl) return null;

    const btnRect = btn.getBoundingClientRect();
    const lblRect = lbl.getBoundingClientRect();
    const cs = getComputedStyle(lbl);
    const fontSize = parseFloat(cs.fontSize) || 14;
    const fontWeight = parseInt(cs.fontWeight, 10) || 600;
    const letterSpacing = cs.letterSpacing === 'normal' ? 0 : parseFloat(cs.letterSpacing) || 0;
    const fontFamily = cs.fontFamily || '"Plus Jakarta Sans", sans-serif';

    const probePx = 220;
    const scale = fontSize / probePx;
    const metrics = measureLetterCounter(
      label,
      'O',
      fontFamily,
      fontWeight,
      probePx,
      letterSpacing / scale,
    );

    const lblCX = lblRect.left + lblRect.width * 0.5;
    const lblCY = lblRect.top + lblRect.height * 0.5;

    if (!metrics) {
      const rx = fontSize * 0.25;
      const ry = fontSize * 0.34;
      const ox = lblCX - fontSize * 0.72;
      const oy = lblCY;
      const fallbackPts: Array<[number, number]> = Array.from({ length: 24 }, (_, i) => {
        const a = (Math.PI * 2 * i) / 24;
        return [ox + Math.cos(a) * rx, oy + Math.sin(a) * ry];
      });
      return {
        buttonRect: btnRect,
        oCenterX: ox,
        oCenterY: oy,
        oRx: rx,
        oRy: ry,
        oPolygonPath: polygonToSvgPath(fallbackPts),
        labelStartX: lblRect.left,
        labelBaselineY: lblCY + fontSize * 0.34,
        labelFontSizePx: fontSize,
        labelFontFamily: fontFamily,
        labelFontWeight: fontWeight,
        labelLetterSpacingPx: letterSpacing,
      };
    }

    // CSS letter-spacing trails the last glyph, so center the glyph advance from lblRect.left
    const wordCenterX = lblRect.left + metrics.wordWidth * 0.5 * scale;
    const baselineY = lblCY + (metrics.fontAscent - metrics.fontDescent) * 0.5 * scale;
    const ox = wordCenterX + metrics.counterCenterX * scale;
    const oy = baselineY + metrics.counterCenterY * scale;
    const rx = metrics.counterRx * scale;
    const ry = metrics.counterRy * scale;
    const screenPts: Array<[number, number]> = metrics.polygon.map(([px, py]) => [
      wordCenterX + px * scale,
      baselineY + py * scale,
    ]);

    return {
      buttonRect: btnRect,
      oCenterX: ox,
      oCenterY: oy,
      oRx: rx,
      oRy: ry,
      oPolygonPath: polygonToSvgPath(screenPts),
      labelStartX: lblRect.left,
      labelBaselineY: baselineY,
      labelFontSizePx: fontSize,
      labelFontFamily: fontFamily,
      labelFontWeight: fontWeight,
      labelLetterSpacingPx: letterSpacing,
    };
  };

  useEffect(() => {
    let alive = true;
    const measure = () => {
      if (!alive) return;
      const geo = computeGeometry();
      if (!geo) return;
      const btnCX = geo.buttonRect.left + geo.buttonRect.width * 0.5;
      const btnCY = geo.buttonRect.top + geo.buttonRect.height * 0.5;
      setOOffset({
        x: geo.oCenterX - btnCX,
        y: geo.oCenterY - btnCY,
        rx: geo.oRx,
        ry: geo.oRy,
      });
    };

    measure();
    document.fonts?.ready?.then(measure);
    window.addEventListener('resize', measure);
    return () => {
      alive = false;
      window.removeEventListener('resize', measure);
    };
  }, [label]);

  const handlePointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (disabled || activated) return;
    setPressed(true);
    const ripple = rippleRef.current;
    const btn = buttonRef.current;
    if (ripple && btn) {
      const rect = btn.getBoundingClientRect();
      ripple.style.left = `${e.clientX - rect.left}px`;
      ripple.style.top = `${e.clientY - rect.top}px`;
      ripple.classList.remove('open-btn-ripple-active');
      void ripple.offsetWidth;
      ripple.classList.add('open-btn-ripple-active');
    }
  };

  const triggerRef = useRef<(fromUser: boolean) => void>(() => {});

  const triggerActivate = (fromUser: boolean) => {
    if (disabled || activated) return;
    const geo = computeGeometry();
    if (!geo) return;
    if (fromUser) {
      navigator.vibrate?.([20, 40, 20]);
      unlockCelebrationAudio();
    }
    onActivate(geo);
  };
  triggerRef.current = triggerActivate;

  const handleClick = () => {
    triggerActivate(true);
  };

  useEffect(() => {
    if (!portalConfig.autoOpenEnabled || disabled || activated || hidden) return;
    const delayMs = Math.max(0, portalConfig.autoOpenDelaySeconds * 1000);
    let timerId: number | null = null;

    const start = () => {
      if (timerId !== null || document.hidden) return;
      timerId = window.setTimeout(() => {
        timerId = null;
        if (!document.hidden) triggerRef.current(false);
      }, delayMs);
    };
    const clear = () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
    };
    const onVisibility = () => (document.hidden ? clear() : start());

    start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clear();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [disabled, activated, hidden]);

  const breatheStyle = {
    '--breathe-dur': `${portalConfig.breathingDuration}s`,
    '--breathe-scale': `${portalConfig.breathingScale}`,
    '--shimmer-dur': `${portalConfig.shimmerInterval}s`,
  } as CSSProperties;

  const showAttentionCues = !disabled && !activated && !hidden;

  return (
    <button
      ref={buttonRef}
      type="button"
      disabled={disabled || activated}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => {
        setHovered(false);
        setPressed(false);
      }}
      onPointerDown={handlePointerDown}
      onPointerUp={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      onClick={handleClick}
      className={`group relative inline-flex min-h-12 min-w-[8.6rem] cursor-pointer touch-manipulation items-center justify-center rounded-full px-12 outline-none focus-visible:ring-2 focus-visible:ring-pink-soft focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none ${
        hidden ? 'opacity-0' : ''
      }`}
    >
      {portalConfig.enablePointerHint && showAttentionCues && (
        <>
          <span
            aria-hidden="true"
            style={{ '--ptr-dur': `${portalConfig.breathingDuration}s` } as CSSProperties}
            className="open-btn-pointer-left pointer-events-none absolute right-[calc(100%+10px)] top-1/2 select-none text-[1.75rem] leading-none drop-shadow-[0_0_12px_rgba(249,168,212,0.65)] sm:text-[1.95rem]"
          >
            {portalConfig.leftPointerEmoji}
          </span>
          <span
            aria-hidden="true"
            style={{ '--ptr-dur': `${portalConfig.breathingDuration}s` } as CSSProperties}
            className="open-btn-pointer-right pointer-events-none absolute left-[calc(100%+10px)] top-1/2 select-none text-[1.75rem] leading-none drop-shadow-[0_0_12px_rgba(249,168,212,0.65)] sm:text-[1.95rem]"
          >
            {portalConfig.rightPointerEmoji}
          </span>
        </>
      )}

      {portalConfig.enablePulseRing && showAttentionCues && (
        <span
          aria-hidden="true"
          style={{ '--ring-dur': `${portalConfig.breathingDuration}s` } as CSSProperties}
          className="open-btn-pulse-ring pointer-events-none absolute inset-0 rounded-full"
        />
      )}

      {/* Visual surface breathes independently so the clickable hit area never moves */}
      <span
        style={breatheStyle}
        className={`open-btn-surface btn-pink absolute inset-0 overflow-hidden rounded-full transition-transform duration-150 ${
          activated
            ? 'open-btn-activated'
            : pressed
              ? 'scale-[0.94]'
              : hovered
                ? 'open-btn-hovered scale-[1.06]'
                : disabled
                  ? ''
                  : 'open-btn-breathing'
        }`}
      >
        <span
          aria-hidden="true"
          className={`open-btn-shimmer pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 ${
            hovered ? 'open-btn-shimmer-fast' : ''
          }`}
        />
        <span
          ref={rippleRef}
          aria-hidden="true"
          className="open-btn-ripple pointer-events-none absolute h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full"
        />
      </span>

      <span
        ref={labelRef}
        className={`relative z-10 text-sm font-semibold tracking-[0.08em] text-white transition-transform duration-150 ${
          activated ? 'scale-[0.94]' : pressed ? 'scale-[0.94]' : hovered ? 'scale-[1.04]' : ''
        }`}
      >
        {label}
      </span>

      <OpenButtonEffects
        hovered={hovered}
        activated={activated}
        oOffset={disabled ? null : oOffset}
      />
    </button>
  );
}
