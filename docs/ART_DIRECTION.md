# Art direction

The game should look like something one patient person carved and painted: ruined grandeur, buildings
too big for whoever is left in them, old gold light over decay. The mood is that of dark fantasy at
dusk, and the mood of Elden Ring and Dark Souls 3 is what it is measured against. No character, place,
emblem or lettering comes from another game. Behind the fight stand old paintings that belong to
everyone, and all else is drawn by code in this repository.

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

1. **Slender.** Whoever fights is about seven heads tall, with long legs, a narrow waist and a small
   head. A weapon is thinner than one would think, and longer.
2. **Muted.** Blackened iron, pale plate, bone, dry blood, old brass. Pure colour belongs to fire,
   magic and danger alone, so that it can be seen.
3. **One light.** It comes from above, a little in front. Surfaces go softly from lit to dark, with one
   thin bright edge where they meet the sky. A coloured light from behind draws the back.
4. **Fine and smooth.** Things that are carved have four pixels to a unit (`DENSITY`), the ground has
   three, and light and smoke have fewer because they have no edges. Never show a pixel as a square.
5. **Depth is air.** What is far fades into the colour of the air (`AIR` in `src/scenery/air.ts`).
   Banks of fog drift between the painting, the ground and the eye.
6. **Real grain.** All stone and wood gets its grain from one photograph of rock, in the tones of its
   place. Never lay noise over a thing to make it look rich.
7. **Wear has a cause.** Rust runs down from rivets, corners are knocked off, courses of stone have
   fallen out of a wall, grass grows where nobody walks.
8. **Nothing comes twice in one view** without a difference one can name.
9. **Blows have weight.** They gather, stop for a moment, land fast, go too far and settle. The
   weapon follows the very sweep that hurts.
10. **The fight reads first.** Paintings are drained of colour and veiled below, so fighters have the
    strongest contrast. The edge one stands on is the brightest line near it. Danger from foes is
    always red.

## Painted figures

Everyone who fights is painted, and moves without frames: champions, foes and lords on two legs as
dolls (`src/puppet`), and beasts as creatures (`src/puppet/beasts`).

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
5. **Form comes from shading.** `Brush.form` lays soft shadow in many thin layers and one highlight.
   The line around a figure is only as strong as it must be to part it from the ground.
6. **Six colours for a material**, from `palette.ts`, and `wear` for scratches and soot.
7. **No faces.** A visor with embers behind it, or a golden mask without a mouth. What someone feels
   shows in how they stand.
8. **Beasts lay themselves out.** A creature says in `draw` where each of its pieces goes in a pose:
   `bone` between two joints, `row` along a neck or a tail, `web` for the skin of a wing. The same
   rules hold for them: painted once, a new pose in every picture, and a test that keeps every
   moment of every movement within reach.
9. **The two sides differ in shape.** Hell is spikes, tears and one long horn. Heaven is feathers, a
   hood and a cracked ring. Second outfits change the colours only.

## Places

Each stands before a painting from the eighteenth or nineteenth century, cut, drained and veiled by
`tools/paintings.py`. The README lists where they come from. A new place needs a painting that nobody
owns any more, a line in that tool, a colour of air, and a ground in `src/scenery/grounds.ts`.

| Place                   | Painting                                      | Colours              |
| ----------------------- | --------------------------------------------- | -------------------- |
| Purgatory Gate          | Friedrich, a ruined abbey under the mountains | Mauve, dull yellow   |
| Styx Crossing           | Böcklin, the island of the dead               | Green black, slate   |
| Cloud Throne            | Martin, the plains of heaven                  | Cream, pale blue     |
| Broken Causeway         | Cole, the last column of an empire            | Brown, moonlight     |
| Scales of Minos         | Martin, the palace of all demons              | Umber, furnace light |
| Belfry of the Last Hour | Martin, the castle in the gorge               | Grey violet          |
| Hell, outside           | Martin, the great day of his wrath            | Crimson, storm grey  |
| Hell, inside            | Loutherbourg, furnaces at night               | Black, orange        |
| Heaven, outside         | Cole, the garden before the expulsion         | Gold, sage           |
| Heaven, inside          | Martin, the last judgement                    | Ivory, dust          |

## Tools

| File            | What it gives                                                           |
| --------------- | ----------------------------------------------------------------------- |
| `art/carve.ts`  | `Slab`: `carve`, `fill`, `line`, `score`, `dots`, `at` to move and turn |
| `art/tones.ts`  | `T`: every material                                                     |
| `art/cloth.ts`  | `drape`, `edges`, `folds`: capes, robes and banners, fold by fold       |
| `art/figure.ts` | The joints of whoever walks on two legs                                 |
| `art/poses.ts`  | Every animation, as key poses                                           |
| `art/arms.ts`   | Weapons as they look on icons, at five rarities                         |
| `puppet/`       | `Brush`, dolls and their clothes: champions, foes, lords                |
| `puppet/beasts` | `Stage`, `Beast`, and hides: hair, scales, feathers, stone, wool        |
| `art/paint.ts`  | Limbs, ovals, and weather on stone                                      |
| `art/place.ts`  | A painting with fog and rays of light, behind the fight                 |
| `scenery/`      | Rock, laid stones, thin platforms, what grows on them, and the air      |
| `art/airy.ts`   | Melts flat shapes into fire, light and smoke                            |
| `art/props.ts`  | Things that stand on the ground, and which place they belong to         |
| `art/light.ts`  | `glow`, `spot` and `fire`                                               |
| `art/bursts.ts` | Every effect, frame by frame, and the strokes they are made of          |
| `art/icons.ts`  | `icon` and `weaponArt`, carved at any size                              |
| `art/etch.ts`   | `Etch`: the calls of `Pix`, but carved                                  |
| `render/kit.ts` | Drops, shots and warnings for new content                               |

## New content

`src/render/kit.ts` has what a new spell, weapon or relic needs. Everything it draws keeps to
the light of its side or rarity.

| To draw                         | Call                                                      |
| ------------------------------- | --------------------------------------------------------- |
| Something won, on the ground    | `drawDrop(g, prize, x, y, rarity, age, time)`             |
| The same, flat, in a menu       | `drawPrize(g, prize, x, y, rarity, zoom)`                 |
| A shot                          | `drawShot(g, side, x, y, r, angle, time, tones?)`         |
| Ground that is about to be hit  | `drawWarning(g, side, x, y, w, h, k, time, foe?)`         |
| A pillar of light               | `column(g, x, y, w, h, tones, alpha, time)`               |
| A ring, part of one, or a wedge | `ring`, `arc`, `beam`                                     |
| A blast, a hit, a pillar        | `fx.play(id, x, y, { ramp, size, height, reach, angle })` |
| Something that lasts            | `fx.hold(key, id, x, y, { … })`, once in every frame      |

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
