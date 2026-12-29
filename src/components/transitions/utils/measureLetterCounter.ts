export interface LetterCounterMetrics {
  /** Word advance width (without trailing letter-spacing) and ink height at `fontPx` */
  wordWidth: number;
  wordHeight: number;
  /** Ink & font-box metrics relative to alphabetic baseline at `fontPx` */
  ascent: number;
  descent: number;
  fontAscent: number;
  fontDescent: number;
  /** Center of enclosed counter relative to (word horizontal center, alphabetic baseline) */
  counterCenterX: number;
  counterCenterY: number;
  /** Enclosed counter approximate ellipse radii at `fontPx` */
  counterRx: number;
  counterRy: number;
  /** SVG polygon points relative to (word horizontal center, alphabetic baseline) */
  polygon: Array<[number, number]>;
  fontPx: number;
}

/**
 * Measures the exact enclosed counter hole of a target letter inside a word
 * (e.g. 'O' in "Open" or 'a' in "Rakhi") using BFS flood-fill from the border.
 * Works accurately with any loaded webfont or system fallback.
 */
export function measureLetterCounter(
  word: string,
  targetLetter: string,
  fontFamily: string,
  fontWeight: number,
  fontPx = 220,
  letterSpacingPx = 0,
): LetterCounterMetrics | null {
  const idx = word.indexOf(targetLetter);
  if (idx < 0) return null;

  const pad = 40;
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  const font = `${fontWeight} ${fontPx}px ${fontFamily}`;
  ctx.font = font;
  ctx.textRendering = 'geometricPrecision';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  const fullMeasure = ctx.measureText(word);
  const fullW = fullMeasure.width + letterSpacingPx * Math.max(0, word.length - 1);
  const ascent = fullMeasure.actualBoundingBoxAscent || fontPx * 0.75;
  const descent = fullMeasure.actualBoundingBoxDescent || fontPx * 0.22;
  const fontAscent = fullMeasure.fontBoundingBoxAscent || fontPx * 0.94;
  const fontDescent = fullMeasure.fontBoundingBoxDescent || fontPx * 0.26;
  const wordH = ascent + descent;

  // Subtract standalone glyph width from prefix+glyph so kerning pairs (e.g. "Ra") are preserved
  const charW = ctx.measureText(targetLetter).width;
  const prefixW =
    idx === 0
      ? 0
      : ctx.measureText(word.slice(0, idx + 1)).width - charW + letterSpacingPx * idx;

  const cw = Math.ceil(charW + pad * 2);
  const ch = Math.ceil(wordH + pad * 2);
  c.width = cw;
  c.height = ch;

  ctx.font = font;
  ctx.textRendering = 'geometricPrecision';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(targetLetter, pad, pad + ascent);

  const img = ctx.getImageData(0, 0, cw, ch).data;
  const solid = new Uint8Array(cw * ch);
  for (let i = 0; i < solid.length; i++) {
    solid[i] = img[i * 4 + 3] > 110 ? 1 : 0;
  }

  // BFS from canvas edges through empty pixels to mark the exterior
  const exterior = new Uint8Array(cw * ch);
  const queue = new Int32Array(cw * ch);
  let head = 0;
  let tail = 0;

  const push = (x: number, y: number) => {
    const k = y * cw + x;
    if (exterior[k] || solid[k]) return;
    exterior[k] = 1;
    queue[tail++] = k;
  };

  for (let x = 0; x < cw; x++) {
    push(x, 0);
    push(x, ch - 1);
  }
  for (let y = 0; y < ch; y++) {
    push(0, y);
    push(cw - 1, y);
  }

  while (head < tail) {
    const k = queue[head++];
    const x = k % cw;
    const y = (k - x) / cw;
    if (x > 0) push(x - 1, y);
    if (x < cw - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < ch - 1) push(x, y + 1);
  }

  // Largest enclosed empty connected component = the letter's inner counter
  const seen = new Uint8Array(cw * ch);
  let bestCount = 0;
  let bestPixels: number[] = [];

  for (let y = 1; y < ch - 1; y++) {
    for (let x = 1; x < cw - 1; x++) {
      const start = y * cw + x;
      if (solid[start] || exterior[start] || seen[start]) continue;
      const comp: number[] = [];
      let qh = 0;
      let qt = 0;
      seen[start] = 1;
      queue[qt++] = start;
      while (qh < qt) {
        const k = queue[qh++];
        comp.push(k);
        const px = k % cw;
        const py = (k - px) / cw;
        if (px > 0 && !solid[k - 1] && !exterior[k - 1] && !seen[k - 1]) {
          seen[k - 1] = 1;
          queue[qt++] = k - 1;
        }
        if (px < cw - 1 && !solid[k + 1] && !exterior[k + 1] && !seen[k + 1]) {
          seen[k + 1] = 1;
          queue[qt++] = k + 1;
        }
        if (py > 0 && !solid[k - cw] && !exterior[k - cw] && !seen[k - cw]) {
          seen[k - cw] = 1;
          queue[qt++] = k - cw;
        }
        if (py < ch - 1 && !solid[k + cw] && !exterior[k + cw] && !seen[k + cw]) {
          seen[k + cw] = 1;
          queue[qt++] = k + cw;
        }
      }
      if (comp.length > bestCount) {
        bestCount = comp.length;
        bestPixels = comp;
      }
    }
  }

  if (bestCount < 16) return null;

  let minX = cw;
  let maxX = 0;
  let minY = ch;
  let maxY = 0;
  let sumX = 0;
  let sumY = 0;
  const bestSet = new Uint8Array(cw * ch);
  for (const k of bestPixels) {
    bestSet[k] = 1;
    const x = k % cw;
    const y = (k - x) / cw;
    sumX += x;
    sumY += y;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  const localCx = sumX / bestCount;
  const localCy = sumY / bestCount;
  const rx = (maxX - minX) * 0.5;
  const ry = (maxY - minY) * 0.5;

  // Dense radial ray sampling + gentle circular smoothing keeps 35x-80x edges crisp
  const rays = 96;
  const radii = new Float32Array(rays);
  for (let i = 0; i < rays; i++) {
    const ang = (Math.PI * 2 * i) / rays;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    let dist = 0;
    let lastDist = 0;
    const maxR = Math.max(rx, ry) * 1.4 + 4;
    while (dist < maxR) {
      const px = Math.round(localCx + dx * dist);
      const py = Math.round(localCy + dy * dist);
      if (px < 0 || px >= cw || py < 0 || py >= ch || !bestSet[py * cw + px]) break;
      lastDist = dist;
      dist += 0.25;
    }
    radii[i] = lastDist;
  }

  const polygon: Array<[number, number]> = [];
  for (let i = 0; i < rays; i++) {
    const ang = (Math.PI * 2 * i) / rays;
    const rPrev = radii[(i - 1 + rays) % rays];
    const rCurr = radii[i];
    const rNext = radii[(i + 1) % rays];
    const rSmooth = rPrev * 0.22 + rCurr * 0.56 + rNext * 0.22;
    const lastX = localCx + Math.cos(ang) * rSmooth;
    const lastY = localCy + Math.sin(ang) * rSmooth;
    const wordRelX = prefixW + (lastX - pad) - fullW * 0.5;
    const wordRelY = lastY - (pad + ascent);
    polygon.push([wordRelX, wordRelY]);
  }

  return {
    wordWidth: fullW,
    wordHeight: wordH,
    ascent,
    descent,
    fontAscent,
    fontDescent,
    counterCenterX: prefixW + (localCx - pad) - fullW * 0.5,
    counterCenterY: localCy - (pad + ascent),
    counterRx: rx,
    counterRy: ry,
    polygon,
    fontPx,
  };
}

/** Converts a radial polygon into a clean closed SVG path string. */
export function polygonToSvgPath(points: Array<[number, number]>): string {
  if (points.length === 0) return '';
  return (
    points
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`)
      .join(' ') + ' Z'
  );
}
