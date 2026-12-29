/**
 * Computes normalized Sobel gradient magnitude [0..1] on luminance so sampling allocates
 * sharper detail along eyes, eyebrows, bindi, lips, nose, jewelry, hairline, and clothing.
 */
export function detectImageEdges(
  luminance: Float32Array,
  foreground: Uint8Array,
  width: number,
  height: number,
): Float32Array {
  const edges = new Float32Array(width * height);
  let maxMag = 0.001;

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      if (!foreground[idx]) continue;

      const tl = luminance[idx - width - 1];
      const tc = luminance[idx - width];
      const tr = luminance[idx - width + 1];
      const ml = luminance[idx - 1];
      const mr = luminance[idx + 1];
      const bl = luminance[idx + width - 1];
      const bc = luminance[idx + width];
      const br = luminance[idx + width + 1];

      const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const mag = Math.hypot(gx, gy);
      edges[idx] = mag;
      if (mag > maxMag) maxMag = mag;
    }
  }

  // Soft percentile-style normalization avoids one tiny jewel highlight crushing facial edges
  const norm = Math.max(0.18, maxMag * 0.52);
  for (let i = 0; i < edges.length; i++) {
    edges[i] = Math.min(1, edges[i] / norm);
  }
  return edges;
}
