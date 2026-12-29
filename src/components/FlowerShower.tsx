import type { CSSProperties } from 'react';
import { renderLily, renderLotus, renderRose } from './flowerShapes';

interface FlowerShowerProps {
  active: boolean;
}

type FlowerKind =
  | 'rose'
  | 'lily'
  | 'lotus'
  | 'sakura'
  | 'rosette'
  | 'daisy'
  | 'petal'
  | 'starlet';

interface ShowerPiece {
  id: number;
  kind: FlowerKind;
  left: string;
  size: number;
  opacity: number;
  fallDuration: number;
  fallDelay: number;
  driftDuration: number;
  driftDelay: number;
  driftX: number;
  spinMid: number;
  spinEnd: number;
  primary: string;
  accent: string;
}

// 42 deterministic pieces: 6 rose, 6 lily, 6 lotus, 6 sakura, 4 daisy, 4 rosette, 6 petal, 4 starlet
const PIECES: ShowerPiece[] = [
  { id: 1, kind: 'rose', left: '2%', size: 28, opacity: 0.9, fallDuration: 10.6, fallDelay: -1.1, driftDuration: 4.5, driftDelay: -0.4, driftX: 16, spinMid: 70, spinEnd: 150, primary: '#db2777', accent: '#f9a8d4' },
  { id: 2, kind: 'petal', left: '5%', size: 14, opacity: 0.72, fallDuration: 7.4, fallDelay: -5.2, driftDuration: 3.3, driftDelay: -1.2, driftX: 20, spinMid: 160, spinEnd: 330, primary: '#f472a4', accent: '#fbcfe8' },
  { id: 3, kind: 'lily', left: '8%', size: 30, opacity: 0.92, fallDuration: 11.4, fallDelay: -8.3, driftDuration: 4.8, driftDelay: -2.1, driftX: 15, spinMid: -55, spinEnd: -115, primary: '#ffffff', accent: '#ec4899' },
  { id: 4, kind: 'sakura', left: '11%', size: 20, opacity: 0.84, fallDuration: 8.8, fallDelay: -3.4, driftDuration: 3.9, driftDelay: -0.7, driftX: 16, spinMid: 120, spinEnd: 250, primary: '#f9a8d4', accent: '#db2777' },
  { id: 5, kind: 'lotus', left: '14%', size: 29, opacity: 0.88, fallDuration: 12.2, fallDelay: -6.5, driftDuration: 5.2, driftDelay: -1.5, driftX: 14, spinMid: 24, spinEnd: -20, primary: '#f9a8d4', accent: '#f472a4' },
  { id: 6, kind: 'starlet', left: '16%', size: 13, opacity: 0.7, fallDuration: 8.2, fallDelay: -0.8, driftDuration: 3.7, driftDelay: -0.3, driftX: 12, spinMid: 135, spinEnd: 270, primary: '#fff5f8', accent: '#f472a4' },
  { id: 7, kind: 'daisy', left: '19%', size: 22, opacity: 0.88, fallDuration: 9.8, fallDelay: -9.1, driftDuration: 4.3, driftDelay: -2.3, driftX: 14, spinMid: -95, spinEnd: -205, primary: '#ffffff', accent: '#ec4899' },
  { id: 8, kind: 'rose', left: '22%', size: 25, opacity: 0.78, fallDuration: 11.8, fallDelay: -4.6, driftDuration: 4.9, driftDelay: -1.0, driftX: 17, spinMid: -80, spinEnd: -165, primary: '#ec4899', accent: '#fbcfe8' },
  { id: 9, kind: 'petal', left: '25%', size: 15, opacity: 0.66, fallDuration: 7.0, fallDelay: -2.7, driftDuration: 3.2, driftDelay: -1.8, driftX: 21, spinMid: -165, spinEnd: -335, primary: '#fda4c5', accent: '#ffe4ef' },
  { id: 10, kind: 'rosette', left: '28%', size: 22, opacity: 0.74, fallDuration: 10.4, fallDelay: -7.4, driftDuration: 4.6, driftDelay: -0.5, driftX: 15, spinMid: 90, spinEnd: 190, primary: '#f472a4', accent: '#fbcfe8' },
  { id: 11, kind: 'lily', left: '31%', size: 27, opacity: 0.78, fallDuration: 12.4, fallDelay: -2.0, driftDuration: 5.1, driftDelay: -2.4, driftX: 14, spinMid: 60, spinEnd: 125, primary: '#fff9fb', accent: '#f472a4' },
  { id: 12, kind: 'sakura', left: '34%', size: 18, opacity: 0.66, fallDuration: 9.2, fallDelay: -10.2, driftDuration: 4.1, driftDelay: -1.3, driftX: 15, spinMid: 130, spinEnd: 275, primary: '#fbcfe8', accent: '#be185d' },
  { id: 13, kind: 'lotus', left: '37%', size: 26, opacity: 0.7, fallDuration: 11.6, fallDelay: -5.8, driftDuration: 5.0, driftDelay: -0.9, driftX: 13, spinMid: -26, spinEnd: 22, primary: '#fda4c5', accent: '#ec4899' },
  { id: 14, kind: 'petal', left: '40%', size: 13, opacity: 0.58, fallDuration: 7.8, fallDelay: -1.6, driftDuration: 3.5, driftDelay: -2.0, driftX: 19, spinMid: 170, spinEnd: 345, primary: '#f472a4', accent: '#fff0f6' },
  { id: 15, kind: 'rose', left: '43%', size: 24, opacity: 0.68, fallDuration: 10.9, fallDelay: -8.9, driftDuration: 4.7, driftDelay: -1.6, driftX: 16, spinMid: 75, spinEnd: 155, primary: '#be185d', accent: '#f9a8d4' },
  { id: 16, kind: 'starlet', left: '46%', size: 12, opacity: 0.56, fallDuration: 8.6, fallDelay: -3.9, driftDuration: 3.8, driftDelay: -0.6, driftX: 13, spinMid: -120, spinEnd: -250, primary: '#ffffff', accent: '#db2777' },
  { id: 17, kind: 'daisy', left: '49%', size: 19, opacity: 0.64, fallDuration: 12.0, fallDelay: -6.2, driftDuration: 4.8, driftDelay: -2.5, driftX: 13, spinMid: 105, spinEnd: 220, primary: '#ffffff', accent: '#f472a4' },
  { id: 18, kind: 'sakura', left: '52%', size: 19, opacity: 0.62, fallDuration: 9.5, fallDelay: -0.4, driftDuration: 4.2, driftDelay: -1.1, driftX: 14, spinMid: -115, spinEnd: -240, primary: '#f9a8d4', accent: '#be185d' },
  { id: 19, kind: 'lily', left: '55%', size: 26, opacity: 0.72, fallDuration: 11.2, fallDelay: -9.6, driftDuration: 4.9, driftDelay: -1.9, driftX: 14, spinMid: -50, spinEnd: -105, primary: '#ffffff', accent: '#db2777' },
  { id: 20, kind: 'lotus', left: '58%', size: 25, opacity: 0.68, fallDuration: 12.6, fallDelay: -4.2, driftDuration: 5.3, driftDelay: -0.8, driftX: 12, spinMid: 22, spinEnd: -24, primary: '#fbcfe8', accent: '#db2777' },
  { id: 21, kind: 'petal', left: '61%', size: 15, opacity: 0.64, fallDuration: 6.8, fallDelay: -2.4, driftDuration: 3.1, driftDelay: -1.4, driftX: 18, spinMid: 175, spinEnd: 350, primary: '#ec4899', accent: '#fbcfe8' },
  { id: 22, kind: 'rosette', left: '63%', size: 20, opacity: 0.72, fallDuration: 10.1, fallDelay: -7.9, driftDuration: 4.4, driftDelay: -2.2, driftX: 15, spinMid: -88, spinEnd: -185, primary: '#ec4899', accent: '#fff0f6' },
  { id: 23, kind: 'rose', left: '66%', size: 26, opacity: 0.8, fallDuration: 11.5, fallDelay: -5.0, driftDuration: 4.8, driftDelay: -0.5, driftX: 16, spinMid: -72, spinEnd: -152, primary: '#f472a4', accent: '#ffe4ef' },
  { id: 24, kind: 'starlet', left: '69%', size: 14, opacity: 0.66, fallDuration: 8.4, fallDelay: -10.6, driftDuration: 3.9, driftDelay: -1.7, driftX: 13, spinMid: 140, spinEnd: 280, primary: '#fff5f8', accent: '#ec4899' },
  { id: 25, kind: 'sakura', left: '72%', size: 21, opacity: 0.82, fallDuration: 9.0, fallDelay: -1.9, driftDuration: 4.0, driftDelay: -0.9, driftX: 16, spinMid: 125, spinEnd: 260, primary: '#fda4c5', accent: '#db2777' },
  { id: 26, kind: 'lily', left: '74%', size: 29, opacity: 0.9, fallDuration: 10.8, fallDelay: -6.9, driftDuration: 4.7, driftDelay: -2.0, driftX: 15, spinMid: 58, spinEnd: 120, primary: '#ffffff', accent: '#ec4899' },
  { id: 27, kind: 'petal', left: '77%', size: 16, opacity: 0.74, fallDuration: 7.3, fallDelay: -3.1, driftDuration: 3.3, driftDelay: -0.4, driftX: 20, spinMid: -160, spinEnd: -325, primary: '#f472a4', accent: '#fbcfe8' },
  { id: 28, kind: 'lotus', left: '80%', size: 30, opacity: 0.9, fallDuration: 12.1, fallDelay: -9.4, driftDuration: 5.1, driftDelay: -1.6, driftX: 14, spinMid: -28, spinEnd: 20, primary: '#f9a8d4', accent: '#db2777' },
  { id: 29, kind: 'daisy', left: '83%', size: 21, opacity: 0.86, fallDuration: 10.0, fallDelay: -4.4, driftDuration: 4.4, driftDelay: -2.3, driftX: 15, spinMid: -100, spinEnd: -215, primary: '#ffffff', accent: '#db2777' },
  { id: 30, kind: 'rose', left: '86%', size: 29, opacity: 0.92, fallDuration: 11.1, fallDelay: -0.7, driftDuration: 4.6, driftDelay: -1.1, driftX: 16, spinMid: 78, spinEnd: 160, primary: '#db2777', accent: '#fbcfe8' },
  { id: 31, kind: 'sakura', left: '89%', size: 22, opacity: 0.86, fallDuration: 8.7, fallDelay: -5.6, driftDuration: 3.8, driftDelay: -1.8, driftX: 17, spinMid: -130, spinEnd: -265, primary: '#f9a8d4', accent: '#be185d' },
  { id: 32, kind: 'lily', left: '92%', size: 28, opacity: 0.88, fallDuration: 11.7, fallDelay: -8.1, driftDuration: 5.0, driftDelay: -0.6, driftX: 14, spinMid: -62, spinEnd: -130, primary: '#fff5f8', accent: '#f472a4' },
  { id: 33, kind: 'petal', left: '95%', size: 15, opacity: 0.78, fallDuration: 7.5, fallDelay: -2.9, driftDuration: 3.4, driftDelay: -2.2, driftX: 18, spinMid: 155, spinEnd: 315, primary: '#fbcfe8', accent: '#db2777' },
  { id: 34, kind: 'lotus', left: '4%', size: 26, opacity: 0.8, fallDuration: 12.8, fallDelay: -10.8, driftDuration: 5.4, driftDelay: -1.2, driftX: 12, spinMid: 26, spinEnd: -22, primary: '#fda4c5', accent: '#be185d' },
  { id: 35, kind: 'rosette', left: '13%', size: 19, opacity: 0.7, fallDuration: 9.6, fallDelay: -6.0, driftDuration: 4.2, driftDelay: -2.6, driftX: 15, spinMid: 95, spinEnd: 205, primary: '#db2777', accent: '#fbcfe8' },
  { id: 36, kind: 'starlet', left: '24%', size: 12, opacity: 0.62, fallDuration: 8.3, fallDelay: -9.8, driftDuration: 3.6, driftDelay: -0.7, driftX: 13, spinMid: 115, spinEnd: 240, primary: '#ffffff', accent: '#f9a8d4' },
  { id: 37, kind: 'rose', left: '38%', size: 27, opacity: 0.76, fallDuration: 10.5, fallDelay: -3.6, driftDuration: 4.5, driftDelay: -1.4, driftX: 16, spinMid: -74, spinEnd: -158, primary: '#ec4899', accent: '#f9a8d4' },
  { id: 38, kind: 'daisy', left: '54%', size: 18, opacity: 0.62, fallDuration: 11.9, fallDelay: -7.1, driftDuration: 4.9, driftDelay: -0.8, driftX: 13, spinMid: 110, spinEnd: 230, primary: '#ffffff', accent: '#be185d' },
  { id: 39, kind: 'lotus', left: '68%', size: 27, opacity: 0.84, fallDuration: 12.3, fallDelay: -1.4, driftDuration: 5.2, driftDelay: -2.1, driftX: 14, spinMid: -24, spinEnd: 24, primary: '#f9a8d4', accent: '#ec4899' },
  { id: 40, kind: 'lily', left: '84%', size: 25, opacity: 0.8, fallDuration: 10.3, fallDelay: -10.1, driftDuration: 4.6, driftDelay: -1.5, driftX: 15, spinMid: 56, spinEnd: 118, primary: '#ffffff', accent: '#db2777' },
  { id: 41, kind: 'rosette', left: '91%', size: 21, opacity: 0.76, fallDuration: 9.4, fallDelay: -4.9, driftDuration: 4.1, driftDelay: -0.3, driftX: 15, spinMid: -92, spinEnd: -195, primary: '#f472a4', accent: '#ffe4ef' },
  { id: 42, kind: 'sakura', left: '17%', size: 17, opacity: 0.68, fallDuration: 8.9, fallDelay: -11.4, driftDuration: 4.0, driftDelay: -1.9, driftX: 16, spinMid: 122, spinEnd: 252, primary: '#fbcfe8', accent: '#ec4899' },
];

const FIVE_ANGLES = [0, 72, 144, 216, 288];
const SIX_ANGLES = [0, 60, 120, 180, 240, 300];
const FOUR_ANGLES = [0, 90, 180, 270];

function renderFlowerIcon(kind: FlowerKind, primary: string, accent: string) {
  switch (kind) {
    case 'rose':
      return (
        <g transform="translate(16 16)">
          {renderRose(primary, accent, '#ffe4ef', '#9d174d')}
        </g>
      );

    case 'lily':
      return (
        <g transform="translate(16 16)">
          {renderLily(primary, '#fff2f7', accent, '#be185d')}
        </g>
      );

    case 'lotus':
      return (
        <g transform="translate(16 17)">
          {renderLotus(primary, accent, '#fff5f8', '#9d174d')}
        </g>
      );

    case 'sakura':
      return (
        <>
          {FIVE_ANGLES.map((deg) => (
            <path
              key={deg}
              d="M16 16 C11 11 10 4 14 2.5 C15.2 2.1 16 4.4 16 4.4 C16 4.4 16.8 2.1 18 2.5 C22 4 21 11 16 16Z"
              fill={primary}
              transform={`rotate(${deg} 16 16)`}
            />
          ))}
          <circle cx="16" cy="16" r="2.7" fill={accent} />
        </>
      );

    case 'rosette':
      return (
        <>
          {SIX_ANGLES.map((deg) => (
            <ellipse
              key={deg}
              cx="16"
              cy="9"
              rx="5.4"
              ry="6.6"
              fill={primary}
              transform={`rotate(${deg} 16 16)`}
            />
          ))}
          {SIX_ANGLES.map((deg) => (
            <ellipse
              key={`i-${deg}`}
              cx="16"
              cy="12"
              rx="3"
              ry="3.9"
              fill={accent}
              transform={`rotate(${deg + 30} 16 16)`}
            />
          ))}
          <circle cx="16" cy="16" r="2.6" fill="#fff5f8" />
        </>
      );

    case 'daisy':
      return (
        <>
          {SIX_ANGLES.map((deg) => (
            <ellipse
              key={deg}
              cx="16"
              cy="8"
              rx="3.4"
              ry="6.6"
              fill={primary}
              stroke="#f472a4"
              strokeWidth="0.9"
              transform={`rotate(${deg} 16 16)`}
            />
          ))}
          <circle cx="16" cy="16" r="3.4" fill={accent} />
        </>
      );

    case 'petal':
      return (
        <>
          <path
            d="M16 4 C23 9 25 18 18 26 C16 28 14 28 12 25 C6 18 9 9 16 4Z"
            fill={primary}
          />
          <path
            d="M16 8 C19 12 19 18 16 24"
            fill="none"
            stroke={accent}
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.65"
          />
        </>
      );

    case 'starlet':
      return (
        <>
          {FOUR_ANGLES.map((deg) => (
            <ellipse
              key={deg}
              cx="16"
              cy="10"
              rx="4.2"
              ry="5.5"
              fill={primary}
              stroke="#f9a8d4"
              strokeWidth="0.8"
              transform={`rotate(${deg + 45} 16 16)`}
            />
          ))}
          <circle cx="16" cy="16" r="2.6" fill={accent} />
        </>
      );
  }
}

export default function FlowerShower({ active }: FlowerShowerProps) {
  return (
    <div
      aria-hidden="true"
      className={`flower-shower pointer-events-none fixed inset-0 z-0 overflow-hidden transition-opacity duration-700 ${
        active ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {PIECES.map((piece) => (
        <div
          key={piece.id}
          className="shower-fall absolute top-0"
          style={
            {
              left: piece.left,
              '--fall-duration': `${piece.fallDuration}s`,
              '--fall-delay': `${piece.fallDelay}s`,
            } as CSSProperties
          }
        >
          <div
            className="shower-drift"
            style={
              {
                opacity: piece.opacity,
                '--drift-duration': `${piece.driftDuration}s`,
                '--drift-delay': `${piece.driftDelay}s`,
                '--drift-x': `${piece.driftX}px`,
                '--spin-mid': `${piece.spinMid}deg`,
                '--spin-end': `${piece.spinEnd}deg`,
              } as CSSProperties
            }
          >
            <svg
              width={piece.size}
              height={piece.size}
              viewBox="0 0 32 32"
              className="block"
            >
              {renderFlowerIcon(piece.kind, piece.primary, piece.accent)}
            </svg>
          </div>
        </div>
      ))}
    </div>
  );
}
