#!/usr/bin/env node
/**
 * Builds the root web build into dist/: the real-art browser game the Run
 * button and its preview link serve. The page is the repository's own
 * index.html with js/game.js, the styles, the fonts, the asset pack, three.js
 * and the vendored loaders beside it, plus the real models, ground maps and
 * HDRI under godot/art that src/game/63-web-art.js loads.
 *
 * This is the multi-file browser build, not the one-file Chromebook page:
 * that one is dist/stormfall.html from tools/build-single-file.mjs, and it
 * still rides along on the release beside the exes. Here PAGE_BUILD and
 * NO_TEXTURES stay false, so the browser real-art layer and the full
 * PBR / shadow / bloom renderer are on.
 *
 * A site host that finds index.html at the root and a package.json "build"
 * script serves what that script wrote to dist/, so this is the file that
 * decides what the Run page looks like. The output is plain static files:
 * nothing here runs on a server.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = process.cwd();
const out = join(root, 'dist');

function fail(message) {
  console.error('web: ' + message);
  process.exit(1);
}

function need(rel) {
  const file = join(root, rel);
  if (!existsSync(file)) fail(rel + ' is missing — run the earlier build steps first');
  return file;
}

/* The shell, the module, the loaders and a few of the real files the browser
   real-art layer fetches. A checkout or a build that lost one of them stops
   here instead of serving a page that silently falls back to boxes. */
const REQUIRED = [
  'index.html',
  'css/fonts.css',
  'css/game.css',
  'js/boot.js',
  'js/desktop.js',
  'js/game.js',
  'vendor/three.module.js',
  'vendor/loaders/GLTFLoader.js',
  'vendor/loaders/RGBELoader.js',
  'vendor/utils/BufferGeometryUtils.js',
  'assets/models/manifest.json',
  'assets/textures/real/sand.jpg',
  'godot/art/models/characters/low-poly-soldier.glb',
  'godot/art/models/map/medieval-fantasy-inn.glb',
  'godot/art/models/rocks/rock_single_A.gltf',
  'godot/art/textures/ground/sand_normal.jpg',
  'godot/art/textures/sky/belfast_sunset_puresky_2k.hdr',
];
for (const rel of REQUIRED) need(rel);

/* These two switches are flipped only inside dist/stormfall.html, by
   tools/build-single-file.mjs. If js/game.js ever ships with either set, the
   browser page would wear the flat Chromebook look and no real art at all. */
const game = readFileSync(need('js/game.js'), 'utf8');
if (game.indexOf('const PAGE_BUILD = false;') < 0) {
  fail('js/game.js has PAGE_BUILD set — the browser page would be the light Chromebook build');
}
if (game.indexOf('const NO_TEXTURES = false;') < 0) {
  fail('js/game.js has NO_TEXTURES set — the browser page would be drawn in flat colour');
}
if (game.indexOf('function webArtWanted') < 0) {
  fail('js/game.js has no browser real-art layer — run tools/build-game.mjs first');
}

/* What the page fetches: the module and its styles and fonts, the vendored
   libraries, the pack (assets/) and the real art (godot/art/). Each is copied
   whole and replaced on every build, so no stale file from an older one stays
   in dist/. The single-file page dist/stormfall.html is left alone. */
const TREES = ['css', 'fonts', 'js', 'vendor', 'assets', 'godot/art'];
mkdirSync(out, { recursive: true });
for (const rel of TREES) {
  const from = join(root, rel);
  const to = join(out, rel);
  rmSync(to, { recursive: true, force: true });
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to, { recursive: true });
}
cpSync(join(root, 'index.html'), join(out, 'index.html'));

function measure(path) {
  const stat = statSync(path);
  if (stat.isFile()) return { files: 1, bytes: stat.size };
  let files = 0;
  let bytes = 0;
  for (const name of readdirSync(path)) {
    const m = measure(join(path, name));
    files += m.files;
    bytes += m.bytes;
  }
  return { files, bytes };
}

let total = { files: 1, bytes: statSync(join(out, 'index.html')).size };
for (const rel of TREES) {
  const m = measure(join(out, rel));
  total = { files: total.files + m.files, bytes: total.bytes + m.bytes };
}
const mb = (total.bytes / (1024 * 1024)).toFixed(1);
console.log('web: dist/ — the browser real-art build, ' + total.files + ' files, ' + mb + ' MB' +
  ' (multi-file shell, PBR renderer, real models and HDRI)');
