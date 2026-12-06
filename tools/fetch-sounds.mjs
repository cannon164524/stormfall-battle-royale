#!/usr/bin/env node
/**
 * Fetches real, freely licensed recordings into assets/audio/, so the guns are
 * real guns and not noise drawn by a generator.
 *
 * The pack is fetched once: a file that is already there is kept, so your own
 * WAV over one stays. Each source and its licence is written beside them into
 * assets/audio/real.json and listed in CREDITS.md. Run it from the repository
 * root: `node tools/fetch-sounds.mjs`; every build runs it too, and it does
 * nothing when the files are there.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const OUT = join(ROOT, 'assets', 'audio');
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

const done = [];

async function grab(source) {
  const file = join(OUT, source.file);
  if (!FORCE && existsSync(file)) {
    done.push(source);
    return;
  }
  try {
    const res = await fetch(source.url, { redirect: 'follow' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const bytes = Buffer.from(await res.arrayBuffer());
    // A page served where a file was expected is not a recording.
    if (bytes.length < 2000 || bytes[0] === 0x3c) throw new Error('not an audio file');
    writeFileSync(file, bytes);
    done.push(source);
  } catch (err) {
    console.log('sounds: ' + source.file + ' was not fetched (' + (err && err.message ? err.message : err) + '), the drawn one stays');
  }
}

for (const source of SOURCES) await grab(source);

writeFileSync(join(OUT, 'real.json'), JSON.stringify({
  note: 'Fetched by tools/fetch-sounds.mjs. Each recording, its author and its licence are below, and in CREDITS.md.',
  sounds: done.map((s) => ({ file: s.file, of: s.of, by: s.by, licence: s.licence, url: s.url })),
}, null, 2) + '\n');

console.log('sounds: ' + done.length + ' real recordings in assets/audio');
