#!/usr/bin/env node
/**
 * Fetches the real models, textures and sky the Godot Windows build wears into
 * godot/art (and the Poly Haven ground photographs the web build shares in
 * assets/textures/real). Every entry is CC0, and its author, pack and licence
 * live in tools/godot-art-list.mjs and CREDITS.md. A file that is already there
 * is kept, so your own art over one stays. Run it from the repository root:
 * `node tools/fetch-godot-art.mjs`.
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import ART from './godot-art-list.mjs';

const ROOT = process.cwd();
let fetched = 0;
let kept = 0;
let failed = 0;

for (const entry of ART) {
  const file = join(ROOT, entry.from);
  if (existsSync(file) && statSync(file).size >= entry.min) {
    kept += 1;
    continue;
  }
  try {
    const res = await fetch(entry.url, { redirect: 'follow' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length < entry.min) throw new Error('only ' + bytes.length + ' bytes');
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, bytes);
    fetched += 1;
  } catch (err) {
    failed += 1;
    const why = err && err.message ? err.message : String(err);
    console.log('art: ' + entry.from + ' was not fetched (' + why + ')');
  }
}

console.log(`art: ${kept} kept, ${fetched} fetched, ${failed} missing of ${ART.length}`);
if (failed) process.exitCode = 1;
