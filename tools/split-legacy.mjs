#!/usr/bin/env node
/**
 * Splits the single-file Season 10 build into the desktop layout.
 *
 *   index.html (one file, <style> block + one module script)
 *      becomes
 *   index.html        the shell: markup, links and script tags only
 *   css/game.css      every rule, lifted out of the <style> block
 *   js/game.js        the game module, lifted out of the inline <script>
 *   js/boot.js        the boot watchdog
 *   vendor/…          three.js and peer.js, served from the app itself
 *
 * Run it from the repository root: `node tools/split-legacy.mjs`. It writes
 * legacy/split-report.txt saying what it found either way, so nothing hides
 * the reason a build stayed unsplit. It does nothing once index.html is
 * already the shell, so it is safe to run on every build. To ship a newer
 * single-file drop, put the new file at legacy/index.single-file.html,
 * restore a one-file index.html, and run it again.
 *
 * Everything is read and written with LF line endings: a Windows checkout
 * turns the file into CRLF, and the markers below are found by exact text.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const shellPath = join(root, 'index.html');
const legacyPath = join(root, 'legacy/index.single-file.html');
const reportPath = join(root, 'legacy/split-report.txt');

const STYLE_OPEN = '<style>';
const STYLE_CLOSE = '</style>';
const MODULE_OPEN = '<script type="module">';
const MODULE_CLOSE = '</script>';
const BOOT_OPEN = '<script>'; // the only bare <script>: the boot watchdog
const PEER_TAG = '<script src="https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js"></script>';
const THREE_CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
const BOOT_ERROR = 'The 3D engine could not be loaded. Check your internet connection and reload this page.';

const raw = readFileSync(shellPath, 'utf8');
const html = raw.replace(/\r\n?/g, '\n'); // LF everywhere, and in the output
const crlf = raw.length !== html.length;

const lines = (text) => text.split('\n').length;
const lineOf = (index) => (index < 0 ? '—' : String(html.slice(0, index).split('\n').length));
const lf = (text) => text.replace(/\r\n?/g, '\n');

mkdirSync(join(root, 'legacy'), { recursive: true });

function report(result, extra) {
  const head = [
    'Stormfall — the split of the single-file Season 10 build',
    '',
    'index.html         ' + raw.length + ' bytes, ' + lines(html) + ' lines, ' + (crlf ? 'CRLF' : 'LF') + ' on disk',
    '<style>            line ' + lineOf(html.indexOf(STYLE_OPEN)),
    'module script      line ' + lineOf(html.indexOf(MODULE_OPEN)),
    'boot watchdog      line ' + lineOf(html.indexOf(BOOT_OPEN)),
    '',
    'result             ' + result,
  ];
  writeFileSync(reportPath, head.concat(extra || [], ['']).join('\n'));
}

function bail(reason) {
  report(reason);
  console.log('split: ' + reason);
  process.exit(0);
}

function swap(text, from, to) {
  if (!from || text.indexOf(from) < 0) throw new Error('split: could not find ' + JSON.stringify(from.slice(0, 70)));
  return text.replace(from, to);
}

if (html.indexOf(STYLE_OPEN) < 0 || html.indexOf(MODULE_OPEN) < 0) {
  bail('already split — index.html is the shell, nothing to lift out');
}

// ---- cut the pieces out of the single file --------------------------------
const styleStart = html.indexOf(STYLE_OPEN);
const styleEnd = html.indexOf(STYLE_CLOSE, styleStart);
if (styleEnd < 0) bail('the <style> block is never closed');
const styleBlock = html.slice(styleStart, styleEnd + STYLE_CLOSE.length);
const css = lf(html.slice(styleStart + STYLE_OPEN.length, styleEnd)).replace(/^\n+/, '');

const moduleStart = html.lastIndexOf(MODULE_OPEN);
const moduleEnd = html.indexOf(MODULE_CLOSE, moduleStart);
if (moduleStart < 0 || moduleEnd < 0) bail('the module script is never closed');
const moduleBlock = html.slice(moduleStart, moduleEnd + MODULE_CLOSE.length);
const game = lf(html.slice(moduleStart + MODULE_OPEN.length, moduleEnd)).replace(/^\n+/, '');

const bootStart = html.indexOf(BOOT_OPEN);
if (bootStart < 0) bail('the boot watchdog script is missing');
const bootEnd = html.indexOf(MODULE_CLOSE, bootStart);
if (bootEnd < 0) bail('the boot watchdog script is never closed');
const bootBlock = html.slice(bootStart, bootEnd + MODULE_CLOSE.length);
const boot = lf(bootBlock.slice(BOOT_OPEN.length, -MODULE_CLOSE.length)).replace(/^\n+/, '');

// ---- write the pieces ----------------------------------------------------
mkdirSync(join(root, 'css'), { recursive: true });
mkdirSync(join(root, 'js'), { recursive: true });

// Keep the shipped single file, so the game can still be opened in one tab and
// so a future season drop has something to be compared against.
if (!existsSync(legacyPath)) writeFileSync(legacyPath, html);

writeFileSync(join(root, 'css/game.css'),
  '/* Stormfall — Season 10. Every rule from the single-file build. */\n' + css.trim() + '\n');

writeFileSync(join(root, 'js/boot.js'),
  '/* Stormfall — Season 10. The boot watchdog: if the module has not started\n' +
  '   after nine seconds the game says so instead of showing a blue void. */\n' + boot.trim() + '\n');

writeFileSync(join(root, 'js/game.js'),
  '/* Stormfall — Season 10. The game: three.js world, movement, combat, bots,\n' +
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
// season 9 loaded peer.js from a CDN; season 10c has no peer.js at all.
if (shell.indexOf(PEER_TAG) >= 0) {
  shell = swap(shell, PEER_TAG, '<script src="vendor/peerjs.min.js"></script>');
}
shell = swap(shell, THREE_CDN, './vendor/three.module.js');
shell = swap(shell, moduleBlock,
  '<script src="js/desktop.js"></script>\n<script type="module" src="js/game.js"></script>');
shell = swap(shell, BOOT_ERROR,
  'The 3D engine could not be loaded. Close Stormfall and start it again.');

writeFileSync(shellPath, lf(shell));

report('split', [
  '',
  'css/game.css       ' + lines(css) + ' lines',
  'js/game.js         ' + lines(game) + ' lines',
  'js/boot.js         ' + lines(boot) + ' lines',
  'index.html         ' + lines(shell) + ' lines — the shell',
  'legacy/…           the single file, kept',
]);

console.log('split: css/game.css ' + lines(css) + ' lines, js/game.js ' + lines(game) + ' lines');
console.log('split: index.html is now the shell only');
