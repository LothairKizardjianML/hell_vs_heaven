// The effects this game uses. Each is an unchanged file from pixelfx (MIT), see LICENSE and NOTICE.md.

import * as manaBurst from "./fx/arcane/mana-burst.js";
import * as spellCharge from "./fx/arcane/spell-charge.js";
import * as smallExplosion from "./fx/explosions/small-explosion.js";
import * as brazier from "./fx/fire/brazier.js";
import * as fireball from "./fx/fire/fireball.js";
import * as flamePillar from "./fx/fire/flame-pillar.js";
import * as divineShield from "./fx/holy/divine-shield.js";
import * as featherBurst from "./fx/holy/feather-burst.js";
import * as healAoe from "./fx/holy/heal-aoe.js";
import * as smite from "./fx/holy/smite.js";
import * as bluntHit from "./fx/impacts/blunt-hit.js";
import * as critHit from "./fx/impacts/crit-hit.js";
import * as groundSlam from "./fx/impacts/ground-slam.js";
import * as heavyLanding from "./fx/impacts/heavy-landing.js";
import * as hitSpark from "./fx/impacts/hit-spark.js";
import * as parry from "./fx/impacts/parry.js";
import * as lightningStrike from "./fx/lightning/lightning-strike.js";
import * as collectBurst from "./fx/pickups/collect-burst.js";
import * as lootBeam from "./fx/pickups/loot-beam.js";
import * as plasmaShot from "./fx/projectiles/plasma-shot.js";
import * as darkExplosion from "./fx/shadow/dark-explosion.js";
import * as poof from "./fx/spawn/poof.js";
import * as stunned from "./fx/status/stunned.js";

export { createFrame, createFx } from "./core/index.js";

export const EFFECTS = {
  manaBurst,
  spellCharge,
  smallExplosion,
  brazier,
  fireball,
  flamePillar,
  divineShield,
  featherBurst,
  healAoe,
  smite,
  bluntHit,
  critHit,
  groundSlam,
  heavyLanding,
  hitSpark,
  parry,
  lightningStrike,
  collectBurst,
  lootBeam,
  plasmaShot,
  darkExplosion,
  poof,
  stunned,
};
