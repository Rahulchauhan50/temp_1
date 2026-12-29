import type { CSSProperties } from 'react';

interface StarSpec {
  id: number;
  left: string;
  top: string;
  size: number;
  opacity: number;
  duration: number;
  delay: number;
  color: string;
  sparkle?: boolean;
}

const STARS: StarSpec[] = [
  { id: 1, left: '6%', top: '6%', size: 2.2, opacity: 0.9, duration: 2.8, delay: -0.4, color: '#ffffff' },
  { id: 2, left: '12%', top: '14%', size: 11, opacity: 0.95, duration: 3.4, delay: -1.1, color: '#fff4fa', sparkle: true },
  { id: 3, left: '18%', top: '5%', size: 1.6, opacity: 0.72, duration: 3.1, delay: -2.0, color: '#e0e7ff' },
  { id: 4, left: '25%', top: '19%', size: 2.4, opacity: 0.85, duration: 2.6, delay: -0.7, color: '#ffffff' },
  { id: 5, left: '31%', top: '8%', size: 1.5, opacity: 0.65, duration: 3.8, delay: -1.5, color: '#ffe4f1' },
  { id: 6, left: '39%', top: '24%', size: 9, opacity: 0.82, duration: 3.6, delay: -2.3, color: '#e0e7ff', sparkle: true },
  { id: 7, left: '44%', top: '4%', size: 2.0, opacity: 0.88, duration: 2.9, delay: -0.9, color: '#ffffff' },
  { id: 8, left: '53%', top: '11%', size: 1.7, opacity: 0.74, duration: 3.5, delay: -2.7, color: '#ffe4f1' },
  { id: 9, left: '61%', top: '7%', size: 2.3, opacity: 0.92, duration: 2.5, delay: -1.3, color: '#ffffff' },
  { id: 10, left: '68%', top: '17%', size: 10, opacity: 0.9, duration: 3.3, delay: -0.5, color: '#ffffff', sparkle: true },
  { id: 11, left: '74%', top: '4%', size: 1.4, opacity: 0.68, duration: 4.0, delay: -1.9, color: '#e0e7ff' },
  { id: 12, left: '92%', top: '22%', size: 2.0, opacity: 0.85, duration: 2.7, delay: -1.0, color: '#fff4fa' },
  { id: 13, left: '4%', top: '26%', size: 1.6, opacity: 0.7, duration: 3.7, delay: -2.4, color: '#e0e7ff' },
  { id: 14, left: '15%', top: '31%', size: 2.2, opacity: 0.84, duration: 3.0, delay: -0.3, color: '#ffffff' },
  { id: 15, left: '28%', top: '35%', size: 1.5, opacity: 0.62, duration: 3.9, delay: -1.6, color: '#ffe4f1' },
  { id: 16, left: '48%', top: '29%', size: 1.8, opacity: 0.78, duration: 2.8, delay: -2.1, color: '#ffffff' },
  { id: 17, left: '63%', top: '28%', size: 1.6, opacity: 0.72, duration: 3.4, delay: -0.8, color: '#e0e7ff' },
  { id: 18, left: '78%', top: '30%', size: 12, opacity: 0.92, duration: 3.1, delay: -1.8, color: '#ffe4f1', sparkle: true },
  { id: 19, left: '89%', top: '35%', size: 1.8, opacity: 0.78, duration: 2.9, delay: -2.6, color: '#ffffff' },
  { id: 20, left: '95%', top: '12%', size: 1.5, opacity: 0.66, duration: 3.6, delay: -1.2, color: '#e0e7ff' },
  { id: 21, left: '9%', top: '42%', size: 9, opacity: 0.84, duration: 3.5, delay: -0.6, color: '#ffffff', sparkle: true },
  { id: 22, left: '21%', top: '48%', size: 1.5, opacity: 0.6, duration: 3.2, delay: -1.4, color: '#ffe4f1' },
  { id: 23, left: '34%', top: '45%', size: 2.0, opacity: 0.72, duration: 2.7, delay: -2.5, color: '#e0e7ff' },
  { id: 24, left: '57%', top: '41%', size: 1.4, opacity: 0.58, duration: 3.8, delay: -0.2, color: '#ffffff' },
  { id: 25, left: '72%', top: '44%', size: 2.1, opacity: 0.78, duration: 2.9, delay: -1.7, color: '#fff4fa' },
  { id: 26, left: '85%', top: '47%', size: 10, opacity: 0.86, duration: 3.4, delay: -2.2, color: '#e0e7ff', sparkle: true },
  { id: 27, left: '94%', top: '43%', size: 1.6, opacity: 0.68, duration: 3.3, delay: -0.9, color: '#ffffff' },
  { id: 28, left: '3%', top: '55%', size: 1.8, opacity: 0.66, duration: 3.0, delay: -1.1, color: '#ffe4f1' },
  { id: 29, left: '16%', top: '60%', size: 1.5, opacity: 0.58, duration: 3.9, delay: -2.8, color: '#e0e7ff' },
  { id: 30, left: '29%', top: '58%', size: 8, opacity: 0.72, duration: 3.7, delay: -0.4, color: '#ffffff', sparkle: true },
  { id: 31, left: '66%', top: '56%', size: 1.6, opacity: 0.62, duration: 2.8, delay: -1.5, color: '#ffe4f1' },
  { id: 32, left: '81%', top: '59%', size: 2.0, opacity: 0.72, duration: 3.2, delay: -2.0, color: '#ffffff' },
  { id: 33, left: '92%', top: '55%', size: 9, opacity: 0.82, duration: 3.5, delay: -0.7, color: '#fff4fa', sparkle: true },
  { id: 34, left: '7%', top: '68%', size: 1.4, opacity: 0.52, duration: 3.6, delay: -1.8, color: '#ffffff' },
  { id: 35, left: '23%', top: '72%', size: 1.8, opacity: 0.54, duration: 2.9, delay: -0.5, color: '#e0e7ff' },
  { id: 36, left: '76%', top: '69%', size: 1.6, opacity: 0.56, duration: 3.4, delay: -2.3, color: '#ffe4f1' },
  { id: 37, left: '88%', top: '71%', size: 1.5, opacity: 0.5, duration: 3.8, delay: -1.2, color: '#ffffff' },
  { id: 38, left: '36%', top: '14%', size: 1.8, opacity: 0.8, duration: 2.6, delay: -1.6, color: '#ffffff' },
  { id: 39, left: '49%', top: '18%', size: 1.5, opacity: 0.7, duration: 3.3, delay: -0.4, color: '#e0e7ff' },
  { id: 40, left: '58%', top: '22%', size: 2.0, opacity: 0.76, duration: 2.9, delay: -2.4, color: '#ffe4f1' },
  { id: 41, left: '8%', top: '19%', size: 1.6, opacity: 0.74, duration: 3.1, delay: -0.9, color: '#ffffff' },
  { id: 42, left: '41%', top: '34%', size: 1.4, opacity: 0.6, duration: 3.7, delay: -1.9, color: '#e0e7ff' },
  { id: 43, left: '52%', top: '36%', size: 1.6, opacity: 0.64, duration: 2.8, delay: -1.0, color: '#ffffff' },
  { id: 44, left: '19%', top: '24%', size: 1.3, opacity: 0.68, duration: 3.5, delay: -2.2, color: '#ffe4f1' },
  { id: 45, left: '70%', top: '9%', size: 1.7, opacity: 0.82, duration: 2.7, delay: -0.3, color: '#ffffff' },
  { id: 46, left: '96%', top: '30%', size: 1.4, opacity: 0.64, duration: 3.9, delay: -1.3, color: '#e0e7ff' },
  { id: 47, left: '2%', top: '39%', size: 1.7, opacity: 0.7, duration: 3.0, delay: -2.1, color: '#ffffff' },
  { id: 48, left: '62%', top: '65%', size: 8, opacity: 0.68, duration: 3.6, delay: -1.4, color: '#ffe4f1', sparkle: true },
];

export default function NightSky() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Subtle dusk-rose nebula glow near horizon */}
      <div className="absolute inset-x-0 bottom-[16%] h-[42vh] bg-[radial-gradient(ellipse_at_50%_100%,rgba(244,114,164,0.16)_0%,rgba(124,58,138,0.1)_42%,transparent_72%)]" />

      {/* One glowing crescent moon tucked cleanly in upper-right sky */}
      <div
        style={{ top: 'max(18px, calc(env(safe-area-inset-top) + 10px))' }}
        className="absolute right-5 h-24 w-24"
      >
        <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(255,248,232,0.42)_0%,rgba(255,228,241,0.18)_42%,transparent_72%)]" />
        <svg
          viewBox="0 0 80 80"
          className="relative h-full w-full drop-shadow-[0_0_16px_rgba(255,244,218,0.55)]"
        >
          <defs>
            <linearGradient id="moon-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fffdf4" />
              <stop offset="65%" stopColor="#fcecd2" />
              <stop offset="100%" stopColor="#f8d8e8" />
            </linearGradient>
          </defs>
          <path
            d="M47 14 A26 26 0 1 0 65 53 A20 20 0 1 1 47 14Z"
            fill="url(#moon-grad)"
          />
        </svg>
      </div>

      {/* Twinkling stars */}
      {STARS.map((star) => (
        <div
          key={star.id}
          className="star-twinkle absolute"
          style={
            {
              left: star.left,
              top: star.top,
              '--star-opacity': star.opacity,
              '--twinkle-duration': `${star.duration}s`,
              '--twinkle-delay': `${star.delay}s`,
            } as CSSProperties
          }
        >
          {star.sparkle ? (
            <svg
              width={star.size}
              height={star.size}
              viewBox="0 0 16 16"
              className="block"
            >
              <path
                d="M8 0 Q8.6 7.4 16 8 Q8.6 8.6 8 16 Q7.4 8.6 0 8 Q7.4 7.4 8 0Z"
                fill={star.color}
              />
            </svg>
          ) : (
            <span
              className="block rounded-full"
              style={{
                width: `${star.size}px`,
                height: `${star.size}px`,
                backgroundColor: star.color,
                boxShadow: `0 0 ${star.size * 3}px ${star.color}`,
              }}
            />
          )}
        </div>
      ))}
    </div>
  );
}
