# Hell vs Heaven

A 1v1 game in two phases. Pick a side, spend five minutes building a champion in a roguelike
platformer, then settle it in a platform fighter.

Play against the computer, or against a friend on one keyboard, with gamepads, or a mix of both.

## Run it

```bash
npm install
npm run dev
```

Then open the address it prints (http://localhost:5173).

`npm run build` writes a static site to `dist/`.

## How a match goes

1. **Choose a length and a side.** Best of 3, 5 or 7 rounds. Hell hits 8% harder, heals on kills, and
   its Up + Heavy in the air climbs once per jump. Heaven gets one more air jump and can glide. Both
   players may pick the same side.
2. **Phase 1, five minutes, alone.** Clear rooms, level up, and choose between doors that promise
   skills, blessings, weapons, relics, a shop or a rest. Some rooms hold a surprise: an
   ambush, cursed gold, a thief to catch, or a knight of the other side who comes to duel you. Every
   fifth room is one of two bosses. Two blessings that belong together swear an **oath**, a power of
   its own. Cards say which oath they lead to. Falling costs time, and half your coins stay where
   you fell until you go back for them.
3. **Phase 2, the duel.** Your build comes with you. Damage raises your percentage, a higher
   percentage means you fly further, and leaving the screen costs a life. Three lives each. After
   four minutes, damage rises for everyone.
   There are four stages. On the Broken Causeway, the bridge in the middle gives way underfoot.
   Now and then a lost soul drifts by. Whoever lands the last blow claims it, which heals a little
   and makes skills return three times faster for a few seconds.
4. **Next round.** Phase 1 starts again with the characters as they are, against foes that match
   their level. The loser gets coins, and a free power-up when at least three levels behind.

**Blocking.** Hold block on the ground for a bubble that takes hits for you. It shrinks while held and
with every hit, heavy ones most of all, and refills when lowered. If it breaks you are helpless for a
while, though mashing buttons helps. Raised at the last moment it costs nothing, staggers the attacker
and sends shots back. You can jump or dash straight out of it. Soul Chain goes through it.

New to it? **Training** on the title screen teaches the moves one at a time against a dummy, with your
own button names, and lets you skip any lesson.

## Controls

| Action                 | Player 1   | Player 2 | Gamepad |
| ---------------------- | ---------- | -------- | ------- |
| Move, use doors, drop  | W A S D    | Arrows   | Stick   |
| Jump                   | Space      | M        | A       |
| Attack                 | F          | K        | X       |
| Heavy (hold to charge) | G          | L        | Y       |
| Block (hold)           | E          | U        | LT, RT  |
| Dash, dodge            | Left Shift | J        | B       |
| Skills                 | R, T       | I, O     | Bumpers |

Keys go by position, so an AZERTY keyboard uses Z Q S D. Everything can be changed under Controls.
Escape or Start pauses. Attacks change with the direction you hold. On a controller the d-pad also
moves, and the right stick is a heavy attack in the direction it points.

## How it is built

TypeScript and Canvas 2D, with no runtime dependencies.

- **Physics is custom** (`src/sim/body.ts`). Coyote time, one-way platforms, ledge grabs, hit pause
  and percentage knockback are rules, not forces, and a rigid-body engine would have to be fought
  for each of them.
- **All assets are made in code.** Sprites, terrain, skies, icons and lettering are drawn by
  `src/art/`. Music and sound effects are synthesized by `src/audio/`. Hit, magic and fire effects
  come from [pixelfx](https://github.com/patch-gg/pixelfx) (MIT), kept in `src/vendor/pixelfx`.
  There are no asset files. The look is described in [docs/ART_DIRECTION.md](docs/ART_DIRECTION.md).
- **The simulation never touches the screen.** `src/sim/` runs at a fixed 60 steps per second from
  seeded random numbers, so tests can play whole matches without a browser.

| Folder         | Holds                                                 |
| -------------- | ----------------------------------------------------- |
| `src/content/` | Weapons, skills, upgrades, enemies, rooms, stages     |
| `src/sim/`     | Physics, combat, enemies, both phases, computer rival |
| `src/art/`     | Everything drawn                                      |
| `src/audio/`   | Everything heard                                      |
| `src/render/`  | Camera, particles, HUD                                |
| `src/scenes/`  | Title, side select, both phases, results, menus       |

Two addresses help while developing: `/?time=30` shortens phase 1 to 30 seconds, and `/?gallery`
shows every character, weapon and monster.

Checks: `npm test`, `npm run lint`, `npm run typecheck`.

`npx vite-node tools/balance.ts` lets computer players fight thousands of rounds and prints how often
each side, weapon, skill, passive and relic wins. Run it after changing any number in `src/content`.

`npx vite-node tools/pace.ts` lets a bot play phase 1 with a player's buttons and prints rooms, levels,
upgrades, deaths and coins for each round.
