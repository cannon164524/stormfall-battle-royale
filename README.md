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
   - `Stormfall Setup 10.0.13.exe` — the installer, with a desktop shortcut;
   - `Stormfall 10.0.13.exe` — the portable one, no install, just play.

The `10.0.13` is the version in `package.json`; every build names its exes,
its release and its update check with it, and the game shows the same number in
its lobby chip and in its What's New card.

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
| `splash.html` | the frame shown while the island opens |
| `css/game.css` | every rule of the game |
| `css/fonts.css` | the webfonts, vendored |
| `src/game/` | the game by section: config, weapons, bots, modes, HUD, net, one file each |
| `js/game.js` | the one module the shell loads, joined from `src/game/` by every build |
| `js/boot.js` | the boot watchdog |
| `js/desktop.js` | the desktop shell on the page's side: the fullscreen buttons, the UI sounds, the lobby backdrop |
| `assets/` | the pack: textures, the splash and menu art, the tray icon, the WAV sounds |
| `assets/models/` | the guns: one real `.glb` per flooded gun, and a manifest that lists them |
| `vendor/three.module.js` | three.js r160, from the app instead of a CDN |
| `fonts/` | the woff2 files |
| `electron/` | the window: a loopback server, the menu, the tray, profile backup and restore, deep links, updates |
| `server/party-server.js` | the party relay, started with the window |
| `tools/split-legacy.mjs` | splits a shipped single file into the files above |
| `tools/split-modules.mjs` | cuts `js/game.js` into `src/game/`, checking the pieces join back exactly |
| `tools/build-game.mjs` | joins `src/game/` into `js/game.js` |
| `tools/make-assets.mjs` | draws `assets/`: textures, art and sounds, in Node, with no dependencies |
| `tools/make-models.mjs` | draws `assets/models/`: one real `.glb` per flooded gun |
| `tools/make-icon.mjs` | draws `build/icon.ico` — the lime bolt on navy |
| `legacy/index.single-file.html` | the build exactly as it shipped, kept after the split |
| `.github/workflows/windows.yml` | the Windows build |
| `.github/workflows/release.yml` | a tag: builds and publishes the release the app updates from |

## Assets

`assets/` is a real folder of real files — textures (`assets/textures/*.png`,
tileable), art (`splash.png`, `menu.png`, `tray.png`, `icon.png`) and sounds
(`assets/audio/*.wav`) — instead of everything being drawn inside the page. The
window shows `splash.png` while the island opens and puts `tray.png` in the tray;
`js/desktop.js` plays `ui-click.wav` and `ui-switch.wav` and sets `menu.png` and
`water.png` under the lobby. The game plays the pack too: the sea is
`assets/textures/water.png`, the island is `assets/textures/ground.png`
(repeated 72× over the terrain, multiplied under its palette), and every house,
container, crate, tree and wall — one material per colour in `mat()` — wears the
sheet its own hue picks: `light-wood`, `light-metal`, `light-grass`,
`light-rock`, `light-hull` or `light-snow`. So the world is textured by what it
is made of, not flat colour.

The sounds are real sounds, not beeps: each one is layers of *noise* shaped by
band filters and envelopes, and nothing is a bare tone. A gunshot is the crack of
the muzzle (a few milliseconds), the body of the blast, the low push behind it,
the room answering, and the action cycling after it — the pistol, the rifle, the
shotgun (with its shells) and the sniper (with its long tail) each have their
own. A hit is a dull thud in flesh, a metal ring on a shield; a reload is four
mechanical ticks and a slide. **Every gun has its own shot**: one file per gun,
drawn from its own bore, barrel and stock, and the pack's manifest lists them,
so a gun with a new body is a new file. A mythic or an exotic fires the shot of
the gun it is made from. `switch`, `unlock`, `reload`, `hit`, `shieldHit`,
`hurt`, `death`, `elim`, `pickup`, `throw`, `bodyfall`, `respawn`, `land`,
`crash`, `dash`, `slide`, `mantle` and `storm` play their file, and a kind the
pack has no file for keeps its synthetic sound.

The pack is drawn by `node tools/make-assets.mjs` on every build, and **a file
that is already there is kept**: put your own PNG, WAV or `.glb` over one and it
is what ships. `node tools/make-assets.mjs --force` redraws the lot, and
`assets/manifest.json` lists every file and its size.

## The guns

The guns used to be boxes and cylinders assembled in `js/game.js`. They are real
model files now: `assets/models/<gun>.glb`, one binary glTF per flooded gun,
drawn by `node tools/make-models.mjs` from the same numbers the game uses
(`FLOOD_GUN_3D` in `src/game/11-player.js`) and carrying their own positions,
normals and vertex colours. `34-asset-preload.js` parses them back with a small
glTF reader and `buildWeaponModel` wears the file instead of the primitives; a
gun whose file fails to load keeps its primitive model, so nothing goes missing.
A mythic or exotic copy wears the same mesh in its own tint.

The `.glb` is a normal glTF binary, so it opens in Blender: put your own model
over `silt.glb`, `ranger.glb`, and so on — or add a file and a line to
`assets/models/manifest.json`, which lists each gun and its muzzle — and the game
wears it. A file that is already there is kept; `node tools/make-models.mjs
--force` redraws the pack.

## Modules

`js/game.js` is one 22,000-line module, so it is cut into `src/game/` by its
section banners — config, weapons, bots, modes, HUD, meta, net, one file each.
`tools/split-modules.mjs` cuts it and checks the pieces join back byte for byte;
`tools/build-game.mjs` joins them on every build, so nothing has to import
anything and the game is exactly the same.

## The window

Beyond playing the page, the app is a window: **Stormfall**, **Game** and **Help**
menus (fullscreen, reload, `Check for updates…`, `Back up profile…` and
`Restore profile…` through file dialogs, the data folder, controls, the relay
address), a tray, and `stormfall://room/123456` links that put the code on the
clipboard. When a friend joins your room, Windows shows a notification.

**Every start checks for updates, and every change is a release.** Each push
builds the exe, moves the in-game version and the What's New notes, then
publishes the release for the version in `package.json` (`v10.0.13` today) with
the exes and `latest.yml`; a push of a version that is already published leaves
that release alone. So shipping is two lines:

```bash
# bump "version" in package.json, VERSION in src/game/27-match-flow.js and the
# note in index.html, then
git add -A && git commit -m "…" && git push
```

The update is **in the game**, not a Windows dialog: a bar at the top of the
page in the HUD's own style says `10.0.14 IS OUT · 86 MB`, and **GET downloads
it into the app** with a progress bar in the bar. `RESTART` then installs it:

- an **installed copy** lets electron-updater download and run the installer;
- a **portable copy** downloads the new exe itself and swaps it in once the game
  has quit — a small `cmd` waits for the game and starts the new exe.

Nothing opens in a browser; if the download cannot run (no `latest.yml`, no
network) the bar says so and offers the release page instead. A tag still works
as a manual rebuild of its version (`git tag v10.0.14 && git push origin v10.0.14`),
through `release.yml`. The version and the tag must match the build, or a copy
keeps prompting for a release it already has.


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
