# Art direction: ash and tarnished gold

Dark fantasy, in the mood of Elden Ring and Dark Souls 3: a world long past its glory, where a duel
between two worn knights still matters. The mood is borrowed, never the content. No character,
place, emblem, lettering or melody from another game is copied.

Hell is a burnt keep under a black sun. Heaven is a golden city at dusk, just as ruined.

## Rules

1. **Decay on both sides.** Heaven is not clean and Hell is not cartoonish. Cloth is torn, metal is
   dull, stone is cracked.
2. **Muted by default.** Every sprite and backdrop passes through one colour grade
   (`grade` in `src/art/pixels.ts`) that drains colour and warms the light. Only what burns keeps its
   full colour: embers, eyes, spells, blessings.
3. **Dark figures on pale haze.** Fog separates the planes, and each farther plane is paler.
   Fighters stay darker or sharper than what is behind them.
4. **One key light** from above and slightly in front, and one from behind that belongs to the side:
   ember orange in Hell, pale gold in Heaven.
5. **Five tones per material**, coloured outlines, and parts that cast shadows on parts.
6. **Shape says the side.** Hell: horns, hooks, ragged cloth. Heaven: wings, points, thin rings. A
   silhouette in one colour must still name its side.
7. **Scale tells the story.** Backdrops hold buildings far too large for the people in them.
8. **One pixel size** in play: two pixels to each unit of the world (`DENSITY` in
   `src/art/pixels.ts`), for characters, foes, terrain and skies alike. Only the arena camera zooms,
   and portraits in menus are enlarged by whole steps.
9. **Surfaces have a grain.** Plate, mail, cloth, hair, skin, stone, bone and wood each have their
   own pattern, which follows the limb it is on. Flat areas of one colour are for menus.
10. **White is for contact**, for one to three frames.

## Palettes

Dark to bright. Effects take these ramps, so a spell always matches its owner.

| Name  | Use                            | Colours                                           |
| ----- | ------------------------------ | ------------------------------------------------- |
| Ember | Hell magic, lava, torches      | `#2a0a0c #6e1812 #b83a14 #f07a24 #ffc060 #fff0c8` |
| Grace | Heaven magic, halos, blessings | `#3c2a10 #7c5a20 #c8983c #f0cc70 #fbeab0 #fffdf0` |
| Moon  | Aegis, reflections             | `#141c30 #2c4468 #5c84ac #9cc0d8 #d4e8f0 #ffffff` |
| Soul  | Lost souls and their power     | `#141a30 #30466c #6484ac #a0c0dc #dcecf6 #ffffff` |
| Steel | Plain weapon hits              | `#30262a #6a4a3c #b8804c #ecbc7c #faead0 #ffffff` |
| Ash   | Dust and smoke                 | `#18141a #2c262c #4a4246 #746a6a #a49a94`         |

Danger from a foe is always `#ff2030`, on every stage. No effect of a player uses that red alone.

## Lettering

Titles are roman capitals with thick and thin strokes and small serifs, drawn by `src/art/serif.ts`
in pale gold, widely spaced, over a soft dark band. Text to read keeps the plain pixel face.
Panels are near black with a thin tarnished line. Nothing in the interface shines except the choice
in hand.

## Motion

- Fast in, slow out. The first frame of a hit is the largest.
- An effect may hide a fighter for three frames at most. Smoke is gone within about a second.
- A swing is drawn exactly where it hits (`src/sim/swing.ts`). Sparks may leave that shape, the
  blade's sweep may not.

## Music

Slow and minor. Low strings, a wordless choir, solo voice, bells, war drums. Exploring is sparse;
fights add drums and full choir. Every part is synthesised in `src/audio/music.ts`.

## Where things come from

- Characters, weapons, terrain, backdrops, icons, lettering, music: made by the code in `src`.
- Effects: [pixelfx](https://github.com/patch-gg/pixelfx) (MIT), copied into `src/vendor/pixelfx` and
  recoloured with the ramps above. Its licence and notices are kept beside the code.
- [Taste Skill](https://github.com/Leonxlnx/taste-skill) (MIT) helped set the rules: one visual
  language, one light, silhouette first, three depths.

## Two sides, two hands

- **Hell is torn.** Its cuts are ragged, in ash and ember. Its powers are thrown, spilled and left to
  burn on the ground, and foes carry them as small flames.
- **Heaven is drawn.** Its cuts are clean, in steel and pale gold. Its powers hover, turn and fall in
  straight lines, and foes carry them as four-pointed stars.
- **Forged things look like nothing else:** black iron with a molten edge for Hell, blue star metal
  for Heaven, and relics that show both of their halves along a glowing seam.
