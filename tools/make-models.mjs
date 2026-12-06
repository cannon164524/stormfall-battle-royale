#!/usr/bin/env node
/**
 * Draws the gun models into assets/models/, one real .glb per flooded gun.
 *
 * The guns used to be boxes and cylinders assembled in js/game.js every time a
 * weapon was built. They are binary glTF files now: a real mesh with its own
 * positions, normals and vertex colours, drawn here from the same numbers the
 * game uses (FLOOD_GUN_3D in src/game/11-player.js), so a .glb opens in Blender
 * and a better model can be dropped in over it. 34-asset-preload parses them
 * back; a gun whose file is missing keeps its primitive model.
 *
 * Run it from the repository root: `node tools/make-models.mjs`. A file that is
 * already there is kept, so your own .glb stays; `--force` redraws the pack.
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const OUT = join(ROOT, 'assets', 'models');
// Bump this whenever a drawing below changes: a pack from an older one is
// redrawn whole. A pack of this one is left alone, so your own .glb stays.
const PACK = 2;

let previous = null;
try { previous = JSON.parse(readFileSync(join(OUT, 'manifest.json'), 'utf8')); } catch (e) { previous = null; }
const FORCE = process.argv.includes('--force') || !previous || previous.pack !== PACK;

// ---- the gun spec, straight out of the game ------------------------------
const source = readFileSync(join(ROOT, 'src', 'game', '11-player.js'), 'utf8').replace(/\r\n?/g, '\n');
const start = source.indexOf('const FLOOD_GUN_3D = {');
if (start < 0) {
  console.log('models: no FLOOD_GUN_3D in src/game/11-player.js, nothing written');
  process.exit(0);
}
const end = source.indexOf('\n};', start);
const literal = source.slice(start, end + 3)
  .replace(/^const FLOOD_GUN_3D = /, '')
  .replace(/;\s*$/, '');
let SPEC = {};
try { SPEC = new Function('return ' + literal)(); } catch (e) { SPEC = {}; }
if (!Object.keys(SPEC).length) {
  console.log('models: the gun spec did not parse, nothing written');
  process.exit(0);
}

// ---- a mesh made of prisms and cylinders, with vertex colours -----------
const toLinear = (c) => Math.pow(c / 255, 2.2);
const ink = (hex) => [toLinear((hex >> 16) & 255), toLinear((hex >> 8) & 255), toLinear(hex & 255)];

function Mesh() {
  return { pos: [], nrm: [], col: [], idx: [] };
}

function tri(m, a, b, c, n, col) {
  const at = m.pos.length / 3;
  for (const p of [a, b, c]) {
    m.pos.push(p[0], p[1], p[2]);
    m.nrm.push(n[0], n[1], n[2]);
    m.col.push(col[0], col[1], col[2]);
  }
  m.idx.push(at, at + 1, at + 2);
}

function quad(m, a, b, c, d, n, col) {
  const at = m.pos.length / 3;
  for (const p of [a, b, c, d]) {
    m.pos.push(p[0], p[1], p[2]);
    m.nrm.push(n[0], n[1], n[2]);
    m.col.push(col[0], col[1], col[2]);
  }
  m.idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
}

function box(m, w, h, d, hex, x, y, z, rx = 0, ry = 0, rz = 0) {
  const col = ink(hex);
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  const rot = (p) => {
    let px = p[0], py = p[1], pz = p[2];
    let t = py * cx - pz * sx; pz = py * sx + pz * cx; py = t;
    t = px * cy + pz * sy; pz = -px * sy + pz * cy; px = t;
    t = px * cz - py * sz; py = px * sz + py * cz; px = t;
    return [px, py, pz];
  };
  const corner = (a, b, c) => {
    const p = rot([a * hw, b * hh, c * hd]);
    return [p[0] + x, p[1] + y, p[2] + z];
  };
  const face = (corners, n) => {
    const r = rot(n);
    quad(m, corner(...corners[0]), corner(...corners[1]), corner(...corners[2]), corner(...corners[3]), r, col);
  };
  face([[1, -1, -1], [1, -1, 1], [1, 1, 1], [1, 1, -1]], [1, 0, 0]);
  face([[-1, 1, -1], [-1, 1, 1], [-1, -1, 1], [-1, -1, -1]], [-1, 0, 0]);
  face([[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [0, 0, 1]);
  face([[1, 1, -1], [-1, 1, -1], [-1, -1, -1], [1, -1, -1]], [0, 0, -1]);
  face([[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [0, 1, 0]);
  face([[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], [0, -1, 0]);
}

function cyl(m, r1, r2, h, hex, x, y, z, axis = 'y', segments = 12) {
  const col = ink(hex);
  // Along y by default; z is a quarter turn on x, x is one on z. The turn is
  // done once per point, so a normal keeps its own direction.
  const turn = (p) => {
    let px = p[0], py = p[1], pz = p[2];
    if (axis === 'z') { const t = py; py = -pz; pz = t; }
    else if (axis === 'x') { const t = px; px = -py; py = t; }
    return [px, py, pz];
  };
  const place = (p) => {
    const q = turn(p);
    return [q[0] + x, q[1] + y, q[2] + z];
  };
  const ring = (r, along) => {
    const pts = [];
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      pts.push([Math.cos(a) * r, along, Math.sin(a) * r]);
    }
    return pts;
  };
  const bottom = ring(r1, -h / 2);
  const top = ring(r2, h / 2);
  for (let i = 0; i < segments; i++) {
    const j = (i + 1) % segments;
    const a = bottom[i], b = bottom[j], c = top[j], d = top[i];
    const nx = (a[0] + b[0] + c[0] + d[0]) / 4;
    const nz = (a[2] + b[2] + c[2] + d[2]) / 4;
    const len = Math.hypot(nx, nz) || 1;
    quad(m, place(a), place(b), place(c), place(d), turn([nx / len, 0, nz / len]), col);
  }
  const up = turn([0, 1, 0]);
  const down = turn([0, -1, 0]);
  for (let i = 1; i < segments - 1; i++) {
    tri(m, place(top[0]), place(top[i]), place(top[i + 1]), up, col);
    tri(m, place(bottom[0]), place(bottom[i + 1]), place(bottom[i]), down, col);
  }
}

// ---- one gun, from its spec ---------------------------------------------
function buildGun(st) {
  const m = Mesh();
  const metal = 0x2b3038;
  const dark = 0x161c22;
  const poly = 0x3d4450;
  const wood = 0x8b5a2f;
  const accent = 0x6d7787;
  const gripMat = st.stock === 'solid' ? wood : poly;
  const front = st.rl / 2;
  const rear = -st.rl / 2;
  const rw = st.rw, rh = st.rh, rl = st.rl;

  box(m, rw, rh, rl, st.tint, 0, 0, 0);
  box(m, rw * 0.82, rh * 0.5, rl * 0.46, metal, 0, rh * 0.34, rl * 0.06);
  box(m, rw * 0.55, rh * 0.4, rl * 0.58, gripMat, 0, -rh * 0.42, rl * 0.1);
  cyl(m, st.br, st.br, st.bl, dark, 0, rh * 0.08, front + st.bl / 2, 'z', 10);
  cyl(m, st.br * 1.45, st.br * 1.45, st.bl * 0.13, accent, 0, rh * 0.08, front + st.bl * 0.94, 'z', 10);

  if (st.extra === 'vents') {
    for (let i = 0; i < 3; i++) box(m, rw * 1.02, rh * 0.1, rl * 0.05, dark, 0, rh * (0.18 - i * 0.12), rl * (0.02 + i * 0.07));
  }
  if (st.extra === 'rail') {
    for (let i = 0; i < 4; i++) box(m, 0.05, 0.022, rl * 0.16, dark, 0, 0.1, rl * 0.18 - rl * 0.25 + (i + 0.5) * (rl * 0.125));
  }

  if (st.stock === 'solid') {
    box(m, rw * 0.72, rh * 0.78, rl * 0.5, gripMat, 0, -rh * 0.08, rear - rl * 0.22, 0.04);
    box(m, rw * 0.76, rh * 0.9, rl * 0.06, dark, 0, -rh * 0.1, rear - rl * 0.46);
  } else if (st.stock === 'skeleton') {
    box(m, rw * 0.5, rh * 0.18, rl * 0.46, dark, 0, rh * 0.12, rear - rl * 0.2);
    box(m, rw * 0.5, rh * 0.18, rl * 0.46, dark, 0, -rh * 0.24, rear - rl * 0.2);
    box(m, rw * 0.6, rh * 0.7, rl * 0.05, dark, 0, -rh * 0.06, rear - rl * 0.42);
  } else if (st.stock === 'fold') {
    box(m, rw * 0.42, rh * 0.9, rl * 0.06, dark, 0, -rh * 0.02, rear - rl * 0.04);
    box(m, rw * 0.34, rh * 0.16, rl * 0.28, dark, 0, rh * 0.04, rear - rl * 0.16);
  }

  if (st.mag === 'box' || st.mag === 'boxBig') {
    const mw = st.mag === 'boxBig' ? rw * 0.9 : rw * 0.66;
    box(m, mw, st.mh, rl * 0.2, poly, 0, -rh * 0.5 - st.mh / 2, rl * 0.12, 0.16);
  } else if (st.mag === 'drumSide') {
    cyl(m, st.mh * 0.55, st.mh * 0.55, 0.09, dark, rw * 0.62, -rh * 0.5, rl * 0.08, 'x', 12);
    cyl(m, st.mh * 0.18, st.mh * 0.18, 0.11, accent, rw * 0.62, -rh * 0.5, rl * 0.08, 'x', 8);
  } else if (st.mag === 'tube') {
    cyl(m, st.br * 1.5, st.br * 1.5, st.bl * 0.86, dark, 0, -rh * 0.34, front + st.bl * 0.4, 'z', 10);
  } else if (st.mag === 'cylinder') {
    cyl(m, rh * 0.62, rh * 0.62, rl * 0.34, dark, 0, -rh * 0.1, rl * 0.12, 'z', 12);
    cyl(m, rh * 0.2, rh * 0.2, rl * 0.36, accent, 0, -rh * 0.1, rl * 0.12, 'z', 8);
  }
  box(m, rw * 0.52, rh * 1.35, rl * 0.16, gripMat, 0, -rh * 0.95, -rl * 0.1, 0.2);

  if (st.sight === 'scope' || st.sight === 'scopeBig') {
    const big = st.sight === 'scopeBig';
    const sl = big ? 0.3 : 0.22;
    const r = big ? 0.055 : 0.043;
    cyl(m, r, r, sl, dark, 0, rh * 0.5 + 0.075, 0.02, 'z', 10);
    cyl(m, r * 1.25, r * 1.25, 0.02, 0x9fe8ff, 0, rh * 0.5 + 0.075, 0.02 + sl / 2, 'z', 10);
    box(m, 0.04, 0.06, 0.05, dark, 0, rh * 0.5 + 0.035, 0.02 - sl * 0.28);
    box(m, 0.04, 0.06, 0.05, dark, 0, rh * 0.5 + 0.035, 0.02 + sl * 0.28);
  } else if (st.sight === 'reddot') {
    box(m, rw * 0.6, 0.1, 0.13, dark, 0, rh * 0.5 + 0.05, rl * 0.1);
    box(m, rw * 0.46, 0.055, 0.015, 0x9fe8ff, 0, rh * 0.5 + 0.06, rl * 0.1 + 0.07);
  } else if (st.sight === 'carry') {
    box(m, rw * 0.2, 0.06, rl * 0.5, dark, 0, rh * 0.5 + 0.07, rl * 0.06);
    box(m, 0.04, 0.09, 0.04, dark, 0, rh * 0.5 + 0.04, rl * 0.28);
    box(m, 0.04, 0.09, 0.04, dark, 0, rh * 0.5 + 0.04, -rl * 0.16);
  } else {
    box(m, 0.02, 0.055, 0.02, accent, 0, rh * 0.5 + 0.025, front - 0.04);
    box(m, 0.05, 0.045, 0.02, accent, 0, rh * 0.5 + 0.02, rear + 0.02);
  }

  if (st.extra === 'pump') {
    box(m, rw * 0.95, rh * 0.7, rl * 0.34, wood, 0, -rh * 0.32, front + st.bl * 0.34);
    box(m, rw * 1.02, 0.025, rl * 0.08, dark, 0, rh * 0.02, front + st.bl * 0.34);
  }
  if (st.extra === 'bipod') {
    box(m, 0.03, rh * 1.9, 0.03, dark, -rw * 0.6, -rh * 1.1, front - st.bl * 0.1, 0, 0, 0.3);
    box(m, 0.03, rh * 1.9, 0.03, dark, rw * 0.6, -rh * 1.1, front - st.bl * 0.1, 0, 0, -0.3);
  }
  if (st.extra === 'antenna') {
    cyl(m, 0.008, 0.006, rh * 2.2, dark, -rw * 0.5, rh * 1.4, rear + rl * 0.12, 'y', 6);
    box(m, 0.02, 0.02, 0.02, accent, -rw * 0.5, rh * 2.5, rear + rl * 0.12);
  }
  if (st.extra === 'hook') {
    box(m, 0.04, 0.04, rl * 0.2, dark, rw * 0.62, rh * 0.1, front - rl * 0.18);
    box(m, 0.03, 0.03, 0.12, accent, rw * 0.62, rh * 0.22, front - rl * 0.26);
  }
  if (st.extra === 'grip') {
    box(m, rw * 0.3, rh * 0.4, rl * 0.12, dark, 0, -rh * 0.75, rl * 0.3, 0.3);
  }

  return m;
}

// ---- a binary glTF, one mesh -------------------------------------------
function glb(m, name) {
  const pos = new Float32Array(m.pos);
  const nrm = new Float32Array(m.nrm);
  const col = new Float32Array(m.col);
  const idx = new Uint32Array(m.idx);
  const pad = (n) => (n + 3) & ~3;
  const views = [];
  const chunks = [];
  let offset = 0;
  const add = (array, target) => {
    const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    views.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, target });
    chunks.push(bytes);
    const padded = pad(bytes.length);
    if (padded > bytes.length) chunks.push(Buffer.alloc(padded - bytes.length));
    offset += padded;
    return views.length - 1;
  };
  const vPos = add(pos, 34962);
  const vNrm = add(nrm, 34962);
  const vCol = add(col, 34962);
  const vIdx = add(idx, 34963);

  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], pos[i + k]);
      max[k] = Math.max(max[k], pos[i + k]);
    }
  }

  const json = {
    asset: { version: '2.0', generator: 'Stormfall make-models' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name }],
    meshes: [{ name, primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, indices: 3 }] }],
    accessors: [
      { bufferView: vPos, componentType: 5126, count: pos.length / 3, type: 'VEC3', min, max },
      { bufferView: vNrm, componentType: 5126, count: nrm.length / 3, type: 'VEC3' },
      { bufferView: vCol, componentType: 5126, count: col.length / 3, type: 'VEC3' },
      { bufferView: vIdx, componentType: 5125, count: idx.length, type: 'SCALAR' },
    ],
    bufferViews: views,
    buffers: [{ byteLength: offset }],
  };

  let jsonBytes = Buffer.from(JSON.stringify(json), 'utf8');
  const jsonPad = pad(jsonBytes.length);
  if (jsonPad > jsonBytes.length) jsonBytes = Buffer.concat([jsonBytes, Buffer.alloc(jsonPad - jsonBytes.length, 0x20)]);
  const bin = Buffer.concat(chunks);

  const head = Buffer.alloc(12);
  head.writeUInt32LE(0x46546c67, 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(12 + 8 + jsonBytes.length + 8 + bin.length, 8);
  const jsonHead = Buffer.alloc(8);
  jsonHead.writeUInt32LE(jsonBytes.length, 0);
  jsonHead.writeUInt32LE(0x4e4f534a, 4);
  const binHead = Buffer.alloc(8);
  binHead.writeUInt32LE(bin.length, 0);
  binHead.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, jsonHead, jsonBytes, binHead, bin]);
}

// ---- write the pack -----------------------------------------------------
mkdirSync(OUT, { recursive: true });

function put(file, data) {
  if (FORCE || !existsSync(file)) writeFileSync(file, data);
  return statSync(file).size;
}

const manifest = {
  name: 'Stormfall gun models',
  pack: PACK,
  note: 'Binary glTF, one gun per file, drawn by tools/make-models.mjs. Put your own .glb over one and the game wears it.',
  guns: {},
};

let bytes = 0;
for (const key of Object.keys(SPEC)) {
  const st = SPEC[key];
  const file = key + '.glb';
  const size = put(join(OUT, file), glb(buildGun(st), key));
  manifest.guns[key] = { file, tip: st.tip || 0.6, size };
  bytes += size;
}

writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('models: ' + Object.keys(SPEC).length + ' guns, ' + Math.round(bytes / 1024) + ' KB in assets/models');
