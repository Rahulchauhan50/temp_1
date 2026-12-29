import type { CSSProperties } from 'react';
import { portalConfig } from './transitionConfig';

interface SparkleSpec {
  id: number;
  x: string;
  y: string;
  size: number;
  duration: number;
  delay: number;
  intoO?: boolean;
}

const SPARKLES: SparkleSpec[] = [
  { id: 1, x: '-16px', y: '-10px', size: 12, duration: 3.1, delay: -0.4 },
  { id: 2, x: '22px', y: '-18px', size: 9, duration: 4.2, delay: -1.6, intoO: true },
  { id: 3, x: 'calc(100% + 14px)', y: '-6px', size: 11, duration: 3.6, delay: -0.9 },
  { id: 4, x: 'calc(100% + 10px)', y: 'calc(100% + 4px)', size: 10, duration: 3.9, delay: -2.1 },
  { id: 5, x: '-12px', y: 'calc(100% + 6px)', size: 8, duration: 3.4, delay: -1.3 },
  { id: 6, x: '52%', y: '-15px', size: 9, duration: 4.0, delay: -2.7 },
];

interface OpenButtonEffectsProps {
  hovered: boolean;
  activated: boolean;
  oOffset: { x: number; y: number; rx: number; ry: number } | null;
}

export default function OpenButtonEffects({
  hovered,
  activated,
  oOffset,
}: OpenButtonEffectsProps) {
  const list = SPARKLES.slice(0, Math.max(3, Math.min(6, portalConfig.sparkleCount)));

  return (
    <>
      {/* Hidden miniature portal preview strictly inside the counter of 'O' */}
      {oOffset && (
        <span
          aria-hidden="true"
          style={{
            left: `calc(50% + ${oOffset.x.toFixed(2)}px)`,
            top: `calc(50% + ${oOffset.y.toFixed(2)}px)`,
            width: `${Math.max(4, oOffset.rx * 1.95).toFixed(2)}px`,
            height: `${Math.max(5, oOffset.ry * 1.95).toFixed(2)}px`,
          }}
          className="o-portal-preview pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full"
        >
          <span className="o-portal-glint absolute inset-0 rounded-full" />
          <span className="o-portal-dot absolute left-1/2 top-1/2 h-[2.5px] w-[2.5px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
        </span>
      )}

      {/* Floating 4-point sparkles around the button (one occasionally drifts into 'O') */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-transform duration-300 ${
          hovered ? 'scale-[0.93]' : 'scale-100'
        }`}
      >
        {list.map((sp) => {
          const pullToO = activated && oOffset;
          const style: CSSProperties = pullToO
            ? {
                left: `calc(50% + ${oOffset.x.toFixed(2)}px)`,
                top: `calc(50% + ${oOffset.y.toFixed(2)}px)`,
                opacity: 0,
                transform: 'translate(-50%, -50%) scale(0.2)',
                transition: 'all 260ms cubic-bezier(0.55, 0, 1, 0.45)',
              }
            : ({
                left: sp.x,
                top: sp.y,
                '--sp-dur': `${sp.duration}s`,
                '--sp-delay': `${sp.delay}s`,
                '--o-tx': `${oOffset ? Math.round(oOffset.x + 42) : 26}px`,
                '--o-ty': `${oOffset ? Math.round(oOffset.y + 32) : 26}px`,
              } as CSSProperties);

          return (
            <span
              key={sp.id}
              style={style}
              className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                pullToO
                  ? ''
                  : sp.intoO
                    ? 'sparkle-into-o'
                    : 'sparkle-orbit'
              }`}
            >
              <svg
                width={sp.size}
                height={sp.size}
                viewBox="0 0 16 16"
                className="block drop-shadow-[0_0_6px_rgba(255,228,241,0.9)]"
              >
                <path
                  d="M8 0 Q8.8 7.2 16 8 Q8.8 8.8 8 16 Q7.2 8.8 0 8 Q7.2 7.2 8 0Z"
                  fill={sp.id % 2 === 0 ? '#fff5fa' : '#fbcfe8'}
                />
              </svg>
            </span>
          );
        })}
      </span>
    </>
  );
}
