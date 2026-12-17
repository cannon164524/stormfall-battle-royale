#!/usr/bin/env node
/**
 * Builds the game as one HTML file: the shell with the stylesheets, the boot
 * watchdog, the desktop shims, three.js and the whole module inlined — the
 * shape the game shipped in before it became a desktop app.
 *
 * It is the same source the Windows build uses; nothing is duplicated, and
 * nothing is fetched: the file plays offline and straight from a file:// path.
 * It carries no texture either — there is no assets/ beside it — so the whole
 * game is drawn in flat colour, while the Windows build ships the pack.
 * The output is a build artifact (dist/stormfall.html), never a committed file:
 * the release attaches it as Stormfall-<version>.html beside the exes.
 *
 * The module is parsed before anything is written: a file that cannot start is
 * worse than a build that stops here.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const root = process.cwd();
const read = (p) => {
  const file = join(root, p);
  if (!existsSync(file)) {
    console.error('single file: ' + p + ' is missing');
    process.exit(1);
  }
  return readFileSync(file, 'utf8').replace(/\r\n?/g, '\n');
};

const pkg = JSON.parse(read('package.json'));
const version = pkg.version;

let html = read('index.html');

/* The page is one file with nothing beside it, so a font it names by path is a
   font it does not have: each url('../fonts/…') is replaced by the file itself,
   written in as a data URI, so the game wears its own type from a file:// path
   with the network off. A font the stylesheet names and the build cannot find
   stops the build here rather than shipping a page in the fallback face. */
const FONT_URL = /url\('\.\.\/fonts\/([^']+)'\)/g;
function inlineFonts(source) {
  return source.replace(FONT_URL, (all, name) => {
    const file = join(root, 'fonts', name);
    if (!existsSync(file)) {
      console.error('single file: fonts/' + name + ' is missing');
      process.exit(1);
    }
    const type = name.endsWith('.woff2') ? 'woff2' : 'woff';
    return "url('data:font/" + type + ';base64,' + readFileSync(file).toString('base64') + "')";
  });
}

const css = inlineFonts(read('css/fonts.css') + '\n' + read('css/game.css'));
const watchdog = read('js/boot.js');
const desktop = read('js/desktop.js');
let game = read('js/game.js');
const three = read('vendor/three.module.js');

const THREE_IMPORT = "import * as THREE from 'three';";
if (game.indexOf(THREE_IMPORT) < 0) {
  console.error('single file: js/game.js has no three import — run tools/build-game.mjs first');
  process.exit(1);
}

/* The page is one file with no assets/ beside it, so the textures it would
   fetch are not there and the drawn sheets it would fall back to are not wanted:
   the page says so instead, and the island, the sea, the props and the guns are
   drawn in flat colour. The Windows build ships the pack with the real
   photographs and never sets this. */
const TEXTURE_SWITCH = 'const NO_TEXTURES = false;';
if (game.indexOf(TEXTURE_SWITCH) < 0) {
  console.error('single file: js/game.js no longer has the texture switch the build expects');
  process.exit(1);
}
game = game.replace(TEXTURE_SWITCH, 'const NO_TEXTURES = true;');

/* The page is the build for PCs and Chromebooks — a browser tab on an
   integrated GPU — so it alone starts on the lighter profile: a smaller render
   target, a 105 m draw distance, no antialiasing, fewer effect particles and a
   faster adaptive ladder. The exe keeps its own numbers and never sets this. */
const PAGE_SWITCH = 'const PAGE_BUILD = false;';
if (game.indexOf(PAGE_SWITCH) < 0) {
  console.error('single file: js/game.js no longer has the page switch the build expects');
  process.exit(1);
}
game = game.replace(PAGE_SWITCH, 'const PAGE_BUILD = true;');

/* three.js goes in as it is, wrapped: its one `export { … }` becomes the object
   the wrapper returns, so the game reads `const THREE` exactly as it did from
   the module. Nothing is imported, so the file boots from a file:// path with
   no network — a remote module import is what used to leave it on "the 3D
   engine could not be loaded". */
function threeSource(source) {
  const at = source.lastIndexOf('\nexport {');
  if (at < 0) {
    console.error('single file: vendor/three.module.js has no export list');
    process.exit(1);
  }
  const head = source.slice(0, at);
  const tail = source.slice(at + 1);
  const open = tail.indexOf('{');
  const close = tail.lastIndexOf('}');
  if (open < 0 || close < open) {
    console.error('single file: the three.js export list cannot be read');
    process.exit(1);
  }
  const names = tail.slice(open + 1, close).split(',').map((s) => s.trim()).filter(Boolean)
    .map((s) => {
      const m = /^([\w$]+)\s+as\s+([\w$]+)$/.exec(s);
      return m ? m[1] + ': ' + m[2] : s;
    });
  return '(function () {\n\'use strict\';\n' + head + '\nreturn { ' + names.join(', ') + ' };\n})()';
}

/* An inline <script> ends at the first "</script", wherever it appears, and an
   inline <style> at the first "</style". Nothing in this project writes those
   closing tags inside its own code, so both are checked rather than mangled:
   a CSS file cannot escape one, and silently shipping a truncated game is the
   one failure this tool must never allow. */
function guard(text, closing, label) {
  if (new RegExp('</' + closing, 'i').test(text)) {
    console.error('single file: ' + label + ' contains </' + closing + ', which would end the inline block');
    process.exit(1);
  }
}
guard(css, 'style', 'the stylesheets');
guard(watchdog, 'script', 'js/boot.js');
guard(desktop, 'script', 'js/desktop.js');
guard(game, 'script', 'js/game.js');
guard(three, 'script', 'vendor/three.module.js');

/* The wrapped three.js is a plain function expression — no export list, which a
   vm.Script cannot hold — so it is what gets parsed and what gets inlined. */
const threeJs = threeSource(three);
guard(threeJs, 'script', 'the inlined three.js');

/* The module is parsed with its import lines lifted out: the real module keeps
   them, but a syntax error is what this is looking for, and that is the same
   either way. Top-level await is allowed by wrapping the body in a function. */
function parseCheck(source, label) {
  const body = source.replace(/^\s*import\s[^;]*;\s*$/gm, '');
  try {
    new vm.Script('(async () => {\n' + body + '\n})');
  } catch (e) {
    console.error('single file: ' + (label || 'the module') + ' does not parse — ' + (e && e.message ? e.message : e));
    process.exit(1);
  }
}
parseCheck(game, 'js/game.js');
parseCheck(threeJs, 'the inlined three.js');

function swap(needle, replacement, label) {
  const at = html.indexOf(needle);
  if (at < 0) {
    console.error('single file: index.html no longer has the ' + label + ' the build expects');
    process.exit(1);
  }
  html = html.slice(0, at) + replacement + html.slice(at + needle.length);
}

swap(
  '<link rel="stylesheet" href="css/fonts.css">\n<link rel="stylesheet" href="css/game.css">',
  '<style>\n' + css + '\n</style>',
  'stylesheet links'
);

swap(
  '<script src="js/boot.js"></script>',
  '<script>\n' + watchdog + '\n</script>',
  'boot watchdog tag'
);

swap(
  '<script type="importmap">\n{ "imports": { "three": "./vendor/three.module.js" } }\n</script>',
  '<!-- three.js is inlined below: no import map and no network -->',
  'import map'
);

swap(
  '<script src="js/desktop.js"></script>',
  '<script>\n' + desktop + '\n</script>',
  'desktop shim tag'
);

swap(
  '<script type="module" src="js/game.js"></script>',
  '<script type="module">\nconst THREE = ' + threeJs + ';\n' +
    game.replace(THREE_IMPORT, '/* three.js is the const above */') + '\n</script>',
  'game module tag'
);

/* The title carries the build, so two downloaded files are told apart. */
html = html.replace('<title>Stormfall — Battle Royale</title>',
  '<title>Stormfall — Battle Royale ' + version + '</title>');

const outDir = join(root, 'dist');
mkdirSync(outDir, { recursive: true });
const out = join(outDir, 'stormfall.html');
writeFileSync(out, html);

const mb = (Buffer.byteLength(html) / (1024 * 1024)).toFixed(2);
console.log('single file: dist/stormfall.html — ' + mb + ' MB, Stormfall ' + version +
  ' (three.js inlined, no import and no CDN, flat colour and no textures)');
