import { animationConfig, type PortraitSourceConfig } from '../celebrationConfig';
import { calculateLuminance } from './calculateLuminance';
import { detectImageEdges } from './detectImageEdges';
import { extractImagePixels } from './extractImagePixels';
import { createSeededRng, generateDroneFlightPath } from './generateFlightPaths';
import { loadPortrait } from './loadPortrait';

export interface ParticleCloudData {
  count: number;
  aspect: number;
  startPositions: Float32Array;
  targetPositions: Float32Array;
  curveOffsets: Float32Array;
  colors: Float32Array;
  brightness: Float32Array;
  sizes: Float32Array;
  /** 0 = core portrait, 0.5 = subtle dispersed boundary, 1 = detached aura stardust */
  roles: Float32Array;
  delays: Float32Array;
  shimmerPhases: Float32Array;
  randoms: Float32Array;
}

function hexToRgb01(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smooth01(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / Math.max(1e-5, b - a)));
  return t * t * (3 - 2 * t);
}

function hash2(ix: number, iy: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return (((n ^ (n >>> 16)) >>> 0) / 4294967296) * 2 - 1;
}

function fbm2D(x: number, y: number, seed: number): number {
  const sample = (sx: number, sy: number) => {
    const ix = Math.floor(sx);
    const iy = Math.floor(sy);
    const fx = sx - ix;
    const fy = sy - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy, seed);
    const b = hash2(ix + 1, iy, seed);
    const c = hash2(ix, iy + 1, seed);
    const d = hash2(ix + 1, iy + 1, seed);
    return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
  };
  return sample(x, y) * 0.65 + sample(x * 2.13 + 7.1, y * 2.13 - 3.7) * 0.35;
}

function computeBoundaryDistance(
  foreground: Uint8Array,
  width: number,
  height: number,
  cropX: number,
  cropY: number,
  cropW: number,
  cropH: number,
): Float32Array {
  const size = cropW * cropH;
  const dist = new Float32Array(size);
  const INF = 1e4;

  for (let cy = 0; cy < cropH; cy++) {
    const y = cropY + cy;
    for (let cx = 0; cx < cropW; cx++) {
      const x = cropX + cx;
      const fg = foreground[y * width + x];
      const touchesHardBorder = x <= 1 || x >= width - 2 || y >= height - 2;
      dist[cy * cropW + cx] = !fg || touchesHardBorder ? 0 : INF;
    }
  }
  for (let cy = 0; cy < cropH; cy++) {
    for (let cx = 0; cx < cropW; cx++) {
      const k = cy * cropW + cx;
      let d = dist[k];
      if (cx > 0) d = Math.min(d, dist[k - 1] + 1);
      if (cy > 0) d = Math.min(d, dist[k - cropW] + 1);
      dist[k] = d;
    }
  }
  for (let cy = cropH - 1; cy >= 0; cy--) {
    for (let cx = cropW - 1; cx >= 0; cx--) {
      const k = cy * cropW + cx;
      let d = dist[k];
      if (cx < cropW - 1) d = Math.min(d, dist[k + 1] + 1);
      if (cy < cropH - 1) d = Math.min(d, dist[k + cropW] + 1);
      dist[k] = d;
    }
  }
  return dist;
}

/**
 * Generates a balanced full upper-body portrait particle cloud preserving 90–95% of subject detail
 * (hair, face, neck, shoulders & clothing) with gentle dissolution strictly over the final ~10–12%
 * bottom edge and outer contour: 94% core / 4% boundary / 2% atmospheric aura.
 */
export function generatePortraitParticles(
  img: HTMLImageElement,
  particleCount: number,
  options?: Partial<PortraitSourceConfig>,
  seed = 20270101,
): ParticleCloudData {
  const pCfg = animationConfig.particles;
  const brightnessVal = options?.brightness ?? 1.0;
  const contrastVal = options?.contrast ?? 1.14;
  const gammaVal = options?.gamma ?? 0.96;
  const edgeBoost = options?.edgeEnhancement ?? pCfg.edgeEnhancement;
  const faceRegion = options?.faceRegion ?? {
    centerX: 0.52,
    centerY: 0.36,
    radiusX: 0.19,
    radiusY: 0.17,
  };
  const faceMul = options?.faceBrightness ?? 1.02;
  const hairMul = options?.hairBrightness ?? 1.32;
  const neckMul = options?.neckBrightness ?? 1.08;
  const shoulderMul = options?.shoulderBrightness ?? 0.96;
  const clothMul = options?.clothingBrightness ?? 0.88;

  const extracted = extractImagePixels(img, 540, pCfg.backgroundThreshold);
  const { width, height, rgba, foreground, cropX, cropY, cropW, cropH } = extracted;

  const { raw, adjusted } = calculateLuminance(
    rgba,
    width,
    height,
    brightnessVal,
    contrastVal,
    gammaVal,
  );
  const edges = detectImageEdges(raw, foreground, width, height);
  const edgeDist = pCfg.enableEdgeDispersion
    ? computeBoundaryDistance(foreground, width, height, cropX, cropY, cropW, cropH)
    : null;

  const cropPixels = cropW * cropH;
  const cdfCore = new Float64Array(cropPixels);
  const cdfBoundary = new Float64Array(cropPixels);
  const pixelFaceMask = new Float32Array(cropPixels);
  const pixelLumOut = new Float32Array(cropPixels);
  let totalCore = 0;
  let totalBoundary = 0;

  // Per-photo organic edge dissolve settings (defaults keep Portrait 1 crisp with 10-12% bottom fade)
  const bottomStart = options?.bottomFadeStart ?? pCfg.bottomFadeStart;
  const bottomEnd = options?.bottomFadeEnd ?? pCfg.bottomFadeEnd;
  const noiseAmp = options?.boundaryNoise ?? pCfg.boundaryNoise;
  const sideFeatherRatio = options?.sideFeatherRatio ?? 0.032;
  const topFeatherRatio = options?.topFeatherRatio ?? 0;
  const hasFullEdgeFeather = options?.sideFeatherRatio !== undefined || topFeatherRatio > 0;
  const sideFeatherPx = Math.max(6, Math.round(cropW * sideFeatherRatio));
  const dispersionReach = options?.dispersionReach ?? 0.065;

  for (let cy = 0; cy < cropH; cy++) {
    const y = cropY + cy;
    const rawY = y / Math.max(1, height);
    const normY = cy / Math.max(1, cropH - 1);

    for (let cx = 0; cx < cropW; cx++) {
      const x = cropX + cx;
      const rawX = x / Math.max(1, width);
      const idx = y * width + x;
      const k = cy * cropW + cx;

      // Soft feathered elliptical face mask mapped cleanly from original photo coordinates
      const fx = (rawX - faceRegion.centerX) / Math.max(0.05, faceRegion.radiusX);
      const fy = (rawY - faceRegion.centerY) / Math.max(0.05, faceRegion.radiusY);
      const fDist = Math.hypot(fx, fy);
      const faceMask = pCfg.enableFaceEnhancement ? 1 - smooth01(0.55, 1.38, fDist) : 0;
      pixelFaceMask[k] = faceMask;

      // Distinguish neck, shoulders, lower clothing, and dark hair without erasing any region
      const faceBottom = faceRegion.centerY + faceRegion.radiusY * 0.9;
      const neckMask =
        smooth01(faceBottom - 0.04, faceBottom + 0.05, rawY) *
        (1 - smooth01(faceBottom + 0.14, faceBottom + 0.24, rawY)) *
        (1 - faceMask) *
        (1 - smooth01(0.14, 0.28, Math.abs(rawX - faceRegion.centerX)));
      const clothMask = smooth01(faceBottom + 0.14, faceBottom + 0.28, rawY) * (1 - faceMask);
      const shoulderMask =
        smooth01(faceBottom + 0.02, faceBottom + 0.16, rawY) *
        (1 - clothMask) *
        (1 - neckMask) *
        (1 - faceMask);
      const hairMask = Math.max(0, 1 - faceMask - neckMask - shoulderMask - clothMask);

      // Gentle bottom dissolution (deeper per-photo when configured for full-bleed portraits)
      const nVal = fbm2D(cx * 0.042, cy * 0.042, seed);
      const noisyY = normY + nVal * noiseAmp;
      const bottomFade = pCfg.enableEdgeDispersion
        ? 1 - (1 - faceMask) * smooth01(bottomStart, bottomEnd, noisyY)
        : 1;

      // Top & side organic softening: full-height frame feather when configured, narrow lower strip otherwise
      let sideFade = 1;
      let topFade = 1;
      if (pCfg.enableEdgeDispersion && edgeDist) {
        if (hasFullEdgeFeather) {
          const normX = cx / Math.max(1, cropW - 1);
          const distSide = Math.min(normX, 1 - normX);
          const rawSide = smooth01(0.0, sideFeatherRatio, distSide + nVal * noiseAmp * 0.85);
          sideFade = lerp(rawSide, 1, faceMask);
          if (topFeatherRatio > 0) {
            const rawTop = smooth01(0.0, topFeatherRatio, normY + nVal * noiseAmp * 0.8);
            topFade = lerp(rawTop, 1, faceMask);
          }
        } else {
          const dEdge = edgeDist[k];
          const nearHardSide = x <= cropX + sideFeatherPx || x >= cropX + cropW - sideFeatherPx;
          if (nearHardSide && rawY > faceBottom) {
            sideFade = smooth01(0.5, sideFeatherPx, dEdge + nVal * 3.5);
          }
          sideFade = lerp(sideFade, 1, faceMask);
        }
      }
      const edgeFade = Math.max(0, Math.min(1, bottomFade * sideFade * topFade));

      // Separate brightness shaping from sampling — NO compounding reduction!
      const baseLum = adjusted[idx];

      // Smooth shadow recovery lifts dark hair & dark shirt silhouette without blowing out bright arcs
      const shadowLift = pCfg.enableShadowRecovery ? Math.max(0, 0.38 - baseLum) * 0.52 : 0;
      const shadowRecovered = baseLum + shadowLift;

      // Gentle highlight compression stops forehead/cheeks & sunlit hair edge turning solid white
      const compressed = pCfg.enableHighlightCompression
        ? shadowRecovered / (1 + Math.max(0, shadowRecovered - 0.5) * 0.65)
        : shadowRecovered;

      const regionMul =
        faceMask * faceMul +
        hairMask * hairMul +
        neckMask * neckMul +
        shoulderMask * shoulderMul +
        clothMask * clothMul;

      let finalLum = Math.max(0.11, Math.min(1.0, compressed * regionMul));
      // Keep dark hair curls and dark shirt fabric clearly legible against the midnight sky
      if (foreground[idx]) {
        if (hairMask > 0.35) finalLum = Math.max(0.17, finalLum);
        else if (clothMask > 0.45) finalLum = Math.max(0.14, finalLum);
      }
      pixelLumOut[k] = finalLum;

      let wCore = 0;
      let wBound = 0;
      if (foreground[idx] && edgeFade > 0.02) {
        const edge = edges[idx];
        // Balanced sampling preserves full hairstyle, face, neck, shoulders & dark clothing evenly!
        const toneW = Math.max(0.24, Math.pow(Math.max(0, baseLum), 0.68));
        const edgeW = edge * edgeBoost * 0.7;
        const hairBoost = hairMask > 0.35 ? 1.2 : 1.0;
        const faceBoost = faceMask > 0.35 ? 1.12 : 1.0;
        const regionDensity = Math.max(hairBoost, faceBoost) * (clothMask > 0.5 ? 0.98 : 1.0);

        // Placement probability scales cleanly by edgeFade ONLY at the final 10-12% boundary
        wCore = (toneW + edgeW) * regionDensity * edgeFade;

        // Subtle boundary/bottom/edge pool where the portrait dissolves softly into stardust
        const dEdge = edgeDist ? edgeDist[k] : 99;
        const nearOuter = dEdge < 11 ? 1 - dEdge / 11 : 0;
        const nearBottom = smooth01(bottomStart - 0.04, bottomEnd, normY);
        const dispZone = Math.max(
          nearOuter * 0.65,
          nearBottom,
          hasFullEdgeFeather ? (1 - edgeFade) * 1.15 : 0,
        ) * (1 - faceMask);
        if (dispZone > 0.08) {
          wBound = (toneW + edgeW) * dispZone;
        }
      }

      totalCore += wCore;
      totalBoundary += wBound;
      cdfCore[k] = totalCore;
      cdfBoundary[k] = totalBoundary;
    }
  }

  const rng = createSeededRng(seed);
  const aspect = cropW / Math.max(1, cropH);
  const cShadow = hexToRgb01('#EADDF7');
  const cMid = hexToRgb01('#FFE9E4');
  const cBright = hexToRgb01('#FFF8EE');
  const cAccent = hexToRgb01('#F5D7E7');

  const invH = 1 / Math.max(1, cropH);
  const coreTotalSafe = Math.max(1e-6, totalCore);
  const boundTotalSafe = Math.max(1e-6, totalBoundary);

  const auraCount = pCfg.enableEdgeDispersion
    ? Math.floor(particleCount * (options?.auraRatio ?? pCfg.atmosphericParticleRatio))
    : 0;
  const boundaryCount = pCfg.enableEdgeDispersion
    ? Math.floor(particleCount * (options?.boundaryRatio ?? pCfg.boundaryParticleRatio))
    : 0;
  const coreCount = particleCount - auraCount - boundaryCount;

  const sampleCdf = (cdf: Float64Array, total: number) => {
    const u = rng() * total;
    let lo = 0;
    let hi = cropPixels - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cdf[mid] < u) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };

  interface TempPt {
    tx: number;
    ty: number;
    tz: number;
    cr: number;
    cg: number;
    cb: number;
    pLum: number;
    edge: number;
    size: number;
    role: number;
  }

  const temp: TempPt[] = new Array(particleCount);
  let outIdx = 0;

  const pushColor = (pLum: number, isFace: boolean) => {
    let cr: number;
    let cg: number;
    let cb: number;
    if (pLum < 0.45) {
      const k = pLum / 0.45;
      cr = lerp(cShadow[0], cMid[0], k);
      cg = lerp(cShadow[1], cMid[1], k);
      cb = lerp(cShadow[2], cMid[2], k);
    } else {
      const k = (pLum - 0.45) / 0.55;
      cr = lerp(cMid[0], cBright[0], k);
      cg = lerp(cMid[1], cBright[1], k);
      cb = lerp(cMid[2], cBright[2], k);
    }
    if (!isFace && pLum > 0.72 && rng() < 0.14) {
      cr = lerp(cr, cAccent[0], 0.35);
      cg = lerp(cg, cAccent[1], 0.35);
      cb = lerp(cb, cAccent[2], 0.35);
    }
    return [cr, cg, cb] as const;
  };

  // 94% Core portrait particles (full hairstyle, face, neck, shoulders & clothing)
  for (let i = 0; i < coreCount; i++) {
    const lo = sampleCdf(cdfCore, coreTotalSafe);
    const cy = Math.floor(lo / cropW);
    const cx = lo - cy * cropW;
    const x = cropX + cx;
    const y = cropY + cy;
    const idx = y * width + x;

    const faceMask = pixelFaceMask[lo];
    const jitterAmp = lerp(0.85, 0.5, faceMask);
    const jx = (rng() - 0.5) * jitterAmp;
    const jy = (rng() - 0.5) * jitterAmp;

    const tx = (cx + 0.5 + jx) * invH - aspect * 0.5;
    const ty = 0.5 - (cy + 0.5 + jy) * invH;
    const pLum = pixelLumOut[lo];
    const tz = pCfg.enableDepthVariation
      ? (pLum - 0.45) * 0.055 + (rng() - 0.5) * lerp(0.04, 0.018, faceMask)
      : 0;

    const [cr, cg, cb] = pushColor(pLum, faceMask > 0.4);

    temp[outIdx++] = {
      tx,
      ty,
      tz,
      cr,
      cg,
      cb,
      pLum,
      edge: edges[idx],
      size: pCfg.particleSize * (0.68 + pLum * 0.54 + (rng() - 0.5) * 0.14),
      role: 0.0,
    };
  }

  // 4% Subtle boundary & bottom-edge dispersion particles (softens only outer/bottom edge)
  for (let i = 0; i < boundaryCount; i++) {
    const lo = sampleCdf(cdfBoundary, boundTotalSafe);
    const cy = Math.floor(lo / cropW);
    const cx = lo - cy * cropW;
    const normY = cy / Math.max(1, cropH - 1);

    let tx = (cx + 0.5) * invH - aspect * 0.5;
    let ty = 0.5 - (cy + 0.5) * invH;

    const outLen = Math.max(0.05, Math.hypot(tx, ty + 0.05));
    const pushOut = 0.012 + Math.pow(rng(), hasFullEdgeFeather ? 1.35 : 1.6) * dispersionReach;
    tx += (tx / outLen) * pushOut + (rng() - 0.5) * (hasFullEdgeFeather ? 0.04 : 0.025);
    ty += ((ty + 0.05) / outLen) * pushOut * (hasFullEdgeFeather ? 0.65 : 0.45) - (normY > 0.8 ? rng() * 0.065 : 0);
    const tz = pCfg.enableDepthVariation ? (rng() * 2 - 1) * (hasFullEdgeFeather ? 0.14 : 0.1) : 0;

    const pLum = Math.max(0.14, Math.min(0.85, pixelLumOut[lo] * (0.45 + rng() * 0.4)));
    const [cr, cg, cb] = pushColor(pLum, false);

    temp[outIdx++] = {
      tx,
      ty,
      tz,
      cr,
      cg,
      cb,
      pLum,
      edge: 0.4,
      size: pCfg.particleSize * (0.55 + rng() * 0.6),
      role: 0.5,
    };
  }

  // 2% Detached atmospheric stardust floating gently near & below the portrait
  for (let i = 0; i < auraCount; i++) {
    const ang = rng() * Math.PI * 2;
    const radial = 0.36 + Math.pow(rng(), 1.65) * 0.52;
    const tx = Math.cos(ang) * radial * (aspect * 0.88 + 0.1);
    const ty = Math.sin(ang) * radial * 0.72 - 0.08;
    const tz = pCfg.enableDepthVariation ? (rng() * 2 - 1) * 0.32 : 0;

    const pLum = 0.24 + rng() * 0.55;
    const [cr, cg, cb] = pushColor(pLum, false);

    temp[outIdx++] = {
      tx,
      ty,
      tz,
      cr,
      cg,
      cb,
      pLum,
      edge: 0,
      size: pCfg.particleSize * (0.5 + rng() * 0.75),
      role: 1.0,
    };
  }

  temp.sort((a, b) => {
    const ya = Math.floor((a.ty + 0.75) * 28);
    const yb = Math.floor((b.ty + 0.75) * 28);
    if (ya !== yb) return ya - yb;
    return a.tx - b.tx;
  });

  const startPositions = new Float32Array(particleCount * 3);
  const targetPositions = new Float32Array(particleCount * 3);
  const curveOffsets = new Float32Array(particleCount * 3);
  const colors = new Float32Array(particleCount * 3);
  const brightness = new Float32Array(particleCount);
  const sizes = new Float32Array(particleCount);
  const roles = new Float32Array(particleCount);
  const delays = new Float32Array(particleCount);
  const shimmerPhases = new Float32Array(particleCount);
  const randoms = new Float32Array(particleCount);

  for (let i = 0; i < particleCount; i++) {
    const pt = temp[i];
    const flight = generateDroneFlightPath(pt.tx, pt.ty, pt.edge, rng, 'portrait');
    const i3 = i * 3;
    startPositions[i3] = flight.startX;
    startPositions[i3 + 1] = flight.startY;
    startPositions[i3 + 2] = flight.startZ;
    targetPositions[i3] = pt.tx;
    targetPositions[i3 + 1] = pt.ty;
    targetPositions[i3 + 2] = pt.tz;
    curveOffsets[i3] = flight.curveX;
    curveOffsets[i3 + 1] = flight.curveY;
    curveOffsets[i3 + 2] = flight.curveZ;
    colors[i3] = pt.cr;
    colors[i3 + 1] = pt.cg;
    colors[i3 + 2] = pt.cb;
    brightness[i] = pt.pLum;
    sizes[i] = pt.size;
    roles[i] = pt.role;
    delays[i] = flight.delay;
    shimmerPhases[i] = rng() * Math.PI * 2;
    randoms[i] = rng();
  }

  return {
    count: particleCount,
    aspect,
    startPositions,
    targetPositions,
    curveOffsets,
    colors,
    brightness,
    sizes,
    roles,
    delays,
    shimmerPhases,
    randoms,
  };
}

const cachedImgPromises = new Map<string, Promise<HTMLImageElement>>();
const cachedPortraitSets = new Map<number, Promise<ParticleCloudData[]>>();

function preloadSingle(src: string): Promise<HTMLImageElement> {
  let p = cachedImgPromises.get(src);
  if (!p) {
    p = loadPortrait(src).catch((err) => {
      cachedImgPromises.delete(src);
      throw err;
    });
    cachedImgPromises.set(src, p);
  }
  return p;
}

export function preloadAllPortraits(): Promise<HTMLImageElement[]> {
  return Promise.all(animationConfig.portraits.map((cfg) => preloadSingle(cfg.src)));
}

export function getCachedPortraitSet(particleCount: number): Promise<ParticleCloudData[]> {
  let p = cachedPortraitSets.get(particleCount);
  if (!p) {
    p = Promise.all(
      animationConfig.portraits.map(async (cfg, idx) => {
        const img = await preloadSingle(cfg.src);
        return generatePortraitParticles(img, particleCount, cfg, 20270101 + idx * 997);
      }),
    ).catch((err) => {
      cachedPortraitSets.delete(particleCount);
      throw err;
    });
    cachedPortraitSets.set(particleCount, p);
  }
  return p;
}
