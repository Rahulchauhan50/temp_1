import type { CSSProperties } from 'react';
import { renderLily, renderLotus, renderRose } from './flowerShapes';

interface GrowingFlowersProps {
  active: boolean;
}

interface LeafSpec {
  x: number;
  y: number;
  angle: number;
  scale: number;
  color: string;
  delay: number;
}

interface BloomSpec {
  x: number;
  y: number;
  r: number;
  kind: 'rose' | 'lily' | 'lotus' | 'daisy' | 'bud';
  petals: string;
  inner?: string;
  center: string;
  stroke?: string;
  delay: number;
}

interface StemSpec {
  id: string;
  layer: 'back' | 'mid' | 'front';
  rootX: number;
  d: string;
  color: string;
  width: number;
  delay: number;
  swayDelay: number;
  leaves: LeafSpec[];
  bloom: BloomSpec;
}

// 27 dense stems across back/mid/front featuring roses, lilies, lotuses, daisies & buds
const STEMS: StemSpec[] = [
  // Back row — taller outer frame & lush vertical depth
  {
    id: 'b-edge-l',
    layer: 'back',
    rootX: 10,
    d: 'M10 224 Q6 142 18 60',
    color: '#52b788',
    width: 3.4,
    delay: 0.14,
    swayDelay: 1.5,
    leaves: [
      { x: 11, y: 160, angle: 44, scale: 1.4, color: '#9ec4aa', delay: 0.48 },
      { x: 13, y: 112, angle: -42, scale: 1.2, color: '#b0d1ba', delay: 0.62 },
    ],
    bloom: { x: 19, y: 56, r: 26, kind: 'lily', petals: '#ffffff', inner: '#fff2f7', center: '#ec4899', delay: 0.88 },
  },
  {
    id: 'b-l2',
    layer: 'back',
    rootX: 58,
    d: 'M58 224 Q50 138 44 48',
    color: '#40916c',
    width: 3.6,
    delay: 0.08,
    swayDelay: 1.25,
    leaves: [
      { x: 52, y: 162, angle: -48, scale: 1.5, color: '#92bb9f', delay: 0.42 },
      { x: 48, y: 112, angle: 48, scale: 1.32, color: '#a5cab0', delay: 0.56 },
    ],
    bloom: { x: 44, y: 44, r: 28, kind: 'rose', petals: '#db2777', inner: '#f9a8d4', center: '#9d174d', delay: 0.8 },
  },
  {
    id: 'b-l3',
    layer: 'back',
    rootX: 98,
    d: 'M98 224 Q94 148 88 74',
    color: '#52b788',
    width: 3.3,
    delay: 0.18,
    swayDelay: 1.65,
    leaves: [{ x: 94, y: 158, angle: 46, scale: 1.32, color: '#9ec4aa', delay: 0.52 }],
    bloom: { x: 88, y: 68, r: 27, kind: 'lotus', petals: '#f9a8d4', inner: '#ec4899', center: '#9d174d', delay: 0.9 },
  },
  {
    id: 'b-l4',
    layer: 'back',
    rootX: 138,
    d: 'M138 224 Q134 158 128 96',
    color: '#52b788',
    width: 3.2,
    delay: 0.24,
    swayDelay: 1.9,
    leaves: [{ x: 134, y: 170, angle: -42, scale: 1.25, color: '#a2c7ad', delay: 0.56 }],
    bloom: { x: 128, y: 92, r: 25, kind: 'lily', petals: '#ffffff', inner: '#ffeef5', center: '#db2777', delay: 0.96 },
  },
  {
    id: 'b-c1',
    layer: 'back',
    rootX: 174,
    d: 'M174 224 Q170 170 166 116',
    color: '#52b788',
    width: 3.1,
    delay: 0.3,
    swayDelay: 2.05,
    leaves: [{ x: 171, y: 174, angle: -46, scale: 1.28, color: '#a4c8af', delay: 0.62 }],
    bloom: { x: 166, y: 112, r: 24, kind: 'rose', petals: '#f472a4', inner: '#fbcfe8', center: '#be185d', delay: 1.0 },
  },
  {
    id: 'b-c2',
    layer: 'back',
    rootX: 204,
    d: 'M204 224 Q202 168 200 110',
    color: '#52b788',
    width: 3.2,
    delay: 0.28,
    swayDelay: 2.15,
    leaves: [
      { x: 202, y: 168, angle: -44, scale: 1.22, color: '#9ec4aa', delay: 0.6 },
      { x: 202, y: 164, angle: 44, scale: 1.2, color: '#a9cbb3', delay: 0.66 },
    ],
    bloom: { x: 200, y: 104, r: 27, kind: 'lotus', petals: '#fda4c5', inner: '#db2777', center: '#9d174d', delay: 0.98 },
  },
  {
    id: 'b-c3',
    layer: 'back',
    rootX: 236,
    d: 'M236 224 Q240 168 244 114',
    color: '#52b788',
    width: 3.1,
    delay: 0.32,
    swayDelay: 2.25,
    leaves: [{ x: 239, y: 174, angle: 46, scale: 1.26, color: '#a4c8af', delay: 0.64 }],
    bloom: { x: 244, y: 110, r: 25, kind: 'lily', petals: '#ffffff', inner: '#fff2f7', center: '#ec4899', delay: 1.02 },
  },
  {
    id: 'b-r4',
    layer: 'back',
    rootX: 274,
    d: 'M274 224 Q278 156 286 92',
    color: '#52b788',
    width: 3.2,
    delay: 0.22,
    swayDelay: 1.88,
    leaves: [{ x: 279, y: 168, angle: -42, scale: 1.28, color: '#a2c7ad', delay: 0.56 }],
    bloom: { x: 286, y: 88, r: 26, kind: 'rose', petals: '#ec4899', inner: '#ffe4ef', center: '#9d174d', delay: 0.94 },
  },
  {
    id: 'b-r3',
    layer: 'back',
    rootX: 312,
    d: 'M312 224 Q316 146 322 72',
    color: '#40916c',
    width: 3.4,
    delay: 0.16,
    swayDelay: 1.6,
    leaves: [{ x: 316, y: 158, angle: -46, scale: 1.36, color: '#94bc9f', delay: 0.5 }],
    bloom: { x: 322, y: 66, r: 28, kind: 'lotus', petals: '#f9a8d4', inner: '#be185d', center: '#9d174d', delay: 0.86 },
  },
  {
    id: 'b-r2',
    layer: 'back',
    rootX: 350,
    d: 'M350 224 Q356 138 360 48',
    color: '#40916c',
    width: 3.6,
    delay: 0.1,
    swayDelay: 1.3,
    leaves: [
      { x: 354, y: 160, angle: 48, scale: 1.48, color: '#92bb9f', delay: 0.44 },
      { x: 357, y: 112, angle: -48, scale: 1.32, color: '#a5cab0', delay: 0.58 },
    ],
    bloom: { x: 360, y: 44, r: 29, kind: 'lily', petals: '#ffffff', inner: '#fff2f7', center: '#db2777', delay: 0.82 },
  },
  {
    id: 'b-edge-r',
    layer: 'back',
    rootX: 390,
    d: 'M390 224 Q394 142 384 64',
    color: '#52b788',
    width: 3.4,
    delay: 0.16,
    swayDelay: 1.55,
    leaves: [
      { x: 391, y: 160, angle: -44, scale: 1.38, color: '#9ec4aa', delay: 0.5 },
      { x: 389, y: 114, angle: 42, scale: 1.18, color: '#b0d1ba', delay: 0.64 },
    ],
    bloom: { x: 384, y: 60, r: 25, kind: 'rose', petals: '#be185d', inner: '#fbcfe8', center: '#831843', delay: 0.9 },
  },

  // Mid row — tightly packed secondary blooms filling every gap
  {
    id: 'm-l1',
    layer: 'mid',
    rootX: 28,
    d: 'M28 224 Q24 166 28 112',
    color: '#40916c',
    width: 3.5,
    delay: 0.26,
    swayDelay: 1.42,
    leaves: [{ x: 26, y: 174, angle: 48, scale: 1.38, color: '#83b193', delay: 0.58 }],
    bloom: { x: 28, y: 108, r: 25, kind: 'lotus', petals: '#fda4c5', inner: '#db2777', center: '#9d174d', delay: 0.92 },
  },
  {
    id: 'm-l2',
    layer: 'mid',
    rootX: 72,
    d: 'M72 224 Q68 170 68 118',
    color: '#40916c',
    width: 3.4,
    delay: 0.3,
    swayDelay: 1.72,
    leaves: [{ x: 70, y: 176, angle: -46, scale: 1.34, color: '#81af91', delay: 0.62 }],
    bloom: { x: 68, y: 114, r: 24, kind: 'lily', petals: '#ffffff', inner: '#fff3f7', center: '#ec4899', delay: 0.98 },
  },
  {
    id: 'm-l3',
    layer: 'mid',
    rootX: 116,
    d: 'M116 224 Q114 176 112 132',
    color: '#40916c',
    width: 3.3,
    delay: 0.36,
    swayDelay: 1.98,
    leaves: [{ x: 114, y: 184, angle: 44, scale: 1.3, color: '#84b294', delay: 0.68 }],
    bloom: { x: 112, y: 128, r: 24, kind: 'rose', petals: '#ec4899', inner: '#fbcfe8', center: '#9d174d', delay: 1.04 },
  },
  {
    id: 'm-c1',
    layer: 'mid',
    rootX: 158,
    d: 'M158 224 Q154 186 150 144',
    color: '#40916c',
    width: 3.2,
    delay: 0.42,
    swayDelay: 2.1,
    leaves: [{ x: 155, y: 188, angle: -46, scale: 1.26, color: '#86b496', delay: 0.72 }],
    bloom: { x: 150, y: 140, r: 22, kind: 'daisy', petals: '#ffffff', stroke: '#f472a4', center: '#be185d', delay: 1.08 },
  },
  {
    id: 'm-c2',
    layer: 'mid',
    rootX: 248,
    d: 'M248 224 Q252 184 256 144',
    color: '#40916c',
    width: 3.2,
    delay: 0.44,
    swayDelay: 2.2,
    leaves: [{ x: 251, y: 188, angle: 46, scale: 1.26, color: '#86b496', delay: 0.74 }],
    bloom: { x: 256, y: 140, r: 23, kind: 'rose', petals: '#f472a4', inner: '#ffe4ef', center: '#9d174d', delay: 1.1 },
  },
  {
    id: 'm-r2',
    layer: 'mid',
    rootX: 294,
    d: 'M294 224 Q296 174 300 128',
    color: '#40916c',
    width: 3.3,
    delay: 0.34,
    swayDelay: 1.8,
    leaves: [{ x: 297, y: 182, angle: -44, scale: 1.32, color: '#84b294', delay: 0.66 }],
    bloom: { x: 300, y: 124, r: 25, kind: 'lily', petals: '#ffffff', inner: '#fff2f7', center: '#db2777', delay: 1.02 },
  },
  {
    id: 'm-r1',
    layer: 'mid',
    rootX: 338,
    d: 'M338 224 Q342 168 340 116',
    color: '#40916c',
    width: 3.5,
    delay: 0.28,
    swayDelay: 1.48,
    leaves: [{ x: 340, y: 174, angle: 48, scale: 1.38, color: '#81af91', delay: 0.6 }],
    bloom: { x: 340, y: 112, r: 25, kind: 'lotus', petals: '#f9a8d4', inner: '#ec4899', center: '#9d174d', delay: 0.94 },
  },

  // Front row — vivid hero roses, lilies & lotuses right across the foreground
  {
    id: 'f-l1',
    layer: 'front',
    rootX: 46,
    d: 'M46 224 Q48 184 54 148',
    color: '#40916c',
    width: 3.8,
    delay: 0.24,
    swayDelay: 1.4,
    leaves: [
      { x: 48, y: 192, angle: -48, scale: 1.5, color: '#709e80', delay: 0.56 },
      { x: 51, y: 170, angle: 46, scale: 1.28, color: '#82b092', delay: 0.68 },
    ],
    bloom: { x: 54, y: 144, r: 28, kind: 'rose', petals: '#be185d', inner: '#f9a8d4', center: '#831843', delay: 0.94 },
  },
  {
    id: 'f-l2',
    layer: 'front',
    rootX: 98,
    d: 'M98 224 Q94 190 92 158',
    color: '#40916c',
    width: 3.6,
    delay: 0.34,
    swayDelay: 1.72,
    leaves: [{ x: 96, y: 196, angle: 48, scale: 1.4, color: '#74a384', delay: 0.66 }],
    bloom: { x: 92, y: 154, r: 26, kind: 'lotus', petals: '#fda4c5', inner: '#db2777', center: '#9d174d', delay: 1.02 },
  },
  {
    id: 'f-l3',
    layer: 'front',
    rootX: 144,
    d: 'M144 224 Q140 198 134 170',
    color: '#40916c',
    width: 3.4,
    delay: 0.44,
    swayDelay: 2.02,
    leaves: [{ x: 141, y: 202, angle: -46, scale: 1.32, color: '#73a183', delay: 0.74 }],
    bloom: { x: 134, y: 166, r: 25, kind: 'lily', petals: '#ffffff', inner: '#fff2f7', center: '#ec4899', delay: 1.1 },
  },
  {
    id: 'f-center',
    layer: 'front',
    rootX: 198,
    d: 'M198 224 Q196 188 198 152',
    color: '#40916c',
    width: 3.8,
    delay: 0.38,
    swayDelay: 2.18,
    leaves: [
      { x: 197, y: 194, angle: -50, scale: 1.4, color: '#72a082', delay: 0.7 },
      { x: 198, y: 186, angle: 50, scale: 1.36, color: '#86b496', delay: 0.78 },
    ],
    bloom: { x: 198, y: 148, r: 29, kind: 'rose', petals: '#db2777', inner: '#fbcfe8', center: '#831843', delay: 1.06 },
  },
  {
    id: 'f-r3',
    layer: 'front',
    rootX: 256,
    d: 'M256 224 Q260 198 266 170',
    color: '#40916c',
    width: 3.4,
    delay: 0.46,
    swayDelay: 1.94,
    leaves: [{ x: 259, y: 202, angle: 46, scale: 1.32, color: '#73a183', delay: 0.76 }],
    bloom: { x: 266, y: 166, r: 26, kind: 'lotus', petals: '#f9a8d4', inner: '#be185d', center: '#9d174d', delay: 1.12 },
  },
  {
    id: 'f-r2',
    layer: 'front',
    rootX: 314,
    d: 'M314 224 Q318 190 322 156',
    color: '#40916c',
    width: 3.6,
    delay: 0.36,
    swayDelay: 1.74,
    leaves: [{ x: 316, y: 196, angle: -48, scale: 1.42, color: '#74a384', delay: 0.68 }],
    bloom: { x: 322, y: 152, r: 27, kind: 'lily', petals: '#ffffff', inner: '#fff2f7', center: '#ec4899', delay: 1.04 },
  },
  {
    id: 'f-r1',
    layer: 'front',
    rootX: 368,
    d: 'M368 224 Q364 182 358 144',
    color: '#40916c',
    width: 3.8,
    delay: 0.26,
    swayDelay: 1.44,
    leaves: [
      { x: 365, y: 190, angle: 46, scale: 1.5, color: '#709e80', delay: 0.58 },
      { x: 362, y: 168, angle: -46, scale: 1.28, color: '#82b092', delay: 0.7 },
    ],
    bloom: { x: 358, y: 140, r: 28, kind: 'rose', petals: '#ec4899', inner: '#fbcfe8', center: '#9d174d', delay: 0.94 },
  },
  // Low edge buds tucking gaps near corners
  {
    id: 'f-bud-l',
    layer: 'front',
    rootX: 16,
    d: 'M16 224 Q20 202 14 180',
    color: '#40916c',
    width: 2.8,
    delay: 0.48,
    swayDelay: 2.3,
    leaves: [{ x: 16, y: 204, angle: 44, scale: 1.1, color: '#85b294', delay: 0.8 }],
    bloom: { x: 14, y: 176, r: 12.5, kind: 'bud', petals: '#ec4899', center: '#fce7f3', delay: 1.14 },
  },
  {
    id: 'f-bud-r',
    layer: 'front',
    rootX: 388,
    d: 'M388 224 Q384 202 390 180',
    color: '#40916c',
    width: 2.8,
    delay: 0.5,
    swayDelay: 2.35,
    leaves: [{ x: 388, y: 204, angle: -44, scale: 1.1, color: '#85b294', delay: 0.82 }],
    bloom: { x: 390, y: 176, r: 12.5, kind: 'bud', petals: '#f472a4', center: '#fff1f6', delay: 1.16 },
  },
];

const GRASS_BLADES = [
  { d: 'M4 224 Q1 186 12 150', delay: 0.14, w: 3 },
  { d: 'M20 224 Q30 188 22 154', delay: 0.2, w: 2.8 },
  { d: 'M36 224 Q28 190 40 156', delay: 0.26, w: 2.8 },
  { d: 'M56 224 Q46 186 60 148', delay: 0.28, w: 3 },
  { d: 'M78 224 Q68 190 82 156', delay: 0.32, w: 2.8 },
  { d: 'M102 224 Q112 188 106 148', delay: 0.26, w: 3 },
  { d: 'M122 224 Q114 192 126 160', delay: 0.36, w: 2.6 },
  { d: 'M140 224 Q134 192 146 162', delay: 0.4, w: 2.6 },
  { d: 'M162 224 Q170 194 156 160', delay: 0.44, w: 2.8 },
  { d: 'M180 224 Q174 190 186 156', delay: 0.34, w: 3 },
  { d: 'M194 224 Q202 192 190 162', delay: 0.38, w: 2.6 },
  { d: 'M214 224 Q222 192 210 158', delay: 0.36, w: 3 },
  { d: 'M232 224 Q224 194 238 162', delay: 0.42, w: 2.6 },
  { d: 'M252 224 Q244 194 258 160', delay: 0.46, w: 2.8 },
  { d: 'M272 224 Q280 190 268 156', delay: 0.3, w: 2.6 },
  { d: 'M294 224 Q284 188 296 146', delay: 0.24, w: 3 },
  { d: 'M316 224 Q326 192 310 156', delay: 0.32, w: 2.8 },
  { d: 'M336 224 Q346 188 332 152', delay: 0.28, w: 2.8 },
  { d: 'M354 224 Q364 186 348 148', delay: 0.28, w: 3 },
  { d: 'M372 224 Q362 190 374 154', delay: 0.22, w: 2.8 },
  { d: 'M384 224 Q376 188 386 152', delay: 0.2, w: 2.8 },
  { d: 'M397 224 Q400 182 388 146', delay: 0.16, w: 3 },
];

const FIVE_PETALS = [0, 72, 144, 216, 288];

function renderBloom(bloom: BloomSpec) {
  if (bloom.kind === 'rose') {
    return (
      <g transform={`translate(${bloom.x} ${bloom.y}) scale(${bloom.r / 15})`}>
        {renderRose(bloom.petals, bloom.inner ?? '#f472a4', '#ffe4ef', bloom.center)}
      </g>
    );
  }

  if (bloom.kind === 'lily') {
    return (
      <g transform={`translate(${bloom.x} ${bloom.y}) scale(${bloom.r / 15.5})`}>
        {renderLily(bloom.petals, bloom.inner ?? '#fff2f7', bloom.center, '#be185d')}
      </g>
    );
  }

  if (bloom.kind === 'lotus') {
    return (
      <g transform={`translate(${bloom.x} ${bloom.y}) scale(${bloom.r / 15})`}>
        {renderLotus(bloom.petals, bloom.inner ?? '#ec4899', '#fff5f8', bloom.center)}
      </g>
    );
  }

  if (bloom.kind === 'bud') {
    return (
      <g transform={`translate(${bloom.x} ${bloom.y})`}>
        <path
          d={`M0 ${bloom.r * 0.9} C${-bloom.r * 0.95} ${bloom.r * 0.2} ${-bloom.r * 0.85} ${-bloom.r * 0.9} 0 ${-bloom.r * 1.15} C${bloom.r * 0.85} ${-bloom.r * 0.9} ${bloom.r * 0.95} ${bloom.r * 0.2} 0 ${bloom.r * 0.9}Z`}
          fill={bloom.petals}
          stroke={bloom.stroke}
          strokeWidth={bloom.stroke ? 1.1 : 0}
        />
        <path
          d={`M0 ${bloom.r * 0.85} C${-bloom.r * 0.42} ${bloom.r * 0.35} ${-bloom.r * 0.4} ${-bloom.r * 0.45} 0 ${-bloom.r * 0.72} C${bloom.r * 0.4} ${-bloom.r * 0.45} ${bloom.r * 0.42} ${bloom.r * 0.35} 0 ${bloom.r * 0.85}Z`}
          fill={bloom.center}
          fillOpacity={0.5}
        />
      </g>
    );
  }

  return (
    <g transform={`translate(${bloom.x} ${bloom.y})`}>
      {FIVE_PETALS.map((deg) => (
        <ellipse
          key={deg}
          cx={0}
          cy={-bloom.r * 0.5}
          rx={bloom.r * 0.4}
          ry={bloom.r * 0.58}
          fill={bloom.petals}
          stroke={bloom.stroke}
          strokeWidth={bloom.stroke ? 1.05 : 0}
          transform={`rotate(${deg})`}
        />
      ))}
      <circle cx={0} cy={0} r={bloom.r * 0.22} fill={bloom.center} />
    </g>
  );
}

function renderStem(stem: StemSpec) {
  return (
    <g
      key={stem.id}
      className="flower-sway"
      style={
        {
          transformOrigin: `${stem.rootX}px 224px`,
          '--sway-delay': `${stem.swayDelay}s`,
        } as CSSProperties
      }
    >
      <path
        d={stem.d}
        pathLength={1}
        fill="none"
        stroke={stem.color}
        strokeWidth={stem.width}
        strokeLinecap="round"
        className="flower-stem"
        style={{ '--stem-delay': `${stem.delay}s` } as CSSProperties}
      />

      {stem.leaves.map((leaf, idx) => (
        <g
          key={idx}
          className="flower-leaf"
          style={
            {
              transformOrigin: `${leaf.x}px ${leaf.y}px`,
              '--leaf-delay': `${leaf.delay}s`,
            } as CSSProperties
          }
        >
          <path
            d="M0 0 C-8 -5 -9 -16 0 -24 C9 -16 8 -5 0 0Z"
            fill={leaf.color}
            transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.angle}) scale(${leaf.scale})`}
          />
        </g>
      ))}

      <g
        className="flower-bloom"
        style={
          {
            transformOrigin: `${stem.bloom.x}px ${stem.bloom.y}px`,
            '--bloom-delay': `${stem.bloom.delay}s`,
          } as CSSProperties
        }
      >
        {renderBloom(stem.bloom)}
      </g>
    </g>
  );
}

export default function GrowingFlowers({ active }: GrowingFlowersProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center transition-all duration-700 ease-out ${
        active
          ? 'flowers-active translate-y-0 opacity-100'
          : 'translate-y-8 opacity-0'
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-[linear-gradient(to_top,#1b4332_0%,rgba(45,106,79,0.8)_48%,rgba(27,67,50,0)_100%)]"
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 400 72"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 block h-[min(96px,13dvh)] w-full"
      >
        <path
          d="M0 34 Q70 10 150 28 T310 22 T400 30 L400 72 L0 72Z"
          fill="#1b4332"
        />
        <path
          d="M0 44 Q95 22 195 38 T400 36 L400 72 L0 72Z"
          fill="#2d6a4f"
        />
        <path
          d="M0 44 Q95 22 195 38 T400 36"
          fill="none"
          stroke="#52b788"
          strokeWidth="1.6"
          strokeOpacity="0.65"
        />
      </svg>
      <div className="relative h-[min(230px,29dvh)] w-full max-w-lg">
        <svg
          viewBox="0 0 400 220"
          preserveAspectRatio="xMidYMax slice"
          className="block h-full w-full overflow-visible"
        >
          {STEMS.filter((s) => s.layer === 'back').map(renderStem)}
          {STEMS.filter((s) => s.layer === 'mid').map(renderStem)}

          {GRASS_BLADES.map((blade, index) => (
            <path
              key={index}
              d={blade.d}
              pathLength={1}
              fill="none"
              stroke={index % 2 === 0 ? '#40916c' : '#52b788'}
              strokeWidth={blade.w}
              strokeLinecap="round"
              className="flower-stem"
              style={{ '--stem-delay': `${blade.delay}s` } as CSSProperties}
            />
          ))}

          {STEMS.filter((s) => s.layer === 'front').map(renderStem)}
        </svg>
      </div>
    </div>
  );
}
