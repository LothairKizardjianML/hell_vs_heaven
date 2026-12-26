import type { AnimId } from '../art/poses';
import { bossOf, type BossId } from '../content/bosses';
import type { Faction } from '../content/factions';
import { LORE, warning } from '../sim/bosses';
import { GREAT_BEASTS, isBeast, type BeastId } from '../puppet/beasts';
import { groom } from '../puppet/beasts/stage';
import { LORD_DOLLS, LORD_SIZE, raguelBare } from '../puppet/lords';
import { dress } from '../puppet/puppet';
import type { Enemy } from '../sim/entities';
import { FILM, foeTime } from './anim';
import type { Motion, Painted } from './troupe';

/** How a boss is painted, and which of its movements it shows. */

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

/** Ground covered in one turn of a walk. */
const STEP: Record<string, number> = { cerberus: 36, dragon: 40, ram: 36 };
/** Turns a second of the wings, or of the rims. */
const BEAT: Record<string, number> = { gargoyle: 1.9, wheel: 0.7 };
/** Share of the time it stands open after which it gets up. Until then it is plainly helpless. */
const SPENT = 0.5;

const raging = (e: Enemy): boolean => e.phase === 2;

/** Gets whoever is met next ready. */
export function prepareBosses(met: readonly (readonly [Faction, number])[]): void {
  for (const [faction, variant] of met) {
    const { id } = bossOf({ faction, variant });
    if (isBeast(id)) {
      groom(GREAT_BEASTS[id], FILM);
      continue;
    }
    dress(LORD_DOLLS[id], FILM * LORD_SIZE);
    if (id === 'archangel') dress(raguelBare, FILM * LORD_SIZE);
  }
}

/** Whether his spear stands somewhere else, or is on its way there. */
const bare = (e: Enemy): boolean =>
  e.pattern === 'javelin' && (e.state === 'strike' ? e.t > 1 : e.state === 'recover' && e.t < 8);

export function lordLook(e: Enemy): Painted {
  const { id } = bossOf(e);
  if (isBeast(id)) return GREAT_BEASTS[id];
  return id === 'archangel' && bare(e) ? raguelBare : LORD_DOLLS[id];
}

/** The great beasts are painted as large as they are. */
export const lordSize = (e: Enemy): number => (isBeast(bossOf(e).id) ? 1 : LORD_SIZE);

/** How many frames of the game a clip takes, where an angry beast hurries more than its clip says. */
function spanOf(e: Enemy, id: BeastId, move: string): number {
  const { span } = GREAT_BEASTS[id].clips[`${move}.hit`];
  if (!raging(e)) return span;
  if (move === 'sweep' || move === 'bites' || move === 'stamp') return span * 0.8;
  return span;
}

/** What a great beast is doing. */
function beastMotion(e: Enemy, id: BeastId, stride: number, time: number): Motion {
  const say = (anim: string, t: number): Motion => ({ anim, t });
  const move =
    id === 'cerberus' && e.pattern === 'breath' ? `breath${Math.round(e.aimY)}` : e.pattern;
  const known = `${move}.hit` in GREAT_BEASTS[id].clips;
  if (e.state === 'stun') return say('hurt', time * 4);
  if (known && e.state === 'windup') {
    const k = Math.min(1, e.t / (warning(LORE[id].moves[e.pattern].wind, raging(e)) * 0.7));
    return say(`${move}.warn`, k * (2 - k));
  }
  if (known && (e.state === 'strike' || e.state === 'under' || e.state === 'guard'))
    return say(`${move}.hit`, e.t / spanOf(e, id, move));
  if (known && e.state === 'recover') {
    const open = (LORE[id].moves[e.pattern].open ?? 34) * (raging(e) ? 0.75 : 1);
    return say(`${move}.rise`, (e.t / open - SPENT) / (1 - SPENT));
  }
  if (BEAT[id]) return say(Math.abs(e.vx) > 0.5 ? 'walk' : 'idle', time * BEAT[id]);
  return Math.abs(e.vx) > 0.15 ? say('walk', stride / STEP[id]) : say('idle', time * 0.7);
}

/** Frames between two thrusts of the archangel. */
const THRUST = 18;

/** What a lord is doing. `stride` counts ground, and `paces` turns of the walk of a man. */
export function lordMotion(e: Enemy, stride: number, paces: number, time: number): Motion {
  const { id } = bossOf(e);
  return isBeast(id) ? beastMotion(e, id, stride, time) : walkerMotion(e, id, paces, time);
}

function walkerMotion(e: Enemy, id: Walker, paces: number, time: number): Motion {
  const move = GESTURES[id][e.pattern] ? LORE[id].moves[e.pattern] : undefined;
  const [anim, active = 8] = GESTURES[id][e.pattern] ?? (['heavy'] as const);
  if (e.state === 'stun') return { anim: 'hurt', t: time * 4 };
  if (e.state === 'guard') return { anim: 'light1', t: 0.12 };
  if (move && (e.state === 'windup' || e.state === 'strike' || e.state === 'recover')) {
    const open = (move.open ?? 34) * (raging(e) ? 0.75 : 1);
    const pace = [warning(move.wind, raging(e)), active, active + 18, open] as const;
    const t =
      e.state === 'strike' && e.pattern === 'thrusts' ? (e.t - 1) % (raging(e) ? 14 : THRUST) : e.t;
    return { anim, t: foeTime(e.state, t, pace) };
  }
  return Math.abs(e.vx) > 0.15 ? { anim: 'run', t: paces } : { anim: 'idle', t: time * 0.8 };
}
