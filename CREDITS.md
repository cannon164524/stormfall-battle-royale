# Credits

Everything the game shows and sounds is either made for the project or shipped
under a licence that allows it in a game.

## Sound

| file | what it is | by | licence |
|---|---|---|---|
| `shot-pistol.wav` | a real .22 pistol | kurt, "Gunshots" on OpenGameArt | CC0 |
| `shot-rifle.wav` | a real .22 magnum rifle | kurt, "Gunshots" on OpenGameArt | CC0 |
| `shot-shotgun.wav` | a real black-powder shotgun | kurt, "Gunshots" on OpenGameArt | CC0 |
| `shot-sniper.wav` | a real heavy rifle | kurt, "Gunshots" on OpenGameArt | CC0 |
| `reload.wav` | a real rifle reload | SpringySpringo, "Gun reload sounds" on OpenGameArt | CC0 |
| `ui-click.wav` | a real UI click | qubodup, "Click" on OpenGameArt | CC0 |
| `hit-shield.wav` | a real metal hit | Vinrax, "Metal sounds" on OpenGameArt | CC-BY 3.0 |

`hit-shield.wav` is CC-BY 3.0 and is credited here to Vinrax, from "Metal
sounds" on OpenGameArt. Everything else in this table is CC0 / public domain and
needs no credit.

The rest sound — hits, footsteps, the storm, throws, the match end, the other
buttons — is drawn by `tools/make-assets.mjs` for the project.

A gun's shot is the recording of its body, played at the gun's own pitch and
weight, so no two guns sound the same; a mythic or an exotic fires the shot of
the gun it is made from.

The files are fetched once by `tools/fetch-sounds.mjs`, and a file whose bytes
are the ones `assets/audio/real.json` records is kept: a recording the list does
not know is fetched again, so a pack that drew over one puts the real one back.
The "Gunshots" page marks its files CC0, though its uploader says he found them
on an old computer — if you would rather not ship them, replace those four with
your own recordings and the build keeps yours.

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

