import { clipOf, isBeast, type BeastId } from '../art/bosses';
import { FOES } from '../art/foes';
import type { Body } from '../art/heroes';
import type { Sprite } from '../art/pixels';
import type { AnimId } from '../art/poses';
import { lordFrame, prepare, prepareLords, rigFrame } from '../art/sprites';
import { bossOf, type BossId } from '../content/bosses';
import type { Faction } from '../content/factions';
import { LORE, warning } from '../sim/bosses';
import type { Enemy } from '../sim/entities';
import { foeTime } from './anim';

/** Which drawing shows a boss, and when. */

type Walker = Exclude<BossId, BeastId>;
/** How a lord on two legs carries out a move, and for how many frames of it the blow hurts. */
type Gesture = readonly [AnimId, number?];

export const GESTURES: Record<Walker, Record<string, Gesture>> = {
  moloch: {
    slam: ['heavy'],
    leap: ['air', 40],
    ring: ['raise'],
    call: ['cast'],
    gate: ['heavyUp'],
  },
  vexa: { blink: ['heavy'], rain: ['raise'], threads: ['heavyUp'], mourners: ['cast'] },
  justicar: {
    slash: ['light1', 24],
    pillars: ['raise'],
    fan: ['cast'],
    riposte: ['light1'],
    answer: ['side'],
    blades: ['heavyUp'],
  },
  seraphine: { spiral: ['cast'], hymn: ['raise'], chorus: ['heavyUp'], lament: ['airUp', 90] },
  archangel: {
    thrusts: ['stab', 6],
    descent: ['spike'],
    javelin: ['heavy'],
    wings: ['raise'],
    wrath: ['heavyUp'],
  },
};

const LOOKS: Record<Walker, Body> = {
  moloch: FOES.boss.hell,
  vexa: FOES.boss2.hell,
  justicar: FOES.boss.heaven,
  seraphine: FOES.boss2.heaven,
  archangel: FOES.raguel.heaven,
};

/** Ground covered in one turn of a walk. */
const STEP: Record<string, number> = { cerberus: 36, dragon: 40, ram: 36 };
/** Turns a second of the wings, or of the rims. */
const BEAT: Record<string, number> = { gargoyle: 1.9, wheel: 0.7 };
/** Share of the time it stands open after which it gets up. Until then it is plainly helpless. */
const SPENT = 0.5;

const raging = (e: Enemy): boolean => e.phase === 2;

/** Gets whoever is met next ready, and lets go of those who are gone. */
export function prepareBosses(met: readonly (readonly [Faction, number])[]): void {
  const ids = met.map(([faction, variant]) => bossOf({ faction, variant }).id);
  prepareLords(ids.filter(isBeast));
  for (const id of ids) {
    if (isBeast(id)) continue;
    const moves = [...new Set(Object.values(GESTURES[id]).map(([anim]) => anim))];
    prepare(LOOKS[id], ['run', 'idle', 'hurt', ...moves]);
    if (id === 'archangel') prepare(FOES.raguelBare.heaven, ['heavy']);
  }
}

export function lordSprite(e: Enemy, stride: number, time: number): Sprite {
  const { id } = bossOf(e);
  return isBeast(id) ? beastSprite(e, id, stride, time) : walkerSprite(e, id, stride, time);
}

/** How many frames of the game a clip takes, where an angry beast hurries more than its clip says. */
function spanOf(e: Enemy, id: BeastId, move: string): number {
  const { span } = clipOf(id, `${move}.hit`);
  if (!raging(e)) return span;
  if (move === 'sweep' || move === 'bites' || move === 'stamp') return span * 0.8;
  return span;
}

function beastSprite(e: Enemy, id: BeastId, stride: number, time: number): Sprite {
  const move =
    id === 'cerberus' && e.pattern === 'breath' ? `breath${Math.round(e.aimY)}` : e.pattern;
  const known = clipOf(id, `${move}.hit`) !== undefined;
  if (e.state === 'stun') return lordFrame(id, 'hurt', time * 4);
  if (known && e.state === 'windup') {
    const k = Math.min(1, e.t / (warning(LORE[id].moves[e.pattern].wind, raging(e)) * 0.7));
    return lordFrame(id, `${move}.warn`, k * (2 - k));
  }
  if (known && (e.state === 'strike' || e.state === 'under' || e.state === 'guard'))
    return lordFrame(id, `${move}.hit`, e.t / spanOf(e, id, move));
  if (known && e.state === 'recover') {
    const open = (LORE[id].moves[e.pattern].open ?? 34) * (raging(e) ? 0.75 : 1);
    return lordFrame(id, `${move}.rise`, (e.t / open - SPENT) / (1 - SPENT));
  }
  if (BEAT[id]) return lordFrame(id, Math.abs(e.vx) > 0.5 ? 'walk' : 'idle', time * BEAT[id]);
  return Math.abs(e.vx) > 0.15
    ? lordFrame(id, 'walk', stride / STEP[id])
    : lordFrame(id, 'idle', time * 0.7);
}

/** Frames between two thrusts of the archangel. */
const THRUST = 18;

function walkerSprite(e: Enemy, id: Walker, stride: number, time: number): Sprite {
  const look = LOOKS[id];
  const move = GESTURES[id][e.pattern] ? LORE[id].moves[e.pattern] : undefined;
  const [anim, active = 8] = GESTURES[id][e.pattern] ?? (['heavy'] as const);
  if (e.state === 'stun') return rigFrame(look, 'hurt', time * 4, true);
  if (e.state === 'guard') return rigFrame(look, 'light1', 0.12);
  if (move && (e.state === 'windup' || e.state === 'strike' || e.state === 'recover')) {
    const open = (move.open ?? 34) * (raging(e) ? 0.75 : 1);
    const pace = [warning(move.wind, raging(e)), active, active + 18, open] as const;
    let { t } = e;
    if (e.state === 'strike' && e.pattern === 'thrusts') t = (t - 1) % (raging(e) ? 14 : THRUST);
    // Whoever has thrown his spear has empty hands until it comes back.
    const bare =
      e.pattern === 'javelin' && (e.state === 'strike' ? t > 1 : e.state === 'recover' && t < 8);
    return rigFrame(bare ? FOES.raguelBare.heaven : look, anim, foeTime(e.state, t, pace));
  }
  return Math.abs(e.vx) > 0.15
    ? rigFrame(look, 'run', stride / 70, true)
    : rigFrame(look, 'idle', time * 0.8, true);
}
