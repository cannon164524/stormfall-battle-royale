# Stormfall · native Windows edition

This is the first standalone solo build, not a replacement for every web mode. Download `Stormfall-Windows-<version>.exe` from Releases and run it directly on a Vulkan-capable Windows x64 PC. No installer, Electron or unpacked PCK required. Save data is local in `%APPDATA%/StormfallNative`; no cloud account or currency transfer. Use the separate installer/portable Electron assets for existing profiles, multiplayer, the full arsenal and modes or browser WebXR. The one-file Chromebook game and FreeMilk preview still use the web client.

## Play

Deploy for a solo match against 47 opponents. Space drops, WASD steers and walks, Shift sprints, Space jumps. Aim with the mouse, fire with left click, aim down sights with right click, reload with R and switch with wheel or 1–5. E opens a cache. Walk over loot to collect it. H spends a heal, B spends materials for cover. Tab opens the map, Escape pauses. F enters photo mode; orbit with the mouse, click to save a PNG locally and press F to exit. F11 toggles full screen. Infinite carries weapons into the next, harder round. Shop and pass use only local play currency.

PCVR is experimental: start the OpenXR runtime before launching, choose Play in VR, or pass `-- --vr`. Point and squeeze the right trigger on the menu; scroll with the left stick. Right A drops/jumps, B reloads, stick click cycles weapons, left X interacts, Y heals, left stick click pauses. Move with the left stick, snap turn with the right. Aim with the controller; squeeze the offhand grip ahead of the gun for support. Right grip near the right hip holsters/draws. Look through the window or scope. The Android preset is not a signed Quest release. Validate PCVR tracking, scale and frame timing on hardware before starting standalone distribution.

## Develop

From the repository root run `node tools/sync-godot-assets.mjs` before opening `godot/project.godot` in **Godot 4.4.1**. The sync pulls local meshes, the real models and textures in `godot/art` (plus the shared Poly Haven ground photographs), SFX, cover, surface detail, gun numbers and version. CI converts the existing web fonts to TTF via FontTools/Brotli (otherwise Godot uses fallback type). Do not commit the copied assets. For a local check use `godot --headless --xr-mode off --path godot --import` then `godot --headless --xr-mode off --path godot -- --smoke` in an isolated test profile. The reusable workflow also tests the exported game before the release job merges the three builds. Embedded EXE updates are manual.

## Art and budgets

Keep large, blocky silhouettes. Warm coral enemy plates against cool leaf greens; cyan is traversal/shield, gold is interaction, violet is storm. Keep highlights small; protect UI contrast with dark plum panels. Use the shared PBR library, 8-unit UI rhythm and theme variations. The map and characters are real art files: rigged animated characters, town buildings, trees, rocks, chests and the dragon are `.glb`/`.gltf` models, and the ground and sky are Poly Haven photographs and an HDRI — all copied from `godot/art` into `godot/assets` by `tools/sync-godot-assets.mjs` (see `godot/art/README.md` and `CREDITS.md`). No mesh is built from primitives at runtime and no texture is drawn from noise. Map geometry is generated in a worker and uploaded in tiles; distant vegetation and rocks are batched with MultiMesh. High targets 60 Hz at 1080p (16.7 ms); PCVR targets 90 Hz (11.1 ms) with reduced settings. Headless checks measure scene complexity, not GPU performance: use Show Perf and the Godot profiler on a real GPU. Verify 100/125% UI, 16:9 and ultrawide, each graphics preset, pause/restart and a full headset match before calling those targets achieved.

## Remaining migration work

Shared network simulation/party cross-play, other playlists, remaining items, building pieces, vehicles, wildlife, world events and progression parity are not part of this first Windows preview. Native Infinite is a local carry-over loop, not the full web rules. OpenXR input, optic alignment, physical interaction, device-specific foveation and standalone Quest packaging need further hardware work.
