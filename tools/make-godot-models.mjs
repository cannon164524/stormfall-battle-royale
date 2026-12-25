#!/usr/bin/env node
/**
 * Authors the few models no CC0 pack matched, as real .glb files with real
 * UV-mapped geometry and a painted PNG texture baked inside: the drop bus and
 * the glide wing. The Godot build never assembles these from primitives at
 * runtime — tools/sync-godot-assets.mjs writes them straight into
 * godot/assets/models/custom before the Godot import pass. Run it from the
 * repository root to write them into godot/art/models/custom too:
 * `node tools/make-godot-models.mjs`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

// ---- a tiny PNG writer (RGB, 8-bit, one filter-0 scanline per row) --------
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();
function crc32(buf) {
  let crc = -1;
  for (let i = 0; i < buf.length; i++) crc = CRC_TABLE[(crc ^ buf[i]) & 255] ^ (crc >>> 8);
  return (crc ^ -1) >>> 0;
}
function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}
function encodePng(width, height, rgb) {
  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgb.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---- the painted atlas ----------------------------------------------------
const ATLAS = 512;
function paintAtlas() {
  const rgb = Buffer.alloc(ATLAS * ATLAS * 3, 24);
  const px = (x, y, r, g, b) => {
    if (x < 0 || y < 0 || x >= ATLAS || y >= ATLAS) return;
    const i = (y * ATLAS + x) * 3;
    rgb[i] = r; rgb[i + 1] = g; rgb[i + 2] = b;
  };
  const rect = (x0, y0, w, h, r, g, b) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) px(x, y, r, g, b);
  };
  const noise = (x0, y0, w, h, amount, seed) => {
    let s = seed;
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        s = (s * 1103515245 + 12345) & 0x7fffffff;
        const d = ((s >>> 8) % 256 - 128) * amount / 128;
        const i = (y * ATLAS + x) * 3;
        rgb[i] = Math.max(0, Math.min(255, rgb[i] + d));
        rgb[i + 1] = Math.max(0, Math.min(255, rgb[i + 1] + d));
        rgb[i + 2] = Math.max(0, Math.min(255, rgb[i + 2] + d));
      }
    }
  };
  // bus paint: blue with a lighter roof band, panel seams and grime
  for (let y = 0; y < 256; y++) {
    const t = y / 255;
    for (let x = 0; x < 256; x++) {
      const r = Math.round(36 + 26 * (1 - t));
      const g = Math.round(88 + 42 * (1 - t));
      const b = Math.round(196 + 40 * (1 - t));
      px(x, y, r, g, b);
    }
  }
  for (let x = 32; x < 256; x += 48) rect(x, 0, 2, 256, 20, 44, 110);
  for (let y = 64; y < 256; y += 64) rect(0, y, 256, 2, 20, 44, 110);
  noise(0, 0, 256, 256, 16, 7);
  // hazard stripe: cyan with cream diagonals
  rect(256, 0, 128, 64, 40, 208, 236);
  for (let i = -64; i < 192; i += 26) {
    for (let y = 0; y < 64; y++) {
      const x = i + y;
      rect(x, y, 10, 1, 244, 244, 214);
    }
  }
  noise(256, 0, 128, 64, 8, 19);
  // glass: near black with a soft sky reflection and frame
  rect(256, 64, 128, 96, 12, 20, 34);
  for (let y = 64; y < 160; y++) {
    for (let x = 256; x < 384; x++) {
      const d = (x - 256) + (y - 64);
      if (d > 70 && d < 120) px(x, y, 76, 132, 178);
    }
  }
  rect(256, 64, 128, 4, 8, 10, 16);
  rect(256, 156, 128, 4, 8, 10, 16);
  rect(256, 64, 4, 96, 8, 10, 16);
  rect(380, 64, 4, 96, 8, 10, 16);
  // tyre: black rubber with tread bars
  rect(384, 0, 128, 64, 26, 26, 30);
  for (let x = 384; x < 512; x += 12) rect(x, 0, 5, 64, 46, 44, 48);
  noise(384, 0, 128, 64, 12, 31);
  // hub: brushed steel
  rect(384, 64, 64, 64, 150, 158, 170);
  for (let r = 4; r < 32; r += 7) {
    for (let a = 0; a < 360; a += 6) px(416 + Math.cos(a * Math.PI / 180) * r, 96 + Math.sin(a * Math.PI / 180) * r, 96, 104, 116);
  }
  rect(408, 88, 16, 16, 200, 206, 216);
  // lamps
  rect(448, 64, 64, 32, 255, 232, 160);
  rect(448, 96, 64, 32, 255, 74, 58);
  // glide wing fabric: ember orange with cream panels
  for (let y = 256; y < 384; y++) {
    for (let x = 0; x < 256; x++) {
      const band = Math.floor(x / 64) % 2;
      const edge = y < 266 || y > 374 ? 1 : 0;
      if (band || edge) px(x, y, 246, 226, 196);
      else px(x, y, 236, 96, 40);
    }
  }
  noise(0, 256, 256, 128, 14, 53);
  // frame metal
  rect(256, 160, 128, 64, 74, 78, 92);
  for (let x = 256; x < 384; x += 22) rect(x, 160, 3, 64, 44, 46, 58);
  noise(256, 160, 128, 64, 10, 67);
  return rgb;
}

// UV regions in the atlas, as [u0, v0, u1, v1] in 0..1
const U = (x0, y0, x1, y1) => [x0 / ATLAS, y0 / ATLAS, x1 / ATLAS, y1 / ATLAS];
const R = {
  paint: U(2, 2, 254, 254),
  stripe: U(258, 2, 382, 62),
  window: U(258, 66, 382, 158),
  tyre: U(386, 2, 510, 62),
  hub: U(386, 66, 446, 126),
  light: U(450, 66, 510, 94),
  red: U(450, 98, 510, 126),
  fabric: U(2, 258, 254, 382),
  frame: U(258, 162, 382, 222),
};

// ---- mesh builder ---------------------------------------------------------
function Mesh() {
  return { pos: [], nrm: [], uv: [], idx: [] };
}
function quad(m, a, b, c, d, n, region) {
  const at = m.pos.length / 3;
  const [u0, v0, u1, v1] = region;
  const uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  const corners = [a, b, c, d];
  for (let i = 0; i < 4; i++) {
    const p = corners[i];
    m.pos.push(p[0], p[1], p[2]);
    m.nrm.push(n[0], n[1], n[2]);
    m.uv.push(uvs[i][0], uvs[i][1]);
  }
  m.idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
}
function box(m, cx, cy, cz, w, h, d, faces) {
  const x0 = cx - w / 2, x1 = cx + w / 2;
  const y0 = cy - h / 2, y1 = cy + h / 2;
  const z0 = cz - d / 2, z1 = cz + d / 2;
  const pick = (key) => faces[key] || faces.all || R.paint;
  quad(m, [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], pick('px'));
  quad(m, [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0], [-1, 0, 0], pick('nx'));
  quad(m, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], pick('pz'));
  quad(m, [x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0], [0, 0, -1], pick('nz'));
  quad(m, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], pick('py'));
  quad(m, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], pick('ny'));
}
// wheel along the Z axis, with a hub cap on each side
function wheel(m, cx, cy, cz, r, depth, segments = 12) {
  const zf = cz + depth / 2, zb = cz - depth / 2;
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const p0 = [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r];
    const p1 = [cx + Math.cos(a1) * r, cy + Math.sin(a1) * r];
    const n = [Math.cos((a0 + a1) / 2), Math.sin((a0 + a1) / 2), 0];
    quad(m, [p0[0], p0[1], zb], [p1[0], p1[1], zb], [p1[0], p1[1], zf], [p0[0], p0[1], zf], n, R.tyre);
    // hub cap fan as thin triangles, mapped to the hub region
    const at = m.pos.length / 3;
    const [u0, v0, u1, v1] = R.hub;
    const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    for (const [p, z] of [[[cx, cy], zf], [p0, zf], [p1, zf], [[cx, cy], zb], [p0, zb], [p1, zb]]) {
      m.pos.push(p[0], p[1], z);
      m.nrm.push(0, 0, z === zf ? 1 : -1);
      const u = cu + ((p[0] - cx) / (r * 2)) * (u1 - u0);
      const v = cv + ((p[1] - cy) / (r * 2)) * (v1 - v0);
      m.uv.push(u, v);
    }
    m.idx.push(at, at + 1, at + 2, at + 3, at + 5, at + 4);
  }
}

// ---- the drop bus ---------------------------------------------------------
function buildBus() {
  const m = Mesh();
  box(m, 0, 0.15, 0, 7.0, 1.9, 2.5, { all: R.paint });
  box(m, 0, 1.24, 0, 6.6, 0.28, 2.3, { all: R.paint });
  box(m, 0, -0.35, 0, 7.06, 0.5, 2.56, { all: R.stripe });
  for (const side of [-1, 1]) {
    box(m, 0, 0.52, side * 1.26, 5.4, 0.72, 0.06, { pz: R.window, nz: R.window, all: R.paint });
  }
  box(m, 3.53, 0.48, 0, 0.06, 0.78, 2.0, { px: R.window });
  box(m, -3.53, 0.48, 0, 0.06, 0.78, 2.0, { nx: R.window });
  for (const side of [-1, 1]) {
    box(m, 3.54, -0.42, side * 0.82, 0.08, 0.28, 0.42, { px: R.light, all: R.light });
    box(m, -3.54, -0.42, side * 0.82, 0.08, 0.28, 0.42, { nx: R.red, all: R.red });
    wheel(m, 2.15, -1.22, side * 1.24, 0.56, 0.36);
    wheel(m, -2.15, -1.22, side * 1.24, 0.56, 0.36);
  }
  return m;
}

// ---- the glide wing -------------------------------------------------------
function buildGlider() {
  const m = Mesh();
  const span = 1.9;
  const cols = 4, rows = 4;
  const point = (ix, iz) => {
    const x = -span + (ix / cols) * span * 2;
    const z = -1.3 + (iz / rows) * 2.2;
    const y = -Math.abs(x) * 0.24 + Math.pow((iz / rows - 0.5) * 2, 2) * 0.14;
    return [x, y, z];
  };
  for (let ix = 0; ix < cols; ix++) {
    for (let iz = 0; iz < rows; iz++) {
      const a = point(ix, iz), b = point(ix + 1, iz), c = point(ix + 1, iz + 1), d = point(ix, iz + 1);
      const n = [
        (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]),
        (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]),
        (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]),
      ];
      const len = Math.hypot(n[0], n[1], n[2]) || 1;
      const nn = [n[0] / len, n[1] / len, n[2] / len];
      // one layer per cell; the material is doubleSided so it shows from both sides
      quad(m, a, b, c, d, nn, R.fabric);
    }
  }
  for (const side of [-1, 1]) {
    box(m, side * 0.55, -0.62, 0.1, 0.08, 1.15, 0.08, { all: R.frame });
    box(m, side * 0.55, -0.1, 0.1, 0.9, 0.06, 0.06, { all: R.frame });
  }
  return m;
}

// ---- a binary glTF with the painted PNG inside ----------------------------
function glb(m, name, png) {
  const pos = new Float32Array(m.pos);
  const nrm = new Float32Array(m.nrm);
  const uv = new Float32Array(m.uv);
  const idx = new Uint32Array(m.idx);
  const pad = (n) => (n + 3) & ~3;
  const views = [];
  const chunks = [];
  let offset = 0;
  const add = (bytes, target) => {
    views.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, ...(target ? { target } : {}) });
    chunks.push(bytes);
    const padded = pad(bytes.length);
    if (padded > bytes.length) chunks.push(Buffer.alloc(padded - bytes.length));
    offset += padded;
    return views.length - 1;
  };
  const buf = (array) => Buffer.from(array.buffer, array.byteOffset, array.byteLength);
  const vPos = add(buf(pos), 34962);
  const vNrm = add(buf(nrm), 34962);
  const vUv = add(buf(uv), 34962);
  const vIdx = add(buf(idx), 34963);
  const vPng = add(png, 0);

  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], pos[i + k]);
      max[k] = Math.max(max[k], pos[i + k]);
    }
  }
  const json = {
    asset: { version: '2.0', generator: 'Stormfall make-godot-models' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name }],
    meshes: [{
      name,
      primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 }],
    }],
    materials: [{
      name: name + '_mat',
      doubleSided: true,
      pbrMetallicRoughness: {
        baseColorTexture: { index: 0 },
        metallicFactor: 0.05,
        roughnessFactor: 0.82,
      },
    }],
    textures: [{ sampler: 0, source: 0 }],
    images: [{ mimeType: 'image/png', name: name + '_tex', bufferView: vPng }],
    samplers: [{ magFilter: 9729, minFilter: 9987 }],
    accessors: [
      { bufferView: vPos, componentType: 5126, count: pos.length / 3, type: 'VEC3', min, max },
      { bufferView: vNrm, componentType: 5126, count: nrm.length / 3, type: 'VEC3' },
      { bufferView: vUv, componentType: 5126, count: uv.length / 2, type: 'VEC2' },
      { bufferView: vIdx, componentType: 5125, count: idx.length, type: 'SCALAR' },
    ],
    bufferViews: views,
    buffers: [{ byteLength: offset }],
  };
  let jsonBytes = Buffer.from(JSON.stringify(json), 'utf8');
  const jp = pad(jsonBytes.length);
  if (jp > jsonBytes.length) jsonBytes = Buffer.concat([jsonBytes, Buffer.alloc(jp - jsonBytes.length, 0x20)]);
  const bin = Buffer.concat(chunks);
  const head = Buffer.alloc(12);
  head.writeUInt32LE(0x46546c67, 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(12 + 8 + jsonBytes.length + 8 + bin.length, 8);
  const jh = Buffer.alloc(8);
  jh.writeUInt32LE(jsonBytes.length, 0);
  jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8);
  bh.writeUInt32LE(bin.length, 0);
  bh.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, jh, jsonBytes, bh, bin]);
}

export function generateModels(outDir) {
  mkdirSync(outDir, { recursive: true });
  const png = encodePng(ATLAS, ATLAS, paintAtlas());
  const out = [];
  for (const [name, mesh, what] of [
    ['battle-bus', buildBus(), 'Drop bus (original model made for Stormfall)'],
    ['glider', buildGlider(), 'Glide wing (original model made for Stormfall)'],
  ]) {
    const bytes = glb(mesh, name, png);
    writeFileSync(join(outDir, name + '.glb'), bytes);
    out.push({ file: name + '.glb', bytes: bytes.length, what });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = generateModels('godot/art/models/custom');
  console.log('custom models: ' + out.map((m) => m.file + ' ' + Math.round(m.bytes / 1024) + ' KB').join(', '));
}
