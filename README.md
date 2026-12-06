# Stormfall — Season 10c

A third-person battle royale, v10.05PT. It used to be one `index.html` file with
every rule and every line of the game inside it; it is now a desktop game: a shell
page, an external stylesheet, a game module, vendored libraries and fonts, and an
Electron window — packaged as a Windows exe by GitHub Actions.

## The exe

The build runs on GitHub's Windows machine and needs nothing installed here.

1. Open the **Actions** tab and pick the newest **Windows build**.
2. Download **stormfall-windows** from its Artifacts.
3. Unzip it and run one of the two:
   - `Stormfall Setup 10.0.5.exe` — the installer, with a desktop shortcut;
   - `Stormfall 10.0.5.exe` — the portable one, no install, just play.

The window opens fullscreen. `F11` is the window's and toggles fullscreen; the
game keeps the F row for its own keys. The profile, the saved settings and the
ranked progress live in the app's user data, so they survive an update.

## Multiplayer

The window starts the game's own party relay — `server/party-server.js`, the same
file you can run on a PC with `node party-server.js` — and it listens on
`0.0.0.0:8787`. In the game, **MULTIPLAYER → PARTY SERVER**, paste:

| who | address |
|---|---|
| this PC | `ws://127.0.0.1:8787/party` |
| another PC on the same Wi-Fi | `ws://<this PC's IPv4>:8787/party` |

Tap **SAVE** on every PC, then **TEST** — it should say `YOUR SERVER · OK`. Allow
the app through the Windows firewall when it asks, so the other PC reaches it.
Over the internet, put a Cloudflare Tunnel in front of it and use the
`wss://…/party` address it prints: see `server/README.md`. **USE SUPABASE**
returns to the shared relay the browser build uses. A relay that cannot start is
no error — the game stays on Supabase, as it does in a tab.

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
| `fonts/` | the woff2 files |
| `electron/` | the window: a loopback server, the menu-less fullscreen frame, the preload bridge |
| `server/party-server.js` | the party relay, started with the window |
| `tools/split-legacy.mjs` | splits a shipped single file into the files above |
| `tools/make-icon.mjs` | draws `build/icon.ico` — the lime bolt on navy |
| `legacy/index.single-file.html` | the build exactly as it shipped, kept after the split |
| `.github/workflows/windows.yml` | the Windows build |

## Running it here

The game is still a page, so it also runs in a browser — a static server over the
repository root, or the Run button. In the app, `npm start` (after `npm install`)
opens the same page in the window, and `npm run party` runs the relay on its own.

```bash
npm install
npm start        # the window
npm run party    # just the relay, on :8787
npm run dist:win # the exe, on Windows, into dist/
```

## Working on it

The game is `js/game.js`, the styles are `css/game.css`, the markup is the shell
`index.html`. The shipped single file is kept in `legacy/` untouched: a new drop
that arrives as one file is split by putting it at
`legacy/index.single-file.html`, restoring a one-file `index.html`, and running
`node tools/split-legacy.mjs` — every build runs it too, and it does nothing once
the layout is split.

The browser-only fullscreen buttons ("a blank tab", "a new tab") set the window's
fullscreen instead when the game runs in the app.
