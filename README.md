# Hell vs Heaven

A 1v1 game in two phases. Pick a side, spend five minutes building a champion in a roguelike
platformer, then settle it in a platform fighter.

Play against the computer, or against a friend on one keyboard, with gamepads, or a mix of both.
The computer remembers how you attack, except on easy: always open the same way and it starts to wait
for it, and says so before the next duel. Change your ways and it is caught off guard.

## Run it

```bash
npm install
npm run dev
```

Then open the address it prints (http://localhost:5173).

`npm run build` writes a static site to `dist/`.

## How a match goes

1. **Choose a length and a side.** Best of 3, 5 or 7 rounds. For a quicker match, hunts after the first
   round can last three minutes instead of five. The sides share no weapon and no spell.
   **Hell** burns: fire piles up on a foe, and a heavy weapon hit makes it all erupt. It hits harder,
   heals on kills, and its Up + Heavy in the air climbs once per jump. **Heaven** judges: spells leave
   marks, and the third brings down a smite and veils whoever placed it. When a marked monster
   falls, its marks fly on to the next one. It gets one more air jump
   and can glide. Both players may pick the same side.
2. **Phase 1, five minutes, alone.** Each side hunts in the other's land: the damned climb through
   Heaven, and the ascended go down into Hell. Clear rooms, level up, and choose between doors that
   say above them what lies behind: a new spell, more power for those you have, a weapon, a relic,
   gold, a shop or a rest. Some rooms hold a surprise: an
   ambush, cursed gold, a thief to catch, or a knight of the other side who comes to duel you. Elites
   carry one of eight traits, such as armour that only heavy hits break; later on they lead ordinary
   packs too, and may have two. The last two of a pack come looking for you. Foes slain in a row make a
   **streak**, which quickens your feet and brings more experience, and each side keeps it in its own
   way: Hell's _Slaughter_ fades when you stop striking, and Heaven's _Unscathed_ pays for every wound.
   Heavy hits throw monsters: a thrown one knocks over
   whoever it meets and breaks against walls. Each side has a foe of its own: the **Grave Maw** digs its way under
   your feet, and the **Veiled Mourner** brings back the fallen unless a blow breaks its prayer. Every
   fifth room is a boss. Falling costs time, and half your coins stay where you fell until you go back
   for them.
3. **Phase 2, the duel.** Your build comes with you. Damage raises your percentage, a higher
   percentage means you fly further, and leaving the screen costs a life. Three lives each, and
   four in a round that settles the whole match. After four minutes, damage rises for everyone.
   There are six stages, and three of them take part in the fight. On the Broken Causeway, the bridge
   in the middle gives way underfoot. The Scales of Minos have two pans over the void: one sinks as
   the other rises, and wounds weigh. In the Belfry, whoever strikes the bell throws their foe back a
   moment later, unless the foe blocks or gets away.
   Now and then a lost soul drifts by. Whoever lands the last blow claims it, which heals a little
   and makes spells return three times faster for a few seconds.
4. **Next round.** Phase 1 starts again with the characters as they are, against foes that match
   their level. The loser gets coins, and a free power-up when three levels or two rounds behind. They
   also name one of three **decrees**, a rule that binds both fighters in the next duel: spells that
   return twice as fast, lives that start at 50% damage, stars that fall on the stage, and so on.
   Everyone knows it before the hunt, so there is time to build for it. From this round on, every boss
   slain is a **trophy**: it makes its owner tougher in the next duel, and only there, so each hunt
   counts however strong both characters have become.
   Bosses are tougher now, and each has one of the traits of elites. The third of a hunt is a pair, one
   from each side: they strike in turn, and when one falls, the other rages.

**Bosses.** There are ten, five from each side, met in an order that changes with every match. Each has
moves that no other has, a voice, and music of its own.

| Hell                           |                                                      | Heaven                       |                                                   |
| ------------------------------ | ---------------------------------------------------- | ---------------------------- | ------------------------------------------------- |
| Moloch, the Gatekeeper         | Weight and iron, and a gate of fire that shuts       | Justicar, the First Blade    | Waits behind his blade for whoever strikes it     |
| Vexa, the Ash Widow            | Never where she was                                  | Seraphine, the Last Choir    | Fills the room with song, except for one place    |
| Cerberus, the Threefold Hunger | Breathes from two heads; watch the one that is still | Galgaliel, the Thousand Eyes | Turns its gaze around the room; look away in time |
| Malgrith, the Perched Stone    | A gargoyle to crack before it bursts                 | Agnath, the Seven-Horned     | A holy beast that runs until a wall stops it      |
| Vharok, the Buried Flame       | A dragon; under his chin he cannot see you           | Raguel, the Sealed Helm      | An archangel in armour with nobody inside         |

**Weapons.** Each side has four, and each weapon does something no other does.

| Hell         | Power                                 | Heaven       | Power                                   |
| ------------ | ------------------------------------- | ------------ | --------------------------------------- |
| Hellfang     | Big hits set foes on fire             | Dawnblade    | Big hits veil its owner                 |
| Harvester    | Cuts deeper the more a foe is hurt    | Seraph Lance | Its tip hits harder and marks           |
| Skullmaul    | Big swings send fire along the ground | Vigil Censer | Swings all around, leaves searing smoke |
| Ripper Claws | Every hit in a row is stronger        | Choir Bow    | Looses arrows that mark                 |

Each has fifteen blows of its own, on the ground and in the air, and three **strings**: chains of blows
that keep a foe in the air when every one of them lands. The pause menu writes them out for the weapon
in your hand, and training teaches them one by one.

**Spells.** Each side has thirteen, laid out in a ring, and you carry three. Level-ups, doors marked
_New spell_ and altars offer them. A spell never gives plain numbers: speed, health and damage come from
weapons and relics, which only foes and shops hand out. A spell at its last rank **fuses** with
either of its neighbours in the ring, once that one is ripe too: Molten Skull and Hellhound become the
Howler, Judgment and Morning Ray become High Noon. There are twenty-six fused spells. One that has
nothing left to learn takes up to three **rites**, which change how it is cast: it may be said twice,
kept for later, or paid for in blood.

**Rarity.** Weapons and relics are common, rare, epic or legendary, and better ones turn up deeper in.
A weapon gains damage and one more trait with each step.

**The bag.** You wield one weapon and wear three relics. Four more things fit in the bag, where they do
nothing until you put them on. A new weapon goes there too if the one in your hand is rarer. When there
is no room left, something has to be sold.

**Forging.** Some things belong together too. Put a certain relic into a weapon, or two relics into each
other, and they become an **ultimate** item, which cannot be found any other way. It does what both
parts did, in one slot. A forged weapon also awakens to a power of its own: the scythe throws its
ghost, the lance calls lightning, the bow looses three arrows at once. There are fourteen of them, and
cards say what each find could become.
The first one costs 150 souls or halos, and each ultimate item you own adds 200, so that is about one
a hunt. The computer pays the same.

**Melting.** Once the weapon in your hand is ultimate, other weapons still matter: for 100 coins, one
from the bag melts into it and leaves it a trait of your choice, up to four in all. The rarer the
weapon you melt, the more traits there are to choose from.

**The shop.** Rarer things cost more. If nothing suits you, pay at the last stall for a fresh set of
goods; each new set in the same visit costs a little more.

**Blocking.** Hold block on the ground for a bubble that takes hits for you. It shrinks while held and
with every hit, heavy ones most of all, and refills when lowered. If it breaks you are helpless for a
while, though mashing buttons helps. Raised at the last moment it costs nothing, staggers the attacker
and sends shots back. You can jump or dash straight out of it. Soul Chain goes through it.

New to it? **Training** on the title screen teaches the moves one at a time against a dummy, with your
own button names, and lets you skip any lesson. The **Proving ground** lets you try any weapon, forged
ones included, any spell, fused or not, and any decree, against a dummy or the computer, for as long
as you like. The bag button brings the board back up.

## Controls

| Action                 | Player 1   | Player 2 | Gamepad    |
| ---------------------- | ---------- | -------- | ---------- |
| Move, use doors, drop  | W A S D    | Arrows   | Stick      |
| Jump                   | Space      | M        | A          |
| Attack                 | F          | K        | X          |
| Heavy (hold to charge) | G          | L        | Y          |
| Block (hold)           | E          | U        | LT         |
| Dash, dodge            | Left Shift | J        | B          |
| Spells                 | R, T, Y    | I, O, P  | LB, RB, RT |
| Bag, board             | Q          | [        | View       |

Keys go by position, so an AZERTY keyboard uses Z Q S D, and A for the bag. Everything can be changed under Controls.
Escape or Start pauses. Attacks change with the direction you hold. On a controller the d-pad also
moves, and the right stick is a heavy attack in the direction it points.

## How it is built

TypeScript and Canvas 2D, with no runtime dependencies.

- **Physics is custom** (`src/sim/body.ts`). Coyote time, one-way platforms, ledge grabs, hit pause
  and percentage knockback are rules, not forces, and a rigid-body engine would have to be fought
  for each of them.
- **Nearly all assets are made in code.** Champions, foes and lords are painted by `src/puppet/`. Icons
  and lettering are drawn by `src/art/`, the ground by `src/scenery/`. Sound effects are
  synthesized by `src/audio/`. The music was written for the game, and recorded by an AI from its
  scores, see [Music](#music). Some hit, magic and fire effects come from
  [pixelfx](https://github.com/patch-gg/pixelfx) (MIT), kept in `src/vendor/pixelfx`. The only pictures
  that were not made here are the paintings and the photograph of rock listed under
  [Sources](#sources). The look is described in [docs/ART_DIRECTION.md](docs/ART_DIRECTION.md).
- **The simulation never touches the screen.** `src/sim/` runs at a fixed 60 steps per second from
  seeded random numbers, so tests can play whole matches without a browser.

| Folder         | Holds                                                 |
| -------------- | ----------------------------------------------------- |
| `src/content/` | Weapons, spells, foes, bosses, rooms, stages          |
| `src/sim/`     | Physics, combat, enemies, both phases, computer rival |
| `src/art/`     | Everything carved: props, icons, letters              |
| `src/scenery/` | Paintings behind the fight, rock, fog                 |
| `src/puppet/`  | Painted champions, foes and beasts, and how they move |
| `src/audio/`   | Everything heard                                      |
| `src/render/`  | Camera, particles, HUD                                |
| `src/scenes/`  | Title, side select, both phases, results, menus       |

Three addresses help while developing: `/?time=30` shortens phase 1 to 30 seconds, `/?gallery` shows
every character, weapon and monster, and `/?listen` plays every sound, place and piece of music alone.
The last one is also under Settings, as the listening room.

### Sound

No sound effect is recorded. `src/audio/synth` holds the physics: struck bodies that ring, breath through
a throat, plucked strings, halls. `src/audio/sounds` holds the recipes, and `src/audio/music` the
instruments and the scores of the music. Workers turn all of it into short pieces while the title is on screen
(`forge.ts`, `bank.ts`), so that playing one costs a frame next to nothing.

The simulation knows nothing of this. `ears.ts` watches one world and `cues.ts` decides what is heard.
A new spell, weapon, foe or thing is never silent: without a line of its own it sounds like its
element or its side. To give it a voice, add one line to a table:

| New                        | Table                       | File                    |
| -------------------------- | --------------------------- | ----------------------- |
| Spell, or a fusion of two  | `SPELLS`                    | `src/audio/spells.ts`   |
| Something a spell leaves   | `THINGS`                    | `src/audio/spells.ts`   |
| Weapon                     | `ARMS`                      | `src/audio/cues.ts`     |
| Foe or boss, by its matter | `MATTER`                    | `src/audio/cues.ts`     |
| Shot, zone, explosion      | `FLIGHTS`, `HUMS`, `BURSTS` | `src/audio/cues.ts`     |
| Any other event            | `EVENTS`                    | `src/audio/cues.ts`     |
| Room or stage              | `PLACES_BY_NAME`            | `src/audio/ambience.ts` |

`npx vite-node tools/sounds.ts blow.` measures all sounds whose names start with `blow.`: loudness,
peak, brightness, length, and how much their takes differ. `npx vite-node tools/music.ts hell 0.8 40`
does the same for 40 seconds of a piece. Both write WAV files if a folder is named at the end.

### Music

**Real players.** The music is moving to an orchestra of recorded musicians: every note is a person who
was recorded on that note. "Lord of Hell" (`moloch`) is the first piece. `tools/orchestra` reads a score,
picks a recording for every note, seats the players in a stone hall and mixes them.

| Step                                                                        | What it does                              |
| --------------------------------------------------------------------------- | ----------------------------------------- |
| `python3 tools/samples.py`                                                  | Fetches the recorded instruments (1.7 GB) |
| `python3 tools/orchestra/library.py`                                        | Measures pitch, attack and level of each  |
| `python3 tools/orchestra/play.py moloch moloch.wav`                         | Plays `tools/orchestra/pieces/moloch.py`  |
| `python3 tools/master.py moloch.wav <from> <to> src/audio/takes/moloch.m4a` | Trims it and sets its loudness            |

The recordings come from [Sonatina Symphonic Orchestra](https://github.com/peastman/sso) by Mattias
Westlund and others ([CC Sampling Plus 1.0](https://creativecommons.org/licenses/sampling+/1.0/)),
[VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) and
[VCSL](https://github.com/sgossner/VCSL) by Versilian Studios (both CC0).

**The title and the hunt in Hell are still played by an AI,** until they are recorded again. They are
[ACE-Step 1.5](https://github.com/ace-step/ACE-Step-1.5) (MIT), a model that plays music, run on an
ordinary laptop with [acestep.cpp](https://github.com/ServeurpersoCom/acestep.cpp). The pieces are not
its own: tunes, chords and pace are written in `src/audio/music/pieces.ts` and `bosses.ts`. For each
recording it got a sketch, played from the score by the game's own instruments, and a few words about
who plays and how.

| Step                                                                | What it does                      |
| ------------------------------------------------------------------- | --------------------------------- |
| `npx vite-node tools/music.ts take moloch out`                      | Writes the sketch and the request |
| `ace-synth --models … --src-audio moloch.wav --request moloch.json` | The orchestra plays it            |
| `python3 tools/master.py moloch0.wav <from> <to> moloch.m4a`        | Trims it and sets its loudness    |

`tools/takes.ts` lists what the orchestra was told, and `src/audio/music/takes.ts` where each recording
goes round. The hunts and the duel have two recordings of the same bars, a calm one and a heated one,
and the fight fades between them. If a recording cannot be loaded, `conductor.ts` plays the piece from
its score with synthesized instruments. In `/?listen` you can hear both.

Checks: `npm test`, `npm run lint`, `npm run typecheck`.

`npx vite-node tools/balance.ts` lets computer players fight thousands of rounds and prints how often
each side, weapon, spell and relic wins. Run it after changing any number in `src/content`.

`npx vite-node tools/pace.ts` lets a bot play phase 1 with a player's buttons and prints rooms, levels,
upgrades, deaths and coins for each round. `npx vite-node tools/bosses.ts` does the same for the ten
bosses: how long each fight lasts, and what it costs.

## Sources

The backgrounds are cut from paintings in the public domain, from Wikimedia Commons. `tools/paintings.py`
crops them, takes out colour and adds haze.

| Painter                      | Painting                          | Used for                           |
| ---------------------------- | --------------------------------- | ---------------------------------- |
| Caspar David Friedrich       | Ruine Eldena im Riesengebirge     | Purgatory Gate                     |
| Arnold Böcklin               | Die Toteninsel, third version     | Styx Crossing                      |
| John Martin                  | The Last Judgement triptych       | Cloud Throne, the inside of Heaven |
| John Martin                  | Pandemonium                       | Scales of Minos                    |
| John Martin                  | The Bard                          | Belfry of the Last Hour            |
| John Martin                  | The Great Day of His Wrath        | Hell                               |
| Thomas Cole                  | The Course of Empire: Desolation  | Broken Causeway                    |
| Thomas Cole                  | Expulsion from the Garden of Eden | Heaven                             |
| Philip James de Loutherbourg | Coalbrookdale by Night            | The inside of Hell                 |

The grain of rock is made by `tools/rock.py` from
[Rock030](https://ambientcg.com/view?id=Rock030) by ambientCG (CC0).
