// Genera los iconos de la PWA (PNG) sin dependencias: dibuja una casa con un "check" mediante
// funciones de distancia y supermuestreo, y escribe el PNG a mano (zlib + CRC).
// Uso: node scripts/make-icons.mjs   (los resultados se versionan en apps/web/public)
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';

const out = resolve(import.meta.dirname, '../apps/web/public');
mkdirSync(out, { recursive: true });

// Paleta de la marca: azul #00508F, marino #14293A y arena #FFCD82.
const BLUE = [0, 80, 143];
const DEEP = [20, 41, 58];
const WHITE = [255, 255, 255];
const SAND = [255, 205, 130];

const roundedBox = (x, y, x0, y0, x1, y1, r) => {
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const qx = Math.abs(x - cx) - ((x1 - x0) / 2 - r);
  const qy = Math.abs(y - cy) - ((y1 - y0) / 2 - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
};
const segment = (x, y, ax, ay, bx, by) => {
  const px = x - ax;
  const py = y - ay;
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - dx * t, py - dy * t);
};

const cross = (ax, ay, bx, by, px, py) => (bx - ax) * (py - ay) - (by - ay) * (px - ax);
const inTriangle = (x, y, [a, b, c]) => {
  const d1 = cross(a[0], a[1], b[0], b[1], x, y);
  const d2 = cross(b[0], b[1], c[0], c[1], x, y);
  const d3 = cross(c[0], c[1], a[0], a[1], x, y);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
};

/** Color en un punto (coordenadas 0..1) o null si es transparente. `scale` encoge el dibujo (zona segura). */
function shade(u, v, { rounded, scale }) {
  if (rounded && roundedBox(u, v, 0, 0, 1, 1, 0.22) > 0) return null;
  const x = (u - 0.5) / scale + 0.5;
  const y = (v - 0.5) / scale + 0.5;
  // Degradado diagonal del azul al azul profundo.
  const t = Math.max(0, Math.min(1, (u + v) / 2));
  let color = BLUE.map((c, i) => Math.round(c + (DEEP[i] - c) * t));
  // Tejado y cuerpo de la casa
  const roof = inTriangle(x, y, [
    [0.5, 0.17],
    [0.13, 0.5],
    [0.87, 0.5],
  ]);
  const body = roundedBox(x, y, 0.24, 0.42, 0.76, 0.82, 0.05) < 0;
  if (roof) color = SAND;
  if (body) color = WHITE;
  if (roof || body) {
    // Check
    const d = Math.min(
      segment(x, y, 0.36, 0.63, 0.46, 0.72),
      segment(x, y, 0.46, 0.72, 0.65, 0.53),
    );
    if (d < 0.035) color = BLUE;
  }
  return color;
}

function png(size, options) {
  const samples = 3;
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let py = 0; py < size; py++) {
    raw[py * (size * 4 + 1)] = 0;
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const color = shade(
            (px + (sx + 0.5) / samples) / size,
            (py + (sy + 0.5) / samples) / size,
            options,
          );
          if (color) {
            r += color[0];
            g += color[1];
            b += color[2];
            a += 1;
          }
        }
      }
      const total = samples * samples;
      const offset = py * (size * 4 + 1) + 1 + px * 4;
      raw[offset] = a ? Math.round(r / a) : 0;
      raw[offset + 1] = a ? Math.round(g / a) : 0;
      raw[offset + 2] = a ? Math.round(b / a) : 0;
      raw[offset + 3] = Math.round((a / total) * 255);
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // 8 bits
  header[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

writeFileSync(join(out, 'icon-192.png'), png(192, { rounded: true, scale: 1 }));
writeFileSync(join(out, 'icon-512.png'), png(512, { rounded: true, scale: 1 }));
// Maskable: a sangre y con el dibujo dentro del 80 % central (zona segura).
writeFileSync(join(out, 'icon-maskable-512.png'), png(512, { rounded: false, scale: 0.78 }));
// iOS aplica su propia mascara: cuadrado completo, sin transparencia.
writeFileSync(join(out, 'apple-touch-icon.png'), png(180, { rounded: false, scale: 0.86 }));

writeFileSync(
  join(out, 'favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#00508F"/><stop offset="1" stop-color="#14293A"/></linearGradient></defs>
  <rect width="100" height="100" rx="22" fill="url(#g)"/>
  <path d="M50 17L13 50h74z" fill="#FFCD82"/>
  <rect x="24" y="42" width="52" height="40" rx="5" fill="#fff"/>
  <path d="M36 63l10 9 19-19" fill="none" stroke="#00508F" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`,
);
console.log('Iconos generados en', out);
