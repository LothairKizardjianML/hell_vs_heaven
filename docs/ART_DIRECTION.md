# Art direction

The game should look like something one patient person carved and painted: ruined grandeur, buildings
too big for whoever is left in them, old gold light over decay. The mood is that of dark fantasy at
dusk. No character, place, emblem or lettering comes from another game, and every picture is made by
code in this repository.

## What was wrong before

Written after looking at every screen of the previous look, so that it does not come back.

- **Noise stood in for drawing.** Rock, skin and cloth were textures from the same noise. Nothing had
  planes, so nothing had weight, and half the screen buzzed evenly.
- **Limbs were capsules.** Figures were built from round tubes with grain on top. Big heads, no
  joints, no overlap, silhouettes that all melted into one another.
- **Skies were dithered gradients** with one spire tower stamped at even spacing. No landmark, no
  scale, nothing to remember a stage by.
- **Symmetry and copies.** Purgatory was two mirrored halves with a jagged seam. The same brazier
  stood every few steps, and the same temple floated three times.
- **Different pixel sizes** met on one screen: coarse letters, fine sprites, smooth effects.
- **Boxes everywhere.** Each piece of the interface sat in the same rounded rectangle.
- **Stiff swings.** Few frames, no wind-up, and a weapon that was not where it hit.

## Rules

1. **Carve, do not texture.** Every form is an outline written by hand, cut like a relief
   (`src/art/carve.ts`). Its edges face the light or turn from it, and that picks one of six flat
   tones. No noise, no dithering, no gradient inside a form.
2. **One light.** It comes from above, a little in front, and out of the picture. A coloured light
   from behind draws the back edge of each figure.
3. **One size of pixel.** Two pixels to a unit, for everything: figures, ground, sky, effects,
   letters. The world is drawn on a film at that size, then shown as large as the camera wants.
4. **Six tones for a material.** They live in `src/art/tones.ts`, from ink to glint. Shadows lean to
   violet or green, lights to old gold. Do not invent colours beside them.
5. **Depth is air.** Far things are the same materials mixed toward the colour of the air
   (`hazed`), with a veil of fog between one sheet and the next.
6. **Calm and dense.** Detail gathers at edges and landmarks. Rock goes dark and quiet a few steps
   in. The band behind the fighters stays pale and soft.
7. **Wear has a cause.** Rust runs down from rivets, dirt from ledges, steps are hollow in the
   middle, grass grows where nobody walks.
8. **Nothing comes twice in one view** without a difference one can name.
9. **Blows have weight.** They gather, stop for a moment, land fast, go too far and settle. The
   weapon follows the very sweep that hurts.
10. **The fight reads first.** Fighters have a dark line around them and the strongest contrast. The
    edge one stands on is the brightest line near it. Danger from foes is always red.

## Painted figures

The look is moving from carved pixels to painted figures, the way hero games on phones and Japanese
animation draw them: slender parts, clean ink, flat colour with one hard shadow. The world keeps its
theme: worn plate, old gold, thorns, decay and dusk. So far this covers the champions of both sides,
their weapons, their cuts, and invaders. Foes, lords, places, effects and the interface still follow
the rules above, until they are painted too.

1. **Parts, not frames.** A figure is a doll (`src/puppet/doll.ts`) of about fifteen pieces. Each is
   painted once, at the size it will be seen, and then moved. Nothing may be redrawn frame by frame.
2. **Every picture is a new pose.** Joints are worked out from the same curves as before
   (`src/art/poses.ts`), at the exact moment of the picture. A gesture grows out of the one before:
   what is left of the old pose fades within a few hundredths of a second, fastest for a blow.
3. **What is loose follows.** Capes, hair and sashes are chains with weight (`chain.ts`). Wings
   swing past where they stop, and the head comes after the shoulders. Never pose cloth by hand.
4. **Looks never touch the rules.** The simulation knows nothing of dolls. Blows still pass through
   the same angles at the same step, and pictures between two steps only show the way
   (`src/core/beat.ts`).
5. **Ink holds it together.** One dark line runs around the whole figure, a thinner one around each
   form. Limbs on the far side stand in shadow.
6. **Light from above and a little in front, warm light on the back.** `Brush.form` does both. One
   ramp of six colours for a material, from `palette.ts`.
7. **A face says something.** Calm, fierce, hurt, and a blink now and then.
8. **The two sides differ in shape.** Hell is spikes, tears and one great horn. Heaven is leaves,
   feathers and a ring. Second outfits change the colours only.

## Places

Each has one landmark, one story, and a few colours.

| Place                   | Landmark                                              | Colours                       |
| ----------------------- | ----------------------------------------------------- | ----------------------------- |
| Purgatory Gate          | A door as tall as a mountain, ajar, between penitents | Mauve dusk, one blade of gold |
| Styx Crossing           | A drowned aqueduct and the ferryman's barge           | Green black, a slit of rust   |
| Cloud Throne            | A king who died sitting, above a sea of cloud         | Cream, blue shadow, gold      |
| Broken Causeway         | Endless arches over a chasm in the rain               | Slate, one warm break         |
| Scales of Minos         | The judge at the bottom of a pit of circles           | Umber, crimson, furnace light |
| Belfry of the Last Hour | A stopped clock over the roofs at sunset              | Dusty violet, peach           |

## Tools

| File             | What it gives                                                             |
| ---------------- | ------------------------------------------------------------------------- |
| `art/carve.ts`   | `Slab`: `carve`, `fill`, `line`, `score`, `dots`, `at` to move and turn   |
| `art/tones.ts`   | `T`: every material                                                       |
| `art/cloth.ts`   | `drape`, `edges`, `folds`: capes, robes and banners, fold by fold         |
| `art/figure.ts`  | `Kit` and `drawFigure`: a skeleton that wears hand-drawn parts            |
| `art/poses.ts`   | Every animation, as key poses                                             |
| `art/heroes.ts`  | The champions. `art/arms.ts` has their weapons, at five rarities          |
| `art/paint.ts`   | Skies, clouds, fog, light shafts, weather on stone                        |
| `art/place.ts`   | Places made of sheets at different depths. One file each in `art/places/` |
| `art/masonry.ts` | Ground, laid stone by stone, and the thin platforms                       |
| `art/props.ts`   | Things that stand on the ground, and which place they belong to           |
| `art/light.ts`   | `glow`, `spot` and `fire`                                                 |
| `art/bursts.ts`  | Every effect, frame by frame, and the strokes they are made of            |
| `art/icons.ts`   | `icon` and `weaponArt`, carved at any size                                |
| `art/etch.ts`    | `Etch`: the calls of `Pix`, but carved                                    |
| `render/kit.ts`  | Drops, shots and warnings for new content                                 |

## New content

`src/render/kit.ts` has what a new spell, weapon or relic needs. Everything it draws keeps to the
shared grid of pixels and to the light of its side or rarity.

| To draw                         | Call                                                       |
| ------------------------------- | ---------------------------------------------------------- |
| Something won, on the ground    | `drawDrop(g, prize, x, y, rarity, age, time)`              |
| The same, flat, in a menu       | `drawPrize(g, prize, x, y, rarity, zoom)`                  |
| A shot                          | `drawShot(g, side, x, y, r, angle, time, tones?)`          |
| Ground that is about to be hit  | `drawWarning(g, side, x, y, w, h, k, time, foe?)`          |
| A pillar of light               | `column(g, x, y, w, h, tones, alpha, time)`                |
| A ring, part of one, or a wedge | `ring`, `arc`, `beam`: never the arcs of the canvas itself |
| A blast, a hit, a pillar        | `fx.play(id, x, y, { ramp, size, height, reach, angle })`  |
| Something that lasts            | `fx.hold(key, id, x, y, { … })`, once in every frame       |

A prize is `{ icon: 'horn' }` or `{ weapon: 'blade', side: 'heaven' }`. The six tones of a side are
`LIT.hell` and `LIT.heaven`, those of a rarity `RARE[0]` to `RARE[4]`, both in `art/tones.ts`.

**Icons** are drawn in a square of 16 units, in `DRAW` in `art/icons.ts`. A picture is a function that
receives an `Etch`. `({ s }) => s.carve(…)` carves on its slab, and older pictures written for `Pix`
(`limb`, `ellipse`, `poly`, `rect`, `line`, `ring`) work as they are and come out carved. The same
goes for things of the world: replace `new Pix(w, h, DENSITY)` with `new Etch(w, h)`.

- One object or one event, seen at once at 18 units. Its outline must do the work alone.
- Two materials, or one and a light. Common metals are `T.iron` for Hell and `T.silver` for Heaven.
- Draw an icon with a size, `SIZE * zoom` units, and ask for it at that `zoom`. Never stretch one.
- A wear mark, a crack or a missing piece: nobody hands out new things here.

**Rarity** is shown by light, not by more ornament: the column over a drop, the rim of a card.
