/**
 * Calculates perceptual luminance [0..1] for every pixel with gentle contrast & gamma
 * shaping so highlights pop cleanly while mid-tone facial shading stays rich and recognizable.
 */
export function calculateLuminance(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  brightness = 1.0,
  contrast = 1.12,
  gamma = 0.9,
): { raw: Float32Array; adjusted: Float32Array } {
  const total = width * height;
  const raw = new Float32Array(total);
  const adjusted = new Float32Array(total);

  for (let i = 0; i < total; i++) {
    const k = i * 4;
    const lum = (0.2126 * rgba[k] + 0.7152 * rgba[k + 1] + 0.0722 * rgba[k + 2]) / 255;
    raw[i] = lum;
    const contrasted = Math.max(0, Math.min(1, (lum - 0.5) * contrast + 0.5));
    const shaped = Math.max(0, Math.min(1, Math.pow(contrasted, gamma) * brightness));
    adjusted[i] = shaped;
  }

  return { raw, adjusted };
}
