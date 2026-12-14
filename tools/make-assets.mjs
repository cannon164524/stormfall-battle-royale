#!/usr/bin/env node
/**
 * Draws the game's assets into assets/ — tileable textures, the splash and
 * tray art, and the sound files — with nothing but Node. Run it from the
 * repository root: `node tools/make-assets.mjs`. Every file is drawn from a
 * seed, so running it again writes the same bytes, and the build runs it
 * before the exe so assets/ is always there. A file that is already there is
 * left alone, so your own PNG, WAV or model in assets/ stays; `--force`
 * redraws the whole pack.
 */
import { deflateSync } from 'node:zlib';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const RATE = 44100;
const TAU = Math.PI * 2;
// Bump this whenever a drawing below changes: a pack that was drawn by an older
// one is redrawn whole. A pack of this one is left alone, so your own file in
// assets/ stays; --force redraws the whole pack whatever it says.
const PACK = 6;

let previous = null;
try { previous = JSON.parse(readFileSync(join(ROOT, 'assets', 'manifest.json'), 'utf8')); } catch (e) { previous = null; }
const FORCE = process.argv.includes('--force') || !previous || previous.pack !== PACK;

/* A file that is already there is kept, so your own art or sound stays: only a
   --force run (or a new PACK) draws the whole pack again. */
function put(file, data) {
  if (FORCE || !existsSync(file)) writeFileSync(file, data);
  return statSync(file).size;
}

/* The recordings assets/audio/real.json lists are never redrawn, so a new PACK
   cannot put drawn noise over one of them. The game itself plays none of them —
   its sound is synthesised in src/game/19-audio.js — but the pack keeps them. */
const REAL_SOUNDS = (() => {
  const set = new Set();
  try {
    const record = JSON.parse(readFileSync(join(ROOT, 'assets', 'audio', 'real.json'), 'utf8'));
    (record.sounds || []).forEach((s) => { if (s && s.file) set.add(s.file); });
  } catch (e) { /* no record yet: the pack draws every file */ }
  return set;
})();

// ---- a seedable random, so every run draws the same files -----------------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (t) => t * t * (3 - 2 * t);

/* Noise on a lattice that wraps, so a texture tiles: u = 0 and u = 1 draw
   the same edge. */
function lattice(period, seed) {
  const rand = mulberry32(seed);
  const g = new Float32Array(period * period);
  for (let i = 0; i < g.length; i++) g[i] = rand();
  return g;
}

const grids = new Map();

function sample(g, period, x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = smooth(x - xi);
  const fy = smooth(y - yi);
  const x0 = ((xi % period) + period) % period;
  const y0 = ((yi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const a = g[y0 * period + x0];
  const b = g[y0 * period + x1];
  const c = g[y1 * period + x0];
  const d = g[y1 * period + x1];
  const top = a + (b - a) * fx;
  const bottom = c + (d - c) * fx;
  return top + (bottom - top) * fy;
}

function noise(seed, u, v, sx, sy, octaves) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    const px = Math.max(1, sx << o);
    const py = Math.max(1, sy << o);
    const period = Math.max(px, py);
    const key = seed + ':' + period + ':' + o;
    let g = grids.get(key);
    if (!g) {
      g = lattice(period, seed + o * 131 + period);
      grids.set(key, g);
    }
    sum += amp * sample(g, period, u * px, v * py);
    norm += amp;
    amp *= 0.5;
  }
  return sum / norm;
}

// ---- colour ---------------------------------------------------------------
const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];

function ramp(stops, t) {
  const n = stops.length - 1;
  const x = Math.min(0.999999, Math.max(0, t)) * n;
  const i = Math.floor(x);
  const f = smooth(x - i);
  const a = stops[i];
  const b = stops[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

// ---- PNG ------------------------------------------------------------------
const CRC = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const tag = Buffer.from(type, 'ascii');
  const sum = Buffer.alloc(4);
  sum.writeUInt32BE(crc32(Buffer.concat([tag, data])));
  return Buffer.concat([len, tag, data, sum]);
}

function png(width, height, rgba) {
  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // no filter: a plain row
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bits per channel
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- textures -------------------------------------------------------------
const TEX = {
  'sand.png': { colors: ['#a8946b', '#c3ae86', '#d6c39c'], seed: 11, sx: 5, sy: 5, octaves: 5, salt: 0.07 },
  'sand-wet.png': { colors: ['#5b5340', '#7a7058', '#8f8568'], seed: 12, sx: 6, sy: 6, octaves: 5, salt: 0.05 },
  'rock.png': { colors: ['#2c343d', '#4b5762', '#6a7681'], seed: 13, sx: 4, sy: 4, octaves: 6, salt: 0.09 },
  'grass.png': { colors: ['#1d3a28', '#2f5a3a', '#3f7046'], seed: 14, sx: 7, sy: 7, octaves: 5, salt: 0.08 },
  'wood.png': { colors: ['#3a2718', '#5b3f28', '#75502f'], seed: 15, sx: 2, sy: 40, octaves: 5, salt: 0.05 },
  'metal.png': { colors: ['#3d454e', '#5f6a75', '#828e9b'], seed: 16, sx: 3, sy: 6, octaves: 4, salt: 0.04 },
  'snow.png': { colors: ['#b9c9d8', '#dce7f1', '#f2f7fb'], seed: 17, sx: 5, sy: 5, octaves: 4, salt: 0.03 },
  'water.png': { colors: ['#062232', '#0b3a53', '#125872'], seed: 18, sx: 9, sy: 2, octaves: 4, salt: 0.02,
    bands: (u, v) => 0.5 + 0.5 * Math.sin(TAU * (v * 4 + 0.12 * Math.sin(TAU * u * 2))) },
  'hull.png': { colors: ['#0c1822', '#162a3b', '#22384c'], seed: 19, sx: 4, sy: 4, octaves: 4, salt: 0.04,
    bands: (u, v) => (Math.abs(((u * 8) % 1) - 0.5) < 0.03 || Math.abs(((v * 4) % 1) - 0.5) < 0.06) ? 0.2 : 0.6 },
  // Bright grain, multiplied over the vertex colours and every prop colour: the
  // island and its houses are textured without their palette shifting.
  'detail.png': { colors: ['#b8b8b8', '#dcdcdc', '#f7f7f7'], seed: 20, sx: 7, sy: 7, octaves: 6, salt: 0.16 },
  'ground.png': { colors: ['#a8a8a8', '#d8d8d8', '#fbfbfb'], seed: 21, sx: 3, sy: 3, octaves: 5, salt: 0.14,
    bands: (u, v) => {
      const patch = Math.sin(TAU * u * 2 + 1.7 * Math.sin(TAU * v)) * 0.5 + 0.5;
      return 0.25 + patch * 0.5;
    } },
  // The prop sheets: bright and tinted by what they are, so a house gets wood,
  // a container gets steel, a tree gets leaves — each a real file, and the
  // prop's own colour still shows through the multiply. Each carries the
  // pattern of its material, not just noise: planks, scratches, blades, cracks,
  // plates and snow drift.
  'light-wood.png': { colors: ['#8f6f52', '#c8ab88', '#f0e2cd'], seed: 22, sx: 2, sy: 12, octaves: 4, salt: 0.09,
    bands: (u, v) => (Math.abs(((u * 6) % 1) - 0.5) < 0.05 ? 0.15 : 0.78) },
  'light-metal.png': { colors: ['#93a1ad', '#c6d2dc', '#f4f9fc'], seed: 23, sx: 4, sy: 8, octaves: 3, salt: 0.1,
    bands: (u, v) => (Math.abs(((v * 18) % 1) - 0.5) < 0.04 ? 0.2 : 0.8) },
  'light-grass.png': { colors: ['#8fb488', '#c6e0b8', '#eefae4'], seed: 24, sx: 9, sy: 9, octaves: 5, salt: 0.16,
    bands: (u, v) => 0.45 + 0.4 * Math.abs(Math.sin(TAU * (u * 7 + v * 3))) },
  'light-rock.png': { colors: ['#8e949a', '#c2c9cf', '#f2f6f9'], seed: 25, sx: 4, sy: 4, octaves: 6, salt: 0.18,
    bands: (u, v) => (Math.abs(((u * 3) % 1) - 0.5) < 0.04 ? 0.12 : 0.72) },
  'light-hull.png': { colors: ['#7f97a6', '#b8cdda', '#eef7fb'], seed: 26, sx: 5, sy: 3, octaves: 4, salt: 0.07,
    bands: (u, v) => (Math.abs(((u * 4) % 1) - 0.5) < 0.035 || Math.abs(((v * 3) % 1) - 0.5) < 0.05 ? 0.18 : 0.78) },
  'light-snow.png': { colors: ['#c9dbe8', '#edf5fa', '#ffffff'], seed: 27, sx: 4, sy: 4, octaves: 3, salt: 0.05,
    bands: (u, v) => 0.55 + 0.3 * Math.sin(TAU * (u * 2 + v * 0.6)) },
  // Chapter 2: the lava standing in the caldera. Black crust broken by seams of
  // molten rock, so the disc reads as lava once it scrolls under the island.
  'lava.png': { colors: ['#1c0a05', '#6b1f06', '#ff8a24'], seed: 28, sx: 6, sy: 6, octaves: 5, salt: 0.05,
    bands: (u, v) => {
      const seam = Math.abs(Math.sin(TAU * (u * 3 + v * 2 + 0.35 * Math.sin(TAU * v * 2))));
      return seam < 0.10 ? 0.95 : 0.20 + 0.08 * Math.sin(TAU * u * 4);
    } },
};

function draw(texture, size) {
  const stops = texture.colors.map(hex);
  const rand = mulberry32(texture.seed + 7);
  const px = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      let n = noise(texture.seed, u, v, texture.sx, texture.sy, texture.octaves);
      if (texture.bands) n = (n * 0.72 + texture.bands(u, v) * 0.28);
      const c = ramp(stops, n);
      const grain = (rand() - 0.5) * 255 * texture.salt;
      const i = (y * size + x) * 4;
      px[i] = Math.max(0, Math.min(255, c[0] + grain));
      px[i + 1] = Math.max(0, Math.min(255, c[1] + grain));
      px[i + 2] = Math.max(0, Math.min(255, c[2] + grain));
      px[i + 3] = 255;
    }
  }
  return png(size, size, px);
}

// ---- the wide art and the icons -------------------------------------------
function inside(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

const BOLT = [[40, 6], [16, 36], [29, 36], [24, 58], [48, 26], [34, 26]];
const LIME = [194, 255, 61];
const CYAN = [79, 195, 255];
const GOLD = [255, 200, 68];

function backdrop(width, height, opts) {
  const px = Buffer.alloc(width * height * 4);
  const rand = mulberry32(opts.seed);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const v = y / height;
      const sky = ramp([hex('#04070c'), hex('#08182b'), hex('#0c2540')], v);
      const glowA = Math.exp(-((u - 0.08) ** 2 * 9 + (v - 0.06) ** 2 * 7));
      const glowB = Math.exp(-((u - 0.92) ** 2 * 8 + (v - 0.95) ** 2 * 6));
      const lines = (Math.abs(((u * 26) % 1) - 0.5) < 0.012) ? 0.05 : 0;
      let r = sky[0] + CYAN[0] * glowA * 0.16 + GOLD[0] * glowB * 0.06;
      let g = sky[1] + CYAN[1] * glowA * 0.16 + GOLD[1] * glowB * 0.06;
      let b = sky[2] + CYAN[2] * glowA * 0.16 + GOLD[2] * glowB * 0.06;
      const vign = Math.max(0, 1 - Math.hypot(u - 0.5, v - 0.5) * 1.25);
      r = (r + lines * 255) * (0.45 + vign * 0.55);
      g = (g + lines * 255) * (0.45 + vign * 0.55);
      b = (b + lines * 255) * (0.45 + vign * 0.55);
      const grain = (rand() - 0.5) * 9;
      const i = (y * width + x) * 4;
      px[i] = Math.max(0, Math.min(255, r + grain));
      px[i + 1] = Math.max(0, Math.min(255, g + grain));
      px[i + 2] = Math.max(0, Math.min(255, b + grain));
      px[i + 3] = 255;
    }
  }
  if (opts.bolt) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const sx = (x / width) * 64;
        const sy = (y / height) * 64;
        if (!inside(BOLT, sx, sy)) continue;
        const i = (y * width + x) * 4;
        px[i] = LIME[0];
        px[i + 1] = LIME[1];
        px[i + 2] = LIME[2];
      }
    }
  }
  return png(width, height, px);
}

function trayIcon(size) {
  const px = Buffer.alloc(size * size * 4);
  const edge = Math.max(1, Math.round(size * 0.12));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sx = (x / size) * 64;
      const sy = (y / size) * 64;
      const bolt = inside(BOLT, sx * 0.9 + 3, sy * 0.9 + 3);
      const outer = x >= edge && y >= edge && x < size - edge && y < size - edge;
      const i = (y * size + x) * 4;
      if (bolt) {
        px[i] = LIME[0];
        px[i + 1] = LIME[1];
        px[i + 2] = LIME[2];
        px[i + 3] = 255;
      } else if (outer) {
        px[i] = 11;
        px[i + 1] = 18;
        px[i + 2] = 20;
        px[i + 3] = 255;
      } else {
        px[i + 3] = 0;
      }
    }
  }
  return png(size, size, px);
}

// ---- the launcher's art: the poster and the hero banner --------------------
/* A 5x7 font is enough for a wordmark: the glyphs are rows of on and off. */
const FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10001', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  '·': ['00000', '00000', '00000', '01100', '01100', '00000', '00000'],
  '>': ['01000', '00100', '00010', '00001', '00010', '00100', '01000'],
  '▶': ['01000', '01100', '01110', '01111', '01110', '01100', '01000'],
  '×': ['00000', '10001', '01010', '00100', '01010', '10001', '00000'],
};

/* Letter-spaced wordmark, drawn straight into the RGBA buffer. */
function wordmark(px, width, text, cx, top, scale, color) {
  const chars = String(text).toUpperCase().split('');
  const cell = 5 + 1;
  const wide = chars.length * cell - 1;
  let x = cx - Math.round((wide * scale) / 2);
  const y = top;
  for (const ch of chars) {
    const glyph = FONT[ch] || FONT[' '];
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[row][col] !== '1') continue;
        for (let sy = 0; sy < scale; sy++) {
          for (let sx = 0; sx < scale; sx++) {
            const at = ((y + row * scale + sy) * width + (x + col * scale + sx)) * 4;
            if (at < 0 || at + 3 >= px.length) continue;
            px[at] = color[0];
            px[at + 1] = color[1];
            px[at + 2] = color[2];
            px[at + 3] = 255;
          }
        }
      }
    }
    x += cell * scale;
  }
}

/* The navy art both pieces share: the sea at night, a cyan glow top-left and
   a gold one bottom-right, with a horizon line. */
function nightSea(width, height, seed) {
  const px = Buffer.alloc(width * height * 4);
  const rand = mulberry32(seed);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const v = y / height;
      const sky = ramp([hex('#04070c'), hex('#08182b'), hex('#0c2540')], v);
      const glowA = Math.exp(-((u - 0.08) ** 2 * 9 + (v - 0.06) ** 2 * 7));
      const glowB = Math.exp(-((u - 0.92) ** 2 * 8 + (v - 0.95) ** 2 * 6));
      let r = sky[0] + CYAN[0] * glowA * 0.16 + GOLD[0] * glowB * 0.06;
      let g = sky[1] + CYAN[1] * glowA * 0.16 + GOLD[1] * glowB * 0.06;
      let b = sky[2] + CYAN[2] * glowA * 0.16 + GOLD[2] * glowB * 0.06;
      const vign = Math.max(0, 1 - Math.hypot(u - 0.5, v - 0.5) * 1.25);
      r *= 0.45 + vign * 0.55;
      g *= 0.45 + vign * 0.55;
      b *= 0.45 + vign * 0.55;
      const grain = (rand() - 0.5) * 9;
      const i = (y * width + x) * 4;
      px[i] = Math.max(0, Math.min(255, r + grain));
      px[i + 1] = Math.max(0, Math.min(255, g + grain));
      px[i + 2] = Math.max(0, Math.min(255, b + grain));
      px[i + 3] = 255;
    }
  }
  return px;
}

/* Turns the whole picture's hue, so each mode's sea is a colour of its own.
   Only the sea is turned: the bolt is drawn after this, and stays lime. */
function tint(px, degrees) {
  const a = (degrees * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const m = [
    0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928,
    0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.140, 0.072 - c * 0.072 - s * 0.283,
    0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072,
  ];
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i];
    const g = px[i + 1];
    const b = px[i + 2];
    px[i] = Math.max(0, Math.min(255, Math.round(r * m[0] + g * m[1] + b * m[2])));
    px[i + 1] = Math.max(0, Math.min(255, Math.round(r * m[3] + g * m[4] + b * m[5])));
    px[i + 2] = Math.max(0, Math.min(255, Math.round(r * m[6] + g * m[7] + b * m[8])));
  }
}

/* The bolt, at any size, centred in a box. */
function boltAt(px, width, cx, cy, size) {
  const bx = cx - size / 2;
  const by = cy - size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sx = (x / size) * 64;
      const sy = (y / size) * 64;
      if (!inside(BOLT, sx, sy)) continue;
      const at = ((by + y) * width + (bx + x)) * 4;
      if (at < 0 || at + 3 >= px.length) continue;
      px[at] = LIME[0];
      px[at + 1] = LIME[1];
      px[at + 2] = LIME[2];
      px[at + 3] = 255;
    }
  }
}

/* The library poster: 2:3 portrait — bolt above the wordmark, season line
   under it. */
function poster(width, height) {
  const px = nightSea(width, height, 43);
  boltAt(px, width, width / 2, Math.round(height * 0.3), Math.round(width * 0.46));
  wordmark(px, width, 'STORMFALL', width / 2, Math.round(height * 0.6), Math.floor(width / 56), [245, 245, 245]);
  wordmark(px, width, 'CHAPTER 2', width / 2, Math.round(height * 0.68), Math.max(1, Math.floor(width / 110)), [156, 156, 156]);
  wordmark(px, width, 'THE CALDERA', width / 2, Math.round(height * 0.73), Math.max(1, Math.floor(width / 130)), [194, 255, 61]);
  return png(width, height, px);
}

/* The biggest letter size at which a word still fits across the poster. */
function fits(width, text, room) {
  const chars = String(text).length;
  return Math.max(1, Math.floor((width * room) / Math.max(1, chars * 6 - 1)));
}

/* A mode's poster: the same night sea turned to a colour of its own, the same
   lime bolt, and the mode's name, kicker and group on it — so the library's
   grid is games, and not the one poster seventeen times. */
function modePoster(width, height, mode, index, count) {
  const px = nightSea(width, height, 50 + index);
  tint(px, (index * 360) / Math.max(1, count));
  boltAt(px, width, width / 2, Math.round(height * 0.28), Math.round(width * 0.4));
  wordmark(px, width, mode.name, width / 2, Math.round(height * 0.54), fits(width, mode.name, 0.84), [245, 245, 245]);
  wordmark(px, width, mode.kicker, width / 2, Math.round(height * 0.64), fits(width, mode.kicker, 0.6), [194, 255, 61]);
  wordmark(px, width, mode.group, width / 2, Math.round(height * 0.7), fits(width, mode.group, 0.8), [156, 156, 156]);
  return png(width, height, px);
}

/* The game page's hero: wide banner, the bolt and the wordmark centred, the
   season line under them. */
function heroBanner(width, height) {
  const px = nightSea(width, height, 44);
  boltAt(px, width, width / 2, Math.round(height * 0.34), Math.round(height * 0.52));
  const scale = Math.max(3, Math.floor((width * 0.42) / 54));
  wordmark(px, width, 'STORMFALL', width / 2, Math.round(height * 0.62), scale, [245, 245, 245]);
  wordmark(px, width, 'CHAPTER 2 · THE CALDERA', width / 2, Math.round(height * 0.8), 2, [156, 156, 156]);
  return png(width, height, px);
}

// ---- sound ---------------------------------------------------------------
function wav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    data.writeInt16LE(Math.round(v * 32767), i * 2);
  }
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write('WAVE', 8);
  head.write('fmt ', 12);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); // PCM
  head.writeUInt16LE(1, 22); // mono
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

/* A band of noise between two corners: a one-pole low-pass at the top, another
   at the bottom, and what is left over. That is what makes a crack a crack
   instead of a beep. */
function shaper() {
  let low = 0;
  let bandLow = 0;
  return (x, lo, hi) => {
    const kHi = 1 - Math.exp((-2 * Math.PI * hi) / RATE);
    const kLo = 1 - Math.exp((-2 * Math.PI * lo) / RATE);
    low += (x - low) * kHi;
    bandLow += (low - bandLow) * kLo;
    return low - bandLow;
  };
}

const attackOf = (t, ms) => Math.min(1, t / (ms / 1000));
const decayOf = (t, ms) => Math.exp(-t / (ms / 1000));

function render(seconds, seed, draw) {
  const n = Math.floor(RATE * seconds);
  const out = new Float32Array(n);
  const rand = mulberry32(seed);
  const band = shaper();
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const white = rand() * 2 - 1;
    out[i] = Math.max(-1, Math.min(1, draw(t, white, band)));
  }
  return wav(out);
}

/* A gunshot is four things at once: the crack of the muzzle, the body of the
   blast, the low push behind it, and the room answering — plus the action
   cycling a moment later. Nothing here is a tone: it is noise, shaped by
   filters and envelopes, which is what a shot is. */
function gunshot(o) {
  return () => render(o.len, o.seed, (t, white, band) => {
    const crack = white * attackOf(t, 1.5) * decayOf(t, o.crack) * o.snap;
    const body = band(white, 100, 1400) * decayOf(t, o.decay) * 0.9;
    const drop = o.body * (1 + 0.9 * Math.exp(-t / 0.03));
    const push = Math.sin(2 * Math.PI * drop * t) * decayOf(t, o.thump) * 0.5;
    const tail = band(white, o.tailLo, o.tailHi) * decayOf(t, o.tail) * o.tailLevel;
    const slap = t > 0.011
      ? band(white, 300, 2400) * decayOf(t - 0.011, o.tail * 0.7) * 0.25
      : 0;
    const action = t > o.clickAt
      ? (band(white, 1500, 6000) * decayOf(t - o.clickAt, 8) +
        Math.sin(2 * Math.PI * 3200 * (t - o.clickAt)) * decayOf(t - o.clickAt, 6)) * o.click
      : 0;
    const shells = o.shells
      ? (t > 0.22 ? Math.sin(2 * Math.PI * 2600 * (t - 0.22)) * decayOf(t - 0.22, 12) * 0.2 : 0) +
        (t > 0.3 ? Math.sin(2 * Math.PI * 3400 * (t - 0.3)) * decayOf(t - 0.3, 10) * 0.15 : 0)
      : 0;
    return crack + body + push + tail + slap + action + shells;
  });
}

const AUDIO = {
  'shot-pistol': gunshot({ seed: 51, len: 0.34, body: 115, crack: 14, decay: 55, thump: 55, tail: 160, tailLo: 300, tailHi: 2600, tailLevel: 0.3, snap: 0.55, click: 0.14, clickAt: 0.055 }),
  'shot-rifle': gunshot({ seed: 52, len: 0.46, body: 95, crack: 18, decay: 70, thump: 70, tail: 240, tailLo: 260, tailHi: 2400, tailLevel: 0.32, snap: 0.6, click: 0.16, clickAt: 0.05 }),
  'shot-shotgun': gunshot({ seed: 53, len: 0.7, body: 68, crack: 20, decay: 130, thump: 120, tail: 340, tailLo: 180, tailHi: 2200, tailLevel: 0.34, snap: 0.55, click: 0.2, clickAt: 0.12, shells: true }),
  'shot-sniper': gunshot({ seed: 54, len: 1, body: 62, crack: 22, decay: 110, thump: 110, tail: 500, tailLo: 160, tailHi: 2000, tailLevel: 0.4, snap: 0.62, click: 0.22, clickAt: 0.16 }),

  'hitmarker': () => render(0.09, 61, (t, white, band) =>
    band(white, 2200, 7000) * decayOf(t, 9) * 0.5 + Math.sin(2 * Math.PI * 3100 * t) * decayOf(t, 8) * 0.3),
  'hit-flesh': () => render(0.16, 62, (t, white, band) =>
    band(white, 60, 420) * decayOf(t, 45) * 0.9 + Math.sin(2 * Math.PI * 84 * t) * decayOf(t, 55) * 0.5 +
    band(white, 1200, 4000) * decayOf(t, 12) * 0.08),
  'hit-shield': () => render(0.28, 63, (t, white, band) =>
    (Math.sin(2 * Math.PI * 1180 * t) * 0.3 + Math.sin(2 * Math.PI * 1780 * t) * 0.24) * decayOf(t, 70) +
    band(white, 1800, 6000) * decayOf(t, 14) * 0.35),

  'reload': () => render(0.5, 64, (t, white, band) => {
    let v = 0;
    const ticks = [[0, 0.24], [0.1, 0.3], [0.26, 0.2], [0.36, 0.26]];
    for (const [at, loud] of ticks) {
      if (t < at) continue;
      v += (band(white, 1200, 6000) * decayOf(t - at, 10) +
        Math.sin(2 * Math.PI * (2200 + at * 4000) * (t - at)) * decayOf(t - at, 8)) * loud;
    }
    const slide = t > 0.04 && t < 0.22
      ? band(white, 400, 2400) * Math.sin(((t - 0.04) / 0.18) * Math.PI) * 0.2
      : 0;
    return v + slide;
  }),

  'ui-click': () => render(0.08, 65, (t, white, band) =>
    band(white, 900, 4200) * decayOf(t, 12) * 0.35 + Math.sin(2 * Math.PI * 1400 * t) * decayOf(t, 18) * 0.16),
  'ui-switch': () => render(0.16, 66, (t, white, band) =>
    Math.sin(2 * Math.PI * 720 * t) * decayOf(t, 60) * 0.22 +
    Math.sin(2 * Math.PI * 1080 * t) * decayOf(t, 44) * 0.16 +
    band(white, 800, 3000) * decayOf(t, 10) * 0.2),
  'ui-open': () => render(0.24, 67, (t, white, band) => {
    const f = 520 + 640 * (t / 0.24);
    return Math.sin(2 * Math.PI * f * t) * decayOf(t, 90) * 0.2 + band(white, 600, 3200) * decayOf(t, 30) * 0.14;
  }),
  'loot': () => render(0.2, 68, (t, white, band) => {
    const f = 900 + 500 * (t / 0.2);
    return Math.sin(2 * Math.PI * f * t) * decayOf(t, 70) * 0.24 + band(white, 2000, 6000) * decayOf(t, 10) * 0.1;
  }),
  'chest': () => render(0.7, 69, (t, white, band) => {
    let v = t < 0.12 ? band(white, 1000, 5000) * decayOf(t, 14) * 0.22 : 0;
    [660, 880, 1320, 1760].forEach((f, i) => {
      const at = 0.09 * i;
      if (t >= at) v += Math.sin(2 * Math.PI * f * (t - at)) * decayOf(t - at, 160) * 0.12;
    });
    return v;
  }),
  'storm': () => render(2.8, 70, (t, white, band) => {
    const swell = attackOf(t, 600) * decayOf(t, 1800);
    return band(white, 30, 320) * swell * 1.2 + Math.sin(2 * Math.PI * 44 * t) * decayOf(t, 1600) * 0.24;
  }),
  'victory': () => render(1.6, 71, (t, white, band) => {
    let v = band(white, 2000, 6000) * decayOf(t, 12) * 0.06;
    [523, 659, 784, 1046].forEach((f, i) => {
      const at = 0.15 * i;
      if (t >= at) v += (Math.sin(2 * Math.PI * f * (t - at)) + 0.3 * Math.sin(2 * Math.PI * f * 2 * (t - at))) * decayOf(t - at, 360) * 0.12;
    });
    return v;
  }),
  'defeat': () => render(1.4, 72, (t, white, band) => {
    let v = band(white, 40, 220) * attackOf(t, 40) * decayOf(t, 900) * 0.3;
    [392, 330, 262].forEach((f, i) => {
      const at = 0.24 * i;
      if (t >= at) v += Math.sin(2 * Math.PI * f * (t - at)) * decayOf(t - at, 300) * 0.14;
    });
    return v;
  }),

  'bodyfall': () => render(0.5, 73, (t, white, band) =>
    band(white, 40, 260) * decayOf(t, 90) * 1 + Math.sin(2 * Math.PI * 62 * t) * decayOf(t, 110) * 0.5 +
    band(white, 1500, 5000) * decayOf(t, 20) * 0.1),
  'throw': () => render(0.4, 74, (t, white, band) =>
    band(white, 500, 2600) * attackOf(t, 60) * decayOf(t, 150) * 0.5 + band(white, 3000, 8000) * decayOf(t, 40) * 0.08),
  'respawn': () => render(0.7, 75, (t, white, band) => {
    const f = 300 + 400 * (t / 0.7);
    return Math.sin(2 * Math.PI * f * t) * decayOf(t, 300) * 0.2 + band(white, 800, 4000) * decayOf(t, 80) * 0.18;
  }),
  'land': () => render(0.3, 76, (t, white, band) =>
    band(white, 60, 420) * decayOf(t, 50) * 0.8 + Math.sin(2 * Math.PI * 90 * t) * decayOf(t, 70) * 0.35 +
    band(white, 2000, 6000) * decayOf(t, 16) * 0.1),
  'crash': () => render(0.6, 77, (t, white, band) =>
    band(white, 120, 800) * decayOf(t, 90) * 0.7 + band(white, 1200, 6000) * decayOf(t, 30) * 0.4 +
    (t > 0.05 ? band(white, 1400, 7000) * decayOf(t - 0.05, 20) * 0.3 : 0)),
  'dash': () => render(0.3, 78, (t, white, band) =>
    band(white, 600, 3000) * attackOf(t, 40) * decayOf(t, 110) * 0.4),
  'slide': () => render(0.6, 79, (t, white, band) =>
    band(white, 200, 1600) * attackOf(t, 80) * decayOf(t, 260) * 0.45),
  'mantle': () => render(0.4, 80, (t, white, band) =>
    band(white, 400, 2400) * attackOf(t, 30) * decayOf(t, 130) * 0.45 + band(white, 60, 300) * decayOf(t, 90) * 0.2),
};

// ---- every gun, its own shot ---------------------------------------------
/* The bodies the old guns came in, and what each one's shot is made of. */
const BODY_SHOT = {
  pistol: { body: 120, crack: 15, decay: 55, thump: 50, tail: 150, tailLo: 300, tailHi: 2600, tailLevel: 0.3, snap: 0.55, click: 0.16, clickAt: 0.045 },
  revolver: { body: 105, crack: 18, decay: 65, thump: 60, tail: 200, tailLo: 260, tailHi: 2400, tailLevel: 0.33, snap: 0.58, click: 0.2, clickAt: 0.06 },
  smg: { body: 130, crack: 11, decay: 40, thump: 38, tail: 110, tailLo: 400, tailHi: 3000, tailLevel: 0.24, snap: 0.5, click: 0.1, clickAt: 0.03 },
  doublebarrel: { body: 62, crack: 20, decay: 120, thump: 110, tail: 320, tailLo: 160, tailHi: 2000, tailLevel: 0.36, snap: 0.55, click: 0.2, clickAt: 0.1, shells: true },
  shotgun: { body: 68, crack: 20, decay: 130, thump: 120, tail: 340, tailLo: 180, tailHi: 2200, tailLevel: 0.34, snap: 0.55, click: 0.2, clickAt: 0.12, shells: true },
  combat: { body: 92, crack: 17, decay: 78, thump: 72, tail: 240, tailLo: 240, tailHi: 2400, tailLevel: 0.32, snap: 0.58, click: 0.16, clickAt: 0.06 },
  tacshot: { body: 88, crack: 18, decay: 70, thump: 66, tail: 220, tailLo: 260, tailHi: 2600, tailLevel: 0.3, snap: 0.6, click: 0.18, clickAt: 0.05 },
  ar: { body: 96, crack: 16, decay: 72, thump: 68, tail: 230, tailLo: 260, tailHi: 2400, tailLevel: 0.31, snap: 0.6, click: 0.17, clickAt: 0.05 },
  lmg: { body: 78, crack: 18, decay: 100, thump: 95, tail: 300, tailLo: 200, tailHi: 2200, tailLevel: 0.34, snap: 0.58, click: 0.22, clickAt: 0.06 },
  lever: { body: 100, crack: 16, decay: 85, thump: 80, tail: 260, tailLo: 220, tailHi: 2200, tailLevel: 0.3, snap: 0.55, click: 0.2, clickAt: 0.1 },
  nova: { body: 74, crack: 22, decay: 140, thump: 130, tail: 420, tailLo: 140, tailHi: 2000, tailLevel: 0.4, snap: 0.6, click: 0.18, clickAt: 0.08 },
  rail: { body: 66, crack: 24, decay: 120, thump: 110, tail: 520, tailLo: 140, tailHi: 2200, tailLevel: 0.42, snap: 0.62, click: 0.22, clickAt: 0.16 },
  hunting: { body: 82, crack: 18, decay: 90, thump: 85, tail: 280, tailLo: 220, tailHi: 2200, tailLevel: 0.32, snap: 0.56, click: 0.2, clickAt: 0.09 },
  sniper: { body: 62, crack: 22, decay: 110, thump: 110, tail: 500, tailLo: 160, tailHi: 2000, tailLevel: 0.4, snap: 0.62, click: 0.22, clickAt: 0.16 },
  reaper: { body: 70, crack: 24, decay: 130, thump: 120, tail: 560, tailLo: 140, tailHi: 1900, tailLevel: 0.42, snap: 0.64, click: 0.24, clickAt: 0.18 },
  heavyar: { body: 84, crack: 19, decay: 88, thump: 82, tail: 260, tailLo: 220, tailHi: 2400, tailLevel: 0.32, snap: 0.58, click: 0.18, clickAt: 0.06 },
  pulse: { body: 100, crack: 14, decay: 60, thump: 50, tail: 180, tailLo: 500, tailHi: 4000, tailLevel: 0.22, snap: 0.45, click: 0.1, clickAt: 0.04 },
};

function hashName(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/* The gun's own numbers, moved a little by its name: two guns on one body are
   never the same shot. */
function jitterShot(kind, base) {
  const h = hashName(kind);
  const at = (shift) => (((h >>> shift) & 255) / 255) - 0.5;
  const sh = Object.assign({}, base);
  sh.seed = 1000 + (h % 8000);
  sh.body = Math.max(45, Math.round(base.body * (1 + at(0) * 0.12)));
  sh.crack = Math.max(8, Math.round(base.crack * (1 + at(4) * 0.25)));
  sh.decay = Math.max(25, Math.round(base.decay * (1 + at(8) * 0.2)));
  sh.tail = Math.max(90, Math.round(base.tail * (1 + at(12) * 0.25)));
  sh.clickAt = Math.max(0.02, +(base.clickAt * (1 + at(16) * 0.3)).toFixed(3));
  sh.len = Math.min(1.25, +(Math.max(0.28, (sh.tail / 1000) * 1.8 + 0.14)).toFixed(2));
  return sh;
}

/* The flooded guns are built around their own bore and barrel, so the model and
   the shot agree: a long barrel rings, a fat one is deep. */
function floodShot(st) {
  const bore = Number(st.br) || 0.022;
  const barrel = Number(st.bl) || 0.3;
  const fat = Math.min(1, bore / 0.032);
  const long = Math.min(1, barrel / 0.52);
  const tail = Math.round(120 + long * 320);
  return {
    seed: 500 + Math.round(fat * 300 + long * 500),
    len: Math.min(1.2, +((tail / 1000) * 1.8 + 0.15).toFixed(2)),
    body: Math.round(140 - fat * 70),
    crack: Math.round(10 + bore * 400),
    decay: Math.round(40 + long * 70),
    thump: Math.round(40 + long * 90),
    tail,
    tailLo: 160 + Math.round((1 - fat) * 140),
    tailHi: 2200 + Math.round((1 - fat) * 800),
    tailLevel: 0.26 + long * 0.16,
    snap: 0.5 + fat * 0.14,
    click: st.stock === 'solid' ? 0.2 : 0.14,
    clickAt: st.stock === 'solid' ? 0.06 : 0.04,
    shells: st.mag === 'tube' || st.mag === 'boxBig',
  };
}

function literalOf(file, name) {
  try {
    const text = readFileSync(join(ROOT, 'src', 'game', file), 'utf8').replace(/\r\n?/g, '\n');
    const at = text.indexOf('const ' + name + ' = {');
    if (at < 0) return {};
    const end = text.indexOf('\n};', at);
    return new Function('return ' + text.slice(at, end + 3)
      .replace(new RegExp('^const ' + name + ' = '), '').replace(/;\s*$/, ''))();
  } catch (e) {
    return {};
  }
}

/* The modes the launcher's library lists, read out of js/launcher.js, so a
   mode the lobby gains gets its own poster without this file knowing it. */
function modesOf(file, name) {
  try {
    const text = readFileSync(join(ROOT, file), 'utf8').replace(/\r\n?/g, '\n');
    const at = text.indexOf('var ' + name + ' = [');
    if (at < 0) return [];
    const start = text.indexOf('[', at);
    const end = text.indexOf('\n  ];', start);
    if (start < 0 || end < 0) return [];
    const list = new Function('return ' + text.slice(start, end + 4))();
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

/* The four recorded bodies. Every gun fires the recording of the body it is
   made of, at its own pitch (SAMPLES in src/game/19-audio.js), so no gun needs
   a drawn shot of its own: these four are what the game plays while a
   recording could not be fetched, and they cover every body in the gun table. */
const BODY_FALLBACK = { pistol: 'pistol', rifle: 'ar', shotgun: 'shotgun', sniper: 'sniper' };
for (const name of Object.keys(BODY_FALLBACK)) {
  const spec = Object.assign({ seed: 900, len: 0.4 }, BODY_SHOT[BODY_FALLBACK[name]]);
  spec.len = Math.min(1.25, Math.max(0.28, spec.len || (spec.tail / 1000) * 1.8 + 0.14));
  AUDIO['shot-' + name] = gunshot(spec);
}

// ---- write -----------------------------------------------------------------
const dirs = {
  textures: join(ROOT, 'assets', 'textures'),
  audio: join(ROOT, 'assets', 'audio'),
  models: join(ROOT, 'assets', 'models'),
};
for (const d of Object.values(dirs)) mkdirSync(d, { recursive: true });

const manifest = {
  name: 'Stormfall asset pack',
  version: '10.0.15',
  pack: PACK,
  note: 'Drawn by tools/make-assets.mjs. Put your own file over one of these and the game uses it.',
  textures: {},
  art: {},
  audio: {},
};

for (const [name, texture] of Object.entries(TEX)) {
  const file = join(dirs.textures, name);
  manifest.textures[name] = put(file, draw(texture, 256));
}

const art = {
  'splash.png': () => backdrop(960, 540, { seed: 41, bolt: true }),
  'menu.png': () => backdrop(1280, 720, { seed: 42, bolt: false }),
  'tray.png': () => trayIcon(32),
  'icon.png': () => trayIcon(256),
  // the launcher's art: the library poster and the game page's hero
  'cover.png': () => poster(428, 640),
  'hero.png': () => heroBanner(1280, 400),
};
/* A poster for every mode the launcher's library lists: each mode is a game of
   its own there, with art of its own. */
const SHIPPED_MODES = modesOf('js/launcher.js', 'MODES');
SHIPPED_MODES.forEach((mode, i) => {
  art['cover-' + mode.key + '.png'] = () => modePoster(428, 640, mode, i, SHIPPED_MODES.length);
});
for (const [name, make] of Object.entries(art)) {
  const file = join(ROOT, 'assets', name);
  manifest.art[name] = put(file, make());
}

for (const [name, make] of Object.entries(AUDIO)) {
  const file = join(dirs.audio, name + '.wav');
  // a real recording stays whatever this pack says: only a kind it never
  // fetched is drawn
  manifest.audio[name + '.wav'] = REAL_SOUNDS.has(name + '.wav') && existsSync(file)
    ? statSync(file).size
    : put(file, make());
}

writeFileSync(join(ROOT, 'assets', 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

const count = Object.keys(manifest.textures).length + Object.keys(manifest.art).length + Object.keys(manifest.audio).length;
const bytes = Object.values(manifest.textures).concat(Object.values(manifest.art), Object.values(manifest.audio))
  .reduce((a, b) => a + b, 0);
console.log('assets: ' + count + ' files, ' + Math.round(bytes / 1024) + ' KB');
console.log('assets: ' + Object.keys(manifest.textures).length + ' textures, ' +
  Object.keys(manifest.audio).length + ' sounds, ' + Object.keys(manifest.art).length + ' art files');
