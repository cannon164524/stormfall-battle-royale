# Stormfall — Chapter 2, Season 2

**[Download the native Windows solo preview](https://github.com/cannon164524/stormfall-battle-royale/releases/download/v12.32.0/Stormfall-Windows-12.32.0.exe)** · [Chromebook HTML](https://github.com/cannon164524/stormfall-battle-royale/releases/download/v12.32.0/Stormfall-12.32.0.html) · [Electron fallback](https://github.com/cannon164524/stormfall-battle-royale/releases/download/v12.32.0/Stormfall-12.32.0.exe)

Godot 4 runs the new native client, with independent local saves. See [native controls, development and parity](godot/README.md). The root web build opened in a browser (the Run page) is the real-art browser version: it loads the CC0 models and Poly Haven maps in `godot/art/` — animated characters, town buildings, trees, rocks, chests, the Emberwing dragon, ground normal/roughness maps and an HDRI — and turns on the PBR, shadow and bloom renderer from `src/game/36-windows-gfx.js` (`src/game/63-web-art.js`). The one-file Chromebook page (`tools/build-single-file.mjs`, PAGE_BUILD) and the Windows Electron exe (`html.desktop`) keep today's look. The browser real-art version is the site `tools/build-web.mjs` writes into `dist/` — the shell page with `js/game.js`, the pack, the vendored loaders and `godot/art/` beside it — which is what `npm run build` leaves for the Run button and the preview link to serve. The full web game, WebXR, party relay, original modes and launcher remain on the HTML/Electron path described below.

## HTML and Electron

A third-person battle royale, v12.32.0. It used to be one `index.html` file with
every rule and every line of the game inside it; it is now a desktop game: a
launcher in the Epic Games Launcher's shape, an anti-cheat screen, the game as a
shell page with an external stylesheet and module, vendored libraries and fonts,
and an Electron window — packaged as a Windows exe by GitHub Actions. Every
build also emits the whole game as one HTML page, beside the exes.

Chapter 2 is **The Sea Drained**: the Drowned Coast became a live caldera, the
Reload modes went back to the day-one island, and the drowned arsenal was
vaulted for a new set. Its second season, **The Rift Age**, tears the island
open: the rift gates become named portal places with rift zones of their own, a
Rift Storm opens on the sky above the safe ring, and Rift Rush races the gates
from the shore to the summit.

**FORTNITE** is its own game inside the shell, beside all of that: Fortnite's
loot pool at Fortnite's exact per-rarity numbers, its six rarities, its
consumables and utility, wood, brick and metal to build with, and the Mini BR
island under it. None of the chapter's systems reach it.

## The exe

The build runs on GitHub's Windows machine and needs nothing installed here.

1. Open the **Actions** tab and pick the newest **Windows build**.
2. Download **stormfall-windows** from its Artifacts.
3. Unzip it and run one of the two:
   - `Stormfall Setup 12.32.0.exe` — the installer, which puts **Stormfall
     Launcher** on the desktop;
   - `Stormfall 12.32.0.exe` — the portable one, no install, just play.

The `12.32.0` is the version in `package.json`; every build names its exes,
its release and its update check with it, and the game shows the same number in
its lobby chip and in its What's New card. The first number is the season: it
bumps by one whenever a new season opens, so Chapter 2 Season 1 ran
`11.0.0`–`11.34.0` and Season 2 opens at `12.0.0`. The second number counts up on
every change and runs past nine inside one season (`12.33.0` follows `12.32.0`);
the patch stays 0. The exe is still named `Stormfall`,
so the updater keeps working; it is the *shortcut* that says Stormfall Launcher.

Every build produces **two** things from this one source: the Windows app
above, and `Stormfall 12.32.0.html` — the whole game as one page, with the
stylesheet, the watchdog, three.js and the 22,000-line module inlined. It sits
on the same release page beside the two exes (and in the `stormfall-html`
artifact of every Actions run), and it needs no install and no launcher:
double-click it and play. It is built, never committed — `dist/` is ignored.
three.js is inlined, so there is no module import and no CDN: the file boots
from a `file://` path with the network off. The fonts are written in the same
way — every `url('../fonts/…')` in the stylesheets is replaced by the file as a
base64 data URI by `tools/build-single-file.mjs` — so the one page wears its
own type with nothing beside it.
**The page wears no texture at all.** It is one file with no `assets/` beside
it, so nothing it could fetch is there and nothing is drawn in the page either:
the island, the sea, the props and the guns are flat colour, which is what the
build sets `NO_TEXTURES` for in `src/game/34-asset-preload.js`. The exe ships
the pack and keeps every drawn sheet and real photograph.
**The page is the build for PCs and Chromebooks.** It is one file with nothing
to fetch, so it runs from `file://` in a Chromebook's browser with the network
off, and it alone is tuned for an integrated GPU: `PAGE_BUILD` (set by
`tools/build-single-file.mjs`) starts it at a **0.8× render target with no
antialiasing** and a **105 m** draw distance (the exe keeps 0.75×/140 m). Its
adaptive ladder trims the render scale gently — at most four steps of 0.045,
down to 0.62× rather than 0.45×, aiming at 55 fps in a 1 s window — and the rest
of the frames come from the lighter scene it draws: fewer trees and rocks on
the island, an opaque sea with no seabed plane under it, a 128-segment terrain
grid instead of 200, bot rigs drawn only within 62% of the draw distance and
skipped by the animator when culled, bots thinking a third of them a frame, a
HUD repainted 12 times a second and a minimap drawn four times a second,
smaller pools of tracers and travelling rounds, and a much lighter blur in the
gulag's room. It also culls by the view itself (`src/game/43-view-cull.js`):
every frame each bot rig, loot pile, chest, corpse, vehicle, supply crate and
prop outside the camera's frustum is hidden with its whole subtree, so the
renderer never walks it — three.js would otherwise still visit every mesh of a
rig to find out it is behind you — and a rig that is culled is skipped by the
animator too. The town is where it still dipped, so the page build cuts there
hardest: a house loses its decoration (seams, neon strips, signage and the roof
mast), a tree grows one cone and a boulder keeps no extra shards, and every
floor item is one coloured plate rather than its full gun model. The random
stream still runs to the end on both builds, so a mixed exe-and-page party
builds the same island. The exe keeps every number it had. Everything else
heavy lives in the exe: the pack, the real photographs and the match HUD's own
transitions.

**The Windows build's rendering layer** (`src/game/36-windows-gfx.js`, active only
in the Electron shell when `html.desktop` is set; the page build never touches
it) adds eleven effects on top of the core three renderer, with no add-ons:
procedural tileable noise sheets (`wgBuildNoise`) feed a world-space/triplanar
normal map, a roughness map and procedural ambient-occlusion shading on the PBR
materials, while terrain gets a baked slope/crevice AO term; a procedurally
generated sky/sun environment map gives the roughness and Fresnel responses
something to reflect. Soft directional shadows run `PCFSoftShadowMap` from the
sun with a texel-snapped orthographic box that follows the camera (2048 map,
1024 in Performance mode). Subsurface scattering is a wrap/back-light term on
foliage, warm materials and the Emberwing's wings; Fresnel rim light is added at
grazing angles on terrain, water, metal and characters. The sea gets a planar
reflection pass (mirrored camera about the water plane into a half-resolution
target, sampled with ripple-distorted screen coordinates and Fresnel weighting)
and animated world-space water caustics projected on everything below the
waterline. The Emberwing carries a raymarched ember/smoke volumetric fog volume
built from the 3D noise of the shared sheet. A full-screen post chain renders
the scene into a render target with depth, adds depth-based SSAO, extracts and
blurs bright pixels for **emissive bloom** (lava, fire, tracers, rifts, storm,
Emberwing) and composites to the screen. Everything scales down or falls back
with Performance mode and WebGL capabilities; VR keeps the upgraded materials,
shadows and world effects but skips the post chain and planar reflection.

The app opens **Stormfall Launcher**, not the game: a full copy of the Epic
Games Launcher's layout and palette (rail with Home · Store · Library, search,
friends and avatar, a poster library, a game page with hero art and a cyan
PLAY, a Downloads view) with Stormfall in it and nothing else. The game page
carries <b>all seventeen modes</b>, grouped the way the lobby groups them —
Battle Royale, Ranked, Arcade and the Season 10 modes — and picking one starts
it: PLAY then launches that mode, or <b>GAME DEFAULT</b> launches whatever the
game last queued. The game keeps its own mode picker untouched. The Store page is
the game's own item shop — the real one, in an iframe. The launcher reads the
profile straight from the shared origin: the avatar and the Settings row show
the signed-in account, and the game page shows V-Bucks, both RP ladders and the
battle pass, refreshed as you buy or sign in. The library works like the one it
copies and lists **games, with a mode as one**: Stormfall is the first tile and
each of the seventeen modes is a tile of its own, with its own poster, its own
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

## The look

The game's interface wears **UI 14 · Infinite** — the last layer in
`css/game.css`, scoped under `body.ui14` (a class on the page's body). It is a
copy of the front end Fortnite Infinite (Chapter 8, Season 1) ships, measured
off 1920×1080 captures, and it replaces the sidebar shape rather than restyling
it:

- **The lobby is the key art.** Full-bleed: a violet nebula sky, two golden
  arcs sweeping across it, a starfield, and a dark mirror floor along the
  bottom. Your outfit stands centred on a bright disc with the party's name
  plate above its head (a red class badge carrying the battle pass tier, then
  the name in white condensed type). There is no page of cards.
- **The sections are one flat row** of white condensed capitals along the top —
  PLAY · LOCKER · SPRITES · SHOP · BATTLE PASS · COMPETITIVE · MULTIPLAYER ·
  SETTINGS — and the only pill on it is the section you are in (`#e6ace4` with
  near-black plum type). The wallet, the menu button and the round avatar sit at
  the right end of the same row.
- **The card in the bottom-left corner** (`#460b4b → #571348`, 20 px radius) is
  the mode: its name in two white lines, a dusty-rose settings chip
  (`#a94b8a`), the holographic seasonal chip, and the big flat neon-yellow
  button (`#f8fd25`, 18 px radius, near-black tracked capitals). Clicking the
  settings chip opens the match brief down the right of the room — lobby size,
  pocket item, modifiers, rank, contracts and the Infinite Royale.
- **Top right** is the Infinite Level: the label, the blue orb with its bloom
  and its big numeral, and the bevelled personal-best chevron under it.
- **The HUD** takes the same measurements: shield and health are two plain bars
  with no border and their numbers beside them (cyan over green, shield ~70 % of
  health's height); the slot row is right-anchored with the magazine at its left
  behind a cyan rule and a solid white band across the selected slot's foot;
  the counters are a column beside a square minimap wearing cyan corner
  brackets and violet bloom; the reticle is an open bracket square with a centre
  dot; the kill feed is plain text with a hard shadow.
- **The shop and the locker** are a wall of tall art tiles (272 × 394 with a
  22 px radius) whose whole face takes the outfit's rarity colour, the name and
  the price set into the bottom of the art, a lit white ring on the tile you are
  on, and the page dots down the left of the shop.

Type is Fortnite's own **Noto Sans** — the face it sets its small text in, and
the one the game can ship: **Heading Now** (its current menu face) is a trial
cut with no digits in it, so every counter, price, timer and number came out
as empty boxes, and **Burbank** (the old UI face, now the logo's) was the heavy
condensed cut that read badly at label size. Four weights — 400, 500, 700 and
900 (`fonts/noto-sans-400.woff2`, `-500`, `-700`, `-900`, the latin subset of
the SIL Open Font License family) — are declared in `css/fonts.css` under every
family the sheet names (Anton, Barlow Condensed, Barlow Semi Condensed,
Archivo, Sora, Inter), so the lobby, the HUD,
the shop and the panels all land on it. Everything else is flat: no
blur on the lobby card, no gradients on the buttons, no drop shadows on panels.
Every selector is scoped under `body.ui14` and written at the end of the
sheet, so it outranks UI 9 through 13 without a fight. The layer settles under
the same Reduce motion and Performance switches.

### The Infinite Royale transition

A win on a Run plays the six-beat sequence in
`src/game/48-infinite-royale-transition.js`. A Run win skips the older
`showInfiniteEnd` card and the ascent's run card entirely — the transition's own
level badge is the counter, so only one number is ever on screen.

**It is one move, not a set of shots.** The lens never cuts: it starts on the
shot the match left it in (the body's distance, height, side and aim are read
off the match's own camera) and follows the body the whole way — behind it and
a little below it. It is placed from the body every frame and always looks at
the body, so the player is in the frame at every beat however fast the climb or
the plunge is; what eases, at `camSmooth` (3 per second), is the shot itself:
`back`, `up`, `look` (the point on the body it aims at), its yaw and its field
of view. Changing beat is therefore a move and never a jump, and the only cut
is hidden under the portal's white flash (`irCamFollow(..., snap)`). Reduce
motion snaps every beat to its resting state. `irHoldsBody()` keeps the match's
own camera and player update off the body until the impact.

**The world is soft light; the words are crisp DOM — and they wait for the
animation.** Every effect in the
scene is an additive sprite on one of four blurred canvas textures
(`irGlowTex`, `irStreakTex`, `irRingTex`, `irStarTex`) — a glow, a streak, a
ring and a star — so nothing in the sequence is a box or a cylinder. The type
is the DOM in `#irCine` (`index.html`, styled in `css/game.css`), shown by the
overlay's `data-stage`, and only one stage draws words: the **results** screen
(`#1` and the mode's name top centre, the level badge top right, the squad in a
party, and the two buttons with the run's line). The banner beat, the lift and
the dive are the 3D show with no UI over them at all; the results land when the
climb is done, and pressing CONTINUE RUN takes them off again before the fall
starts, so the portal and the dive play clean. Every colour it uses and
every word it says is set from `IR_CINE` through the block's custom properties
and its text nodes (`irBindDom`). In a headset the panel's own end card waits
the same way (`vrMenuUp`).

1. **banner** (1.7 s) — over the live island, under the player's real rig: a
   magenta wave rolls out flat along the ground, embers lift off and burn
   out, a pink point light burns the silhouette while the storm's dark swings
   over to daylight. No type over it.
2. **lift** (4.6 s) — the body leaves the island on a smoothstep and rises
   `climb` (420 m) on a column of soft light that fades as the island drops
   out of sight; streaks slip down past the lens, rings of light swell and
   pass, the cloud deck falls away below, the starfield fades in, and the sky
   goes to space (`climbSky`, `climbFogNear` / `climbFogFar`). The lens climbs
   after the body from behind and low — the operator's place under it, looking
   up — falling further back and below as it goes.
3. **results** (waits) — up in space the winner floats in the warp stream
   (and the mate beside them when the playlist has one) while the lens sways
   slowly beside them; the results are the DOM screen and `CONTINUE RUN` /
   `PAUSE RUN` do the same as before. In a party the line reads both sides'
   ready state.
4. **portal** (2.1 s) — a star opens into an infinity portal of soft lights
   ahead of the body, a comet is driven into its middle, and the lens pushes
   in as the whole frame goes white.
5. **dive** (5 s) — the flash clears into the plunge and the body is a
   fireball now (no UI over the fall: the results screen left when CONTINUE RUN
   was pressed): a white-hot core inside a shell of cyan, blue, magenta and
   violet (`fireSize`), ribbons of colour turning round it (`fireSwirl`,
   `fireSpin`), embers shed off it (`fireEmbers`) and a tail of light
   streaming up behind it (`fireTail`). The rig is hidden for the whole fall
   and comes back on the landing. It falls from the top of the climb to a
   ring of light (`aimRing`) on the ground that the mouse slides across the
   island while you fall: right/left across the view, away from or toward the
   lens (`aimTurn`, eased at `aimEase`), held within `aimRange` (120 m) of
   the spot the win was taken on, inside `ISLAND_R - 90` of the origin and on
   land only (`terrainHeight` above `waterSurfaceAt`; a step into the sea
   keeps the last good spot). Two rings turn against each other (`aimSpin`), a
   hot centre pulses and a column of light (`aimBeacon`) carries the mark up
   into the sky, drawn over the terrain and through the air so it reads from
   the top of the fall. The fall heads for the ring from the start (ease-out
   across, k² down), and the ring's spot is what the landing burst,
   `startInfiniteRunMatch()` and the next match use. The lens sits above and
   behind looking down at the island (`camDive`) so the ring is in the frame,
   and is left trailing above the fall (`diveLag`, k² above) as it speeds up —
   the operator's delay above the plunge; the fireball's own light
   (`fireLight`) lights the ground as it comes down.
   In a party the host's ring is the one that lands: the friend's dive starts
   from the host's `runjoin`, which already carries the point, so only the
   host's mouse steers (`irCanAim`). Mouse movement is spent by the dive and
   zeroed on the landing, so the view does not nudge when control returns.
6. **impact** (1.7 s, then 1.2 s to clear) — the body lands in a soft burst of
   light, sparks and smoke on the next match's own ground while
   `startInfiniteRunMatch()` hands over to the next match and the lens settles
   into its third-person shot; `LEVEL n` → `NEW LOOT!` → the `∞` badge pop over
   the live HUD, then a pink-and-cyan rift aurora on the horizon as the
   overlay clears.

Everything tunable is `IR_CINE` at the top of that file: the branding, the
five scene colours, each beat's length, the counts of every field of light,
the climb, the air, the fireball, the aim (range, the slide per mouse pixel,
the ring and its column of light) and the lens (each shot's distance, height
and field of view, how far the plunge trails above, how fast it eases and how
it sways on the results). Reduce
motion and Performance mode settle the decorative motion — Reduce motion keeps
the fall running its full five seconds, since that is the time you have to
aim. A friend's screen keeps its card through the host's `start` message and
lands on the `runjoin` point with `irLandNow()`, so both screens land together
without starting the match twice.

The game's sound is synthesised, the texture pack is real files and the page
build draws none of them, so a Chromebook has nothing to fetch.

## Admin panel

The developer panel is for the tester accounts (`ADMIN_ACCOUNTS` in
`src/game/27-match-flow.js`): the ADMIN button in the lobby's footer opens the
gate (a listed account holds the panel already) and its tab in the menu holds
the cheats — god mode, aimbot, one shot, no heat, infinite mats, super speed —
and the quick actions (refill, loadout, eliminate all bots, the ranks, the
shop's line, the pass, the tide). Every toggle is session only, and the panel
is locked again by LOCK PANEL.

**In a match**, F9 drops `#adminMid` over the HUD (`src/game/35-admin-panel.js`,
the markup in `index.html`, the styles at the end of `css/game.css`): the same
chips, a refill, eliminate all bots, and **GIVE EXOTIC MINIGUN** — which puts
the Volcanic Minigun into the slot in your hands. The pointer is let free for
the panel and the match keeps running behind it; F9 or Escape closes it and
the pointer is the crosshair again. It only opens for a tester account, or for
one who has unlocked the panel in the lobby.

## Infinite Showdown · Infinite Invasion

The Run, the Invasion, the midway invasion and the track, copied from
**Fortnite: Infinite** (Chapter 8, Season 1) and kept in
`src/game/44-infinite-showdown-invasion.js` and
`src/game/45-infinite-announcer.js`, with the constants and the match's own
state in `src/game/01-config.js`.

- **The Run.** Win a Battle Royale, Duos or FORTNITE match and you become an
  Infinite: the Infinite Royale card climbs the Run one Infinite Level, records
  the personal best and keeps the loadout the win was taken with. CONTINUE RUN
  slams you into a live match with that loadout; TAKE A BREAK parks the Run in
  the lobby, where the Play button becomes CONTINUE RUN and shows the level and
  the record. The Run is only lost by being eliminated (an Infinite Anchor
  saves it and burns itself) or by END RUN in the lobby's Infinite Royale
  panel. Ranked, Reload, the labs and a tournament never touch the Run.
  FORTNITE is a Run playlist the way Battle Royale and Duos are (`runPlaylist`):
  the same Run, the same Infinite Royale transition (48-…), the same
  invasions — and its own loot throughout (61-fortnite.js): its Infinites carry
  Fortnite guns at the Infinite rung, Infinite Chests roll off Fortnite's chest
  bag, the World Level tilts Fortnite's rarity roll (`fnWeaponRoll`), a run
  carried in with no loadout on file gets Fortnite's own kit (`fnRunKit`), its
  lobby CONTINUE RUN lands 10 to 65 m from the middle of the Mini BR, and the
  invasion's storm circle starts at the island's own first ring.
- **The Run's card at the end of a match** (`#infEnd`, `showInfiniteEnd`). It
  is over the death card, the victory card and the ascent at z 295, and it is
  self-timing: a win in a Run playlist rolls the Infinite Level up one — the
  orb fills gold, a ring runs out from it, the number counts from the level it
  was to the level it is now on an ease-out and lands with a pop, and a new
  record says NEW PERSONAL BEST — while the ascent waits until the number has
  landed (700 ms in, 2900 ms up, then `startSpaceCine`). A loss with no
  Anchor breaks it: the number is cut in two, the two halves fall away, 22
  shards scatter, the card shakes, the flash goes red and it says WAS
  INFINITE LEVEL n. An Anchor that saves the Run shows the same card in gold
  with the level held and the Anchors left counted. `body.perf` and
  `body.less-motion` keep the card still: the halves hold their split and the
  crack stays drawn. `sfx('shatter')` and `sfx('inflevel')` are its two sounds.
  The death card's own text still carries the short RUN ENDED / ANCHOR line.
- **Infinite Invasion.** Continuing a Run joins a match already at war: 30 to
  50 percent of the lobby is still standing (seeded with the match), the storm
  is two or three rings in, and up to twelve of the players in it are Infinites
  — you among them. The **World Level** is the highest Infinite Level in the
  match: it raises the loot roll (`infiniteLootBonus`), turns the town vaults
  into **Infinite Vaults** (no key needed; Infinite Rarity gear, a Sprite pod
  and gold) and rolls some chests as **Infinite Chests** (Infinite Rarity
  guns). Every invasion the Run has made pays **+5 Shield**, carried as
  overshield. The HUD badge names the World Level and how many Infinites are
  left; the minimap and the full map mark each Infinite with a gold circle and
  print the count under the storm's clock. In FORTNITE the Infinites carry
  Fortnite guns at its own Infinite rung, the Infinite Chests roll off Fortnite's
  chest bag, a Run with no loadout on file gets Fortnite's own kit, and the
  invasion's circle starts at the Mini BR's own first ring.
- **The midway invasion.** A normal full Battle Royale, Duos or FORTNITE match
  (not a tournament, not a Run's own invasion) is invaded around halfway
  through the storm's clock: half the sum of every `STORM_PHASES` wait and
  shrink at this match's `stormScale()`. At that moment a seeded draw turns a
  share of the bots still standing into Infinites (a quarter to near half, at
  most twelve, or every survivor in a Showdown). They are the best fighters on
  the island:
  `skill` 0.99, Infinite Rarity guns, a full shield and the World Level's
  overshield, and they come down from the sky in a gold column and land in a
  gold ring, shockwave and sparks (`infiniteArrivalFX`). A gold ring lands
  around you as the invasion does; the player's own CONTINUE RUN arrival uses
  the same effect. The draw is the match seed, so both screens of a party see
  the same invasion. A normal match's Infinites do not make you one, so the
  count and the gold circles on the map belong to the bots alone, and a bot
  picked to arrive is on its feet: not in a boat, not knocked and not already
  in the air. A hull carried the sky-drop flags without updating the body, so
  one chosen at the wheel stayed alive for good and a Duos match with it left
  could never end; an arriving Infinite now leaves the hull for its drop and
  the invasion only lifts bots that are standing.
- **Infinite Showdown.** The rare invasion (one win in twelve at level one,
  climbing with the Run) where every player in the match is an Infinite — no
  cap of twelve and every survivor in a gold circle.
- **The announcer.** The lines the Infinites are called with, spoken in the
  device's own voice and captioned in `#annCap` the same way the Gulag says
  "What happened?": **"Infinite arrival, Level ___"** when Infinites come in
  (past level ten the level is **unknown**), **"Infinite Showdown"** when a
  Showdown lands, **"Infinite eliminated"** when you take an Infinite out and
  **"Infinite Royale!"** when a win climbs the Run.
- **The Infinite Royale track.** Eliminating an Infinite ends their Run and
  pays one point, in any playlist and without a Run of your own; ordinary
  eliminations pay nothing. Every ten points unlocks a reward to a hundred: an
  Infinite Anchor at 10, 30, 50, 70 and 90; an Infinite loading screen at 20;
  the Rebloomed Night Rose outfit at 40 (it lands in the locker); the Broken
  Demon's Chains at 60; the Infinite Bloom style at 80; the Radiant Thorns at
  100.

## The twenty transitions

The interface is built out of twenty moves, and both halves use the same list:

| # | move | where |
|---|------|-------|
| 1 | 3D tilt | library posters (launcher), mode cards and panels (lobby) |
| 2 | number pop-in | every value that changes: V-Bucks, RP, the count, the download % |
| 3 | text state swaps | PLAY → RUNNING → RESTART, the queue line, the party's ready words |
| 4 | confetti burst | launching a game, favouriting a title, DEPLOY, readying up |
| 5 | gooey plus reveal | the library's `+`, the lobby size's `+`, the mode list opening |
| 6 | icon swap | the rail's icons, the star, the mode card's pip |
| 7 | success check, drawing itself | Verify files, a ready chip, the update that is ready |
| 8 | avatar group hover | the friends pill and avatar (launcher), a party's two seats |
| 9 | card stack hover | the poster grid, the mode cards, the CTA's side cards |
| 10 | error state shake | a failed update, a gate's reason, a file check that failed |
| 11 | input clear with dissolve | Escape in the search and in the lobby's text fields |
| 12 | skeleton loader and reveal | library posters and release notes (launcher), open rooms (lobby) |
| 13 | text reveal | page titles and panel titles, word by word |
| 14 | shimmer text | the build number and the update line |
| 15 | organic shimmer | hero art, news cards, the lobby hero and the message of the day |
| 16 | dropdown menu morph | the tile's `…` menu, the mode list, the pocket item |
| 17 | toast open and close | bottom right in the launcher, over the lobby in the game |
| 18 | like button | the heart on a poster, the modifier chips, the pocket pick |
| 19 | learn more hover | the game page's LEARN MORE, a mode card's own rules |
| 20 | checkbox check | Settings → Reduce motion, and the modifier chips' ticks |

**The launcher gets all twenty on every page.** **The game's lobby gets all
twenty too, in both builds** — the single HTML file has the same lobby, so it
has the same moves. The match's own HUD picks them up **on Windows only**: its
numbers pop, the storm clock swaps and the cards arrive, under
`html.desktop` in `css/game.css`, a class only the app's shell sets. The HTML
file never sees them. Settings → **Reduce motion** (the game) and the launcher's
**Reduce motion** checkbox settle every one of them.

## How to play, once

A first launch is shown the game before anything else asks it for anything
(`src/game/40-tutorial.js`): six screens over the lobby — what the island is, how to
move, what to loot, how a gun overheats rather than reloads, how to build against
the storm, and what DEPLOY asks. The keys on the card are the player's own,
read from `bindOf()`/`codeLabel()`, so a rebound key is right on the card. NEXT,
BACK, SKIP and Enter / arrows move through it, Escape closes it, and finishing it
writes `profile.tutorialDone` — the card never opens again. It goes up after the
safety notice and before the notes card; a `?test` load, a match already pending
and the launcher's store page skip it.

## First person

Battle Royale and Duos can be played from the eye instead of over the shoulder
(`src/game/39-first-person.js`). DEPLOY asks **FIRST PERSON** or **THIRD PERSON**,
and the lobby's Settings carries the same switch — which is how a party guest picks
it, since their DEPLOY belongs to the host. The choice is kept in the profile
(`profile.firstPerson`) and survives a restart. Ranked, Reload, the labs and
Sandbox never offer it.

In first person the lens sits in the head at eye height, the shot leaves along the
aim, and the long gun points at the middle of the screen. The sight picture is
built in view space — a ring you see the whole target through and a front post
whose tip is on the aim line — because the gun models carry a solid block where a
rear sight goes, and you cannot look through a block. Your own body is drawn for
everyone else and not for your own eyes, and the view model is put away the
moment the match, the room or the death card takes the camera. The bus, a car and
the gulag are their own cameras; the drop keeps the eye, since it is still you.
Aiming down the sights in first person hides the crosshair — the notch and the
post are the sight picture — while the third-person crosshair stays; and first
person takes 60% of the gun's kick, camera and view model both, so the post
settles back onto the target between shots.

## VR — WebXR and motion controllers

Stormfall plays in a headset as a **WebXR** page (`src/game/62-webxr.js`): open
it in **Chrome or Edge** on Windows through OpenXR (SteamVR or Meta Quest Link),
or in the **Quest Browser** on a Quest 3 itself. The exe is an Electron window
and Electron ships without OpenXR, so the exe's Settings and the launcher's
Settings carry an **open in VR** button: it points the system browser at
`http://127.0.0.1:<port>/index.html?vr=1` on the loopback server the exe already
serves the game from (`stormfall:playVr`, `preload.cjs` → `main.cjs`). In a
browser the Settings card and the `?vr=1` card both start the session with
**ENTER VR** (a session needs a click); a browser without WebXR says so, and a
browser with WebXR but no headset is told apart from no OpenXR runtime:
"NO VR HEADSET FOUND — START STEAMVR OR QUEST LINK (QUEST LINK: SETTINGS →
GENERAL → OPENXR RUNTIME → SET META QUEST LINK AS ACTIVE)". On Windows the
OpenXR runtime must be the active one — Quest Link's or SteamVR's — before
Chrome or Edge will see a headset at all, and **ENTER VR** tries the session
again whether or not the card has seen one yet (`devicechange` re-checks too).
A session request asks for `local-floor`; a seated-only runtime that refuses
it gets a second request without the floor feature and three's `local` space,
with the rig lifted an eye's height above the player's feet (`vrFloorOff`).
The error messages name what went wrong: `NotSupportedError` (no runtime or no
headset), `SecurityError`, `InvalidStateError` (a headset busy in another tab).

The session starts cleanly in 12.9–12.10: the WebGL context asks to be XR
compatible when it is made (`xrCompatible: true` in `03-renderer…js`), so
three's WebXRManager no longer calls `gl.makeXRCompatible()` at session start
— on Windows that call can switch GPUs and lose the context, which was the
"page not responding" stall right after ENTER VR. The XR framebuffer is drawn
at 0.9 of its recommended size on a desktop and 0.7 on the page build or a
coarse pointer (foveation 1), the match keeps 80% of its draw distance while
VR presents (`updateRenderDistance`), and the page's DOM HUD passes —
nameplates, the last-foe markers, the crosshair, damage numbers, the minimap
canvas — are skipped while the headset is up, with `updateHUD` repainted six
times a second (the HUD in the eye is the head-locked canvas widgets). The frame callback
is wrapped (`vrLoop`), so one throw no longer stops three's animation loop:
the error is logged once a second and shown on the VR card's status line. The
boot watchdog's CANNOT CONNECT card is taken down again by a late boot
(`37-boot.js` clears `#bootError` the moment `boot()` runs), so a slow first
load — the Quest's browser, a thin laptop — that finishes after nine seconds
no longer leaves the error over a working game.

The match is played with the controllers — the **Meta Quest 3 Touch Plus**
layout (xr-standard: `buttons[0]` trigger, `[1]` grip, `[3]` thumbstick press,
`[4]` A/X, `[5]` B/Y; the stick on `axes[2]`/`axes[3]`):

| Controller | Input | In Stormfall VR |
| --- | --- | --- |
| Right | Trigger | Fire — hold for autos, tap for semi |
| Right | Grip (squeeze) | Steady aim (tighter spread, walk slows to 3.6 m/s) — the scope is not a button: bring the sight to your eye |
| Right | Thumbstick ← → | Snap turn 30° |
| Right | Thumbstick press | Next weapon slot — or wall/floor/ramp while build mode is on |
| Right | A | Jump / mantle |
| Right | B | Reload |
| Left | Thumbstick | Move, relative to where you look |
| Left | Grip (squeeze) | Sprint while held (AUTO SPRINT still applies on forward) |
| Left | Trigger | Use pocket item |
| Left | X | Interact — loot, chests, doors, reboot, extracts |
| Left | Y | Quick heal |
| Left | Thumbstick press | Toggle build mode |

`aimOrigin`/`aimDir` return the gun's sight line while VR is
presenting — the right hand's pointing ray, lifted `VR_SIGHT_UP` (6 cm) to the
barrel line the model's own sight is put on — and the lens otherwise, so every
round, grenade, pocket item, melee swing and grapple leaves along the sight
(`13-combat.js`, `15-grenades.js`, `24-camera…js`), and the weapon model
(`fpView.root`) hangs on the right hand's ray space with the flat eye's sight
ring hidden. The body is hidden as in first
person, the head's yaw moves the player (left stick is head-relative), and a
match HUD is a set of small head-locked `CanvasTexture` widgets at the edges of
the view, in the flat UI 14 style (`vrBuildHud`): vitals bottom-left, the weapon
and slot cluster bottom-right, alive/storm/kill-leader status top-right, a
compass strip along the top and the prompt bottom-centre — the page's own HUD is
hidden by `body.vr-mode` while VR presents. Haptics pulse on a shot, on a hit and
on damage.

The lobby, mode cards, DEPLOY, the first/third card, What's New and the end
cards are **not drawn in a headset**: on a PC the DOM stays on the monitor and is
clicked there, and the screen mirrors the headset. A standalone headset has no
monitor at all, so it gets a panel of its own instead (`vrBuildMenu`,
`vrPaintMenu`, 62-webxr.js), rebuilt in the flat game's **UI 14** look: a
1280×900 canvas 1.24 m across wearing the same violet nebula, plum cards, rose
chips, lilac pills, neon-yellow primary buttons and Anton / Barlow Condensed
type as the flat lobby (`VR_UI`, `vrMenuRow`). The top row carries the brand,
the wallet and the tab row — PLAY · LOCKER · SPRITES · ITEM SHOP · BATTLE PASS ·
COMPETITIVE · MULTIPLAYER · SETTINGS — with the current tab in the lilac pill.
The pages match the flat panel's own: PLAY is the mode card (mode, lobby size
and party chips), the neon-yellow DEPLOY / CONTINUE RUN / PLAY AGAIN button, the
Infinite Level orb card and the daily crate card (`openDailyCrate`); MODE is the
four-column list from `MODE_DEFS`; LOCKER pages through every outfit with
`vrMini` figures and `equipSkin`; SPRITES shows the eight cards with pips and
equips `profile.sprite`; ITEM SHOP draws today's `shopLine` with the 12:55
countdown and `buySkin`; BATTLE PASS shows the ten tiers, `buyBattlePass` and
`claimBpTiers`; COMPETITIVE draws the rank card, the cash exchange and the
tournament cards (`startTournament`, `playTournamentGame`, withdraw); SETTINGS
carries the flat switches (`setSetting`) and the look-sensitivity stepper.
Purchases that need an account say so on the panel (`vrSay`), since sign-in is a
flat-screen step. The panel waits for a win's animation (`vrMenuUp`), and in a
party the rows say which side is ready. The panel is hung 1.12 m in front of the
eye on a `CanvasTexture`, pointed at with the right hand's ray and pressed with
its trigger — the pointer is the same ray `aimOrigin`/`aimDir` send rounds along,
so the dot and the band it lights up cannot disagree. The lobby camera stops
orbiting while VR presents, because in a headset that camera is the view and an
orbit under your eyes is unplayable.

**VR multiplayer.** The **MULTIPLAYER** tab opens a party page of its own
(`VR_PAGE_PARTY`, `VR_PAGE_JOIN`), on the same relay and the same six-digit room
code as the flat page's MULTIPLAYER panel: CREATE ROOM opens a room and prints
its code on the panel for a flat friend to type in on the MULTIPLAYER panel,
JOIN A ROOM opens a digit pad (there is no keyboard in a headset) that calls
`mpJoinRoom(code)`, READY UP is `partyToggleReady`, and START MATCH (host) or
DEPLOY runs the flat button's own party rules (`vrDeploy`: a guest waits for
the host, the host needs both ready). The host may be in a headset and the guest
on a monitor, or the other way round — the mode list marks the modes a party
cannot run, and a refused press says so on the panel (`vrSay`). Every beat the
headset camera holds, both hands' world poses are read with the head's
(`vrUpdatePose`, `vrNetPose`) and sent in the message that already carries the
player (`vr` in the guest's `in`, the host's `snap`, with `w` for the weapon in
hand). The receiving screen poses its copy of that body from them (`vrPoseRig`):
each arm is reached from the shoulder to the tracked hand with a two-bone reach
in world space (elbow bending down), the gun in the right hand is turned to
where the controller's ray points, and the body already turns with the head's
yaw — so a flat player sees a VR friend's arms, gun and aim move. A player not
in VR sends no pose, and the body goes back to the ordinary walk animation.

The match HUD in the headset is not one slab: it is the flat HUD's own widgets,
each a small transparent head-locked canvas at the edge of the view
(`vrBuildHud`, `vrHudUpdate`): vitals bottom-left with the shield and health
bars and their numbers (`vrPaintVitals`), the weapon and slot cluster
bottom-right with the magazine, the five slots, the pocket item, the build
pieces and the materials (`vrPaintWeapons`), alive, eliminations, the storm
plate and the Kill Leader top-right (`vrPaintStatus`), a compass strip along the
top with the storm marker (`vrPaintCompass`), and the interaction prompt
bottom-centre (`vrPaintPrompt`) in the on-screen prompt's own words — **X PICK
UP [RARE ASSAULT RIFLE]** over loot (the key in neon yellow, the item name
tinted by rarity), OPEN CHEST, HOLD X DEEP CHEST, STEP INTO THE RIFT, FINISH a
knocked enemy, and the bus, glider and vehicle lines — plus the hold/use bar.
Loot is drawn to 0.85 of the VR draw distance so the ground stays readable, and
`?vrtest=1`'s diagnostic panel wears the same look — the page's own HUD is
hidden by `body.vr-mode` while VR presents. The weapon model in the right hand
sits on the controller it is held in (no offset; the aim ray starts there), and
the recoil kick and muzzle flash ride on top of that. The on-screen damage
numbers are DOM and so invisible in a headset: the same figure floats in the
world where the hit landed on a billboard that faces the eyes (`vrDamageAdd`,
`vrDamageTick`, 62-webxr.js), stacking on the same target, blue for shield, gold
for a headshot, keeping its size on the eye, and fading after a second — the
Damage Numbers switch turns both off.

The optics in the headset are real things on the gun, the way **Population:
One** does them, not a button. Every gun carries its own sight on the barrel
line above the hand (`vrSightModel`): a ring and a post on an iron-sighted gun,
a holographic window with a red dot or a chevron in it on a red dot, or a scope
tube with an eyepiece behind and an objective in front on a sniper or a
marksman. Aiming is physical (`vrSightUpdate`, `vrSightAlign`): bring the sight
up to your eye, put your eye behind it — either eye counts — and look along
the barrel. Each sight has its own window: the eye has to be within its box of
the barrel's line and its eye relief, with the head looking along the gun; a
wider set of windows holds a sight up once it is up, so a shaky hand does not
drop a scope every other frame.

- **Hip.** The floating reticle — a billboard in the world on the point the
  round would land, the sight line through the same `hitTest` the shot runs
  (`vrReticleUpdate`, `vrBuildReticle`), the same size on the eye at any
  range, red over an enemy (`hitTest`'s `bot` or `host`), faded past three
  quarters of the gun's range — is the hip crosshair. It goes the moment the
  sight is up.
- **Holo (red dot, chevron).** The reticle is a hologram: it hangs along the
  barrel's own line, clipped per eye to the glass (`vrBuildHolo`), for as
  long as the window is being looked through. Zero parallax: what it covers is
  what the round hits, and the window moves around it as your head does.
  Nothing is magnified.
- **Iron.** The ring and the post, now on the gun itself: line the eye up and
  the hip crosshair goes; there is no reticle but the posts.
- **Scope (sniper, marksman).** Align either eye with the rear glass. The
  lens alone shows a magnified view along the controller ray. Leaning off
  axis brings in a crescent of shadow, then cuts the view. Your peripheral
  vision stays unzoomed and moving your head never steers a shot.

VR is on foot only in every
mode (the gulag included); the bus, cars, kill cam, space room and menu keep
their flat cameras and the headset rides them. Photo mode
is off while VR is presenting, room-scale walking moves only the headset view
(the body moves with the stick and snap turn), and hand tracking is not
supported — controllers only.

### The headset's frame budget

A headset draws every frame twice, once per eye, at its own resolution, and the
browser calls the page hung when frames stop coming — *this page isn't
responding*, with the room sitting behind the lens. So the session does not open
on the flat game's view of the island. `vrDrawScale()` (62-webxr.js) is a share
of `RENDER_DIST` that starts at 0.40 (≈56 m) and climbs towards 0.85 only while
frames land under 14 ms, steps back when they do not, and drops to 0.28 the
moment a frame passes a fifth of a second — the point at which the compositor
is already giving up (`vrPerfTick`, once every 1.2 s). The lobby's own camera
looks at the whole island, 520 m of props, bots and loot twice per eye: the
heaviest frame the game ever asks for, and the one ENTER VR is usually pressed
on, so `vrMenuDistance()` cuts it to a backdrop. The framebuffer is drawn at half
of the runtime's recommended size on a standalone headset (the Quest's own
browser pays for every pixel), 0.8 on a PC driving one, and `setFramebufferScaleFactor`
is set before the session because it cannot change while presenting.

What a session did is written down before it is done: `stormfall.vr.log` in
`localStorage` holds the stage (`request`, `granted`, `sessionstart`, `running`,
`stalled`, `error`, `contextlost`, `ended`, `failed`), the frame count, the
frame time, the draw distance and which XR path three took, and the VR card
shows it back as *last attempt…* even after the page has been reloaded.

Three things can end a session's frames, and each is caught rather than left as
a frozen room:

- **a throw inside three's frame callback.** `WebGLAnimation` re-arms the
  session's frame request only after the callback returns, so one throw ends the
  loop for good. `vrArmSession` wraps `session.requestAnimationFrame`, writes
  the throw down and lets the loop go on; `window.error` and
  `unhandledrejection` are caught as well (`vrUncaught`).
- **a lost GPU context.** `webglcontextlost` on the canvas is recorded as
  `contextlost` with the driver's own message.
- **a runtime that stops sending frames.** A real session here read *6 frames,
  0.4 ms apart, then nothing* on the projection path, with no frame error at
  all: the page was alive and the session simply stopped being serviced.
  `vrWatchStart` fires after 3.5 s of silence and **asks for one more frame with
  three's own callback** before anything else — a loop that died, rather than a
  runtime that went away, comes back and the session carries on (the log says
  `revive`). Failing that it records how long it was quiet, the frame count, the
  frame time, the XR path and whether the page was hidden, and **ends the
  session** — a loop that has stopped is not going to start again, and a session
  left up is what the browser reports as a hung page. Pressing ENTER VR starts a
  fresh one, and because the stall sets `stormfall.vr.legacy`, that fresh one is
  asked for on the **older XR path**: three takes a per-eye projection layer
  when the runtime offers one, and `vrUseBaseLayer` shadows
  `renderState.layers` so it falls back to a single `XRWebGLLayer` with both
  eyes side by side. The card says which attempt is which, and `webxr.layers` in
  the log records the path three actually used.
- **the page going hidden.** Chrome pauses an XR session's loop for a hidden
  tab, and a headset asleep behind Quest Link looks the same from here, so every
  `visibilitychange` during a session is written down.

The stencil buffer is off (`03-renderer…js`): nothing in the game writes one,
and without it the XR layer is attached as a plain depth buffer instead of a
depth-stencil texture per eye.

`?vrtest=1` — the card's **VR TEST** button — runs the same session, rig, hands
and loop over a grid, six posts and a cube instead of the island. If the cube
draws and the game does not, the runtime and the browser are fine and the island
is what the headset cannot pay for; the panel says the FPS, the draw distance,
the reference space and the handedness it found, in the headset, where it can be
read.

## The gulag's countdown

The room runs at 0.45× while you come round (0.82× in the fight), with the world
blurred and dimmed behind uneven lids that come down and up on two periods. Once
you are on your feet it counts **3 · 2 · 1 · FIGHT** on a clock of its own — the
slow room divided back out, so a countdown that drags never reads as broken — and
every hit taken rings the head and takes the legs for a beat. The man opposite is
deliberately beatable: a single-shot gun, half damage and a slower cadence.
**Performance mode** turns the room's full-screen blur off, which is the one thing
on the HUD a Chromebook cannot afford.

## The emote wheel

Hold the emote key (`B` by default, rebindable in Settings) and four emotes open
around the crosshair (`src/game/41-emote-wheel.js`): push the pointer up to
dance, right to wave, down to sit or left to point, and let go. The body holds
the pose, the friend's screen draws the same pose on your body and hears the
emote where you stand — all of it synthesised like every other sound in the
game. The wheel opens in the pre-game lobby too, a knocked body or the storm's
last ring cannot emote, and the emote ends the moment you move or fire.

## The island on one map

**M** opens the full map (`src/game/42-island-life.js`): the nine towns named,
the caldera and its vent, the storm's circle and the next one with its countdown
and the way it drifts, your own marker with the way you face, whatever you
pinged, and the rift gates — a cyan ring with a diamond in the colour of the
end it comes out of, faint once the storm has closed it, and on the full map
only the line from one end of a pair to its other. The relief is the same
canvas the minimap crops, so the two agree; the storm and the gates are drawn
by one shared function on both. Scroll or pinch zooms,
dragging pans, a click pings — or, while the bus doors are still shut, marks a landing
spot that pulses when they open and steers the dive at it.

The big building in every town is held by two henchmen: one KEEPER with the
vault key, and a guard on the door step. Hit, they back around their building
for cover and call the others out. The keeper drops the key; carrying it marks
the town's vault on the map, and a hold opens it once a match for a mythic.
Every town square has an upgrade bench that takes wood and gold to raise the
held gun one rarity rung (Ascendant at the top); a mythic, a boss weapon or the
Edge is refused. Balloon supply crates fall inside the storm with a vault-grade
gun and are marked until claimed. And the loot carries **fishing rods**: cast
at the shore or the shallows, wait for the bite, reel against the fish for a
moment, and land a gun, ammo, a heal, a fish that heals when eaten, or the
golden rare catch on a rarity card — the deeper the cast, the bigger the catch.

## Chapter 2 · The Sea Drained

`terrainHeightFor(map, x, z)` in `src/game/02-small-utilities.js` holds both
islands. **volcanic** is the caldera: a broad cone from the black-sand shore at
300 m up to a flat-topped summit at 68 m, hills and grit over the whole flank,
five basalt spines, three ash flats — and the vent's lava pool set into the top of
the mountain, not a crater under it. Nine towns ring the summit, each a ring of
big buildings round a square with crates and cargo through it. **og** is the
day-one island of radius `ISLAND_R` with its roll of hills and eight towns of its
own. `mapTheme()` picks one per mode — Reload,
Reload Duos and Ranked Reload play the OG island, everything else drops on the
caldera — and the mesh, the minimap (`buildMinimapBase(map)`), the collision
grid, the loot and every spawn read the same height field. Standing in the vent
burns for 6 every half second unless you wear the Vent Medallion.

**The arsenal.** `CHAPTER2_WEAPON_POOL` is the loot table: the Cinder set —
the mid-season's new guns — and the seasons 1-7 guns back out of the vault.

- The new guns: **Bellows Shotgun**, **Pumice SMG**, **Furnace Rifle**, **Pyre
  Pistol**, **Tremor Sniper**, the mythic **Crucible Rifle** (`mythic_crucible`,
  a round that pulls and marks) and the exotic **Hammerfall Launcher**
  (`exotic_hammer`, exploding rounds).
- The seasons 1-7 guns back out of the vault: the **Drum Gun**, the **Tactical
  SMG**, the **Suppressed Pistol**, the **Burst Rifle**, the **Holo Rifle**, the
  **Light Machine Gun**, the **Combat Shotgun** and the **Hunting Rifle** — the
  old `VAULTED_WEAPONS` data, returned to `WEAPONS` with their old bodies and
  icons.
- The rest of the old arsenal (and the drowned and flooded sets) stay in
  `WEAPONS` so an old loadout still resolves, but in no pool, so no floor,
  chest, bot or shop hands one out. The Volcanic Minigun is not in the pool: it
  rolls on its own at about one floor drop in ninety and one chest in fifty, so
  it stays a find. `MYTHIC_WEAPONS` adds the Crucible Rifle and
  `EXOTIC_WEAPONS` the Hammerfall Launcher beside the Rift Age's two heads and
  the two blades.

**Fittings.** Seventeen attachments — a 1.25× chevron optic, a 1.5× red dot, 2×,
3×, 4×, 6×, 8× and 10× optics, suppressor, compensator, long barrel,
quickdraw, vertical and angled grips, extended mag, stock, laser — are common
floor loot (about one drop in four), in more than half the chests, and one lands
beside you. Optic drops are weighted to come out about three times as often as
anything else: the short ones most, the 10× rarest. The low-power optics come
with a housing — a black field with a border round the view — so aiming down one
looks down a sight. They ride in a three-slot pouch (`player.attach`) and are
fitted with **V** or a click on the strip under the hotbar, which always prints
the held gun's real numbers. A fit toast names what moved (`SPREAD 28>24.6`).
Everything that reads a gun's damage, rate, spread, magazine, reload or range
reads `gunStats(item)`, so a fitted gun fires with the folded numbers. Boss
mythics and the Infinite Edge are `noMods` and refuse every one.

**Bosses.** The Caldera Warden, Ash Tyrant and Slagmaw hold the caldera's named
places, each carrying a `noMods` mythic and dropping its own medallion. The
Warden's makes you the boss: his gun, a hundred-point overshield, and every
fighter on the island knows where you are until you fall, when the medallion
drops with your loot.

**New base mechanics.** The Trench Breaker loads one shell at a time
(`perPellet`); the Pulse Blaster runs a thirty-shot `cells` bank that opens its
cone and overheats after the bank; the Volcanic Minigun has no magazine and
spins up without a top — the fire rate doubles again with every step past
its 1400, and past spin 3 (`spinLaser`) it is a laser (`laserBeam` in
`src/game/13-combat.js`): one beam from the barrel to whatever the crosshair
is on, burning 190 per second (up 20% per step of spin) with `LASER` on the
readout, and every fifth of a second it still shoves and every half second
it still detonates. Let go and the spin holds 2.2 s (`SPIN_COOL_HOLD`), then
falls off in a beat (`spinCool`) — about two and a half seconds after the
last round it is a plain minigun again at 700. The Sporecaster locks
after one second and its round steers; the Infinite Edge is a melee blade that
gains 18% damage per elimination; shockwaves and the grappler carry their fall
damage and impulses do not; and the med kit heals 60 over four seconds.

## The caldera

The live volcano is `src/game/47-caldera.js`; its constants and the match's
own `caldera` state sit in `src/game/01-config.js`, beside the storm's, and
`resetStorm()` clears them with the storm. It only ever runs on the caldera
island (`mapTheme() !== 'og'`), only on the host's screen, and only once the
first storm phase has closed (`storm.phase >= 1`, `storm.state !== 'done'`);
one `mulberry32` stream from the match seed rolls the flows, the bombs and
the vents, so a party's two screens throw the same ones.

- **The eruption** (`CALDERA_GAP_MAX` 54 s → `CALDERA_GAP_MIN` 24 s as the
  storm closes, `CALDERA_SURGE` 3 s, `CALDERA_BLAST` 9 s). The surge rumbles
  the screen, plays `sfx('erupt')`, lights the vent's glow and lifts a column
  of embers over the summit, and shows THE CALDERA ERUPTS. Bombs (`1.2`–`2.1`
  s apart, some aimed at your feet) fly a 1.2 s arc from the crater with a
  glowing ring on their landing spot, then burst: `CALDERA_BOMB_DMG` 42 fire
  damage across the `CALDERA_BOMB_R` 7.5 m ring with a falloff, a shove at the
  middle that lifts you off your feet, and `CALDERA_BURN_TIME` 5 s of burning
  ground (`CALDERA_BURN_TICK` 7 a half second). `sfx('bomb')`, `sfx('throw')`.
- **The lava flows** (`CALDERA_FLOW_SPEED` 10 m/s, `CALDERA_FLOW_COOL` 26 s).
  Each eruption picks 3 to 5 of the cone's five basalt spines and a reach of
  104–180 m; the flow meanders down the gully as a ribbon that follows the
  terrain. It burns `CALDERA_FLOW_TICK` 6 a half second and slows you to
  `CALDERA_FLOW_SLOW` 0.55 (`player.slowUntil`, read in `updatePlayer`) while
  you wade in it on foot. When the head stops the flow cools over 26 s from
  orange to dark basalt: walkable, buildable and different after every
  eruption. The next eruption clears the last one's basalt.
- **The ash storm** (`ASH_FRONT_TIME` 16 s, `ASH_SIGHT` 40 m). It starts a
  few seconds after an eruption's last blast, and lifts the moment the next
  eruption starts. A front sweeps across the island along the wind: inside it
  fog near 1.2 / far 40, the fog colour, the sun (×0.35), the sky (×0.65
  towards grey-orange) and far sound (`calderaSoundGain` in `sfxPanned` and
  `sfxBodyfall`) all dim, and the maps (`drawAshOnMap`) shade the swept
  ground behind a bright leading line. The card names the wind's way in the
  compass's own eight points. `sfx('ashwind')`.
- **The steam vents** (`GEYSER_MIN` 11 s – `GEYSER_MAX` 19 s apart,
  `GEYSER_WARM` 1.25 s, `GEYSER_BLOW` 1 s, `GEYSER_HEIGHT` 30 m,
  `GEYSER_R` 2.8 m, `GEYSER_LAUNCH` 23 m/s). Two open in the ash flats and
  three on the shore above the tide, all drawn at match start from the seed.
  A vent glows and puffs (`sfx('geyserWarm')`) before it blows: the column
  climbs 30 m, `sfx('geyser')`, and standing on it throws you up with
  `player.noFallUntil` 8 s (no fall damage); a bot over it goes up its own
  arc (`calY`/`calVy`) and a grenade gets the same heave. The maps
  (`drawGeysersOnMap`) mark every vent and its warm-up is the tell.
- **The Emberwing** (`WING_HP` 640, `WING_HIT_R` 2.8 m, `WING_RIM` 100 m).
  An eruption wakes it (the first one in a match announces THE EMBERWING
  WAKES); it circles the summit at 58 m radius, ~86–89 m up, ignored by the
  storm. It dives at whoever stands within 100 m of the summit, dropping up
  to three burning feathers (a `tracerFX` streak, a 3.4 m fire patch for
  6.5 s, 22 fire damage to anyone it lands on, `sfx('feather')`). It is in
  `hitTest` as `kind: 'wing'` and `applyShotDamage` bills it; its own health
  bar `#emberBar` shows while it is up. Shot down it falls into the caldera
  and leaves a mythic weapon of its mode and three heaps of ember ore (a new
  loot kind, `kind: 'ember'`, +30 wood when picked up).
- **The clock.** `#eruptClock` sits inside `#stormInfo` under `#stormTime`
  (the markup in `index.html`, the styles at the end of `css/game.css`): the
  seconds to the next blast in the lava's orange, and a wave of flame while
  the bombs are in the air. `drawEruptCountOn` prints the same number and
  `FIRE FALL` on the minimap and the full map under the storm's count, so
  the clock on the maps is the number the HUD shows. The Vent Medallion
  ("the lava does not burn you") turns the flows', the bombs' and the
  burning ground's fire damage off, and the shove stays.

## The rift gates

Three pairs of gates open on the caldera island at the start of every match
(`src/game/49-rift-gates.js`): step into one — **E** — and you come out of the
back of its twin across the island. One `mulberry32` stream from the match
seed (`0x51f1a7fe`) places them, so a party's two screens see the same gates
in the same places: each gate stands 70 to 250 m from the island's middle, on
land above the tide and clear of the vent's pool, and a pair's ends are at
least `RIFT_GATE_MIN_D` (90 m) apart. On the day-one island there are none.

- **In the world** a gate is a door of light, not a solid thing: a ring of
  `RIFT_GATE_R` (2.2 m) standing on the ground, a white inner ring, a veil of
  colour inside it, a swirl turning the other way in the veil and sparks
  lifting out of its foot. Additive light, drawn over the terrain and through
  the air, so it reads from far. Each pair is two different colours (cyan and
  magenta; violet and cyan; magenta and violet).
- **A step** puts the body out through the twin's ring, clear of it on its
  far side (`RIFT_GATE_R + 1.2`) when that is land, or at its middle when it
  is not, on the ground there and facing on out — the lens is shifted with
  it instead of swinging across the island. A flash and sparks at both ends,
  `sfx('gate')`, and a line in the run's status: **THROUGH THE RIFT · n M**.
  A `RIFT_GATE_COOLDOWN` (4 s) settles before the same body steps again.
- **The storm closes a gate** over it: a gate outside the storm's ring, or
  within `RIFT_GATE_STORM_PAD` (6 m) of its edge, is closed — its light
  shrinks away, its twin then refuses the step, and standing at one says
  **RIFT GATE CLOSED · THE STORM IS OVER IT**. The gate opens again only
  if the storm's ring moves back over it (it does not), and the next match
  lays fresh ones.
- **On both maps** (`drawRiftGatesOnMap`) a gate is a cyan ring with a
  diamond at its middle in the colour of the end it comes out of, faint once
  the storm has closed it. On the full map only, a thin line joins the two
  ends of a pair that are both open.

## The Rift Age

Chapter 2 Season 2 (`src/game/56-rift-age.js`) builds on the rift gates.

### The portal POIs and their zones

The three gate pairs become three named places — **THE RIFTMOUTH**,
**GLASSEYE** and **SPLITRIM** (`RIFT_PORTAL_NAMES`) — printed on the minimap
and the full map at the middle of each pair (`riftPortalCentre`,
`drawRiftPortalsOnMap`). Every gate of a pair carries a **rift zone**
(`RIFT_ZONE_R`, 26 m) of its own, the ground the tear has bled into:

- **Loot inside a zone rolls twice and keeps the better.** `scatterLoot` sends
  a weapon found in a zone through `riftBetterRoll`, which rolls the same gun
  again and keeps the rarer of the two; `riftZonesSetup` does the same to
  anything already lying there, puts `RIFT_ZONE_DROPS` (4) fresh items on the
  zone's ground, and marks one chest in each zone as a **portal chest** —
  `openChest` sees `c.portal` and rolls its gun twice for the same reason, and
  the find card says **PORTAL CHEST**.

### The Rift Storm

Once the first storm ring has closed, the sky tears open on its own cycle
(`riftStormOpen` / `updateRiftAge`): the gap runs `RIFT_STORM_GAP_MAX` (70 s)
down to `RIFT_STORM_GAP_MIN` (40 s) as the storm closes, and the storm itself
lasts `RIFT_STORM_TIME` (20 s).

- **Six tears** (`RIFT_TEAR_COUNT`) open at seeded spots inside the safe ring,
  at least `RIFT_TEAR_GAP` (45 m) apart, drawn as a violet ring of light with a
  turning veil. Each spills one thing: a gun at Rare or better (`riftRollRarity`)
  a little over half the time, a boon otherwise.
- **A step** into a tear throws you out of another one with a burst at both
  ends, `sfx('gate')` and a `RIFT_TEAR_CD` (2 s) settle; a bot that reaches one
  goes through the same way.
- **Double loot while it runs**: everything already lying inside the safe ring
  is put through `riftBetterRoll` as the storm opens, so a fight taken inside
  the ring while the sky is torn is fought with better guns.
- **The sky**: `riftSkyTint` holds the island's own sky colours aside and turns
  the dome and the fog violet for the duration, then puts them back. A card and
  `sfx('riftstorm')` open it, a card and `sfx('riftend')` close it, and both
  maps draw the open tears (`drawRiftStormOnMap`).

### Rift Rush

**RIFT RUSH** (`src/game/57-rift-rush.js`, mode key `riftrush`) is the
season's mode: no storm, no bus, and a ground start at the foot of a route of
`RIFT_RUSH_GATES` (6) gates that climb the mountain, seeded from the match.

- **A gate throws you on**: stepping into your own gate throws you
  `RIFT_RUSH_THROW` (26 m/s) along the route with `RIFT_RUSH_LIFT` (13 m/s) of
  arc, no fall damage, and `RIFT_RUSH_SHIELD` (15) shield for the trouble.
- **The beacon**: after the sixth gate a gold beacon opens on the summit above
  the vent; standing inside `RIFT_RUSH_BEACON_R` (5.5 m) for
  `RIFT_RUSH_BANK_TIME` (2 s) banks the win (`endMatch(true, 'Rift Rush')`).
- **Bots race it too**, each on its own next gate, thrown exactly as you are.
- **On both maps** (`drawRiftRushOnMap`) the route is a line of cyan rings with
  your next gate in gold, taken ones faint, and the summit beacon ringed once
  it is open. The HUD line names the mode and how many gates are left.

### The Riftkeeper and the Rift Age kit

The fourth caldera boss (`src/game/59-riftkeeper.js`) holds **THE RIFTMOUTH**,
the portal pair nearest the summit: `riftkeeperSetup` lays a ring of four
standing tears around its ground (`riftkeeperHome`). It is a bot underneath —
its own `spawnBosses` spot — carrying the `noMods` **Riftkeeper's Verdict**
(`riftkeeper_mythic`, medium AR, `onHit: 'rift'`: the round pulls the target
1.5 m toward the shooter and marks them 2 s) and leaving the **Rift Medallion**
(`med_rift`: rifts recharge twice as fast — `riftGateCooldown` halves the
wait — and stepping out of one pays 5 shield for 3 s). With the Vent Medallion
the **RIFT SET** (`MEDAL_SETS.rift`) makes a rift arrival grant 30 overshield
for 4 s.

The season's kit (`src/game/60-rift-gear.js`): the **steam grenade** (a cloud
that hides and shoves), the **ember mine** (placed, bursts as a lava bomb),
the **thermal flask** (8 s of fire immunity — `fireImmune` reads
`player.thermalUntil` with the Vent Medallion), the **rift lantern** (plant a
tear, use it again within 8 s to come back to it), the **minecart** rail loop
at THE KILN, the **Tearblade** (a second melee mythic: 3.5 m arc, up to three
bodies, +18% per elimination) and the **Rift Shard** (`kind: 'shard'`: 5 at
the bench re-roll the held gun's rarity, 20 + 300 wood raise a rung free).

## Elimination medals

How you take an elimination earns a medal (`src/game/50-medals.js`), which
rides the kill feed under the line it was taken for, in its own colour and
heavier than a feed row, with `sfx('medal')` and its career count printed
beside it (`profile.medals` keeps the count, saved to the profile):

| medal | taken |
|---|---|
| **DOUBLE KILL** / **TRIPLE KILL** / **QUAD KILL** / **RAMPAGE** | 2 / 3 / 4 / 5+ eliminations in one breath (`MEDAL_WINDOW` 6 s) |
| **HEADSHOT** | the last round went through the head |
| **LONGSHOT** | the elimination was taken from `MEDAL_LONGSHOT` (85 m) or further |
| **POINT BLANK** | a shotgun-family gun within `MEDAL_POINTBLANK` (8 m) |
| **CLUTCH** | taken while at `MEDAL_CLUTCH_HP` (30) hit points or fewer |
| **BOSS SLAYER** | a boss was put down |

One elimination can earn more than one medal; the rows stagger onto the feed
one after another. Only the player's eliminates are read, all in the same
match, and a new match starts the breath count again.

## The kill leader's crown

The deadliest fighter in a match is the Kill Leader (`src/game/52-kill-leader.js`).
Every elimination is credited to whoever took it — the player or a bot — in a
tally of the match, and the highest count among the fighters still standing
wears a gold crown of five points over their head (`killLeader.crown`, held at
2.12 m so it reads at a distance). A tie keeps the crown where it is, so it
never flips on a draw.

- **On both maps** a crown mark is drawn at the leader's position
  (`drawKillLeaderOnMap`), gold and ringed, and the HUD's card under the map
  names them and their eliminations (`#killLead`, gold when it is yours).
- **When it changes hands** — the wearer falls, or someone takes the lead — a
  card announces it with `sfx('crown')`, and the fighter who put the old leader
  down is paid `KILL_LEADER_SHIELD` (50) shield and `KILL_LEADER_GOLD` (150)
  gold. Only the player is paid, and only for an elimination: the storm pays
  nothing for a crown it takes.
- **Who counts**: the player's body and every living fighter that is not a
  boss, a henchman or the party friend. The crown starts empty
  (`KILL_LEADER_MIN` 1 elimination) and the OG island wears it the same way.

## Wildlife in the ash flats

The ash flats, the shore and the towns have animals in them
(`src/game/53-wildlife.js`). Two kinds, `WILDLIFE_CRABS` (7) cinder crabs and
`WILDLIFE_HENS` (8) ash hens, laid out in small flocks around the ash flats, the
town squares and a ring of shore between them — every spot sampled onto dry
ground above the tide and clear of the vent's pool.

- **What they do**: a crab scuttles sideways with its claws up, a hen pecks in
  short bursts and bobs as it goes. Both wander a few metres at a time from
  point to point (`WILDLIFE_WALK_CRAB` / `WILDLIFE_WALK_HEN`), stop to peck, and
  turn rather than snap to face where they are going.
- **What scares them**: a player walking within `WILDLIFE_FLEE` (7.5 m), a shot
  fired nearby, a lava bomb's burst and an eruption all start a run
  (`WILDLIFE_FLEE_SPEED` 5.4 m/s), and everything within earshot scatters with
  them. They refuse to run into the sea or the lava: the ground test turns them.
- **What they are worth**: a crab takes `WILDLIFE_HP_CRAB` (45) and leaves a
  **Roasted Catch** (25 health); a hen takes `WILDLIFE_HP_HEN` (30) and leaves an
  **Ash Feather** (20 shield). Both are eaten on the spot like a fish, not
  channelled like a med kit.
- **What they are not**: they are never in the kill feed, never count for a
  placement, never earn a medal, and bots never hunt them. A round that reaches
  one stops on it (`hit.kind === 'critter'` in `hitTest`).
- **The seed**: the animals come out of `mulberry32(matchSeed ^ 0x2c1a9e77)`, so
  both screens of a party stand the same ones in the same places, and the OG
  island and the labs stay quiet.

## Photo mode

Press **P** in a match (`src/game/54-photo-mode.js`) and the whole match holds
still: the loop returns before `state.time` advances, so an eruption mid-surge,
a body in the air and a lava bomb on its way are all still there when the card
comes down. The HUD is put away (`body.photo-mode`) and a free camera orbits
your body.

- **The free camera**: the mouse turns it around the body and up over the
  shoulder, the wheel pushes in and out between `PHOTO_DIST_MIN` (1.6 m) and
  `PHOTO_DIST_MAX` (26 m), and the boom is shortened against a wall and lifted
  off the ground the same way the game's own lens is, so a shot never ends up
  inside a house or under the island.
- **The frame**: Enter, or the card's `SNAP · PNG`, draws one more frame and
  saves it through `canvas.toDataURL` as `stormfall-YYYYMMDD-HHMMSS.png` — what
  the lens sees, with no HUD in it, and a white blink as the shutter.
- **The way out**: P or Esc resumes on exactly the frame it stopped at, with the
  shoulder rig picking the body up again.
- **Where it is offered**: a match on your own feet, not the death card, not the
  gulag, not the Infinite Royale transition, and never in a party match — the
  friend's screen would go on playing while this one sat frozen.

## Launch pads in the towns

Every town square carries a spring pad (`src/game/55-launch-pads.js`): an amber
disc with three coils under a cap and a soft glow, laid in the square at
`setupLaunchPads()` from the town seats the world built, aimed at the nearest
other town.

- **The throw**: a body on foot that walks within `LAUNCH_PAD_R` (1.9 m) is
  thrown `LAUNCH_PAD_UP` (23) m/s up and `LAUNCH_PAD_OUT` (19) m/s along the
  pad's aim — over the roofs, toward the next town. It earns
  `LAUNCH_PAD_NOFALL` (3.4 s) without fall damage, so the landing is the point
  and not the cost.
- **The beat**: a pad fires once and then winds itself for `LAUNCH_PAD_CD`
  (1.2 s), so it cannot throw the same body twice off one hop. It works on foot
  only: a driver, a bus rider, a knocked or a dropping body never trips it.
- **Who it throws**: you, and any bot that wanders over one — a bot thrown off a
  pad is thrown exactly as you are.
- **The look and the sound**: the pad answers with a spray of sparks
  (`launchPadSparks`) and `sfx('bounce')`, a coil twang under an airy whoosh.
- **On the maps**: an amber disc with a coil through it on the minimap and the
  full map (`drawLaunchPadsOnMap`). The OG island and the labs have none.

## FORTNITE — its own game

**FORTNITE** (`src/game/61-fortnite.js`, mode key `fortnite`) is not a mode of
the chapter's battle royale: it is Fortnite's own, in its own loot pool, at its
own numbers, on its own island. The chapter's systems stay out — no Cinder set,
no medallions, no gulag, no rift gates, no caldera, no wildlife, no launch pads,
no henchmen or vaults, and none of the caldera's bosses (so no Warden's medallion
can mark you on the Mini BR, where every bot is inside the mark's reach; a marked
player is likewise hunted by a handful of the nearest bots, capped, never the
whole lobby). The Infinite Royale is its own the way Battle Royale's is: FORTNITE
is a Run playlist (`runPlaylist`), so a win climbs the Run and plays the modern
Infinite Royale transition — no old space ascent —, CONTINUE RUN drops into a
live FORTNITE match, and an ordinary FORTNITE match is invaded at half its
storm's clock. Its bots carry Fortnite's guns and nothing else (`fnBotPool`,
`fnBotClassPool`, `fnBotGunForClass`): a bot's role pair, its special roll (a
Legendary or an Infinite) and its second gun all come off Fortnite's chest bag at
Fortnite's own rungs, a bot that opens a chest steps one rung up Fortnite's
ladder (never past Legendary, `fnNextRung`), and a gun a bot drops or comes back
with fills to its own row's magazine (`fnGunMag`). The Mini BR's bots are softer
than the chapter's (`01-config.js`, `FN_BOT_*`): the island is a quarter the
size with the whole lobby on it and one life is the match, so a FORTNITE bot
hits for `FN_BOT_DMG_MUL` (0.55) of the chapter's bot damage, its skill rolls
`FN_BOT_SKILL` (0.26) plus `FN_BOT_SKILL_TIER` (0.32) a lobby tier up to
`FN_BOT_SKILL_MAX` (0.84), an invasion turns at most `FN_BOT_INFINITES` (3) bots
Infinite on the Mini BR, a Showdown there is half as likely
(`infiniteShowdownChance`), and an Infinite on the Mini BR aims 0.86 instead
of 0.99.

### The loot pool, at Fortnite's numbers

Every gun carries **its weapon page's ALL RARITIES table** as it stands
(fortnite.gg, Battle Royale, v44.10, Dec 2026; the collected tables are in
`/scratchpad/Fortnite loot pool stats.md`). `FN_WEAPONS` holds a row per rarity —

```
[dmg, headshot dmg, fire rate a second, magazine, reload, structure damage]
```

— and `fnStats(type, rarity)` turns that row into the numbers the engine fires
with: damage, headshot multiplier (the page's HS over its damage), rounds a
minute (rate × 60), magazine, reload, and the gun's structure damage. Nothing is
scaled by a rarity multiplier; a Fortnite gun at Rare is the Rare row, exactly.

| gun | class | rarities | scope |
|---|---|---|---|
| Striker AR | AR, medium | C–Infinite | — |
| Crown Holder AR | AR, medium | C–Infinite | **mid-range scope** |
| Shield Breaker AR | AR, medium | C–Infinite | — |
| Thunder Shotgun | shotgun, shells | C–Infinite | — |
| Shatterpoint Shotgun | slug shotgun | C–Infinite | — |
| Knock Tally Shotgun | shotgun | C–Infinite | — |
| Stampede SMG | SMG, light | C–Infinite | — |
| Hailstorm | SMG | C–Infinite | — |
| Veiled Precision SMG | SMG | C–Infinite | **scoped and suppressed** |
| Last Gasp Pistol | pistol, medium | C–Infinite | — |
| Lancehead Pistol | pistol, light | C–Infinite | — |
| Wall Warden DMR | marksman, medium | U–Infinite | **thermal scope** |
| Chomping Treelights | melee | Epic | — |
| Stormbreaker | melee | U–Legendary | — |
| Mjolnir | melee | Infinite | — |

- **Spawn rates** are the page's own chest and floor percentages, kept relative
  in `FN_CHEST_BAG` / `FN_FLOOR_BAG`: Striker AR 6.4% chest / 0.92% floor,
  Thunder 7.5 / 1.2, Veiled Precision 2.4 / 0.27, Wall Warden 2.8 / 0.41. The
  melee guns are in the paired bags at their own rates too: Chomping Treelights
  2.8% chest / 0.14% floor, Stormbreaker 1.7 / 0.1, and Mjolnir — a map pickup
  and nothing else — is a floor find only, never in a chest.
- **The Knock Tally Shotgun** is fully automatic and every pellet lands for
  twice the page's buck (`dmgMul: 2`). Every elimination it takes goes on its
  tally: two more shells in its magazine, with no cap (`FN_TALLY_STEP`;
  `gunStats` adds `fnTallyBonus`, and `fnTallyCredit` takes the elimination
  from `killBot`/`knockBot`). The tally rides the gun itself, so the Run's
  winning loadout keeps it and an invasion arrives with the magazine it had
  won (`snapshotLoadout`/`itemFromSnapshot`); a Run that ends takes the tally
  with it.
- **Rarity** comes from `fnRarityRoll`: Common the body of the floor, Legendary
  a find, Infinite almost never — and a gun that is not printed at the rung that
  rolled falls to the nearest rung it is printed at (the DMR has no Common row).
  The World Level tilts the roll the way it does the chapter's
  (`infiniteLootBonus`).
- **Shotguns** keep the page's per-shot total and split it across the buck
  (Thunder is 94.6 over ten pellets at Uncommon), so the cone works and the
  per-shot damage and DPS are still the page's.
- **Consumables** are Fortnite's, with its own ceilings: a Bandage heals 15 to 75,
  a Small Shield 25 to 50, a Shield Potion 50 to 100, a Med Kit 100 over time.
  `HEALS`' `capHp` / `capShield` are what the use path tops out at.
- **Utility** is Fortnite's: Clinger, Shockwave Grenade, Crash Pad Jr., Blizzard
  Grenade, Shield Keg.

### Wood, brick and metal

Three piles on the body (`player.wood`, `player.brick`, `player.metal`) and
`player.buildMat` for the one being built with. A piece costs `FN_BUILD_COST`
(10) of it and carries that material's own strength — **wood 150, brick 300,
metal 450** — instead of the chapter's flat 200. B (with the build not already
out) or V cycles the material. Empty hands are the **pickaxe**: a swing takes
`FN_HARVEST_PER_SWING` (6) off a tree as wood, a boulder as brick, or a car as
metal. The HUD shows all three, the selected one bright.

## The Mini BR

`miniHeight` in `02-small-utilities.js`: a small green island of `MINI_R` (120 m)
radius, a 4 m shore up to a 26 m crown, with three flat pads cut into it. Its
palette (`MINI_COLOR`) is green grass, pale sand and grey stone under a bright
blue sky; its relief is drawn on its own span in `09-minimap-base-image.js`, and
its minimap and full map read `mapWorldSpan()`. The three places —
**TILTED TOWERS**, **EL CALABOZO**, **SALTY SPRINGS** — come from `MINI_POIS` and
`POI_NAMES.mini`, and the bus and the storm start at the island's own size.

## The Sandbox Director

The playtest tools (`src/game/58-sandbox-director.js`). **F8** in a match opens
the panel — or the `SANDBOX DIRECTOR` button on the F9 admin panel — for a
tester account (`admin.unlocked`) or in Sandbox, where trying things is the
point. Every button calls the engine's own entry, so what it fires is exactly
what the island would have done on its own.

- **The island**: `ERUPT NOW` (`calderaBeginCycle` then a forced surge),
  `ASH STORM NOW` (`calderaBeginAsh`), `END THE ASH` (`calderaLiftAsh`),
  `WAKE THE EMBERWING` (`calderaWakeWing`), `SPAWN A BOSS` (`spawnBosses` on a
  seeded stream), `NEXT STORM PHASE` (drops the phase timer to a tenth of a
  second), and `TIDE HIGH` / `TIDE LOW`.
- **The Rift Age**: `RIFT STORM NOW` (`riftStormOpen`) and
  `CLOSE THE RIFT STORM` (`riftStormClose`).
- **The seed box** prints the match's own seed in base 36 and takes another for
  the next match. It rides in `profile.sandboxSeed`, and `startMatch` reads it
  through `directorTakeSeed()` before it rolls its own — so a reported island is
  played again exactly. A plain number is taken as decimal, anything else as
  base 36.
- **Teleport** puts the body on any town, any portal pair's middle, the summit
  or the shore, above the ground with no fall damage.
- **Give a gun** hands an id and a rarity into the first free slot through
  `giveItem`, so a vaulted or exotic gun can be fired in a match it never rolls
  into.
- **The performance readout** (`perfHud`, switched on from the Director or from
  Settings) shows FPS, frame time in milliseconds, draw calls, triangles, live
  bots, loot, wildlife and open rifts, sampled twice a second from
  `renderer.info`.

## The daily crate

A crate lands on the lobby once a local calendar day
(`src/game/51-daily-crate.js`): the card sits bottom right (`#dailyCrate`, or
under the Infinite Level block on a narrow page), and the day the crate was
last claimed and the streak of days in a row live on the profile
(`profile.dailyCrate`). It turns over at the device's own midnight — the same
stable local day the item shop line counts its days with (`shopDayIndex`) —
never UTC and never a fixed hour.

- **The reward** is one of four, weighted (`DAILY_CRATE_WEIGHTS`): V-Bucks
  (`DAILY_CRATE_VB` 150, straight to the wallet under the 3000 cap), gold
  (`DAILY_CRATE_GOLD` 300, into a bank on the profile), a battle pass tier
  (the XP of the next tier, or the next two on the bonus), or a random rare
  gun out of the mode's own loot pool (`DAILY_CRATE_RARE`).
- **The streak** climbs the payout: `DAILY_CRATE_BONUS` (3) days in a row adds
  the bonus — the V-Bucks and the gold double (`DAILY_CRATE_BONUS_MULT`), the
  pass takes two tiers and the gun rolls Epic (`DAILY_CRATE_EPIC`); seven days
  in a row (`DAILY_CRATE_MYTHIC`) gives a mythic roll — a random mythic weapon
  out of `mythicPoolForMode()` (and the bonus crate in a mode with no
  mythics). A missed day starts the streak again at one.
- **Gold and the gun are carried**: the gold sits in `profile.gold` and rings
  the body's purse when the next match starts (the bank is emptied into
  `player.gold`); the gun sits in `profile.crateGun` and takes the last free
  slot of the starting kit on the next drop, once.
- **The card**: while the crate waits it is the crate — the kicker says a
  bonus or a mythic roll is active, `OPEN THE CRATE` and the day of the
  streak with how many more for the bonus; once opened it says `NEXT CRATE IN
  8H 12M 34S` and the streak. The seven pips under it light with the streak —
  the third a bonus, the seventh a mythic. Opening plays the unlock card with
  the crate's own chime (`sfx('crate')`), and the card is put away while the
  match brief or the mode shelf is up.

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

A friend in a headset joins the same way: the VR panel's PARTY page creates a
room (its code is printed on the panel), joins one on the pad, readies up and
starts, and the headset player's arms and gun are drawn on the flat screen from
the pose sent with every message (`vrPoseRig`, see the VR section).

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
| `src/game/38-ui-craft.js` | the twenty interface moves: the lobby's side of them, and the toast host |
| `src/game/39-first-person.js` | first person: the eye, the sight picture and the view model |
| `src/game/41-emote-wheel.js` | the emote wheel: the four emotes, their poses, and the sync to the other screen |
| `src/game/42-island-life.js` | the full map, the storm on the map, landing spots, town henchmen and vaults, benches, supply crates, fishing |
| `src/game/44-infinite-showdown-invasion.js` | the Run, the Infinite Invasion (mid-match too), the Showdown, the track and the gold arrival effect |
| `src/game/45-infinite-announcer.js` | the Infinite announcer: the spoken and captioned lines |
| `src/game/46-front-end.js` | the lobby's Fortnite card: the mode's two lines, its chip and the two buttons |
| `src/game/47-caldera.js` | the live volcano: the eruption cycle, lava bombs and flows, the ash storm, the steam vents and the Emberwing |
| `src/game/48-infinite-royale-transition.js` | the Infinite Royale victory transition: one continuous camera follow through six beats, soft light effects (the 420 m lift, the infinity portal, the fireball dive and its aim ring), the DOM type over them and the landing, all driven by `IR_CINE` |
| `src/game/49-rift-gates.js` | the rift gates: three seeded pairs of gates on the caldera island, stepped through with E, closed by the storm, drawn on both maps |
| `src/game/50-medals.js` | elimination medals: what a double, triple, quad, rampage, headshot, long shot, point blank, clutch or boss kill earns, riding the kill feed |
| `src/game/51-daily-crate.js` | the daily crate: one a local calendar day for V-Bucks, gold, a pass tier or a gun, with a streak bonus and a mythic roll |
| `src/game/52-kill-leader.js` | the kill leader's crown: the deadliest fighter wears it, a mark on both maps, the bounty and the card when it changes hands |
| `src/game/53-wildlife.js` | the ash flats' wildlife: cinder crabs and ash hens that forage, flee, scatter and drop a catch when shot |
| `src/game/54-photo-mode.js` | photo mode: the match frozen, the HUD away and a free orbiting camera that saves a PNG of the frame |
| `src/game/55-launch-pads.js` | the town squares' launch pads: one per town, throwing a body on foot over the roofs toward the next town |
| `src/game/56-rift-age.js` | The Rift Age: the named portal POIs and their double-loot rift zones, and the Rift Storm that tears the sky open over the safe ring |
| `src/game/57-rift-rush.js` | Rift Rush: the season's mode — six gates from the shore to the summit and a beacon that banks the win |
| `src/game/58-sandbox-director.js` | the Sandbox Director: F8 playtest panel, match seed box, POI teleport, give-gun and the performance readout |
| `src/game/59-riftkeeper.js` | the Riftkeeper: the fourth caldera boss's ground at THE RIFTMOUTH and its standing tears |
| `src/game/60-rift-gear.js` | the Rift Age kit: the steam grenade, the ember mine, the thermal flask, the rift lantern, the Tearblade, the Rift Shard and the minecart |
| `src/game/61-fortnite.js` | FORTNITE: Fortnite's loot pool at its own per-rarity numbers, its consumables and utility, wood/brick/metal building, the pickaxe, the Knock Tally's tally, and FORTNITE on the Run's Infinite Royale |
| `js/game.js` | the one module the shell loads, joined from `src/game/` by every build |
| `js/boot.js` | the boot watchdog |
| `js/desktop.js` | the desktop shell on the page's side: the fullscreen buttons, the UI sounds, the lobby backdrop |
| `assets/` | the pack: textures, the splash and menu art, the tray icon, the WAV sounds |
| `assets/models/` | the guns: one real `.glb` per flooded gun, and a manifest that lists them |
| `vendor/three.module.js` | three.js r160, from the app instead of a CDN |
| `fonts/` | the type: `noto-sans-400.woff2`, `-500`, `-700` and `-900` (Fortnite's small-text face, the ones `css/fonts.css` serves under every family name) and the woff2 files it replaced |
| `electron/` | the windows: a loopback server, the menu, the tray, profile backup and restore, deep links, the file check, updates |
| `electron/files.json` | the build manifest: SHA-256 of the shipped files the anti-cheat hashes back |
| `server/party-server.js` | the party relay, started with the app |
| `tools/split-legacy.mjs` | splits a shipped single file into the files above |
| `tools/split-modules.mjs` | cuts `js/game.js` into `src/game/`, checking the pieces join back exactly |
| `tools/build-game.mjs` | joins `src/game/` into `js/game.js` |
| `tools/build-single-file.mjs` | builds the one-page game: shell, styles and module inlined, three.js inlined and no textures |
| `tools/build-web.mjs` | builds the browser real-art site into `dist/`: the shell page, the module, the pack, three.js and `godot/art/` beside it — what the Run button serves |
| `tools/make-assets.mjs` | draws `assets/`: textures, art and sounds, in Node, with no dependencies |
| `tools/fetch-textures.mjs` | fetches the real photographs the map wears, into `assets/textures/real/` |
| `tools/fetch-godot-art.mjs` | fetches the real Godot models, textures and HDRI listed in `tools/godot-art-list.mjs` into `godot/art/` |
| `tools/make-models.mjs` | draws `assets/models/`: one real `.glb` per flooded gun |
| `tools/make-godot-models.mjs` | writes the Godot drop bus and glide wing `.glb` models with a painted PNG texture |
| `godot/art/` | the real CC0 models, ground normal/roughness maps and HDRI the Godot Windows build and the browser real-art version wear |
| `vendor/loaders/GLTFLoader.js`, `vendor/loaders/RGBELoader.js`, `vendor/utils/BufferGeometryUtils.js` | three.js r160's glTF and HDRI loaders, vendored for the browser real-art version |
| `src/game/63-web-art.js` | the browser real-art layer: loads the real models, HDRI, PBR terrain maps and dresses the player, bots, towns, trees, rocks, chests and Emberwing |
| `godot/scripts/core/ModelLibrary.gd` | loads and normalises the real `.glb`/`.gltf` models into the Godot scene |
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
`assets/textures/water.png`, and the exe without the photographs keeps the
drawn sheets (`ground.png` and `light-*`), so its island is never untextured.

The photographs are fetched into `assets/textures/real/` by
`node tools/fetch-textures.mjs` on every build — CC0, from Poly Haven, listed
in `CREDITS.md` — and **a file that is already there is kept**: put your own
JPG over `sand.jpg`, and it is what ships. `node tools/fetch-textures.mjs
--force` fetches the whole set again.

**Every sound in the game is synthesised**, as it was in the single file: one
recipe per gun body in `playSound()` (`src/game/19-audio.js`), so a rifle
cracks, a pump booms and a sniper rings out, plus a drawn hit, footstep, storm,
throw, match end and button. Nothing is fetched and nothing is played from a
file, so the game's sound is the same offline, in the exe and in the HTML build.
The WAVs in `assets/audio/` are the launcher's own UI clicks and the pack the
drawing tools generate; `CREDITS.md` says which of them came from outside.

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

**The inventory art.** Every gun wears an illustration of its own in the
inventory, the hotbar, the vending row and the find card: `gunArtSpec` and
`paintGunArt` in `src/game/10-items-rarity-weapons.js` draw it in canvas at
64 units and save a PNG. The family comes from the gun's own numbers and name
— rifle, SMG, shotgun (pump, double, slug or automatic), pistol, revolver,
marksman rifle, bolt sniper, LMG, minigun, launcher, energy gun, railgun,
blade or hammer — and the gun's reach, magazine, scope, suppression and set
pick its barrel, stock, magazine, sight and paint (classic steel, flooded wet
steel, caldera embers, Rift Age glass, Fortnite paint). Mythics are gilded and
Exotics carry the cold light. The 15 bespoke water-arsenal drawings (`WATER_ICON`)
still wear those guns, and the model snapshots (`buildModelGunIcons`) only fill
a gun the painter could not draw. FORTNITE's guns are painted when
`61-fortnite.js` registers them.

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
publishes the release for the version in `package.json` (`v12.32.0` today) with
the exes and `latest.yml`; a push of a version that is already published leaves
that release alone. So shipping is two lines:

```bash
# bump the release by one (12.32.0 → 12.33.0): "version" in package.json,
# VERSION in src/game/27-match-flow.js and the note in index.html, then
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
v12.32.0 && git push origin v12.32.0`), through `release.yml`. The version and
the tag must match the build, or a copy keeps prompting for a release it already
has.


## Running it here

The game is still a page, so it also runs in a browser — a static server over the
repository root, or the Run button. `npm run build` writes both copies into
`dist/`: `dist/stormfall.html`, the one-file Chromebook page, and `dist/index.html`
with `js/`, `assets/`, `vendor/` and `godot/art/` beside it — the real-art browser
site the Run button and its preview link serve. `launcher.html` is a page too:
the launcher renders static, its PLAY walks to the anti-cheat screen and the game in the same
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
