# Credits

Everything the game shows and sounds is either made for the project or shipped
under a licence that allows it in a game.

## Sound

**The game's sound is synthesised.** Every shot, hit, footstep, reload, storm
and button in the game is drawn by the code in `src/game/19-audio.js` — one
recipe per gun body — exactly as the single-file build had it. Nothing in
`assets/audio/` is played by the game: those WAVs belong to the launcher's UI
(its clicks and switches) and to the pack the drawing tools generate.

No sound is fetched from the web any more, so the game itself owes no sound
credit to anyone. The one file the launcher still plays that came from outside
the project is `ui-click.wav`, a real click by **qubodup** from
"Click" on OpenGameArt, CC0.


## Textures

The whole map is photographed, not drawn: four photographs of ground are blended
over the island by what the ground is, and the props wear three more.

| file | what it is | by | licence |
|---|---|---|---|
| `real/sand.jpg` | Sand 03, beach sand | Poly Haven | CC0 |
| `real/grass.jpg` | Leafy Grass, a trampled meadow | Poly Haven | CC0 |
| `real/rock.jpg` | Rock Face 03, a rough cliff face | Poly Haven | CC0 |
| `real/snow.jpg` | Snow 02, fresh snow | Poly Haven | CC0 |
| `real/wood.jpg` | Plank Flooring 03, worn wooden boards | Poly Haven | CC0 |
| `real/metal.jpg` | Metal Plate, a bare steel plate | Poly Haven | CC0 |
| `real/leaves.jpg` | Forest Ground 04, a mossy forest floor | Poly Haven | CC0 |

Poly Haven's asset pages say every one of theirs is CC0, so nothing here needs a
credit — it is listed all the same. The files are fetched into
`assets/textures/real/` by `tools/fetch-textures.mjs`, and a file that is
already there is kept. A build that cannot fetch them keeps the drawn sheets in
`assets/textures/`, so the island is never untextured.

## Godot Windows build — models, textures and sky

The native Windows build (`godot/`) wears real models and real textures instead
of code-built primitives and noise. Everything is CC0 (or made for the project)
and lives under `godot/art/` (plus the shared Poly Haven ground photographs in
`assets/textures/real/`); `tools/godot-art-list.mjs` lists each file with its
source and licence, and `tools/sync-godot-assets.mjs` copies them into
`godot/assets` and records them in `godot/assets/manifest.json`.

| what | by | licence |
|---|---|---|
| Rigged, animated character models with their own PBR textures | Mint (mint.gg), motions from Mesh2Motion (mesh2motion.org) | CC0 |
| Town buildings, trees, treasure chests, first-aid kit and the dragon (single-file GLB models by Quaternius and Kenney) | Quaternius (quaternius.com) and Kenney (kenney.nl), packed by Mint (mint.gg) | CC0 |
| Rocks and their texture atlas (`rock_single_A..E`, `hexagons_medieval.png`) | KayKit Medieval Hexagon Pack — Kay Lousberg (kaylousberg.com) | CC0 |
| Ground albedo, normal and roughness maps for sand, grass, rock, snow, forest floor, wood and steel | Poly Haven (polyhaven.com) | CC0 |
| Sky HDRI (`belfast_sunset_puresky`) | Poly Haven (polyhaven.com) | CC0 |
| Drop bus and glide wing `.glb` models (`tools/make-godot-models.mjs`) | Stormfall | Original |

The character models were prepared with AI assistance from Mint's library; their
motions come from the open CC0 Mesh2Motion collection. No attribution is
required for any CC0 asset; it is listed here all the same.

The browser real-art version (the root web build opened in a browser) loads the
same files from `godot/art/` and `assets/textures/real/` at runtime, through
three.js's vendored GLTFLoader and RGBELoader (`vendor/loaders/`), under the
same licences listed above.

