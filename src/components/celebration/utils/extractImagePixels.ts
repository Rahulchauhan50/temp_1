export interface ExtractedPixels {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
  /** 1 = foreground subject pixel, 0 = excluded background */
  foreground: Uint8Array;
  /** Tight foreground bounding box so portrait framing never wastes sky margin above the head */
  cropX: number;
  cropY: number;
  cropW: number;
  cropH: number;
}

/**
 * Extracts RGBA pixel data on an offscreen canvas (capped for fast processing) and removes
 * either transparent margins or a uniform connected studio backdrop (light gray, white, or black)
 * via border BFS flood-fill without erasing dark interior features like eyes, brows, or hair.
 */
export function extractImagePixels(
  img: HTMLImageElement,
  maxDim = 540,
  bgThreshold = 7,
): ExtractedPixels {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  const scale = Math.min(1, maxDim / Math.max(natW, natH));
  const width = Math.max(1, Math.round(natW * scale));
  const height = Math.max(1, Math.round(natH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return {
      width,
      height,
      rgba: new Uint8ClampedArray(width * height * 4),
      foreground: new Uint8Array(width * height).fill(1),
      cropX: 0,
      cropY: 0,
      cropW: width,
      cropH: height,
    };
  }

  ctx.drawImage(img, 0, 0, width, height);
  const rgba = ctx.getImageData(0, 0, width, height).data;
  const total = width * height;
  const foreground = new Uint8Array(total);
  foreground.fill(1);

  // Check if source image already supplies an alpha-masked transparent background
  let borderSamples = 0;
  let transparentBorder = 0;
  const borderR: number[] = [];
  const borderG: number[] = [];
  const borderB: number[] = [];

  for (let x = 0; x < width; x++) {
    const kTop = x * 4;
    borderSamples++;
    if (rgba[kTop + 3] < 40) transparentBorder++;
    else {
      borderR.push(rgba[kTop]);
      borderG.push(rgba[kTop + 1]);
      borderB.push(rgba[kTop + 2]);
    }
  }
  // Sample upper 70% of left/right borders so shoulders/clothing at bottom don't skew bg color
  const sideEnd = Math.floor(height * 0.72);
  for (let y = 0; y < sideEnd; y += 2) {
    for (const x of [0, width - 1]) {
      const k = (y * width + x) * 4;
      borderSamples++;
      if (rgba[k + 3] < 40) transparentBorder++;
      else {
        borderR.push(rgba[k]);
        borderG.push(rgba[k + 1]);
        borderB.push(rgba[k + 2]);
      }
    }
  }

  if (transparentBorder > borderSamples * 0.25) {
    for (let i = 0; i < total; i++) {
      foreground[i] = rgba[i * 4 + 3] > 32 ? 1 : 0;
    }
  } else if (borderR.length > 20) {
    const median = (arr: number[]) => {
      const s = arr.slice().sort((a, b) => a - b);
      return s[Math.floor(s.length * 0.5)];
    };
    const bgR = median(borderR);
    const bgG = median(borderG);
    const bgB = median(borderB);

    let withinCount = 0;
    for (let i = 0; i < borderR.length; i++) {
      const d = Math.hypot(borderR[i] - bgR, borderG[i] - bgG, borderB[i] - bgB);
      if (d <= bgThreshold * 1.4) withinCount++;
    }

    // Only flood-fill when the border is clearly a uniform backdrop (studio gray/white/black)
    if (withinCount > borderR.length * 0.7) {
      const visited = new Uint8Array(total);
      const queue = new Int32Array(total);
      let head = 0;
      let tail = 0;

      const isBgColor = (idx: number) => {
        const k = idx * 4;
        if (rgba[k + 3] < 32) return true;
        const dr = rgba[k] - bgR;
        const dg = rgba[k + 1] - bgG;
        const db = rgba[k + 2] - bgB;
        return dr * dr + dg * dg + db * db <= bgThreshold * bgThreshold;
      };

      const tryPush = (idx: number) => {
        if (visited[idx] || !isBgColor(idx)) return;
        visited[idx] = 1;
        foreground[idx] = 0;
        queue[tail++] = idx;
      };

      for (let x = 0; x < width; x++) {
        tryPush(x);
      }
      for (let y = 0; y < height; y++) {
        tryPush(y * width);
        tryPush(y * width + (width - 1));
      }

      // BFS with local-gradient guard so flood fill won't leak into soft bright saree highlights
      while (head < tail) {
        const k = queue[head++];
        const x = k % width;
        const y = (k - x) / width;
        const p4 = k * 4;
        const pL = rgba[p4] * 0.2126 + rgba[p4 + 1] * 0.7152 + rgba[p4 + 2] * 0.0722;

        const step = (nk: number) => {
          if (visited[nk]) return;
          const n4 = nk * 4;
          const nL = rgba[n4] * 0.2126 + rgba[n4 + 1] * 0.7152 + rgba[n4 + 2] * 0.0722;
          // Tight gradient barrier stops cleanly at sheer saree rims and hair strands
          if (Math.abs(nL - pL) > 3.5) return;
          tryPush(nk);
        };

        if (x > 0) step(k - 1);
        if (x < width - 1) step(k + 1);
        if (y > 0) step(k - width);
        if (y < height - 1) step(k + width);
      }

      // Also catch isolated tiny background pockets inside stray curls matching exact bg color
      // while leaving bright clothing untouched (require near-exact match + dark neighbors outside)
      const bgLum = bgR * 0.2126 + bgG * 0.7152 + bgB * 0.0722;
      if (bgLum > 180) {
        // Gentle check: suppress background-colored pixels ONLY near the top 15% empty margin
        const topMargin = Math.floor(height * 0.14);
        for (let y = 0; y < topMargin; y++) {
          for (let x = 0; x < width; x++) {
            const idx = y * width + x;
            if (foreground[idx] && isBgColor(idx)) foreground[idx] = 0;
          }
        }
      }
    } else {
      // Mixed backdrop (e.g. bright smooth wall on one side, shadow on the other):
      // remove only smooth bright border-connected wall regions so dark hair shields the face.
      const lum = (idx: number) => {
        const k = idx * 4;
        return rgba[k] * 0.2126 + rgba[k + 1] * 0.7152 + rgba[k + 2] * 0.0722;
      };
      const isFlatWallSeed = (x: number, y: number) => {
        const baseL = lum(y * width + x);
        const isBrightWall = baseL >= 145;
        const isSmoothShadowWall = y < height * 0.32 && baseL >= 55 && baseL < 145;
        if (!isBrightWall && !isSmoothShadowWall) return false;
        let maxDiff = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = Math.max(0, Math.min(height - 1, y + dy));
          for (let dx = -1; dx <= 1; dx++) {
            const nx = Math.max(0, Math.min(width - 1, x + dx));
            maxDiff = Math.max(maxDiff, Math.abs(lum(ny * width + nx) - baseL));
          }
        }
        return isBrightWall ? maxDiff <= 12 : maxDiff <= 7;
      };

      const visited = new Uint8Array(total);
      const queue = new Int32Array(total);
      const seedLum = new Float32Array(total);
      let head = 0;
      let tail = 0;

      const pushSeed = (x: number, y: number) => {
        const idx = y * width + x;
        if (visited[idx] || !isFlatWallSeed(x, y)) return;
        visited[idx] = 1;
        foreground[idx] = 0;
        seedLum[idx] = lum(idx);
        queue[tail++] = idx;
      };

      for (let x = 0; x < width; x++) pushSeed(x, 0);
      const wallYLimit = Math.floor(height * 0.62);
      for (let y = 0; y < wallYLimit; y++) {
        pushSeed(0, y);
        pushSeed(width - 1, y);
      }

      while (head < tail) {
        const k = queue[head++];
        const x = k % width;
        const y = (k - x) / width;
        const pL = lum(k);
        const sL = seedLum[k];

        const step = (nk: number) => {
          if (visited[nk]) return;
          const nL = lum(nk);
          const tol = sL >= 145 ? 6.5 : 4.5;
          const maxDrift = sL >= 145 ? 42 : 18;
          const minL = sL >= 145 ? 135 : 52;
          if (nL < minL || Math.abs(nL - pL) > tol || Math.abs(nL - sL) > maxDrift) return;
          visited[nk] = 1;
          foreground[nk] = 0;
          seedLum[nk] = sL;
          queue[tail++] = nk;
        };

        if (x > 0) step(k - 1);
        if (x < width - 1) step(k + 1);
        if (y > 0) step(k - width);
        if (y < height - 1) step(k + width);
      }
    }
  }

  // Compute tight bounding box of the subject so framing maximizes facial resolution
  let minX = width;
  let maxX = 0;
  let minY = height;
  let maxY = 0;
  let fgCount = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (foreground[y * width + x]) {
        fgCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (fgCount < total * 0.05) {
    foreground.fill(1);
    return { width, height, rgba, foreground, cropX: 0, cropY: 0, cropW: width, cropH: height };
  }

  const padX = Math.round((maxX - minX) * 0.03);
  const padTop = Math.round((maxY - minY) * 0.04);
  const cropX = Math.max(0, minX - padX);
  const cropY = Math.max(0, minY - padTop);
  const cropW = Math.min(width - cropX, maxX - minX + padX * 2 + 1);
  const cropH = Math.min(height - cropY, maxY - minY + padTop + 1);

  return { width, height, rgba, foreground, cropX, cropY, cropW, cropH };
}
