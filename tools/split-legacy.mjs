#!/usr/bin/env node
/**
 * Splits the single-file Season 9 build into the desktop layout.
 *
 *   index.html (one file, <style> block + one module script)
 *      becomes
 *   index.html        the shell: markup, links and script tags only
 *   css/game.css      every rule, lifted out of the <style> block
 *   js/game.js        the game module, lifted out of the inline <script>
 *   js/boot.js        the boot watchdog
 *   vendor/…          three.js and peer.js, served from the app itself
 *
 * Run it from the repository root: `node tools/split-legacy.mjs`. It does
 * nothing once index.html is already the shell, so it is safe to run on every
 * build. To ship a newer single-file drop, put the new file at
 * legacy/index.single-file.html, restore a one-file index.html, and run it
 * again.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const shellPath = join(root, 'index.html');
const legacyPath = join(root, 'legacy/index.single-file.html');
const html = readFileSync(shellPath, 'utf8');

const STYLE_OPEN = '<style>';
const STYLE_CLOSE = '</style>';
const MODULE_OPEN = '<script type="module">';
const MODULE_CLOSE = '</script>';
const PEER_TAG = '<script src="https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js"></script>';
const THREE_CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
const BOOT_ANCHOR = '<script>\n  setTimeout(function () {';
const BOOT_ERROR = 'The 3D engine could not be loaded. Check your internet connection and reload this page.';

const lines = (text) => text.split('\n').length;

function bail(reason) {
  console.log('split: ' + reason);
  process.exit(0);
}

function swap(text, from, to) {
  if (!from || text.indexOf(from) < 0) throw new Error('split: could not find ' + JSON.stringify(from.slice(0, 70)));
  return text.replace(from, to);
}

if (html.indexOf(STYLE_OPEN) < 0 || html.indexOf(MODULE_OPEN) < 0) {
  bail('index.html is already the shell — nothing to split');
}

// ---- cut the pieces out of the single file --------------------------------
const styleStart = html.indexOf(STYLE_OPEN);
const styleEnd = html.indexOf(STYLE_CLOSE, styleStart);
if (styleEnd < 0) bail('the <style> block is never closed');
const styleBlock = html.slice(styleStart, styleEnd + STYLE_CLOSE.length);
const css = html.slice(styleStart + STYLE_OPEN.length, styleEnd).replace(/^\n/, '');

const moduleStart = html.lastIndexOf(MODULE_OPEN);
const moduleEnd = html.indexOf(MODULE_CLOSE, moduleStart);
if (moduleEnd < 0) bail('the module script is never closed');
const moduleBlock = html.slice(moduleStart, moduleEnd + MODULE_CLOSE.length);
const game = html.slice(moduleStart + MODULE_OPEN.length, moduleEnd).replace(/^\n/, '');

const bootStart = html.indexOf(BOOT_ANCHOR);
if (bootStart < 0) bail('the boot watchdog script is missing');
const bootEnd = html.indexOf(MODULE_CLOSE, bootStart) + MODULE_CLOSE.length;
const bootBlock = html.slice(bootStart, bootEnd);
const boot = bootBlock.slice('<script>'.length, -MODULE_CLOSE.length).replace(/^\n/, '');

// ---- write the pieces ----------------------------------------------------
mkdirSync(join(root, 'css'), { recursive: true });
mkdirSync(join(root, 'js'), { recursive: true });
mkdirSync(join(root, 'legacy'), { recursive: true });

// Keep the shipped single file, so the game can still be opened in one tab and
// so a future season drop has something to be compared against.
if (!existsSync(legacyPath)) copyFileSync(shellPath, legacyPath);

writeFileSync(join(root, 'css/game.css'),
  '/* Stormfall — Season 9. Every rule from the single-file build. */\n' + css.trim() + '\n');

writeFileSync(join(root, 'js/boot.js'),
  '/* Stormfall — Season 9. The boot watchdog: if the module has not started\n' +
  '   after nine seconds the game says so instead of showing a blue void. */\n' + boot.trim() + '\n');

writeFileSync(join(root, 'js/game.js'),
  '/* Stormfall — Season 9. The game: three.js world, movement, combat, bots,\n' +
  '   modes, meta progression and multiplayer. It was one inline module in a\n' +
  '   single index.html; it is still one module, now a file of its own. */\n' + game.trim() + '\n');

// ---- build the shell -----------------------------------------------------
const cssTags = [
  '<link rel="stylesheet" href="css/fonts.css">',
  '<link rel="stylesheet" href="css/game.css">',
].join('\n');

let shell = html;
shell = swap(shell, styleBlock, cssTags);
shell = swap(shell, bootBlock, '<script src="js/boot.js"></script>');
shell = swap(shell, PEER_TAG, '<script src="vendor/peerjs.min.js"></script>');
shell = swap(shell, THREE_CDN, './vendor/three.module.js');
shell = swap(shell, moduleBlock,
  '<script src="js/desktop.js"></script>\n<script type="module" src="js/game.js"></script>');
shell = swap(shell, BOOT_ERROR,
  'The 3D engine could not be loaded. Close Stormfall and start it again.');

writeFileSync(shellPath, shell);

console.log('split: css/game.css   ' + lines(css) + ' lines');
console.log('split: js/game.js     ' + lines(game) + ' lines');
console.log('split: js/boot.js     ' + lines(boot) + ' lines');
console.log('split: index.html is now the shell only');
