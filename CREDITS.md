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

