import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { CelebrationAnimState } from './CelebrationCamera';
import { celebrationConfig } from './celebrationConfig';
import fireworksFrag from './shaders/fireworks.frag?raw';
import fireworksVert from './shaders/fireworks.vert?raw';

export interface EnvLightState {
  r: number;
  g: number;
  b: number;
  strength: number;
}

interface FireworksProps {
  animRef: React.RefObject<CelebrationAnimState>;
  envLightRef: React.RefObject<EnvLightState>;
  burstTrigger: number;
  aspect: number;
  isMobile: boolean;
}

type FireworkStyle =
  | 'chrysanthemum'
  | 'peony'
  | 'willow'
  | 'heart'
  | 'doubleBurst'
  | 'glitter';

interface FireworkParticle {
  alive: boolean;
  kind: 'rocket' | 'spark' | 'secondary' | 'trail';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  drag: number;
  gravity: number;
  r: number;
  g: number;
  b: number;
  targetY: number;
  paletteIdx: number;
  style: FireworkStyle;
  trailTimer: number;
  splitDone: boolean;
  glitter: boolean;
}

interface SalvoEvent {
  at: number;
  side: -1 | 1;
  tier: 'med' | 'large' | 'heart' | 'willow';
}

// Choreographed per-hold celebration: 0.4s quiet reveal -> vivid bursts -> launches end at 3.45s so all sparks fade before 6.0s
const SALVO_SCHEDULE: SalvoEvent[] = [
  { at: 0.4, side: -1, tier: 'med' },
  { at: 0.5, side: 1, tier: 'med' },
  { at: 1.35, side: -1, tier: 'large' },
  { at: 1.55, side: 1, tier: 'heart' },
  { at: 2.55, side: 1, tier: 'large' },
  { at: 2.75, side: -1, tier: 'willow' },
  { at: 3.35, side: -1, tier: 'med' },
  { at: 3.45, side: 1, tier: 'med' },
];

const MAX_PARTICLES = 4200;

function hexToRgb01(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/**
 * Reveal-synchronized 3D fireworks engine (1 draw call): stays silent during the sphere and
 * morphs, then launches large vibrant bursts from both sides strictly inside PORTRAIT_HOLD.
 */
export default function Fireworks({
  animRef,
  envLightRef,
  burstTrigger,
  aspect,
  isMobile,
}: FireworksProps) {
  const { gl } = useThree();
  const poolRef = useRef<FireworkParticle[]>([]);
  const lastCycleKeyRef = useRef(-1);
  const firedRef = useRef<boolean[]>([]);
  const lastTriggerRef = useRef(burstTrigger);
  const activeRocketsRef = useRef(0);
  const colorCursorRef = useRef(0);

  const palettes = useMemo(
    () => celebrationConfig.fireworks.palettes.map((list) => list.map(hexToRgb01)),
    [],
  );

  const maxBursts = isMobile
    ? celebrationConfig.fireworks.maxMobileBursts
    : celebrationConfig.fireworks.maxDesktopBursts;

  const { geometry, material } = useMemo(() => {
    const positions = new Float32Array(MAX_PARTICLES * 3);
    const colors = new Float32Array(MAX_PARTICLES * 3);
    const sizes = new Float32Array(MAX_PARTICLES);
    const alphas = new Float32Array(MAX_PARTICLES);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: fireworksVert,
      fragmentShader: fireworksFrag,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uPixelRatio: { value: gl.getPixelRatio() },
        uProtectEnabled: { value: celebrationConfig.fireworks.protectFaceRegion ? 1.0 : 0.0 },
        uProtectCenter: { value: new THREE.Vector2(0, 0.42) },
        uProtectRadius: { value: new THREE.Vector2(0.78, 0.85) },
      },
    });

    const pool: FireworkParticle[] = [];
    for (let i = 0; i < MAX_PARTICLES; i++) {
      pool.push({
        alive: false,
        kind: 'spark',
        x: 0,
        y: -25,
        z: -2.4,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 1,
        size: 1,
        drag: 0.96,
        gravity: 0.65,
        r: 1,
        g: 1,
        b: 1,
        targetY: 0,
        paletteIdx: 0,
        style: 'peony',
        trailTimer: 0,
        splitDone: true,
        glitter: false,
      });
    }
    poolRef.current = pool;
    return { geometry: geo, material: mat };
  }, [gl]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  const alloc = (): FireworkParticle | null => {
    const pool = poolRef.current;
    for (let i = 0; i < pool.length; i++) {
      if (!pool[i].alive) return pool[i];
    }
    return null;
  };

  const pushEnvPulse = (r: number, g: number, b: number, intensity = 0.65) => {
    if (!celebrationConfig.fireworks.enableEnvironmentalLighting) return;
    const env = envLightRef.current;
    if (!env) return;
    env.r = env.r * 0.35 + r * 0.65;
    env.g = env.g * 0.35 + g * 0.65;
    env.b = env.b * 0.35 + b * 0.65;
    env.strength = Math.min(0.82, Math.max(env.strength, intensity));
  };

  const spawnBurst = (
    bx: number,
    by: number,
    bz: number,
    paletteIdx: number,
    style: FireworkStyle,
    isLarge: boolean,
  ) => {
    const pal = palettes[paletteIdx % palettes.length];
    const [pr, pg, pb] = pal[0];
    pushEnvPulse(pr, pg, pb, isLarge ? 0.72 : 0.55);

    const isNarrow = aspect < 0.75;
    // Larger celebratory burst radii (~25-55% of viewport width)
    const sizeScale = isLarge ? 1.38 : 1.04;
    const baseSpeed = (isNarrow ? 1.45 : 2.05) * sizeScale;

    if (style === 'heart') {
      const n = 96;
      const heartPal = [
        hexToRgb01('#FF3EA5'),
        hexToRgb01('#FF304F'),
        hexToRgb01('#FF77B7'),
        hexToRgb01('#C084FC'),
      ];
      const [hr, hg, hb] = heartPal[Math.floor(Math.random() * heartPal.length)];
      pushEnvPulse(hr, hg, hb, 0.78);
      for (let i = 0; i < n; i++) {
        const p = alloc();
        if (!p) break;
        const t = (Math.PI * 2 * i) / n;
        const hx = (16 * Math.sin(t) ** 3) / 16;
        const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 15;
        p.alive = true;
        p.kind = 'spark';
        p.x = bx;
        p.y = by;
        p.z = bz;
        const spd = baseSpeed * 0.96;
        p.vx = hx * spd;
        p.vy = hy * spd;
        p.vz = (Math.random() - 0.5) * 0.1;
        p.age = 0;
        p.life = 1.4 + Math.random() * 0.25;
        p.size = 3.8 + Math.random() * 1.4;
        p.drag = 0.955;
        p.gravity = 0.22;
        p.r = hr;
        p.g = hg;
        p.b = hb;
        p.splitDone = true;
        p.glitter = i % 3 === 0;
        p.trailTimer = 0.03;
      }
      return;
    }

    if (style === 'willow') {
      const rays = 26;
      const tiers = [0.42, 0.65, 0.88, 1.1];
      const gold = hexToRgb01('#FFD447');
      const champ = hexToRgb01('#FFE9AC');
      for (let r = 0; r < rays; r++) {
        const theta = (Math.PI * 2 * r) / rays + (Math.random() - 0.5) * 0.12;
        const elev = (Math.random() - 0.35) * 0.45;
        const dx = Math.cos(theta) * Math.cos(elev);
        const dy = Math.sin(theta) * Math.cos(elev);
        const dz = Math.sin(elev) * 0.4;
        for (let k = 0; k < tiers.length; k++) {
          const p = alloc();
          if (!p) break;
          const spd = baseSpeed * tiers[k];
          const c = k >= 2 ? champ : gold;
          p.alive = true;
          p.kind = 'spark';
          p.x = bx;
          p.y = by;
          p.z = bz;
          p.vx = dx * spd;
          p.vy = dy * spd + 0.12;
          p.vz = dz * spd;
          p.age = 0;
          p.life = 1.3 + k * 0.06 + Math.random() * 0.12;
          p.size = 2.8 + (k / tiers.length) * 1.8;
          p.drag = 0.962;
          p.gravity = 0.68;
          p.r = c[0];
          p.g = c[1];
          p.b = c[2];
          p.splitDone = true;
          p.glitter = true;
          p.trailTimer = 0.025;
        }
      }
      return;
    }

    // Crisp multi-ray radial starbursts (chrysanthemum, doubleBurst, peony, glitter)
    const rays = isLarge ? 30 : 22;
    const rings = style === 'doubleBurst' ? [0.46, 0.54, 0.88, 1.08] : [0.36, 0.6, 0.84, 1.04];
    for (let r = 0; r < rays; r++) {
      const baseAngle = (Math.PI * 2 * r) / rays + (Math.random() - 0.5) * 0.09;
      const tilt = (Math.random() - 0.5) * 0.52;
      const dx = Math.cos(baseAngle) * Math.cos(tilt);
      const dy = Math.sin(baseAngle) * Math.cos(tilt);
      const dz = Math.sin(tilt) * 0.36;
      const outerCol = pal[r % pal.length];
      const innerCol = pal[(r + 1) % pal.length];
      for (let k = 0; k < rings.length; k++) {
        const p = alloc();
        if (!p) break;
        const isInner = k < 2;
        const spd = baseSpeed * rings[k] * (0.94 + Math.random() * 0.12);
        const [cr, cg, cb] = style === 'doubleBurst' && isInner ? innerCol : outerCol;
        p.alive = true;
        p.kind = 'spark';
        p.x = bx;
        p.y = by;
        p.z = bz;
        p.vx = dx * spd;
        p.vy = dy * spd;
        p.vz = dz * spd;
        p.age = 0;
        p.life = (isLarge ? 1.32 : 1.15) + Math.random() * 0.2;
        p.size = (isLarge ? 3.2 : 2.8) + (k / rings.length) * 1.9;
        p.drag = style === 'chrysanthemum' ? 0.96 : 0.955;
        p.gravity = style === 'glitter' ? 0.38 : 0.48;
        p.r = cr;
        p.g = cg;
        p.b = cb;
        p.splitDone =
          !celebrationConfig.fireworks.enableSecondaryBursts ||
          k !== rings.length - 1 ||
          r % 3 !== 0;
        p.glitter = style === 'glitter' || (style === 'chrysanthemum' && k >= 2);
        p.trailTimer = 0.032;
      }
    }
  };

  const spawnRocket = (side: -1 | 1, tier: SalvoEvent['tier']) => {
    if (activeRocketsRef.current >= maxBursts) return;
    const p = alloc();
    if (!p) return;

    const isNarrow = aspect < 0.75;
    const x = isNarrow
      ? side * (0.95 + Math.random() * 0.42)
      : side * (1.95 + Math.random() * Math.min(2.2, aspect * 0.9));
    const targetY = isNarrow
      ? 1.15 + Math.random() * 0.77
      : 0.45 + Math.random() * 1.2;
    const z = -2.2 - Math.random() * 1.3;

    const paletteIdx = colorCursorRef.current++ % palettes.length;
    const [r, g, b] = palettes[paletteIdx][0];

    let style: FireworkStyle = 'chrysanthemum';
    if (tier === 'heart') {
      style = celebrationConfig.fireworks.enableHeartFireworks ? 'heart' : 'chrysanthemum';
    } else if (tier === 'willow') {
      style = celebrationConfig.fireworks.enableGoldenWillow ? 'willow' : 'glitter';
    } else if (tier === 'large') {
      style = celebrationConfig.fireworks.enableDoubleExplosion && Math.random() < 0.55
        ? 'doubleBurst'
        : 'chrysanthemum';
    } else {
      style = Math.random() < 0.5 ? 'peony' : 'glitter';
    }

    p.alive = true;
    p.kind = 'rocket';
    p.x = x;
    p.y = -2.1;
    p.z = z;
    p.vx = side * (-0.05 - Math.random() * 0.08);
    p.vy = 5.4 + Math.random() * 0.9;
    p.vz = 0;
    p.age = 0;
    p.life = 1.4;
    p.size = 3.2;
    p.drag = 1;
    p.gravity = 0.85;
    p.r = r;
    p.g = g;
    p.b = b;
    p.targetY = targetY;
    p.paletteIdx = paletteIdx;
    p.style = style;
    p.trailTimer = 0;
    p.splitDone = true;
    p.glitter = false;
    activeRocketsRef.current++;
  };

  useFrame((_, rawDelta) => {
    if (!celebrationConfig.fireworks.enabled) return;
    const state = animRef.current;
    if (!state) return;

    const dt = Math.min(0.05, rawDelta);
    const pool = poolRef.current;
    const cfg = celebrationConfig.fireworks;

    const env = envLightRef.current;
    if (env) {
      env.strength *= Math.max(0, 1 - dt * 1.35);
    }

    // Reset salvo checklist strictly once per completed portrait hold cycle
    if (state.holdCycleKey !== lastCycleKeyRef.current) {
      lastCycleKeyRef.current = state.holdCycleKey;
      firedRef.current = SALVO_SCHEDULE.map(() => false);
      // Clear any leftover unexploded rockets when leaving hold/sphere so none pop during sphere!
      for (let i = 0; i < pool.length; i++) {
        if (pool[i].alive && pool[i].kind === 'rocket') pool[i].alive = false;
      }
    }

    // Allow manual sky-tap / replay bursts only during portrait hold
    if (burstTrigger !== lastTriggerRef.current) {
      lastTriggerRef.current = burstTrigger;
      if (state.phase === 'PORTRAIT_HOLD') {
        spawnRocket(-1, 'large');
        spawnRocket(1, 'heart');
      }
    }

    // Strict synchronization: launch fireworks ONLY inside PORTRAIT_HOLD window
    if (state.fireworksActive && state.phase === 'PORTRAIT_HOLD') {
      const fired = firedRef.current;
      for (let i = 0; i < SALVO_SCHEDULE.length; i++) {
        const ev = SALVO_SCHEDULE[i];
        if (!fired[i] && state.holdElapsed >= ev.at) {
          fired[i] = true;
          spawnRocket(ev.side, ev.tier);
        }
      }
    }

    // Clear all particles cleanly if entering pure sphere (prevents stray sparks on sphere)
    const isSphereOnly =
      state.phase === 'INITIAL_CLOUD' ||
      state.phase === 'CLOUD_TO_SPHERE' ||
      state.phase === 'SPHERE_HOLD' ||
      state.phase === 'SPHERE_TO_PORTRAIT';

    const posArr = (geometry.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
    const colArr = (geometry.getAttribute('aColor') as THREE.BufferAttribute).array as Float32Array;
    const sizeArr = (geometry.getAttribute('aSize') as THREE.BufferAttribute).array as Float32Array;
    const alphaArr = (geometry.getAttribute('aAlpha') as THREE.BufferAttribute).array as Float32Array;

    let rocketsNow = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = pool[i];
      const i3 = i * 3;
      if (isSphereOnly && p.alive) {
        p.alive = false;
      }
      if (!p.alive) {
        alphaArr[i] = 0;
        posArr[i3 + 1] = -25;
        continue;
      }

      p.age += dt;
      if (p.age >= p.life) {
        p.alive = false;
        alphaArr[i] = 0;
        continue;
      }

      if (p.kind === 'rocket') {
        rocketsNow++;
        p.vy -= p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (cfg.enableRocketTrails) {
          p.trailTimer -= dt;
          if (p.trailTimer <= 0) {
            p.trailTimer = 0.02;
            const tr = alloc();
            if (tr) {
              tr.alive = true;
              tr.kind = 'trail';
              tr.x = p.x + (Math.random() - 0.5) * 0.03;
              tr.y = p.y - 0.05;
              tr.z = p.z;
              tr.vx = (Math.random() - 0.5) * 0.08;
              tr.vy = -0.25;
              tr.vz = 0;
              tr.age = 0;
              tr.life = 0.34;
              tr.size = 1.9;
              tr.drag = 0.94;
              tr.gravity = 0.32;
              tr.r = 1;
              tr.g = 0.92;
              tr.b = 0.78;
              tr.splitDone = true;
              tr.glitter = false;
            }
          }
        }
        if (p.y >= p.targetY || p.vy <= 0.35) {
          p.alive = false;
          const isLarge = p.style === 'chrysanthemum' || p.style === 'doubleBurst';
          spawnBurst(p.x, p.y, p.z, p.paletteIdx, p.style, isLarge);
          alphaArr[i] = 0;
          continue;
        }
        alphaArr[i] = 0.98;
      } else {
        p.vx *= p.drag;
        p.vy *= p.drag;
        p.vz *= p.drag;
        p.vy -= p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;

        if (p.kind === 'spark' && p.glitter && cfg.enableRocketTrails) {
          p.trailTimer -= dt;
          if (p.trailTimer <= 0) {
            p.trailTimer = 0.06 + Math.random() * 0.05;
            const tr = alloc();
            if (tr) {
              tr.alive = true;
              tr.kind = 'trail';
              tr.x = p.x;
              tr.y = p.y;
              tr.z = p.z;
              tr.vx = 0;
              tr.vy = -0.05;
              tr.vz = 0;
              tr.age = 0;
              tr.life = 0.28;
              tr.size = 1.5;
              tr.drag = 0.92;
              tr.gravity = 0.25;
              tr.r = p.r;
              tr.g = p.g;
              tr.b = p.b;
              tr.splitDone = true;
              tr.glitter = false;
            }
          }
        }

        const lifeT = p.age / p.life;
        const flicker = p.glitter && lifeT > 0.45 ? 0.65 + 0.35 * Math.sin(p.age * 36 + i) : 1.0;
        alphaArr[i] = Math.max(
          0,
          Math.pow(1 - lifeT, 1.28) * flicker * (p.kind === 'trail' ? 0.55 : 1.0),
        );

        if (!p.splitDone && lifeT > 0.48) {
          p.splitDone = true;
          for (let s = 0; s < 5; s++) {
            const sp = alloc();
            if (!sp) break;
            const ang = Math.random() * Math.PI * 2;
            const spd = 0.28 + Math.random() * 0.34;
            sp.alive = true;
            sp.kind = 'secondary';
            sp.x = p.x;
            sp.y = p.y;
            sp.z = p.z;
            sp.vx = p.vx * 0.2 + Math.cos(ang) * spd;
            sp.vy = p.vy * 0.2 + Math.sin(ang) * spd;
            sp.vz = 0;
            sp.age = 0;
            sp.life = 0.42 + Math.random() * 0.2;
            sp.size = 1.6;
            sp.drag = 0.95;
            sp.gravity = 0.42;
            sp.r = 1;
            sp.g = 0.96;
            sp.b = 0.88;
            sp.splitDone = true;
            sp.glitter = true;
          }
        }
      }

      posArr[i3] = p.x;
      posArr[i3 + 1] = p.y;
      posArr[i3 + 2] = p.z;
      colArr[i3] = p.r;
      colArr[i3 + 1] = p.g;
      colArr[i3 + 2] = p.b;
      sizeArr[i] = p.size;
    }

    activeRocketsRef.current = rocketsNow;
    (geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (geometry.getAttribute('aColor') as THREE.BufferAttribute).needsUpdate = true;
    (geometry.getAttribute('aSize') as THREE.BufferAttribute).needsUpdate = true;
    (geometry.getAttribute('aAlpha') as THREE.BufferAttribute).needsUpdate = true;
    material.uniforms.uPixelRatio.value = gl.getPixelRatio();
    material.uniforms.uProtectEnabled.value =
      cfg.protectFaceRegion && state.phase === 'PORTRAIT_HOLD' ? 1.0 : 0.0;
  });

  if (!celebrationConfig.fireworks.enabled) return null;

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={1} />;
}
