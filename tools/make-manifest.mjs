#!/usr/bin/env node
/**
 * Writes electron/files.json: the SHA-256 of every shipped file, so the
 * anti-cheat screen can hash them back on every start and catch a changed
 * game. Run it after the layout and the pack are generated, before the exe is
 * packed — the hashes are of the bytes that ship:
 *
 *   node tools/make-manifest.mjs
 *
 * No dependencies, and it is a build step only: an app without the manifest
 * (a repository run, `npm start` straight from a clone) simply has nothing
 * for the anti-cheat to check, so it passes.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = process.cwd();
const OUT = join(ROOT, 'electron', 'files.json');

/* Everything the launcher serves and the window needs. The manifest lists
   itself out: it cannot hash itself into trueness. */
const TREES = [
  'index.html',
  'splash.html',
  'launcher.html',
  'anticheat.html',
  'css',
  'js',
  'fonts',
  'vendor',
  'assets',
  'electron',
  'server/party-server.js',
];

const files = {};

function add(rel) {
  const file = join(ROOT, rel);
  let stat;
  try { stat = statSync(file); } catch (err) { return; }
  if (!stat.isFile()) return;
  files[rel.split('\\').join('/')] = createHash('sha256').update(readFileSync(file)).digest('hex');
}

function walk(rel) {
  const dir = join(ROOT, rel);
  let stat;
  try { stat = statSync(dir); } catch (err) { return; }
  if (stat.isFile()) { add(rel); return; }
  for (const name of readdirSync(dir)) {
    if (name === 'files.json' || name === 'node_modules' || name === '.git') continue;
    walk(join(rel, name));
  }
}

for (const tree of TREES) walk(tree);
delete files['electron/files.json'];

const version = (() => {
  try { return JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version; } catch (err) { return '0.0.0'; }
})();

writeFileSync(OUT, JSON.stringify({
  name: 'Stormfall build manifest',
  version,
  note: 'SHA-256 of the shipped files, written by tools/make-manifest.mjs. The anti-cheat hashes them back on every start.',
  files,
}, null, 2) + '\n');

console.log('manifest: ' + Object.keys(files).length + ' files hashed into electron/files.json');
if (!existsSync(OUT)) process.exit(1);