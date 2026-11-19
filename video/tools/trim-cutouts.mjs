// Crops each cut-out to its subject (alpha bounding box) and records the box in assets/cutouts/meta.json.
import sharp from 'sharp';
import { readdirSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
const dir = new URL('../assets/cutouts/', import.meta.url).pathname;
const meta = {};
for (const f of readdirSync(dir).filter((f) => /^image\d\.png$/.test(f))) {
  const img = sharp(join(dir, f));
  const { width: W, height: H } = await img.metadata();
  const { data } = await img.clone().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (data[y * W + x] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const pad = 8, left = Math.max(0, x0 - pad), top = Math.max(0, y0 - pad), w = Math.min(W, x1 + pad) - left, h = Math.min(H, y1 + pad) - top;
  await sharp(join(dir, f)).extract({ left, top, width: w, height: h }).png({ compressionLevel: 9 }).toFile(join(dir, f + '.tmp'));
  renameSync(join(dir, f + '.tmp'), join(dir, f));
  meta[f.replace('.png', '.jpeg')] = { file: f, w, h, left, top, srcW: W, srcH: H };
  console.log(f, meta[f.replace('.png', '.jpeg')]);
}
writeFileSync(join(dir, 'meta.json'), JSON.stringify(meta, null, 1));
