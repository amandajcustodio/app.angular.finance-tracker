// Gera os ícones PNG do app (quadrado verde arredondado com "F" branco). Uso: node scripts/generate-icons.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const GREEN = [0x2f, 0x7d, 0x5c];
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};

function icon(size, { maskable = false, mono = false } = {}) {
  const px = Buffer.alloc(size * size * 4);
  const radius = maskable ? 0 : size * 0.22;
  const inset = maskable ? 0.2 : 0.12; // zona segura do ícone maskable
  const s = (v) => v * size;
  // "F" composto por retângulos, em coordenadas relativas
  const L = 0.5 - 0.17 * (1 - inset * 2) / 0.76, T = 0.5 - 0.26 * (1 - inset * 2) / 0.76;
  const k = (1 - inset * 2) / 0.76;
  const bars = [
    [L, T, L + 0.11 * k, T + 0.52 * k],
    [L, T, L + 0.36 * k, T + 0.1 * k],
    [L, T + 0.21 * k, L + 0.29 * k, T + 0.3 * k],
  ];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    const cx = Math.min(x, size - 1 - x), cy = Math.min(y, size - 1 - y);
    let inside = true;
    if (radius && cx < radius && cy < radius) inside = (radius - cx) ** 2 + (radius - cy) ** 2 <= radius ** 2;
    if (!inside) continue;
    const isF = bars.some(([x0, y0, x1, y1]) => x >= s(x0) && x < s(x1) && y >= s(y0) && y < s(y1));
    if (mono) { if (isF) px.set([255, 255, 255, 255], i); continue; }
    px.set(isF ? [255, 255, 255, 255] : [...GREEN, 255], i);
  }
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon-192x192.png', icon(192));
writeFileSync('public/icons/icon-512x512.png', icon(512));
writeFileSync('public/icons/icon-maskable-512x512.png', icon(512, { maskable: true }));
writeFileSync('public/icons/apple-touch-icon.png', icon(180, { maskable: true }));
writeFileSync('public/icons/badge-72x72.png', icon(72, { mono: true }));
console.log('ícones gerados em public/icons');
