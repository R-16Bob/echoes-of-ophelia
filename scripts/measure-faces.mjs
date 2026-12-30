// 量表情半身像的取景，给出 cast.js 里 scale / top 的建议值。只读，不改任何图片。
// 用法：node scripts/measure-faces.mjs
//
// 为什么需要：每张图是单独生成的，取景范围不一样——有的拍到腰，有的只到胸口。
// 直接按同一高度显示，头会忽大忽小、头顶忽高忽低。这里量出每张的
//   头宽（顶部 4%~14% 人物高度那几行的不透明宽度中位数）÷ 画布高
//   头顶位置（第一行不透明像素 ÷ 画布高）
// 然后把所有表情归一到同一个头宽（取全体最大值，这样每张图只需要放大、不需要缩小，
// 放大后多出来的下半截由对话界面的裁剪窗口切掉）。

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

// 表情图入库是 WebP（带 alpha），Node 没有现成的零依赖 WebP 解码器，
// 这里借 Pillow（和 scripts/compress-image.py 一样用 py -3.9 / python3）解码成 RGBA。
const PY_DECODE = `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGBA')
sys.stdout.buffer.write(im.width.to_bytes(4, 'big') + im.height.to_bytes(4, 'big') + im.tobytes())
`;
function decodeWebp(file) {
  let bin = 'py', pre = ['-3.9'];
  try {
    var buf = execFileSync(bin, [...pre, '-c', PY_DECODE, file], { maxBuffer: 64 << 20 });
  } catch {
    buf = execFileSync('python3', ['-c', PY_DECODE, file], { maxBuffer: 64 << 20 });
  }
  const w = buf.readUInt32BE(0);
  const h = buf.readUInt32BE(4);
  return { w, h, bpp: 4, px: buf.subarray(8) };
}

function decode(file) {
  if (file.endsWith('.webp')) return decodeWebp(file);
  const b = readFileSync(file);
  let off = 8;
  let ihdr = null;
  const idat = [];
  while (off < b.length) {
    const len = b.readUInt32BE(off);
    const type = b.toString('latin1', off + 4, off + 8);
    const data = b.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') ihdr = data;
    else if (type === 'IDAT') idat.push(data);
    off += 12 + len;
  }
  const w = ihdr.readUInt32BE(0);
  const h = ihdr.readUInt32BE(4);
  if (ihdr[8] !== 8 || ihdr[12] !== 0) throw new Error(`${file}：只支持 8 位非隔行 PNG`);
  const bpp = ihdr[9] === 6 ? 4 : 3;
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    const dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[dst + x - bpp] : 0;
      const up = y > 0 ? px[dst - stride + x] : 0;
      const c = x >= bpp && y > 0 ? px[dst - stride + x - bpp] : 0;
      let v = raw[src + x];
      if (f === 1) v += a;
      else if (f === 2) v += up;
      else if (f === 3) v += (a + up) >> 1;
      else if (f === 4) {
        const p = a + up - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c;
      }
      px[dst + x] = v & 255;
    }
  }
  return { w, h, bpp, px };
}

const alpha = (img, x, y) => (img.bpp === 4 ? img.px[(y * img.w + x) * 4 + 3] : 255);

function measure(file) {
  const img = decode(file);
  const { w, h } = img;
  const rows = [];
  for (let y = 0; y < h; y++) {
    let l = -1;
    let r = -1;
    for (let x = 0; x < w; x++) {
      if (alpha(img, x, y) > 40) {
        if (l < 0) l = x;
        r = x;
      }
    }
    rows.push(l < 0 ? null : [l, r]);
  }
  const top = rows.findIndex((r) => r);
  if (top < 0) throw new Error(`${file}：整张都是透明的`);
  let bottom = h - 1;
  while (bottom > 0 && !rows[bottom]) bottom--;
  const widths = [];
  for (let y = Math.round(top + (bottom - top) * 0.04); y <= Math.round(top + (bottom - top) * 0.14); y++) {
    if (rows[y]) widths.push(rows[y][1] - rows[y][0]);
  }
  widths.sort((a, b) => a - b);
  const headW = widths[widths.length >> 1] || 0;
  return { w, h, top: top / h, headRatio: headW / h, opaque: img.bpp === 4 };
}

const { CAST } = await import('../src/data/cast.js');
const rows = [];
for (const [id, cast] of Object.entries(CAST)) {
  const dir = cast.dir;
  if (!existsSync(dir)) continue;
  for (const name of Object.keys(cast.faces)) {
    const file = [`${name}.webp`, `${name}.png`].map((f) => join(dir, f)).find((f) => existsSync(f));
    if (!file) {
      rows.push({ id, name, missing: true });
      continue;
    }
    rows.push({ id, name, file, ...measure(file) });
  }
}

const present = rows.filter((r) => !r.missing);
const target = Math.max(...present.map((r) => r.headRatio));
console.log(`头宽目标（全体最大值）：${target.toFixed(3)}\n`);
for (const r of rows) {
  if (r.missing) {
    console.log(`${r.id}/${r.name}`.padEnd(28), '文件不存在');
    continue;
  }
  const scale = target / r.headRatio;
  console.log(
    `${r.id}/${r.name}`.padEnd(28),
    `${r.w}x${r.h}`.padEnd(11),
    `头宽比 ${r.headRatio.toFixed(3)}`.padEnd(14),
    `头顶 ${(r.top * 100).toFixed(1)}%`.padEnd(11),
    `→ scale: ${scale.toFixed(3)}, top: ${r.top.toFixed(3)}`,
    r.opaque ? '' : '（没有透明通道！）',
  );
}
console.log('\n把上面建议的 scale / top 填进 src/data/cast.json 对应的表情即可（编辑器里也能直接改）。');
