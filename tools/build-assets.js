'use strict';

// 从白底布丁狗图生成透明抠图，并生成 Windows 应用图标（多尺寸 ICO）。
// 运行：node tools/build-assets.js

const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

const ROOT = path.join(__dirname, '..');
const SOURCE = path.join(ROOT, 'src', 'renderer', 'assets', 'pompompurin.png');
const CUTOUT = path.join(ROOT, 'src', 'renderer', 'assets', 'pompompurin-cutout.png');
const ICON = path.join(ROOT, 'src', 'renderer', 'assets', 'icon.ico');

const src = PNG.sync.read(fs.readFileSync(SOURCE));
const { width: w, height: h } = src;
const at = (x, y) => (y * w + x) * 4;
const pixel = (x, y) => {
  const i = at(x, y);
  return [src.data[i], src.data[i + 1], src.data[i + 2]];
};

// 1. 从四边泛洪找出与边界连通的白底，避免误删角色内部的浅色区域
const bg = new Uint8Array(w * h);
const stack = [];
for (let x = 0; x < w; x++) { stack.push([x, 0], [x, h - 1]); }
for (let y = 0; y < h; y++) { stack.push([0, y], [w - 1, y]); }
while (stack.length) {
  const [x, y] = stack.pop();
  if (x < 0 || y < 0 || x >= w || y >= h) continue;
  const k = y * w + x;
  if (bg[k]) continue;
  const [r, g, b] = pixel(x, y);
  const white = r >= 245 && g >= 245 && b >= 245;
  // 原图底部带一条浅灰横线，也按背景处理
  const grayLine = r >= 210 && g >= 210 && b >= 210 && Math.max(r, g, b) - Math.min(r, g, b) <= 8;
  if (!white && !grayLine) continue;
  bg[k] = 1;
  stack.push([x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]);
}

// 2. 边缘半透明像素：以附近实心前景色反推 alpha，并做预乘还原，避免白边
const out = new PNG({ width: w, height: h });
function nearestSolid(x, y) {
  let best = null;
  let bestScore = Infinity;
  for (let dy = -5; dy <= 5; dy++) {
    for (let dx = -5; dx <= 5; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (!bg[ny * w + nx] && Math.max(255 - src.data[at(nx, ny)], 255 - src.data[at(nx, ny) + 1], 255 - src.data[at(nx, ny) + 2]) >= 60) {
        const fg = pixel(nx, ny);
        const cur = pixel(x, y);
        const colorDist = (fg[0] - cur[0]) ** 2 + (fg[1] - cur[1]) ** 2 + (fg[2] - cur[2]) ** 2;
        const score = colorDist + (dx * dx + dy * dy) * 30;
        if (score < bestScore) { bestScore = score; best = fg; }
      }
    }
  }
  return best;
}

for (let y = 0; y < h; y++) {
  for (let x = 0; x < w; x++) {
    const k = y * w + x;
    const i = at(x, y);
    if (bg[k]) {
      out.data[i] = 255; out.data[i + 1] = 255; out.data[i + 2] = 255; out.data[i + 3] = 0;
      continue;
    }
    const c = pixel(x, y);
    const strength = Math.max(255 - c[0], 255 - c[1], 255 - c[2]);
    if (strength >= 60) {
      out.data[i] = c[0]; out.data[i + 1] = c[1]; out.data[i + 2] = c[2]; out.data[i + 3] = 255;
      continue;
    }
    const fg = nearestSolid(x, y) || [255, 249, 176];
    let sum = 0, count = 0;
    for (let ch = 0; ch < 3; ch++) {
      const denom = 255 - fg[ch];
      if (denom > 12) { sum += (255 - c[ch]) / denom; count++; }
    }
    const alpha = Math.max(0, Math.min(1, count ? sum / count : 0));
    for (let ch = 0; ch < 3; ch++) {
      const recovered = alpha > 0.01 ? (c[ch] - 255 * (1 - alpha)) / alpha : c[ch];
      out.data[i + ch] = Math.max(0, Math.min(255, Math.round(recovered)));
    }
    out.data[i + 3] = Math.round(alpha * 255);
  }
}
fs.writeFileSync(CUTOUT, PNG.sync.write(out));

// 3. 生成 ICO：预乘alpha后双线性缩放，再还原，避免缩放产生亮边
function resizeCutout(size) {
  const dst = new PNG({ width: size, height: size });
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sx = (x + 0.5) * w / size - 0.5;
      const sy = (y + 0.5) * h / size - 0.5;
      const x0 = Math.max(0, Math.floor(sx)), y0 = Math.max(0, Math.floor(sy));
      const x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1);
      const fx = Math.max(0, Math.min(1, sx - x0)), fy = Math.max(0, Math.min(1, sy - y0));
      let aSum = 0;
      const premul = [[], [], []];
      [[x0, y0, (1 - fx) * (1 - fy)], [x1, y0, fx * (1 - fy)], [x0, y1, (1 - fx) * fy], [x1, y1, fx * fy]].forEach(([px, py, weight]) => {
        const i = at(px, py);
        const a = out.data[i + 3] / 255;
        aSum += a * weight;
        for (let ch = 0; ch < 3; ch++) premul[ch].push(out.data[i + ch] * a * weight);
      });
      const oi = (y * size + x) * 4;
      const alpha = Math.max(0, Math.min(1, aSum));
      for (let ch = 0; ch < 3; ch++) {
        const value = alpha > 0.01 ? premul[ch].reduce((s, v) => s + v, 0) / alpha : 0;
        dst.data[oi + ch] = Math.max(0, Math.min(255, Math.round(value)));
      }
      dst.data[oi + 3] = Math.round(alpha * 255);
    }
  }
  return PNG.sync.write(dst);
}

const sizes = [16, 24, 32, 48, 64, 128, 256];
const images = sizes.map(size => ({ size, buffer: resizeCutout(size) }));
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(images.length, 4);
const dir = Buffer.alloc(images.length * 16);
let offset = header.length + dir.length;
images.forEach((img, i) => {
  const entry = i * 16;
  const dim = img.size >= 256 ? 0 : img.size;
  dir.writeUInt8(dim, entry);
  dir.writeUInt8(dim, entry + 1);
  dir.writeUInt16LE(1, entry + 4);
  dir.writeUInt16LE(32, entry + 6);
  dir.writeUInt32LE(img.buffer.length, entry + 8);
  dir.writeUInt32LE(offset, entry + 12);
  offset += img.buffer.length;
});
fs.writeFileSync(ICON, Buffer.concat([header, dir, ...images.map(img => img.buffer)]));

console.log('已生成：', path.relative(ROOT, CUTOUT), path.relative(ROOT, ICON));
