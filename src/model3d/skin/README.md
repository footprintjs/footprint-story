# skin/ — many shapes as one surface that bends

**Why:** an animal drawn as balls and bars looks like balls and bars. Melted into one surface that its bones carry, it looks
like an animal, and an author still writes balls and bars. The surface is made once, when a scene is built; from then on a frame
is twelve numbers for each bone, and any renderer can bend it (`bentBy`, and the same few lines in its own language).

| file | its one job |
|---|---|
| `field.js` | how far a point is from shapes melted into one: a smooth minimum (Quilez) of each one's distance |
| `round.js` | how far a point is from an outline spun about an axis, its sides looked at a few at a time |
| `net.js` | the points where that distance is 0, joined by four-sided faces: surface nets (Gibson 1998), empty space left out first |
| `bind.js` | which bones carry each point and which paints it shows, by nearness, evened out over the mesh |
| `skin.js` | a skin put together: the surface, its shares, its fur; and where it is once its bones have gone somewhere |

**What a renderer is given** (`Skin3d`, `model3d.d.ts`): `points` and `faces` as it was made, four shares a point in `carried`, three in
`painted`, and `fur`. A point p with shares w of bones b is at Σ w · (b's twelve numbers) · p.

**Its cost:** a creature of about fifty shapes at 110 cells is 25,000 points and takes about half a second of one processor. The
heaviest a model may ask for (`SOFT_LIMITS`: 200 shapes all through one another, at 240 cells, whatever their `melt`) takes about half a minute,
and about two when all of them are squeezed and turned twice over into slivers. A skin is looked at in 32 cells first, which tells how
far it swells and how fine it can be. The last sixteen made are kept (`src/scene3d/draw.js`), so a film that builds its scene again waits once.

**Limits:** a joint that folds past about 120 degrees loses some of its width, as every surface bent by shares does. A point has four
bones and three paints at most.
