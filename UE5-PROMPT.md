# STORMFALL — Unreal Engine 5 rebuild prompt

Paste everything below the line into Freebuff AI, with Unreal Engine 5.5+ installed. If Freebuff AI can open the Unreal Editor on a machine with 16 GB+ RAM and a DirectX 12 GPU, it can do this.

---

Build **Stormfall** — a complete, playable third-person battle royale — as an **Unreal Engine 5.5+ game for Windows**. It must be a finished, content-complete game, not a grey blockout: **real PBR textures, real skeletal meshes and real animations, real VFX and real audio**, with every feature listed below working end to end. Do not ask me questions; make sensible choices, and at every slice ship something that compiles, launches and is fun to play.

This is a large project. Work in **vertical slices**, and keep each one playable before starting the next:

0. **Reference:** if the project **Stormfall** (the JavaScript build of this same game) is reachable, treat `src/game/` as the authority for every number below — one file per system. This document already carries the important numbers, so it also works on its own; where the two disagree, the reference wins.
1. Solo Battle Royale: the island, the character, the camera, shooting, loot, the storm, the HUD, the menu, win/loss.
2. Bots (up to 40), their roles, building, chests, vending machines, the bus and the drop.
3. Duos: knock, revive, reboot, vans; Team Rumble.
4. Every one of the **17 modes**, with the modifiers and anomalies.
5. Meta: profile save, V-Bucks, cash, battle pass, contracts, locker, item shop, ranked RP, tournaments, the ranked recap.
6. A party of two over the network, including host migration.
7. The infinite run (space cinematic), the gulag, Relic Run, sprites and extraction, Aim Testing, OG, Sandbox.
8. The Windows shell: settings, an optional launcher, the anti-cheat file check, updates.
9. The polish pass: animation, VFX, audio mix, UI, performance.

Keep a **CREDITS.md** listing every asset you use and its licence, and an **ASSETS.md** saying where each came from and how it was imported. **No placeholder art:** a default grey material, a T-pose, a silent gun or a missing icon is a bug, not a step. Commit after every slice with a short message.

## 1. Project setup

- One C++ Unreal project named **Stormfall**, target **Windows**, packaged Shipping and Development builds.
- Enable: **Lumen**, **Nanite**, **Virtual Shadow Maps**, **World Partition**, **Data Layers**, **PCG**, **Chaos**, **Niagara**, **MetaSounds**, **Sequencer**, **Control Rig**, **IK Rig / Retargeter**, **Enhanced Input**, **UMG + Common UI**, **Iris replication**, **Gameplay Tags**, **Automation tests**.
- Folders: `Source/Stormfall/` (game), `Content/Stormfall/{Maps,Characters,Weapons,Items,UI,Effects,Audio,Data,PCG}/`, `Content/Python/` (import tooling), `Config/`.
- **Units:** 1 Unreal unit = 1 cm. The island is **760 m × 760 m**. A Landscape of **2×2 components, 127×127 quads, 3 m quads** (762 m) holds it.
- Collision channels: `WorldStatic`, `WorldDynamic`, `Pawn`, `Vehicle`, `Destructible`, `Interact`, `Loot`, `BuildPiece`, `ShieldBubble`, `Projectile`.
- Gameplay tags for every state (`State.Knocked`, `State.Building`, `State.Aiming`, `State.Reloading`, `Match.Phase.Play`, …).

## 2. Architecture (C++ first, Blueprints for content)

Server-authoritative. Suggested classes:

- `AStormfallGameMode` — match flow, mode data, bot spawning, win conditions.
- `AStormfallGameState` — match clock, storm, alive count, team scores, the replicated phase.
- `AStormfallPlayerState` — health/shield/overshield, kills, inventory, loadout, rank, alive/out/knocked.
- `AStormfallPlayerController` — input, HUD wiring, spectating, the ranked recap.
- `AStormfallCharacter` — `UCharacterMovementComponent`, the camera rig, the body hitboxes, the animation blueprint.
- Components: `UCombatComponent` (hitscan/projectiles, spread, recoil, bloom, scopes), `UInventoryComponent` (5 slots, rarity, attachments, ammo, heals, pocket item), `UBuildComponent` (walls/floors/ramps), `UInteractionComponent` (chests, vending, reboot vans, extraction, revive), `UStormComponent`, `UAbilityTimers`.
- Data: `UWeaponDataAsset`, `UAttachmentDataAsset`, `URarityDataAsset`, `UBoonDataAsset`, `USpriteDataAsset`, `UModeDataAsset`, `UAnomalyDataAsset`, `UBossDataAsset`, `UContractDataAsset`, `UBattlePassDataAsset` — all editable in the editor, all in `Content/Stormfall/Data/`.
- Bots: `AStormfallBotController` with a Behavior Tree + Blackboard and EQS queries (or a hand-written C++ state machine), a `USkillComponent`, and a `UBotRoleComponent` (rusher, sniper, builder, flanker, scout).
- Match state machine: `Menu → Staging → Bus → Drop → Play → Over`, in `AStormfallGameState`, with a `MatchPhase` tag.

## 3. Real content — textures, meshes, animations, VFX, audio

This is what makes it a game and not a prototype. Every surface must be textured and every body animated.

### 3.1 Textures and materials
- **Fetch real CC0 PBR textures** with a Python script (`Content/Python/fetch_textures.py`) from **Poly Haven** (`https://api.polyhaven.com/assets?t=textures`) and **ambientCG** (`https://ambientcg.com/api/v2/full_json`): sand, beach sand, black volcanic sand, grass, meadow, forest ground, rock, cliff, basalt, snow, wood planks, metal plate, rusty steel, lava/emissive. Download albedo, normal, roughness; import as Texture2D with the right compression and sRGB settings.
- **Landscape:** a Runtime Virtual Texture splat material that blends **four layers by height and slope** (sand at the waterline, grass inland, rock on steep ground, snow/scorched ash on the peaks), each tiled in world space in metres, tinted by the map palette. The caldera uses **black sand, dark ash, basalt and scorched ochre** instead.
- **Props:** every house, container, crate, tree, wall and rock is textured by what it is made of — wood planks, steel, leaves, rock, painted hull. Give each a roughness/metalness variation and a detail normal so nothing reads as flat colour.
- **Weapons:** real metal and polymer materials, scuffed edges, emissive parts for the mythic and exotic guns, muzzle smoke decals.
- **Water:** Single Layer Water with a real normal map, foam at the shoreline (a depth-based foam mask), and a height offset for the tide.
- **Lava:** an emissive material with a scrolling panner, a heat distortion, and Niagara embers.
- **Decals:** blood, bullet holes by surface, scorch marks, footprints in sand/snow.
- If a download fails or an asset cannot be fetched legally, **generate the texture procedurally** (UE material graph with noise nodes baked to a texture, or a Python script with numpy + PIL writing PNGs) and import it. A flat colour where a texture belongs is a bug.

### 3.2 Characters and animations
- Use a **real animated humanoid**: Epic's **Game Animation Sample** (motion matching) if it is available in the editor, otherwise download a **CC0 rigged character** (e.g. Quaternius' Universal Animation Library, CC0) and retarget. One skeleton, a customisable material (skin tone, shirt, pants, accent) for the **14 cosmetic skins**.
- **Locomotion:** idle, walk, jog, sprint, crouch, 8-way strafe blend, start/stop, turn-in-place, jump, fall, land (with a landing dip), mantle/vault, slide, swim/wade.
- **Combat:** aim offsets (up/down/left/right), hip-fire vs. ADS poses per weapon class, recoil additive, a draw and holster animation, reloads per class (magazine in/out, shell-by-shell for the pump, cells for the Pulse Blaster, spin-up for the miniguns), melee swings, a grenade throw, the grappler throw and pull.
- **Downed and team:** knocked crawl, bleed-out, revive (both sides, with a hand on the shoulder), reboot at a van, getting in and out of a vehicle, driving, riding a boat, the bus drop (skydive, glide, fast-fall, land).
- **Interactions:** opening a chest, picking up loot, using a vending machine, healing (bandage, shield mini, shield potion, med kit), throwing a shockwave, drinking a pocket item, banking the relic at an extraction site.
- **Reactions:** hit reactions by body part, headshot flinch, shield hit, shield break, death (a ragdoll physics asset plus a topple-and-sink), the victory pose.
- Use **Control Rig IK** for hands on the weapon and feet on slopes, **Motion Warping** for chest opens, mantles, revives and vans, and **additive layers** for breathing, recoil, hit reactions.
- Every animation must be a real, keyed `AnimSequence` (or motion-matching data) and must actually play in the game. A T-pose or a sliding character is a bug.
- If no mocap can be fetched legally, **author the animations in Control Rig + Sequencer and bake them to AnimSequences** (a procedural walk/jog/sprint cycle with IK feet, aim offsets, recoil, reloads and hit reactions). A generated animation is fine; a missing one is not.

### 3.3 VFX (Niagara)
- Muzzle flashes per weapon class (with a real flipbook and a point light), shell ejection, tracers, impact by surface (sand, rock, metal, wood, water, flesh, shield), a shield bubble hit ripple, shield break, the storm wall (a tall translucent animated material), the ring on the ground, lava bubbles and embers, chest bursts, loot beams and rarity rings, the revive and reboot sparks, the death burst, confetti and gold rays for a win, footstep dust and water splashes.
- Damage numbers as a world-space widget component (see §9).

### 3.4 Audio (MetaSounds + real samples)
- Fetch **CC0 recordings** (freesound CC0, Kenney, Sonniss GDC packs) for every gunshot, reload, footstep by surface, chest, storm, and UI click. Gunshots must differ per class: a pistol cracks, a rifle snaps, a pump booms, a sniper rings out, a minigun spins up.
- **MetaSounds** for variation: pitch/volume randomisation per shot, distance layers, interior/exterior, a tail for the island's echo.
- Attenuation, spatialisation, a reverb submix, a compressor on the master, and a music loop for the lobby and the drop.
- A silent weapon or a missing sound is a bug.

### 3.5 Environment
- **Landscape heightmap:** generate it with `Content/Python/generate_heightmap.py` from this function (metres; ×100 for the 16-bit heightmap). Reproduce it exactly:

```
calderaHeight(x, z):
  r = hypot(x, z); detail = fbm(x*0.0105+3.1, z*0.0105-7.4, 3)
  hills = fbm(x*0.021-5.3, z*0.021+1.7, 3); ripple = fbm(x*0.045+2.2, z*0.045-4.1, 2)
  outer = clamp((300-r)/204, 0, 1); oS = smoothstep(outer)
  dome = clamp((170-r)/110, 0, 1); dS = smoothstep(dome)
  h = -9 + 40*oS + 20*dS*oS
  h += (detail-0.5)*22*oS + (hills-0.5)*17*oS*(0.3+0.7*dS) + (ripple-0.5)*4.4*clamp(h/3,0,1)
  ang = atan2(z, x)
  for i in 0..4: a = 0.4 + i*TAU/5; spine = pow(max(0, cos(ang-a)), 10)
    band = clamp((r-74)/54,0,1) * (1 - clamp((r-206)/88,0,1))
    h += spine*band*(11 + (i%3)*5)
  for each ash flat at (168,52,46), (-128,-128,42), (-22,196,44):
    d = hypot(x-fx, z-fz)/fr; if d < 1: t = 1-d; h = lerp(h, 9, smoothstep(t)*0.8)
  flat = clamp((80-r)/44, 0, 1); h = lerp(h, 68, smoothstep(flat))
  if r < 30: h = 67.5
  edge = max(0, (r-300)/70); return h - edge*edge*26
```
  `fbm` is value noise (see the reference `fbm`/`vnoise`/`hash2` in `src/game/02-small-utilities.js` if the reference project is reachable); seed it so the island is identical every build.
- **The OG island** (for Reload, Reload Duos and Ranked Reload) is the same island shape without the caldera: a radius-330 m island with a shelf falloff and rolling hills. Put it in a second Data Layer, and switch with the mode. A **pirate island** (the third theme, where the anomalies run) is the same shape painted with a pirate palette and its own props.
- **Water:** a sea plane at 0 m, rising to 5.4 m over ~4.5 minutes in modes with a tide; depth tests, foam and drowning from the same offset.
- **Towns:** 9 named places on the caldera — CALDERA RIM, SLAG WORKS, ASH FLATS, BASALT SPINE, EMBER DOCKS, SMOKE HOLLOW, THE KILN, OBSIDIAN ROW, ANVIL POINT — each a cluster of real modular buildings (free architecture packs) with interiors, doors, and collision. Interiors must be enterable: doors are real openings and walls have collision.
- **Foliage:** PCG graphs (or HISM) for pines, rocks, grass tufts and ash debris; ~250 m draw distance with a significance manager, fog and a distance cull.
- **Props:** chests with a light beam, outdoor loot, vending machines, reboot vans, cars and boats (drivable), the battle bus (a flying bus with a drop animation), extraction site markers, a relic pedestal.
- **Sky and light:** a Sky Atmosphere + volumetric clouds + a directional sun with Lumen GI and a movable sky, storm tint, a day palette per map.

## 4. World and movement — the numbers

- World 760 m across; island radius 330 m; water at 0 m; the player's capsule **radius 42 cm, half-height 88 cm**, eye at 1.58 m.
- **Movement:** walk 6.3 m/s, sprint 8.8 m/s (a setting can make sprint automatic), aiming 3.6 m/s, using an item 2.2 m/s, swim 5.2 m/s (1.3× with the Tide set), ground acceleration 22 / stopping 17 / air 6.5. Jump 9.0 m/s, gravity 26 m/s² (45% on the moon), terminal fall −32 m/s, step-up 62 cm, coyote time 0.12 s. Fall damage past −14 m/s, up to 80. A sprint slide reaches 11 m/s and keeps its momentum while held; with no building it still works.
- **Movement tech:** Dash — a 17 m/s burst (plus 1.2 m/s up) with a 3.2 s cooldown, on the ground or in the air. Slide — crouch while sprinting, up to 11 m/s for 0.85 s, low profile. Mantle — climb a 2 m wall by looking at it within 1.1 m. Grappler pull — 16 m/s plus 2 m/s per metre, capped at 46 m/s.
- **The drop:** a battle bus across the island; jump, skydive at 32 m/s horizontal with a −58 m/s fall, the glider auto-opens 18 m over the surface (SPACE opens or cuts it), then glide at 17 m/s horizontal and −14 m/s down, land with a camera dip and a "LANDED" toast. A jump's own landing never bills fall damage; a shockwave or the grappler carries a fall for a few seconds. Blitz and Riptide skip the bus; the labs skip it too.
- **Camera:** third-person over the right shoulder; the character is pinned to a **fixed point on screen (~37% across, 63.5% down)** by deriving the shoulder and height offsets from the FOV and aspect; a sphere-cast camera collision so it never enters a wall; head bob, breathing, landing dip, recoil kick, ADS zoom, and a real scope overlay (lens mask, ring, reticle, zoom label) for scoped guns.
- **Input:** Enhanced Input; WASD + mouse, sprint, jump, crouch, dash, fire, aim, reload, interact, build, inventory, pocket item, heal, slot 1–5, quick-heal; gamepad support with the same bindings, and a settings screen for sensitivity, FOV, auto sprint, HUD scale and keybinds.

## 4b. The sea, the land and the machines

- **The tide:** the sea is a level that climbs from 0 to 5.4 m at 0.02 m/s (~4.5 minutes) in Tide Race and the flooded modes; the surface, the water mesh, every depth test and the swim test read the same offset. Warning cards at 1.2 m, 3.4 m and 5.4 m ("THE TIDE IS COMING IN", "THE CAUSEWAYS ARE GOING UNDER", "HIGH WATER").
- **Breath:** 18 s in deep water before you drown, refilling at 4.5 m/s out of it, drowning at 6 dps; an on-screen breath meter.
- **Currents and undertows:** three currents (radius 28–34 m, 2.0–2.4 m/s) push anything floating; Riptide doubles every current and adds three more bands at 3.4 m/s. Currents never run aground.
- **Swimming:** deep water floats the body at the surface; a player in the sea is slow, low and cannot sprint.
- **Lava:** the vent pool burns for 6 every half second in the caldera unless you wear the Vent Medallion; embers, heat shimmer and a real emissive surface.
- **Build:** `Q` toggles build mode; walls, floors and ramps on a 4 m grid, 10 wood each; wood from trees, chests and ammo boxes; a ghost preview turns red when it cannot be paid; walls, floors and roofs are destructible colliders (roofs ~400 hp), ramps are walkable sloped surfaces; building can be disabled by the "no building" modifier.
- **Vehicles:** drivable cars and boats in three hull tiers (sloop onward, each a scaled hull); a body in a car is covered by the hull, and the driver is covered inside it. A **galleon** is boardable: a walkable deck, a stern castle, masts and sails, a cannon along each side and boarding stairs down to the sand; a wrecked variant is a broken hulk. **Reboot vans** stand in Duos.
- **The battle bus:** a flying bus with a real animation, riders hidden inside until their stop, and a drop from the back.
- **Interaction:** chests (normal and deep — a deep chest holds you still in a 1.7 m reach), vending machines (buy a gun with gold, keys 1–3), loot pickup, reboot, revive, extraction, the relic bank — each with a prompt and a progress bar.

## 4c. Anomalies, boons, medallions, sprites

- **Anomalies** — one match-wide event, only on the pirate island (not Ranked, Blitz or Gun Game), rolled after a storm phase opens, announced on a banner: **Bounty Mark** (one bot is marked; cash it for a mythic and gold, then a new mark is set), **Moon Gravity** (45%), **Feeling Unstoppable** (everyone moves 25% faster and hits shove), **Sprite Hunt** (8 X's on the map — dig for Sprites), and a vault relic chance.
- **Boons** (match-long passives): Rift Radar (every enemy on the minimap), Regen Cell (shield regenerates out of combat), Swift Boots (+12% move speed), Synth (ammo regenerates), Plate, Med Shell, Med Crust, Med Tide (heal in water), Med Storm, Med Hunt, Med Ember (damage), Med Warden, Med Vent (lava immunity), and the Siphon set.
- **Medallions and sets:** medallions never roll — a boss leaves one behind (Warden, Ember, Crust, Vent, Tide, Storm, Hunt, Shell); two medallions pay a set bonus (Tide, Hunt, Warden).
- **Sprites:** match-long companions with a power (damage, reload, shield) that level 1→5, found as pods and extracted at an extraction site.

## 5. Combat — the numbers

- Hitscan for most guns, projectiles for travelling rounds (snipers over 300 m, the Sporecaster, the railguns); a cone spread, bloom, recoil, aim-down-sights, scopes (1.25×, 2×, 3×, 4×, 6×, 8×, 10×, red dot and chevron).
- **Hitboxes:** a capsule (a stack of spheres) from 0.22 m to 1.35 m for the body, plus a head sphere at 1.8 m that wins when it is within 0.18 m of the body hit; bots are 1.15 m wide, bosses 1.7 m.
- **Rarity multipliers:** Common 1.00, Uncommon 1.05, Rare 1.10, Epic 1.17, Legendary 1.25; headshot multipliers per gun (1.5–2.8).
- **Damage:** falloff for shotguns (never below 62%), a headshot ×0.85 on shield, shield first then health, overshield above shield.
- **On-hit effects:** explode (a blast), freeze (0.5× speed for 2.2–3 s), chain (a lightning arc to a nearby enemy), knock (a shove), siphon (heal the shooter).
- **Siphon:** in Ranked and Tournament matches, every elimination restores 100 health, spilling into shield.
- **Damage numbers:** cumulative per target — repeated hits merge into one world-space number that counts up, re-pops on each hit, sits just right of the hit and tracks the camera; fades in 1 s, max 8.
- **Being hit:** a metallic clang on shield, a thud on health, a red/blue vignette, and up to 4 arc markers around the crosshair pointing at the shooter (blue shield, red health).

## 6. Weapons — data table

Give every weapon these fields: `name, ammo, dmg, rpm, mag, reload, spread, ads, pellets, burst, hs, range, auto, sfx, scoped, zoom, scope, bulletSpeed, onHit, blastR, blastDmg, freezeTime, knockForce, siphon, ricochet, pierce, perPellet, spin, noFalloff, noMods, fixedRarity`. Ship the **launch set** (OG 13 + Chapter 2 8 = 21 guns) exactly with these numbers, and the rest of the arsenal (~90 guns) with the same schema and comparable balance:

**OG thirteen:** Pistol 25/380/16/1.6 (hs 1.9, 160 m); Assault Rifle 31/360/30/2.4 (hs 1.6, 240 m); Scoped AR 29/300/20/2.6 4×; Red-Eye 34/420/25/2.5 2×; Tactical Scoped 30/220/20/2.8 4×; Marksman 46/150/12/3.0 6×; Scoped Revolver 62/110/6/2.6 2×; SMG 17/750/30/2.0; Pump Shotgun 13/80/5/3.1, 10 pellets; Bolt Sniper 105/40/1/2.8 8×; Heavy AR 38/260/25/2.9; Double Barrel 12/150/2/2.6, 8 pellets; Railgun 150/22/1/3.6 8×, rare.

**Chapter 2 eight:** Scoria AR 23/470/32/2.2; Cinder SMG 27/600/28/2.0; Magma Rifle 45/190/20/2.6 1.25×; Ember Burst 24/300/24/1.8, burst 3; **Trench Breaker** 18.4×5 pellets at 51 rpm, shell by shell, 72 m; **Pulse Blaster** cells 18/540/30, a spread ramp from shot 6 to 20 up to 0.060, and an overheat lock after 30 shots for 0.9 s; **Sporecaster** 34/60/3, lock-on for 1 s within 220 m, a homing round at 78 m/s; **Volcanic Minigun** 15/700, no magazine, spin-up to 1400 rpm, every 20th round a 3 m/30 damage blast, low gravity while held; **Infinite Edge** melee mythic, 60 damage, 3.2 m, no mods, +18% per elimination up to 3×; **Zero Hour** (event only) 52/400/40, 3.0 headshot, annihilate blasts.

**The rest of the arsenal** (Season 9–10 and the vault) keeps the same schema and the same feel: sidearms, SMGs, ARs, LMGs, pumps, tactical shotguns, marksman rifles, snipers, the rail/beam/pulse energy family, the exotic variants with a special hit effect, the mythic forged set, and the vaulted Reaper. Scoped rifles are ~60% of gun drops.

**Attachments** (fitted in a picker, max 3): optics (red dot, 1.25× chevron, 2×, 3×, 4×, 6×, 8×, 10×), muzzle, grip, magazine, stock, laser, underbarrel. Each weighs a fallback and changes the folded stats; boss weapons and the Edge refuse all of them.

## 7. Items, loot and the pocket

- **Heals:** Bandage 15 hp over 0.9 s (cap 75), Shield Mini +25 over 1.4 s (cap 50), Shield Potion +50 over 2.6 s, Med Kit +60 over 4.0 s; quick-heal picks the right one.
- **Grenades:** Shockwave (radius 12, force 54, no fall damage), Impulse (9, 68), Frag (7.5, 26, 72 damage).
- **Pocket items** (one slot, chosen in the lobby, 15–24 s cooldown): Pocket Shockwave, Shield Bubble Jr (bullets cannot pass), Med Mist (heals health and shield in the smoke).
- **Loot:** rarity-coloured floor loot (a real mesh, a rarity ring, a faint beam), chests, vending machines, ammo boxes and bot drops. Ammo is plentiful: ~26% of drops, 30–72 rounds; chests give 45–90 rounds of the ammo you carry; picking up a gun tops its reserve up to 24; auto-pickup within 3.2 m.
- **Gold**: gold drops from chests and loot (a value multiplied by the anomaly), spent in vending machines on a gun of a chosen rarity — the machine lists three items with prices, keys 1–3 to buy, and a "SOLD" state.

## 8. The storm

Seven phases, `wait / shrink / radius × / dps`: 34/32/0.62/1, 26/28/0.58/2, 22/24/0.55/3, 20/21/0.50/5, 18/18/0.45/8, 14/15/0.42/10, 12/14/0.0/15. It shrinks to nothing. The next circle is placed **uniformly at random inside the old one**. Damage ticks once a second outside the circle, for players and bots, and the last opponent outside it is pulled into the circle so the final kill is a shot.

## 9. HUD (UMG + Common UI)

- Top left: mode badge, leave button, kill feed.
- Top centre: storm panel (label, bar, countdown) or the team scoreboard in Rumble.
- Top right: minimap in an angled frame, compass, alive/elim counters.
- Centre: crosshair with dynamic bloom; hitmarker (blue on shield, red on a kill).
- Bottom right: hotbar of 5 slots (icon, key, ammo, rarity underline, pop on switch), the pocket slot with a radial cooldown, and the ammo readout.
- Bottom centre: shield and health bars with overshield, lives pips in Reload.
- Bottom left: wood counter and build selector.
- A teammate panel with health/shield, KNOCKED and a bleed countdown, revive progress, or OUT; a spectate banner saying what your mate is doing.
- Interaction prompts and a progress bar.
- Damage numbers, event cards (elimination, knock, team wipe, storm), toasts, and the death/win cinematic.
- All of it in the game's look: **dark navy and angular** (background `#050b14`, panels `#0b1626`, ink `#eaf3ff`, accent `#4fc3ff`, gold `#ffc844`, danger `#ff4d5e`), 1 px hairline borders, angled corners, uppercase `Barlow Condensed` labels, `Anton` headings, everything tabular. No rounded cards, no purple gradients. Import the fonts as Font assets (free from Google Fonts) and drive every colour from a data asset.

## 10. The modes — all 17

A lobby grid of cards (kicker, name, rules, foot) with a description beside PLAY; the queue line updates with the lobby size.

1. **Battle Royale** — solo, 10–40 opponents, storm, full loot.
2. **Duel** — 1V1, one opponent, one life each, a ground start with the opponent 42 m away, no bosses.
3. **Ranked** — Battle Royale, bots scale with your rank, RP.
4. **Ranked Duos** — 2 per team, knock/revive/reboot, RP.
5. **Ranked Reload** — 15 players, 3 lives, its own Reload RP ladder.
6. **Duos** — you + one bot mate against 8 rival pairs (17 bots), knock and reboot, reboot vans.
7. **Reload** — 15 players, 3 lives, a 5 s respawn.
8. **Reload Duos** — pairs, 3 lives, your mate must survive 20 s to bring you back.
9. **Gun Game** — no loot; start on the Ember Burst; one weapon per elimination up to the Wardens' mythic; a die rolls every 30 s and takes a name out of the match.
10. **Blitz** — no drop, the storm already closing, ~7 min; every kill or storm circle levels you up into a free mythic or exotic.
11. **Team Rumble** — 6 blue (you + 5 bots) against 12 red, endless respawns, first team to 30, no storm, a live scoreboard.
12. **Sandbox** — infinite mats, no storm, no bots.
13. **Aim Testing** — zero bloom, every round travels, no homing, pure aim practice.
14. **OG** — the day-one build: 13 OG guns, hitscan marksmen, no sprites, boons, vending machines or boats.
15. **Tide Race** — no storm; the sea climbs to 9 m for the whole match; last one standing.
16. **Riptide** — no bus; you start on the ground with a hull under you; double the currents.
17. **Relic Run** — one relic on the crown cay; carry it to an extraction site and bank it for 5 s to win; it drops where you fall; no storm.

**Modifiers** (lobby chips): low gravity, shotguns only, snipers only, fast storm, no building, glass cannon (55 health). **Anomalies** (random per match): moon gravity, unstoppable, bounty (a marked bot and a reward), siphon, moongrav and the rest — each announced on a card.

## 11. Knock, revive, reboot, the gulag, the run

- In team modes a lethal hit **knocks** when a living teammate exists. A knocked body crawls at 1.5 m/s, bleeds out over 42 s, and is revived by a living teammate within 3.6 m for 3.4 s; revived at 35 health and 25 overshield. Full-screen red overlay, a bleed countdown, and a "crawling/reviving" hint.
- **Reboot vans** (Duos): if your partner is fully eliminated, stand at a van and hold interact for 8 s to bring them back with a pistol. A bot mate does it for you.
- **The gulag** (Battle Royale and Ranked): your first death drops you into a 1v1 room 1.2 km above the island; win and you slam back into the match, lose and you are out. Recreate the **waking up**, not just the fight: a blackout into a room that runs at 0.45 speed (0.82 in the fight), a post-process stack for a just-woken screen — uneven vignette "lids" that dip and lift on two different periods, a 6 px→1.6 px blur and desaturation that clear as you come round, a red edge on damage — a **3 · 2 · 1 · FIGHT countdown** on the real clock before the duel starts (the opponent waits it out), and a stagger on **every** hit in both directions: the hit victim's legs stop for 0.3–0.5 s and the camera shakes, the hit opponent breaks its aim and skids back. The opponent aims wide (skill 0.42), hits for 60 % and never bursts.
- **The infinite run** (a win): a real 3D space cinematic — the body climbs a coloured tube past stars and a planet, then a card asks whether to continue; both party screens must press CONTINUE to drop into the next match together, half way through the storm, with the same seed and drop point. In a party the friend's screen takes the ascent down with them (no stuck camera).
- **Duos spectating:** when you die, watch your mate; the banner says whether they are heading to a van, at a van, or rebooting you.

## 12. Sprites, extraction and bosses

- **Sprite Pods** and **extraction sites**: find a pod, extract a sprite (a small animated companion) at a site over a few seconds; it grants a match-long power (damage, reload, shield) and levels 1→5. Equip from a Sprites tab; it follows you with a real animated mesh.
- **Bosses:** three Caldera bosses — CALDERA WARDEN, ASH TYRANT, SLAGMAW — hold named places, 550 health, never knocked, no attachments, a no-mods mythic of their own, and drop their medallion. Each is a real, larger animated character with a unique attack and a health bar above it.
- **Boons and medallions:** boons (Rift Radar, Regen Cell, Swift Boots, Plate, Med Shell, Med Crust, the siphon set and more) and medallion sets (Tide, Hunt, Warden) that pay when you wear both.

## 13. Ranking, tournaments, progression

- **Ranks:** Bronze → Silver → Gold → Platinum → Diamond → Elite → Champion → Unreal → Ascendant → Celestial → Eternal, three divisions each, RP steps 100/130/160/190/220/250/280/310/520/780/1100. +12 RP per elimination, +20 top 5, +75 win, −18 outside the top 5 (0 at Bronze/Silver), floored at 0. A **ranked recap** at the end of every ranked match animates the RP swing, the rank progress and a gold RANK UP / red RANK DOWN banner. Ranks reset to Bronze at a new season, automatically.
- **Tournaments:** 3-game events with cash prizes and a rank gate (Bronze $750 → Unreal $20,000); 2–3 game modes per event; the prize scales by difficulty (Rumble 60%, Blitz 70%, Gun Game 80%, Reload 85%, Battle Royale 100%, Duos 115%); live points (+3 per elimination, placement 25/20/17/12/8), rivals score too, an in-match scoring card slides in on the right, and the payout lands if you finish inside the places.
- **Battle pass:** 1,000 V-Bucks per season, tiers that unlock skins and V-Bucks, a full unlock reveal (rays, sparks, a card); **contracts** (daily, weekly) that pay XP; **V-Bucks** (+50 per elimination, +300 per win, +400 in team modes) and **cash** exchangeable for V-Bucks.
- **Locker and item shop:** 14 skins with real materials, equip, a rotating shop with a real 3D preview.
- **Profile:** save to `SaveGame` (not localStorage): V-Bucks, cash, skins, battle pass, rank RP, reload RP, modifiers, records, contracts, sprites, settings.

## 14. Menus and shell

- Main menu in the game's look: PLAY, mode picker, locker, item shop, battle pass, competitive, sprites, settings, credits.
- A "What's New" card at boot with the version and the update notes, dismissible after 5 s.
- **Settings:** graphics (resolution, quality, Lumen, DLSS/FSR/TAA), audio, sensitivity, FOV, HUD scale, colour-blind, keybinds, gamepad.
- A Windows shell: a splash, an optional launcher with a library of the 17 modes and a PLAY button, an anti-cheat file check (SHA-256 of every shipped file against a manifest) with a REPAIR path, and an update check (manifest + a download with a restart). A version shown in the lobby and on a What's New card.

## 15. Multiplayer — a party of two

- Listen server first, then dedicated. A party is two players in one match, with bots everywhere else.
- Replicate player movement with `CharacterMovementComponent` prediction; replicate bots with a compact quantized fast-array snapshot at **20 Hz** (position int16 centimetres, yaw, alive, health, velocity, dropping/knocked/out flags) and a short position history for lag compensation.
- **Hit claims:** the shooting client sends the hit it saw (a body index or the other player's body, the point and the head bit); the host applies the damage to the body it owns, and the other player's screen applies its own health and boons, with the same damage number on both.
- **Host migration:** if the host leaves a match with the friend still in it, the friend's client promotes itself to authority, keeps the same island, the same bodies and the same storm clock, and shows a **card: "THE HOST LEFT · YOU HAVE THE MATCH"**. The bots run on the new host with their real AI.
- A party can play Duos, Reload Duos and Rumble as one team, and every other mode as rivals.
- Show a lag badge, a connection status and a room code.

## 16. Anti-cheat and admin

- Ship a manifest of SHA-256 hashes for every game file (build it in a script), check it before every launch, block and offer REPAIR; ban a reported cheater from Ranked/Tournaments.
- An admin panel, hidden by default, with toggles: **god**, **infinite ammo**, **infinite mats**, **no heat** (a gun never overheats), **super speed (2.4×)**, **aimbot**, **one shot**, and a full report list.
- **Settings:** resolution and quality (Lumen, DLSS/FSR/TAA), audio sliders, mouse/gamepad sensitivity, FOV, HUD scale, colour-blind mode, auto sprint, keybinds, and a safe-area preview.

## 17. Acceptance checklist

- It opens with no errors: splash → menu → a match, in a packaged Shipping build.
- Every one of the **17 modes** starts with the right bot count, storm and win condition; no mode can soft-lock; leaving returns to the menu.
- Shots hit what the crosshair covers, headshots register, the shotgun is strong up close and falls off gently, the sniper one-shots a body, the Trench Breaker loads shell by shell, the Pulse Blaster overheats, the Sporecaster locks on, the Volcanic Minigun spins up and blasts every twentieth round, the Edge hits harder per elimination.
- Every surface is textured: the island, water, lava, every prop, every gun, every character, the UI. Nothing is default grey.
- Every character is animated: idle, walk, run, jump, fall, land, aim, fire, reload, hit, death, knocked, revive, build, chest, drive, boat, drop, glider. Nothing is T-pose or sliding.
- Every gunshot, footstep, reload, chest and UI sound plays, spatialised and mixed.
- The storm shrinks through all 7 phases, the ring and the wall match it, damage ticks, and the last opponent is pulled in.
- Movement feels right: walk 6.3 and sprint 8.8 m/s, the jump clears 1.3 m, a fall past 14 m/s bills health, dash and slide and mantle work, fall damage never comes from a jump or a shockwave, and coyote time catches a late jump.
- The sea behaves: the tide climbs to 5.4 m and floods the low roads, breath runs out and refills, drowning bills, currents push a swimmer, and the lava pool burns unless you wear the Vent Medallion.
- Building works: walls/floors/ramps on the grid for 10 wood, the preview turns red when you cannot pay, ramps are walkable, walls break, and the modifier turns it off cleanly.
- A car and a boat can be driven, the galleon can be boarded and its deck walked, and the battle bus opens for a drop.
- Knock/revive/reboot and vans work; the gulag works; the infinite run continues with both parties; Relic Run banks; Riptide starts on a hull; Tide Race floods; OG drops the 13 OG guns; Sandbox never ends; Aim Testing has zero bloom.
- Ranked ends in the recap with the RP swing; a tournament pays; the battle pass unlocks; a skin equips; a save survives a restart.
- A party of two plays a full Duos match: one player hosts, the friend joins by code, both can shoot each other when rivals, bot damage agrees on both screens, and when the host leaves the friend takes the match over with a card.
- 60 fps at 1080p with 40 bots on the reference machine; no hitches above 50 ms after the first minute; the packaged build launches in under 10 s.
- On a gamepad and with 100% HUD scale, every menu and every HUD element is readable and reachable.

## 18. Deliverables

- The project opens in 5.5+ and packages a Windows build.
- A `README.md` with how to build and run; `CREDITS.md` with every asset and its licence; `ASSETS.md` with the import pipeline; `Content/Python/` scripts that fetch/generate the textures, the heightmap, the animations and the sounds so the content can be regenerated from scratch.
- A `Tests/` folder with Automation tests for the numbers above: the storm phases, the weapon table, the rarity multipliers, the RP ladder, the mode definitions, knock/revive/reboot, the loot weights, and the save/load round trip.
- The game is **fun to play** at the end of every slice. That is the point.
