import sharp from 'sharp';

/**
 * Logo for the homepage logo strip: the flat background colour around the artwork is made
 * transparent and empty edges are trimmed, so CSS can show every logo in one tone.
 * Logos that already have a transparent background are only trimmed.
 */
const cache = new Map<string, Buffer>();

export async function monoLogo(key: string, input: Buffer): Promise<Buffer> {
  const hit = cache.get(key);
  if (hit) return hit;
  const { data, info } = await sharp(input).resize({ width: 480, height: 240, fit: 'inside', withoutEnlargement: true }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const px = (x: number, y: number) => (y * w + x) * 4;

  // Opaque pixels along the border tell us the background colour.
  const border: number[][] = [];
  const take = (x: number, y: number) => { const i = px(x, y); if (data[i + 3] > 200) border.push([data[i], data[i + 1], data[i + 2]]); };
  for (let x = 0; x < w; x++) { take(x, 0); take(x, h - 1); }
  for (let y = 0; y < h; y++) { take(0, y); take(w - 1, y); }
  const perimeter = 2 * (w + h);
  if (border.length > perimeter * 0.5) {
    const avg = [0, 1, 2].map((c) => border.reduce((s, p) => s + p[c], 0) / border.length);
    const spread = Math.sqrt(border.reduce((s, p) => s + (p[0] - avg[0]) ** 2 + (p[1] - avg[1]) ** 2 + (p[2] - avg[2]) ** 2, 0) / border.length);
    if (spread < 40) {
      const near = 28, far = 90; // colour distance: below near is background, above far is artwork
      for (let i = 0; i < data.length; i += 4) {
        const d = Math.sqrt((data[i] - avg[0]) ** 2 + (data[i + 1] - avg[1]) ** 2 + (data[i + 2] - avg[2]) ** 2);
        const a = d <= near ? 0 : d >= far ? 1 : (d - near) / (far - near);
        data[i + 3] = Math.round(data[i + 3] * a);
      }
    }
  }
  let out = await sharp(data, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
  try { out = await sharp(out).trim({ threshold: 10 }).png().toBuffer(); } catch { /* nothing to trim */ }
  if (cache.size > 500) cache.clear();
  cache.set(key, out);
  return out;
}
