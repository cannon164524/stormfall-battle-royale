# Godot Windows build — real art

Every model, texture and sky the native Windows build shows is a real file in
this folder (or, for the Poly Haven ground photographs the web build shares, in
`assets/textures/real`). `tools/sync-godot-assets.mjs` copies them into
`godot/assets` before the Godot import pass and writes
`godot/assets/manifest.json` with each file's source, licence and SHA-256;
`tools/fetch-godot-art.mjs` can fetch any missing file again. All of it is CC0
or made for Stormfall, and everything is listed in `CREDITS.md`.

| what | files | source | licence |
|---|---|---|---|
| Rigged, animated characters with their own PBR textures | `models/characters/*.glb` | Free animated 3D characters — Mint (mint.gg), motions from Mesh2Motion | CC0 |
| Town buildings, trees, chests, first-aid kit, dragon | `models/map/*.glb` | Free low-poly 3D models — Quaternius and Kenney, packed by Mint (mint.gg) | CC0 |
| Rocks and their texture atlas | `models/rocks/*` | KayKit Medieval Hexagon Pack — Kay Lousberg (kaylousberg.com) | CC0 |
| Ground albedo, normal and roughness maps | `textures/ground/*.jpg` + `assets/textures/real/*.jpg` | Poly Haven (polyhaven.com) | CC0 |
| Sky HDRI | `textures/sky/belfast_sunset_puresky_2k.hdr` | Poly Haven | CC0 |
| Drop bus and glide wing | generated into `godot/assets/models/custom` by `tools/make-godot-models.mjs` | Stormfall | Original |

No mesh is assembled from primitives at runtime, and no texture is drawn from
noise: the Godot scripts load these files with `ModelLibrary` and
`MaterialLibrary`.
