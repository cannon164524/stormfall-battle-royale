# Stormfall — Season 10c

A third-person battle royale, v10.0.23PT. It used to be one `index.html` file with
every rule and every line of the game inside it; it is now a desktop game: a
launcher in the Epic Games Launcher's shape, an anti-cheat screen, the game as a
shell page with an external stylesheet and module, vendored libraries and fonts,
and an Electron window — packaged as a Windows exe by GitHub Actions.

## The exe

The build runs on GitHub's Windows machine and needs nothing installed here.

1. Open the **Actions** tab and pick the newest **Windows build**.
2. Download **stormfall-windows** from its Artifacts.
3. Unzip it and run one of the two:
   - `Stormfall Setup 10.0.23.exe` — the installer, which puts **Stormfall
     Launcher** on the desktop;
   - `Stormfall 10.0.23.exe` — the portable one, no install, just play.

The `10.0.23` is the version in `package.json`; every build names its exes,
its release and its update check with it, and the game shows the same number in
its lobby chip and in its What's New card. The exe is still named `Stormfall`,
so the updater keeps working; it is the *shortcut* that says Stormfall Launcher.

Every build produces **two** things from this one source: the Windows app
above, and `Stormfall 10.0.23.html` — the whole game as one page, with the
stylesheet, the watchdog and the 22,000-line module inlined and three.js from
the CDN. It sits on the same release page beside the two exes (and in the
`stormfall-html` artifact of every Actions run), and it needs no install and no
launcher: double-click it and play. It is built, never committed — `dist/` is
ignored. With no `assets/` folder beside it, every texture it cannot fetch is
drawn in the page instead, so the island and the props are still textured; the
exe keeps the real photographs.

The app opens **Stormfall Launcher**, not the game: a full copy of the Epic
Games Launcher's layout and palette (rail with Home · Store · Library, search,
friends and avatar, a poster library, a game page with hero art and a cyan
PLAY, a Downloads view) with Stormfall in it and nothing else. The game page
carries <b>all sixteen modes</b>, grouped the way the lobby groups them —
Battle Royale, Ranked, Arcade and the Season 10 modes — and picking one starts
it: PLAY then launches that mode, or <b>GAME DEFAULT</b> launches whatever the
game last queued. The game keeps its own mode picker untouched. The Store page is
the game's own item shop — the real one, in an iframe. The launcher reads the
profile straight from the shared origin: the avatar and the Settings row show
the signed-in account, and the game page shows V-Bucks, both RP ladders and the
battle pass, refreshed as you buy or sign in. The library works like the one it
copies and lists **games, with a mode as one**: Stormfall is the first tile and
each of the sixteen modes is a tile of its own, with its own poster, its own
heart and its own **▶ Launch** — a mode's tile opens the game page with that
mode picked, and launching it starts it. Search with a live count, the real
Favorites tab (the heart on a poster), grid and list views and the tile's `…`
menu all work on every tile, and the `…` menu runs **Verify files**, the same
SHA-256 check the anti-cheat runs, with a repair path when a file changed. Its
PLAY starts the game through the anti-cheat, and the game window
opens fullscreen; `F11` is the window's and toggles fullscreen, and the game
keeps the F row for its own keys. The launcher stays behind the game the way the
Epic one does, comes back the size and page it was left at, and closes with the
app. The profile, the saved settings and the ranked progress live in the app's
user data, so they survive an update.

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
| `launcher.html` | Stormfall Launcher: the Epic-style front end the app opens |
| `css/launcher.css` | the launcher's rules, in the Epic palette |
| `js/launcher.js` | the launcher's page side: pages, CTA, downloads, settings |
| `anticheat.html` | the screen the game opens at: the file check, then the game |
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
| `electron/` | the windows: a loopback server, the menu, the tray, profile backup and restore, deep links, the file check, updates |
| `electron/files.json` | the build manifest: SHA-256 of the shipped files the anti-cheat hashes back |
| `server/party-server.js` | the party relay, started with the app |
| `tools/split-legacy.mjs` | splits a shipped single file into the files above |
| `tools/split-modules.mjs` | cuts `js/game.js` into `src/game/`, checking the pieces join back exactly |
| `tools/build-game.mjs` | joins `src/game/` into `js/game.js` |
| `tools/build-single-file.mjs` | builds the one-page game: shell, styles and module inlined, three.js from the CDN |
| `tools/make-assets.mjs` | draws `assets/`: textures, art and sounds, in Node, with no dependencies |
| `tools/fetch-textures.mjs` | fetches the real photographs the map wears, into `assets/textures/real/` |
| `tools/make-models.mjs` | draws `assets/models/`: one real `.glb` per flooded gun |
| `tools/make-icon.mjs` | draws `build/icon.ico` — the lime bolt on navy |
| `tools/make-manifest.mjs` | writes `electron/files.json`: the SHA-256 of every shipped file, for the anti-cheat |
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

**The whole map is photographed.** The island is four real CC0 photographs —
beach sand, meadow grass, rock and snow — blended by what the ground is at each
point: `splatTerrainMaterial()` in `src/game/34-asset-preload.js` samples all
four in metres of world space and mixes in the season's palette as a tint, so
the beach is sand, the shallows are wet sand, the slopes are cliff and the
peaks are snow. Every house, container, crate, tree and wall wears one too,
picked by its own hue: wooden boards, steel, leaves, rock or snow. The sea is
`assets/textures/water.png`, and a build without the photographs keeps the
drawn sheets (`ground.png` and `light-*`), so the island is never untextured.

The photographs are fetched into `assets/textures/real/` by
`node tools/fetch-textures.mjs` on every build — CC0, from Poly Haven, listed
in `CREDITS.md` — and **a file that is already there is kept**: put your own
JPG over `sand.jpg`, and it is what ships. `node tools/fetch-textures.mjs
--force` fetches the whole set again.

The sounds are real sounds: the four gun bodies are **real recordings** — a .22
pistol, a .22 magnum rifle, a black-powder shotgun and a heavy rifle — plus a
real reload, a real shield hit and a real UI click, fetched once into
`assets/audio/` by `node tools/fetch-sounds.mjs` (their licences are in
`CREDITS.md`). Every gun plays the recording of its body at its own pitch and
weight, so no two guns sound the same, and a mythic or an exotic fires the shot
of the gun it is made from. Hits, footsteps, the storm, throws, the match end
and the other buttons are drawn by the tool; a kind the pack has no file for
keeps its drawn sound.

The pack is drawn by `node tools/make-assets.mjs` on every build, and **a file
that is already there is kept**: put your own PNG, WAV or `.glb` over one and it
is what ships. `node tools/make-assets.mjs --force` redraws the lot, and
`assets/manifest.json` lists every file and its size. The launcher's art is
drawn by it too: `cover.png` — the 2:3 library poster, Stormfall's own — and a
`cover-<mode>.png` for every mode the library lists, read out of
`js/launcher.js` so a new mode gets a poster without the tool knowing it, each
the same night sea in a hue of its own with the mode's name on it; and
`hero.png`, the wide banner on the game page, all with the lime bolt.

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

Beyond playing the page, the app is two windows: **Stormfall Launcher** (the
store, the library, the game page and the downloads) and the **game window**
(fullscreen). The launcher has **Stormfall**, **Game** and **Help** menus
(fullscreen, reload, `Check for updates…`, `Back up profile…` and
`Restore profile…` through file dialogs, the data folder, controls, the relay
address), a tray, and `stormfall://room/123456` links that put the code on the
clipboard and in the launcher's room card. When a friend joins your room,
Windows shows a notification. The party relay — `server/party-server.js` —
listens on `0.0.0.0:8787`, and the relay's state shows on the game page: paste
`ws://127.0.0.1:8787/party` under MULTIPLAYER → PARTY SERVER, SAVE, then TEST.

## The anti-cheat

The game window opens at `anticheat.html`, never at the game directly:
`tools/make-manifest.mjs` writes `electron/files.json` with the SHA-256 of every
shipped file at build time, and the screen hashes them back on every start. The
check list plays (`VERIFYING GAME FILES`, `CHECKING THE BUILD`, `HARDENING THE
RUNTIME`, `STARTING STORMFALL`) and then walks to the game. A file that does
not match the manifest stops the start: **GAME FILES FAILED VERIFICATION**, with
**REPAIR** (downloads the published build and installs it) and **QUIT** — there
is no "start anyway". A copy with no manifest — a repository run, `npm start`
straight from a clone — has nothing to check and passes, and the game still
runs in a browser, where the same screen plays without the file check.

**Every start checks for updates, and every change is a release.** Each push
builds the exe, moves the in-game version and the What's New notes, then
publishes the release for the version in `package.json` (`v10.0.23` today) with
the exes and `latest.yml`; a push of a version that is already published leaves
that release alone. So shipping is two lines:

```bash
# bump "version" in package.json, VERSION in src/game/27-match-flow.js and the
# note in index.html, then
git add -A && git commit -m "…" && git push
```

**The update lives in the launcher, not the game.** The launcher asks GitHub
whenever it opens; a newer release puts `UPDATE · 86 MB` on the PLAY button, and
**Downloads** holds the answer: a blue `#0074E4` progress bar with the
percentage, the release's own notes under it, a last-checked time, then
`RESTART`. The newest build says `This is the newest build`, and a check that
could not reach GitHub says why, never "you are up to date". **CHECK NOW** asks
again at once, and the Settings row opens Downloads with its check. An installed
copy lets electron-updater download and run the installer; a portable copy
downloads the new exe itself and swaps it in once the game has quit — a small
`cmd` waits for the game and starts the new exe. Nothing opens in a browser; if
the download cannot run (no `latest.yml`, no network) Downloads says why and
offers the release page instead. The game itself never asks GitHub and has no
update bar. A tag still works as a manual rebuild of its version (`git tag
v10.0.23 && git push origin v10.0.23`), through `release.yml`. The version and
the tag must match the build, or a copy keeps prompting for a release it already
has.


## Running it here

The game is still a page, so it also runs in a browser — a static server over the
repository root, or the Run button. `launcher.html` is a page too: the launcher
renders static, its PLAY walks to the anti-cheat screen and the game in the same
tab. In the app, `npm start` (after `npm install`) opens the same pages in the
window, and `npm run party` runs the relay on its own.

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
