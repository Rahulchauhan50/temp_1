/** Asynchronously loads and decodes the source photograph while respecting Vite base URL. */
export async function loadPortrait(src: string): Promise<HTMLImageElement> {
  const normalized = src.startsWith('/')
    ? `${import.meta.env.BASE_URL}${src.slice(1)}`
    : src;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = normalized;
  await img.decode();
  return img;
}
