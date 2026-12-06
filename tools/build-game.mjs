#!/usr/bin/env node
/**
 * Joins src/game/*.js, in order, into js/game.js — the one module the shell
 * loads. The pieces are the sections of the game, split out by
 * tools/split-modules.mjs; joining them changes nothing: the module comes back
 * byte for byte. Every build runs it, and it leaves js/game.js alone until
 * src/game has something in it.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const dir = join(root, 'src/game');
const target = join(root, 'js/game.js');

const HEAD = [
  '/* Stormfall — Season 10. The game: three.js world, movement, combat, bots,',
  '   modes, meta progression and multiplayer. It was one inline module in a',
  '   single index.html; its sections are separate files in src/game, and this',
  '   is the one module they make. Everything before the first banner is',
  '   src/game/00-preamble.js. */',
  '',
].join('\n');

if (!existsSync(dir)) {
  console.log('game: src/game is not there, js/game.js is left as it is');
  process.exit(0);
}

const files = readdirSync(dir).filter((name) => name.endsWith('.js')).sort();
if (!files.length) {
  console.log('game: src/game is empty, js/game.js is left as it is');
  process.exit(0);
}

const module = files
  .map((name) => readFileSync(join(dir, name), 'utf8').replace(/\r\n?/g, '\n'))
  .join('');

if (module.indexOf("import * as THREE from 'three';") < 0) {
  console.log('game: src/game has no import line, js/game.js is left as it is');
  process.exit(0);
}

writeFileSync(target, HEAD + module);
console.log('game: js/game.js built from ' + files.length + ' files in src/game');
