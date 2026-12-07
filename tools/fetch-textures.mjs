#!/usr/bin/env node
/**
 * Fetches real, freely licensed photographs into assets/textures/real/, so the
 * whole map is textured with real ground — a beach, a meadow, a cliff, a
 * snowfield — and the props wear real planks, steel and leaves, instead of the
 * noise the drawn pack has.
 *
 * Poly Haven's textures are all CC0, so nothing here asks for attribution; the
 * name, the author and the licence of each one are written beside them into
 * assets/textures/real.json all the same, and listed in CREDITS.md. A file that
 * is already there is kept, so your own JPG over one stays. Run it from the
 * repository root: `node tools/fetch-textures.mjs`; every build runs it too,
 * and it does nothing when the files are there.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const OUT = join(ROOT, 'assets', 'textures', 'real');
const RECORD = join(ROOT, 'assets', 'textures', 'real.json');
const SIZE = '1k';   // 1024², which is what the game wears: a 1k sheet per material

// The asset each file comes from. A new material is a new line here.
const SOURCES = [
  { file: 'sand.jpg', asset: 'sand_03', name: 'Sand 03', of: 'beach sand', by: 'Poly Haven', licence: 'CC0' },
  { file: 'grass.jpg', asset: 'leafy_grass', name: 'Leafy Grass', of: 'a trampled meadow', by: 'Poly Haven', licence: 'CC0' },
  { file: 'rock.jpg', asset: 'rock_face_03', name: 'Rock Face 03', of: 'a rough cliff face', by: 'Poly Haven', licence: 'CC0' },
  { file: 'snow.jpg', asset: 'snow_02', name: 'Snow 02', of: 'fresh snow', by: 'Poly Haven', licence: 'CC0' },
  { file: 'wood.jpg', asset: 'plank_flooring_03', name: 'Plank Flooring 03', of: 'worn wooden boards', by: 'Poly Haven', licence: 'CC0' },
  { file: 'metal.jpg', asset: 'metal_plate', name: 'Metal Plate', of: 'a bare steel plate', by: 'Poly Haven', licence: 'CC0' },
  { file: 'leaves.jpg', asset: 'forest_ground_04', name: 'Forest Ground 04', of: 'a mossy forest floor', by: 'Poly Haven', licence: 'CC0' },
];

mkdirSync(OUT, { recursive: true });

let previous = { textures: [] };
try { previous = JSON.parse(readFileSync(RECORD, 'utf8')); } catch (e) { previous = { textures: [] }; }
const known = {};
(previous.textures || []).forEach((t) => { if (t && t.file) known[t.file] = t; });

const done = [];
const failed = [];

async function grab(source) {
  const file = join(OUT, source.file);
  const url = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/' + SIZE + '/' +
    source.asset + '/' + source.asset + '_diff_' + SIZE + '.jpg';
  const record = { file: source.file, name: source.name, of: source.of, by: source.by, licence: source.licence, url };

  // A file that is already there is kept — yours, or the one this tool fetched
  // last time. Only a file that is not a JPEG at all is fetched again.
  if (existsSync(file)) {
    const bytes = readFileSync(file);
    if (bytes.length > 20000 && bytes[0] === 0xff && bytes[1] === 0xd8) {
      done.push(Object.assign(record, {
        sha256: createHash('sha256').update(bytes).digest('hex'),
        bytes: bytes.length,
      }));
      return;
    }
  }

  try {
    const res = await fetch(url, { redirect: 'follow' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const bytes = Buffer.from(await res.arrayBuffer());
    // a page served where a picture was expected is not a texture
    if (bytes.length < 20000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error('not a JPEG');
    writeFileSync(file, bytes);
    done.push(Object.assign(record, {
      sha256: createHash('sha256').update(bytes).digest('hex'),
      bytes: bytes.length,
    }));
  } catch (err) {
    const why = err && err.message ? err.message : String(err);
    if (existsSync(file)) {
      // the drawn sheet in assets/textures/ stays the fallback, and the game
      // still has ground under it
      failed.push(source.file);
      console.log('textures: ' + source.file + ' was not fetched (' + why + '), the drawn sheet stays');
      return;
    }
    failed.push(source.file);
    console.log('textures: ' + source.file + ' was not fetched (' + why + ')');
  }
}

for (const source of SOURCES) await grab(source);

// A file kept from an earlier run stays in the record, so nothing is forgotten
for (const file of Object.keys(known)) {
  if (!done.some((t) => t.file === file) && existsSync(join(OUT, file))) done.push(known[file]);
}

writeFileSync(join(OUT, '..', 'real.json'), JSON.stringify({
  note: 'Fetched by tools/fetch-textures.mjs. Each photograph, its author and its licence are below, and in CREDITS.md.',
  textures: done,
}, null, 2) + '\n');

const bytes = done.reduce((a, t) => a + (t.bytes || 0), 0);
console.log('textures: ' + done.length + ' real photographs in assets/textures/real, ' +
  Math.round(bytes / 1024) + ' KB' + (failed.length ? ', ' + failed.length + ' missing' : ''));
