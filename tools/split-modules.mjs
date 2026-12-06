#!/usr/bin/env node
/**
 * Splits js/game.js — one 22,000-line module — into src/game/*.js, one file
 * per section banner, so a piece of the game is a few hundred lines instead
 * of a whole file. Nothing changes for the game: tools/build-game.mjs joins
 * the files back, in order, byte for byte, into js/game.js.
 *
 * Run it from the repository root once: `node tools/split-modules.mjs`. It
 * reads the first banner to the last, checks that joining the pieces gives the
 * module back exactly, writes src/game/ and legacy/modules-report.txt, and
 * does nothing once src/game already exists. To split a new build, delete
 * src/game first. Every build runs it, so a fresh checkout lands here too.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const sourcePath = join(root, 'js/game.js');
const outDir = join(root, 'src/game');
const reportPath = join(root, 'legacy/modules-report.txt');

const HEADER = '/* =========================================================================\n   ';
const BANNER = /\/\* ={10,}\n\s{2,}([^\n]{1,80})\n\s+=+ \*\//g;

mkdirSync(join(root, 'legacy'), { recursive: true });

function report(text) {
  writeFileSync(reportPath, text + '\n');
}

function bail(reason) {
  report('Stormfall — the split of js/game.js into src/game\n\nresult             ' + reason);
  console.log('modules: ' + reason);
  process.exit(0);
}

if (existsSync(outDir)) {
  bail('already split — src/game exists; delete it to split again');
}

const source = readFileSync(sourcePath, 'utf8').replace(/\r\n?/g, '\n');
const marks = [];
BANNER.lastIndex = 0;
let found;
while ((found = BANNER.exec(source))) {
  marks.push({ at: found.index, title: found[1].trim() });
}
if (!marks.length) bail('no section banners found in js/game.js');

const pieces = [];
const preamble = source.slice(0, marks[0].at);
if (preamble.trim()) pieces.push({ name: '00-preamble.js', text: preamble });

marks.forEach((mark, index) => {
  const end = index + 1 < marks.length ? marks[index + 1].at : source.length;
  const slug = mark.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'section';
  const number = String(index + 1).padStart(2, '0');
  pieces.push({ name: number + '-' + slug + '.js', text: source.slice(mark.at, end) });
});

const joined = pieces.map((piece) => piece.text).join('');
if (joined !== source) bail('the pieces do not join back into the module — nothing was written');
if (joined.indexOf(HEADER) < 0) bail('the banners lost their meaning');

mkdirSync(outDir, { recursive: true });
let bytes = 0;
let lines = 0;
for (const piece of pieces) {
  writeFileSync(join(outDir, piece.name), piece.text);
  bytes += Buffer.byteLength(piece.text);
  lines += piece.text.split('\n').length;
}

const list = pieces.map((piece) =>
  piece.name.padEnd(30, ' ') + String(piece.text.split('\n').length).padStart(6, ' ') + ' lines');

report([
  'Stormfall — the split of js/game.js into src/game',
  '',
  'js/game.js         ' + lines + ' lines, ' + pieces.length + ' sections',
  'result             split, and the pieces join back byte for byte',
  '',
  ...list,
].join('\n'));

console.log('modules: ' + pieces.length + ' files in src/game, ' + lines + ' lines');
