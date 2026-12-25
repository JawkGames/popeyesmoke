import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';
const dir = fileURLToPath(new URL('../assets/', import.meta.url));
await mkdir(dir + 'sprites', { recursive: true });
const source = (name) => sharp(dir + 'src/' + name + '.png');
const dest = (name) => dir + 'sprites/' + name + '.png';
const transparent = { r: 0, g: 0, b: 0, alpha: 0 };
const specs = { sailor: [4, 128], raiders: [4, 128], chiefs: [3, 192], coast: [4, 160], loot: [4, 112] };
// Locate low-alpha gutters near nominal divisions, independently for each row.
function cuts(totals, n) {
  const step = totals.length / n,
    result = [0];
  for (let i = 1; i < n; i++) {
    let best = Infinity,
      pos = 0;
    for (let k = Math.round(step * (i - 0.12)); k < step * (i + 0.12); k++) {
      const value = totals[k] + totals[k - 1] + Math.abs(k - step * i) * 0.09;
      if (value < best) {
        best = value;
        pos = k;
      }
    }
    result.push(pos);
  }
  return [...result, totals.length];
}
for (const [name, [n, size]] of Object.entries(specs)) {
  const {
    data,
    info: { width: w, height: h, channels },
  } = await source(name).raw().toBuffer({ resolveWithObject: true });
  if (channels !== 4) throw Error(name + ' requires RGBA');
  const rows = new Uint32Array(h),
    parts = [];
  for (let p = 0; p < w * h; p++) {
    if (data[p * 4 + 3] < 40) data[p * 4 + 3] = 0;
    else if (data[p * 4 + 3] > 150) rows[Math.floor(p / w)]++;
  }
  const ys = cuts(rows, n),
    raw = { width: w, height: h, channels };
  for (let y = 0; y < n; y++) {
    const cols = new Uint32Array(w);
    for (let j = ys[y]; j < ys[y + 1]; j++)
      for (let i = 0; i < w; i++) if (data[(j * w + i) * 4 + 3] > 150) cols[i]++;
    const xs = cuts(cols, n);
    for (let x = 0; x < n; x++) {
      let l = w,
        r = -1,
        t = h,
        b = -1;
      for (let j = ys[y]; j < ys[y + 1]; j++)
        for (let i = xs[x]; i < xs[x + 1]; i++) {
          if (data[(j * w + i) * 4 + 3] < 150) continue;
          l = Math.min(i, l);
          r = Math.max(i, r);
          t = Math.min(j, t);
          b = Math.max(j, b);
        }
      if (r < 0) throw Error(name + ': empty cell ' + x + ',' + y);
      const tile = name === 'coast' && y === 0;
      const pad = tile ? 9 : 0;
      const input = await sharp(data, { raw })
        .extract({ left: l + pad, top: t + pad, width: r - l + 1 - 2 * pad, height: b - t + 1 - 2 * pad })
        .resize(size, size, { fit: tile ? 'fill' : 'contain', background: transparent })
        .png()
        .toBuffer();
      parts.push({ input, left: x * size, top: y * size });
    }
  }
  await sharp({ create: { width: size * n, height: size * n, channels: 4, background: transparent } })
    .composite(parts)
    .png({ palette: true, effort: 8, dither: 0.2 })
    .toFile(dest(name));
}
await source('poster').resize(800).png({ palette: true, effort: 9, dither: 0.3 }).toFile(dest('poster'));
