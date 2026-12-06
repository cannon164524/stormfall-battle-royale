# Stormfall — Season 9

A third-person battle royale. It used to be one `index.html` file with every
rule and every line of the game inside it; it is now a desktop game: a shell page,
an external stylesheet, a game module, vendored libraries and an Electron window,
packaged as a Windows exe by GitHub Actions.

## The exe

The build runs on GitHub's Windows machine and needs nothing installed here.

1. Open the **Actions** tab of this repository and pick the newest **Windows build**.
2. Download **stormfall-windows** from its Artifacts.
3. Unzip it and run one of the two:
   - `Stormfall Setup 9.0.0.exe` — the installer, with a desktop shortcut;
   - `Stormfall 9.0.0.exe` — the portable one, no install, just play.

The window opens fullscreen. `F11` is the window's and toggles fullscreen; the
game keeps the F row for its own keys. The profile is saved in the app's user
data, and `Shift+F11`-style browser tricks are not needed — there is no tab.

## Layout

| path | what it is |
|---|---|
| `index.html` | the shell: markup, links and script tags |
| `css/game.css` | every rule of the game |
| `css/fonts.css` | the webfonts, vendored |
| `js/game.js` | the game module: world, movement, combat, bots, modes, meta, multiplayer |
| `js/boot.js` | the boot watchdog |
| `js/desktop.js` | the desktop shell on the page's side: the fullscreen buttons set the window |
| `vendor/three.module.js` | three.js r160, from the app instead of a CDN |
| `vendor/peerjs.min.js` | peer.js 1.5.4, for the 6-digit rooms |
| `fonts/` | the woff2 files |
| `electron/` | the window: a loopback server, the menu-less frame, the preload bridge |
| `tools/split-legacy.mjs` | splits the shipped single file into the files above |
| `tools/make-icon.mjs` | draws `build/icon.ico` — the lime bolt on navy |
| `legacy/index.single-file.html` | the Season 9 build exactly as it shipped |
| `.github/workflows/windows.yml` | the Windows build |

## Running it here

The game is still a page, so it also runs in a browser — a static server over the
repository root, or the Run button. In the app, `npm start` (after `npm install`)
opens the same page in the window.

```bash
npm install
npm start        # the window
npm run dist:win # the exe, on Windows, into dist/
```

## Working on it

The game is `js/game.js`, the styles are `css/game.css`, the markup is the shell
`index.html`. The single-file build is kept in `legacy/` untouched: a new Season
drop that arrives as one file is split by putting it at
`legacy/index.single-file.html`, restoring a one-file `index.html`, and running
`node tools/split-legacy.mjs` — every build runs it too, and it does nothing once
the layout is split.

The browser-only fullscreen buttons ("a blank tab", "a new tab") set the window's
fullscreen instead when the game runs in the app.
