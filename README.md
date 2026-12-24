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

1. **Choose a side.** Hell is heavier, hits 8% harder and heals on kills. Heaven gets one more air
   jump and can glide. Both players may pick the same side.
2. **Phase 1, five minutes, alone.** Clear rooms, level up, and choose between doors that promise
   skills, blessings, weapons, relics, a shop or a rest. Every fifth room is a boss. Falling costs
   time and coins, not the run.
3. **Phase 2, the duel.** Your build comes with you. Damage raises your percentage, a higher
   percentage means you fly further, and leaving the screen costs a life. Three lives each. After
   four minutes, damage rises for everyone.

## Controls

| Action                 | Player 1   | Player 2 | Gamepad |
| ---------------------- | ---------- | -------- | ------- |
| Move, use doors, drop  | W A S D    | Arrows   | Stick   |
| Jump                   | Space      | M        | A       |
| Attack                 | F          | K        | X       |
| Heavy (hold to charge) | G          | L        | Y       |
| Dash, dodge            | Left Shift | J        | B       |
| Skills                 | R, T       | I, O     | Bumpers |

Keys go by position, so an AZERTY keyboard uses Z Q S D. Everything can be changed under Controls.
Escape pauses. Attacks change with the direction you hold.

## How it is built

TypeScript and Canvas 2D, with no runtime dependencies.

- **Physics is custom** (`src/sim/body.ts`). Coyote time, one-way platforms, ledge grabs, hit pause
  and percentage knockback are rules, not forces, and a rigid-body engine would have to be fought
  for each of them.
- **All assets are made in code.** Sprites, terrain, skies, icons, font and logo are drawn by
  `src/art/`. Music and sound effects are synthesized by `src/audio/`. There are no asset files.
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
