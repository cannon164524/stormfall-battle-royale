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

The files are fetched once by `tools/fetch-sounds.mjs`, and a file that is
already there is kept: put your own WAV in `assets/audio/` and it is what ships.
The "Gunshots" page marks its files CC0, though its uploader says he found them
on an old computer — if you would rather not ship them, replace those four with
your own recordings and the build keeps yours.
