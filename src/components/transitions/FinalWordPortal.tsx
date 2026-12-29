import { useMemo } from 'react';
import { portalConfig } from './transitionConfig';
import {
  measureLetterCounter,
  polygonToSvgPath,
} from './utils/measureLetterCounter';

export interface FinalWordPortalProps {
  word: string;
  viewportW: number;
  viewportH: number;
  /** 0..1 visibility of the final word stage (fades in smoothly after Heart 3) */
  stageOpacity: number;
  /** 0..1 opening of the glimpse inside the counter of 'a' */
  holeReveal: number;
  /** 0..1 zoom progress straight through the enclosed counter of 'a' */
  zoomProgress: number;
}

/**
 * Pure vector SVG final word "Rakhi" with an exact evenodd doorway punched inside
 * the enclosed counter of lowercase "a". Animating `viewBox` keeps every curve
 * razor-sharp through 90x magnification while live Screen 2 shows directly inside "a".
 */
export default function FinalWordPortal({
  word,
  viewportW,
  viewportH,
  stageOpacity,
  holeReveal,
  zoomProgress,
}: FinalWordPortalProps) {
  const fontFamily = '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
  const fontWeight = 600;

  const geometry = useMemo(() => {
    const probePx = 220;
    const metrics = measureLetterCounter(
      word,
      portalConfig.destinationPortalLetter,
      fontFamily,
      fontWeight,
      probePx,
      0,
    );

    const targetWordW = Math.min(viewportW * 0.8, 620);
    if (!metrics) {
      const fontSize = targetWordW / 2.6;
      return {
        fontSize,
        cx: viewportW * 0.5,
        cy: viewportH * 0.5,
        baselineY: viewportH * 0.5 + fontSize * 0.34,
        holeCenterX: viewportW * 0.5 - fontSize * 0.16,
        holeCenterY: viewportH * 0.5 + fontSize * 0.08,
        holeRx: fontSize * 0.14,
        holeRy: fontSize * 0.18,
        holePath: '',
      };
    }

    const scale = targetWordW / Math.max(1, metrics.wordWidth);
    const fontSize = probePx * scale;
    const cx = viewportW * 0.5;
    const cy = viewportH * 0.5;
    // Align text & counter polygon to the exact same alphabetic baseline so the cutout matches 0px
    const baselineY = cy + (metrics.ascent - metrics.descent) * 0.5 * scale;

    const screenPts: Array<[number, number]> = metrics.polygon.map(([px, py]) => [
      cx + px * scale,
      baselineY + py * scale,
    ]);

    return {
      fontSize,
      cx,
      cy,
      baselineY,
      holeCenterX: cx + metrics.counterCenterX * scale,
      holeCenterY: baselineY + metrics.counterCenterY * scale,
      holeRx: metrics.counterRx * scale,
      holeRy: metrics.counterRy * scale,
      holePath: polygonToSvgPath(screenPts),
    };
  }, [word, viewportW, viewportH]);

  // Exponential viewBox zoom centered smoothly from word center onto the 'a' counter
  const focusEase = Math.min(1, zoomProgress * 1.45);
  const focusT = focusEase * focusEase * (3 - 2 * focusEase);
  const zoomEase = zoomProgress ** 2.0;

  // Ensure max zoom makes the smallest counter dimension exceed the viewport diagonal (zero ghost left)
  const minHoleDim = Math.max(6, Math.min(geometry.holeRx, geometry.holeRy) * 2);
  const neededZoom = (Math.hypot(viewportW, viewportH) * 1.75) / minHoleDim;
  const zoomScale = Math.max(1, neededZoom ** zoomEase);

  const vbW = viewportW / zoomScale;
  const vbH = viewportH / zoomScale;
  const vbCenterX = geometry.cx + (geometry.holeCenterX - geometry.cx) * focusT;
  const vbCenterY = geometry.cy + (geometry.holeCenterY - geometry.cy) * focusT;
  const vbX = vbCenterX - vbW * 0.5;
  const vbY = vbCenterY - vbH * 0.5;

  // Outer giant rect + inner 'a' counter punched out via evenodd so Screen 2 shows live inside!
  const pad = Math.max(viewportW, viewportH) * 2;
  const outerRect = `M${-pad} ${-pad} H${viewportW + pad} V${viewportH + pad} H${-pad} Z`;
  const hasHole = holeReveal > 0.01 && Boolean(geometry.holePath);
  const maskCutout = hasHole ? `${outerRect} ${geometry.holePath}` : outerRect;

  // Shrink slightly during early glimpse reveal by blending a translucent blush veil inside the hole
  const veilInsideHole = Math.max(0, 1 - holeReveal);

  return (
    <div
      aria-hidden="true"
      style={{ opacity: stageOpacity }}
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      <svg
        viewBox={`${vbX.toFixed(2)} ${vbY.toFixed(2)} ${vbW.toFixed(2)} ${vbH.toFixed(2)}`}
        preserveAspectRatio="xMidYMid slice"
        className="block h-full w-full"
      >
        <defs>
          <linearGradient id="final-portal-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#030510" />
            <stop offset="100%" stopColor="#150D29" />
          </linearGradient>
          <linearGradient id="final-rakhi-fill" x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0%" stopColor="#fff5f8" />
            <stop offset="48%" stopColor="#fbcfe8" />
            <stop offset="100%" stopColor="#f472a4" />
          </linearGradient>
          <filter id="final-rakhi-glow" x="-30%" y="-40%" width="160%" height="180%">
            <feGaussianBlur stdDeviation={geometry.fontSize * 0.08} result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          {/* Mask punches the exact 'a' counter hole through the backdrop AND word fill */}
          <mask id="final-a-portal-mask">
            <rect
              x={-pad}
              y={-pad}
              width={viewportW + pad * 2}
              height={viewportH + pad * 2}
              fill="white"
            />
            {hasHole && (
              <path
                d={geometry.holePath}
                fill="black"
                fillOpacity={Math.min(1, holeReveal * 1.15)}
              />
            )}
          </mask>
        </defs>

        {/* Backdrop with exact 'a' counter punched straight through to Screen 2 */}
        <path
          d={maskCutout}
          fill="url(#final-portal-bg)"
          fillRule="evenodd"
        />

        {/* Luminous rim peeking strictly inside the 'a' opening while it awakens */}
        {hasHole && veilInsideHole > 0.01 && (
          <path
            d={geometry.holePath}
            fill="#1f143a"
            fillOpacity={veilInsideHole * 0.85}
          />
        )}

        {/* Vector "Rakhi" word with the inner 'a' bowl kept clear so Screen 2 stays crisp */}
        <g mask="url(#final-a-portal-mask)">
          <text
            x={geometry.cx}
            y={geometry.baselineY}
            textAnchor="middle"
            dominantBaseline="alphabetic"
            fontFamily={fontFamily}
            fontWeight={fontWeight}
            fontSize={geometry.fontSize}
            fill="url(#final-rakhi-fill)"
            filter={zoomProgress < 0.25 ? 'url(#final-rakhi-glow)' : undefined}
          >
            {word}
          </text>
        </g>

        {/* Subtle glowing edge highlight tracing the opening inside 'a' before flying through */}
        {hasHole && zoomProgress < 0.65 && (
          <path
            d={geometry.holePath}
            fill="none"
            stroke="#fbcfe8"
            strokeWidth={Math.max(0.8, geometry.fontSize * 0.014)}
            strokeOpacity={0.75 * holeReveal * (1 - zoomProgress / 0.65)}
          />
        )}
      </svg>
    </div>
  );
}
