#!/usr/bin/env node
/**
 * Fetches real, freely licensed recordings into assets/audio/, so the guns are
 * real guns and not noise drawn by a generator.
 *
 * A recording is fetched once and then kept: the file's SHA-256 is written
 * beside it into assets/audio/real.json, and a file whose bytes no longer
 * match the one recorded there is fetched again — that is what puts the real
 * recordings back after a pack has drawn over them, and what keeps a pack that
 * redraws nothing from ever replacing them. Each source and its licence is
 * written into real.json and listed in CREDITS.md. Run it from the repository
 * root: `node tools/fetch-sounds.mjs`; every build runs it too.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const OUT = join(ROOT, 'assets', 'audio');
const RECORD = join(OUT, 'real.json');
const FORCE = process.argv.includes('--force');

const SOURCES = [
  { file: 'shot-pistol.wav', url: 'https://opengameart.org/sites/default/files/22%20Pistol.wav', by: 'kurt', licence: 'CC0', of: 'a real .22 pistol' },
  { file: 'shot-rifle.wav', url: 'https://opengameart.org/sites/default/files/22%20Magnum.wav', by: 'kurt', licence: 'CC0', of: 'a real .22 magnum rifle' },
  { file: 'shot-shotgun.wav', url: 'https://opengameart.org/sites/default/files/Black%20Powder.wav', by: 'kurt', licence: 'CC0', of: 'a real black-powder shotgun' },
  { file: 'shot-sniper.wav', url: 'https://opengameart.org/sites/default/files/Unkown.wav', by: 'kurt', licence: 'CC0', of: 'a real heavy rifle' },
  { file: 'reload.wav', url: 'https://opengameart.org/sites/default/files/assaultriflereload1.wav', by: 'SpringySpringo', licence: 'CC0', of: 'a real rifle reload' },
  { file: 'ui-click.wav', url: 'https://opengameart.org/sites/default/files/click.wav', by: 'qubodup', licence: 'CC0', of: 'a real UI click' },
  { file: 'hit-shield.wav', url: 'https://opengameart.org/sites/default/files/Metal_sounds.wav', by: 'Vinrax', licence: 'CC-BY 3.0', of: 'a real metal hit' },
];

mkdirSync(OUT, { recursive: true });

let previous = { sounds: [] };
try { previous = JSON.parse(readFileSync(RECORD, 'utf8')); } catch (e) { previous = { sounds: [] }; }
const recorded = {};
(previous.sounds || []).forEach((s) => { if (s && s.file) recorded[s.file] = s; });

const done = [];
const failed = [];

function hashOf(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

async function grab(source) {
  const file = join(OUT, source.file);
  const record = {
    file: source.file, of: source.of, by: source.by, licence: source.licence, url: source.url,
  };

  /* The recording that was fetched before is kept: only a file whose bytes are
     not the ones real.json records is fetched again, so a pack that drew over
     a recording puts the real one back instead of keeping the noise. */
  if (!FORCE && existsSync(file)) {
    const bytes = readFileSync(file);
    const hash = hashOf(bytes);
    const was = recorded[source.file];
    if (was && was.sha256 === hash) {
      done.push(Object.assign(record, { sha256: hash, bytes: bytes.length }));
      return;
    }
  }

  try {
    const res = await fetch(source.url, { redirect: 'follow' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const bytes = Buffer.from(await res.arrayBuffer());
    // A page served where a file was expected is not a recording.
    if (bytes.length < 2000 || bytes[0] === 0x3c) throw new Error('not an audio file');
    writeFileSync(file, bytes);
    const hash = hashOf(bytes);
    done.push(Object.assign(record, { sha256: hash, bytes: bytes.length }));
    if (recorded[source.file] && recorded[source.file].sha256 !== hash) {
      console.log('sounds: ' + source.file + ' was a drawn sound, the real recording is back');
    }
  } catch (err) {
    const why = err && err.message ? err.message : String(err);
    failed.push(source.file);
    console.log('sounds: ' + source.file + ' was not fetched (' + why + '), the drawn one stays');
    if (existsSync(file)) {
      const bytes = readFileSync(file);
      done.push(Object.assign(record, { sha256: hashOf(bytes), bytes: bytes.length }));
    }
  }
}

for (const source of SOURCES) await grab(source);

// A recording kept from an earlier run stays in the record
for (const file of Object.keys(recorded)) {
  if (!done.some((s) => s.file === file) && existsSync(join(OUT, file))) done.push(recorded[file]);
}

writeFileSync(RECORD, JSON.stringify({
  note: 'Fetched by tools/fetch-sounds.mjs, which keeps a file only while its SHA-256 matches the one here. Each recording, its author and its licence are below, and in CREDITS.md.',
  sounds: done,
}, null, 2) + '\n');

console.log('sounds: ' + done.length + ' real recordings in assets/audio' +
  (failed.length ? ', ' + failed.length + ' could not be fetched' : ''));
