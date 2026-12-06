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
const PACK = 2;

let previous = null;
try { previous = JSON.parse(readFileSync(join(ROOT, 'assets', 'manifest.json'), 'utf8')); } catch (e) { previous = null; }
const FORCE = process.argv.includes('--force') || !previous || previous.pack !== PACK;

/* A file that is already there is kept, so your own art or sound stays: only a
   --force run (or a new PACK) draws the whole pack again. */
function put(file, data) {
  if (FORCE || !existsSync(file)) writeFileSync(file, data);
  return statSync(file).size;
}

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

const envelope = (t, attack, decay) => Math.min(1, t / attack) * Math.exp(-t / decay);

function sound(seconds, seed, drawSample) {
  const n = Math.floor(RATE * seconds);
  const out = new Float32Array(n);
  const rand = mulberry32(seed);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const white = rand() * 2 - 1;
    lp += (white - lp) * 0.18; // a dull filter, for thuds and rumbles
    out[i] = drawSample(t, white, lp, envelope);
  }
  return wav(out);
}

const AUDIO = {
  'ui-click': () => sound(0.06, 21, (t, white) =>
    0.35 * white * envelope(t, 0.002, 0.01) + 0.28 * Math.sin(TAU * 2100 * t) * envelope(t, 0.002, 0.012)),
  'ui-switch': () => sound(0.14, 22, (t, white) =>
    0.22 * Math.sin(TAU * 660 * t) * envelope(t, 0.004, 0.04) +
    0.2 * Math.sin(TAU * 990 * t) * envelope(t, 0.004, 0.03) +
    0.1 * white * envelope(t, 0.002, 0.006)),
  'ui-open': () => sound(0.22, 23, (t, white) => {
    const f = 380 + 620 * (t / 0.22);
    return 0.22 * Math.sin(TAU * f * t) * envelope(t, 0.01, 0.08) + 0.08 * white * envelope(t, 0.002, 0.03);
  }),
  'hitmarker': () => sound(0.07, 24, (t, white) =>
    0.3 * white * envelope(t, 0.001, 0.008) + 0.22 * Math.sin(TAU * 2600 * t) * envelope(t, 0.001, 0.01)),
  'hit-shield': () => sound(0.18, 25, (t, white) =>
    0.24 * Math.sin(TAU * 1180 * t) * envelope(t, 0.002, 0.045) +
    0.2 * Math.sin(TAU * 1790 * t) * envelope(t, 0.002, 0.038) +
    0.08 * white * envelope(t, 0.001, 0.01)),
  'hit-flesh': () => sound(0.12, 26, (t, white, lp) =>
    0.4 * lp * envelope(t, 0.002, 0.03) + 0.2 * Math.sin(TAU * 120 * t) * envelope(t, 0.002, 0.04)),
  'shot-pistol': () => sound(0.16, 27, (t, white, lp) =>
    0.5 * white * envelope(t, 0.001, 0.022) + 0.3 * lp * envelope(t, 0.001, 0.03) +
    0.2 * Math.sin(TAU * 160 * t) * envelope(t, 0.001, 0.03)),
  'shot-rifle': () => sound(0.2, 28, (t, white, lp) =>
    0.45 * white * envelope(t, 0.001, 0.028) + 0.3 * lp * envelope(t, 0.001, 0.04) +
    0.16 * Math.sin(TAU * 92 * t) * envelope(t, 0.001, 0.04)),
  'shot-shotgun': () => sound(0.32, 29, (t, white, lp) =>
    0.55 * white * envelope(t, 0.002, 0.05) + 0.35 * lp * envelope(t, 0.002, 0.07) +
    0.14 * Math.sin(TAU * 70 * t) * envelope(t, 0.002, 0.06)),
  'shot-sniper': () => sound(0.55, 30, (t, white, lp) =>
    0.5 * white * envelope(t, 0.001, 0.06) + 0.32 * lp * envelope(t, 0.002, 0.16) +
    0.2 * Math.sin(TAU * 64 * t) * envelope(t, 0.002, 0.12)),
  'reload': () => sound(0.36, 31, (t, white) => {
    const a = envelope(Math.max(0, t - 0.02), 0.002, 0.012);
    const b = envelope(Math.max(0, t - 0.26), 0.002, 0.02);
    return 0.3 * white * a + 0.24 * white * b;
  }),
  'chest': () => sound(0.6, 32, (t, white) =>
    0.16 * Math.sin(TAU * 700 * t) * envelope(t, 0.02, 0.18) +
    0.14 * Math.sin(TAU * 1050 * t) * envelope(t, 0.02, 0.16) +
    0.12 * Math.sin(TAU * 1400 * t) * envelope(t, 0.02, 0.14) + 0.06 * white * envelope(t, 0.01, 0.05)),
  'loot': () => sound(0.18, 33, (t, white) => {
    const f = 880 + 440 * (t / 0.18);
    return 0.22 * Math.sin(TAU * f * t) * envelope(t, 0.004, 0.05) + 0.06 * white * envelope(t, 0.002, 0.01);
  }),
  'storm': () => sound(2.6, 34, (t, white, lp) =>
    0.5 * lp * envelope(t, 0.4, 1.6) + 0.18 * Math.sin(TAU * 42 * t) * envelope(t, 0.5, 1.4)),
  'victory': () => sound(1.3, 35, (t, white) => {
    const notes = [523, 659, 784, 1046];
    let v = 0;
    notes.forEach((f, i) => {
      const start = i * 0.17;
      if (t >= start) v += 0.16 * Math.sin(TAU * f * (t - start)) * envelope(t - start, 0.01, 0.35);
    });
    return v;
  }),
  'defeat': () => sound(1.1, 36, (t, white) => {
    const notes = [392, 330, 262];
    let v = 0;
    notes.forEach((f, i) => {
      const start = i * 0.26;
      if (t >= start) v += 0.16 * Math.sin(TAU * f * (t - start)) * envelope(t - start, 0.01, 0.3);
    });
    return v;
  }),
};

// ---- write -----------------------------------------------------------------
const dirs = {
  textures: join(ROOT, 'assets', 'textures'),
  audio: join(ROOT, 'assets', 'audio'),
  models: join(ROOT, 'assets', 'models'),
};
for (const d of Object.values(dirs)) mkdirSync(d, { recursive: true });

const manifest = {
  name: 'Stormfall asset pack',
  version: '10.0.5',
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
};
for (const [name, make] of Object.entries(art)) {
  const file = join(ROOT, 'assets', name);
  manifest.art[name] = put(file, make());
}

for (const [name, make] of Object.entries(AUDIO)) {
  const file = join(dirs.audio, name + '.wav');
  manifest.audio[name + '.wav'] = put(file, make());
}

writeFileSync(join(ROOT, 'assets', 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

const count = Object.keys(manifest.textures).length + Object.keys(manifest.art).length + Object.keys(manifest.audio).length;
const bytes = Object.values(manifest.textures).concat(Object.values(manifest.art), Object.values(manifest.audio))
  .reduce((a, b) => a + b, 0);
console.log('assets: ' + count + ' files, ' + Math.round(bytes / 1024) + ' KB');
console.log('assets: ' + Object.keys(manifest.textures).length + ' textures, ' +
  Object.keys(manifest.audio).length + ' sounds, ' + Object.keys(manifest.art).length + ' art files');
