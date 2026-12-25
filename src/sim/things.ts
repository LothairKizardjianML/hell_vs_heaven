import { boxOf, makeBody } from './body';
import { counts, type Entity, type Fighter, type Hit, type Shot, type Thing } from './entities';
import type { ThingKind } from './entities';
import { THINGS } from './spells';
import type { World } from './world';
import { overlaps, type Box } from '../core/math';
import { DEG } from '../core/math';

/** The rules of one kind of thing. Everything but `step` is for kinds that need it. */
export interface ThingRule {
  /** Runs every frame. */
  step?(w: World, t: Thing): void;
  /** Runs when a foe has struck it, after it was hurt. */
  struck?(w: World, t: Thing, by: Entity | null, hit: Hit): void;
  /** Runs when its owner strikes it. */
  tapped?(w: World, t: Thing, hit: Hit): void;
  /** Runs when its owner starts a swing. */
  swing?(w: World, t: Thing, heavy: boolean): void;
  /** Runs when it breaks, and when its time is up. */
  broken?(w: World, t: Thing): void;
  ended?(w: World, t: Thing): void;
  /** Stops the shots of foes, and their bodies. */
  stops?: boolean;
  solid?: boolean;
  /** Splits what its owner sends through it. */
  splits?: boolean;
}

/** Puts something into the world. */
export function place(
  w: World,
  owner: Fighter,
  kind: ThingKind,
  at: { x: number; y: number; w: number; h: number },
  extra: Partial<Thing> = {},
): Thing {
  const t: Thing = {
    ...makeBody(at.x, at.y, at.w, at.h),
    id: w.id(),
    kind,
    owner,
    team: owner.team,
    facing: owner.facing,
    rank: 1,
    t: 0,
    life: 300,
    hp: 0,
    maxHp: 0,
    flash: 0,
    state: '',
    st: 0,
    cd: 0,
    n: 0,
    a: 0,
    struck: new Set(),
    dead: false,
    ...extra,
  };
  t.maxHp = t.hp;
  w.things.push(t);
  w.emit('place', t.x, t.y - t.h / 2, { tag: kind, id: t.id });
  return t;
}

/** What someone has out of one kind, oldest first. */
export const thingsOf = (w: World, f: Fighter, kind: ThingKind): Thing[] =>
  w.things.filter((t) => t.owner === f && t.kind === kind && !t.dead);

/** Lets the oldest ones go once there are more than `most`. */
export function atMost(w: World, f: Fighter, kind: ThingKind, most: number): void {
  const all = thingsOf(w, f, kind);
  for (const t of all.slice(0, Math.max(0, all.length - most))) vanish(w, t);
}

/** Takes something away without anything more happening. */
export function vanish(w: World, t: Thing): void {
  t.dead = true;
  w.emit('fade', t.x, t.y - t.h / 2, { tag: t.kind, id: t.id });
}

/** Breaks something, with whatever that sets off. */
export function shatter(w: World, t: Thing): void {
  if (t.dead) return;
  t.dead = true;
  w.emit('break', t.x, t.y - t.h / 2, { tag: t.kind, id: t.id, dir: t.facing });
  THINGS[t.kind].broken?.(w, t);
}

export const go = (t: Thing, state: string): void => {
  t.state = state;
  t.st = 0;
};

export function stepThings(w: World): void {
  for (const t of [...w.things]) {
    if (t.dead) continue;
    const rule = THINGS[t.kind];
    t.t++;
    t.st++;
    if (t.flash > 0) t.flash--;
    if (t.cd > 0) t.cd--;
    if (t.owner.state === 'dead') {
      vanish(w, t);
      continue;
    }
    rule.step?.(w, t);
    if (rule.solid && !t.dead) fence(w, t);
    if (!t.dead && t.t >= t.life) {
      t.dead = true;
      w.emit('fade', t.x, t.y - t.h / 2, { tag: t.kind, id: t.id });
      rule.ended?.(w, t);
    }
  }
  w.things = w.things.filter((t) => !t.dead);
}

/** Keeps foes from walking through. A dash still gets past. */
function fence(w: World, t: Thing): void {
  const wall = boxOf(t);
  for (const e of w.foes(t.team)) {
    if (!overlaps(wall, boxOf(e)) || (e.type === 'fighter' && e.state === 'dash')) continue;
    const side = Math.sign(e.x - t.x) || 1;
    const x = t.x + side * ((t.w + e.w) / 2);
    if (w.map.solidAt(x + (side * e.w) / 2, e.y - 4)) continue;
    e.x = x;
    if (Math.sign(e.vx) === -side) e.vx = 0;
    e.wall = -side;
  }
}

/** Lets a blow land on the things in its way. A foe's blow hurts them, their owner's sets them off. */
export function strikeThings(
  w: World,
  box: Box,
  team: number,
  hit: Hit,
  struck: Set<number>,
  touches: (target: Box) => boolean = () => true,
): void {
  if (!counts(hit) && hit.source !== 'zone') return;
  for (const t of [...w.things]) {
    if (t.dead || struck.has(t.id)) continue;
    const rule = THINGS[t.kind];
    const own = t.team === team;
    if (own ? !rule.tapped || !isBlow(hit) : t.maxHp <= 0) continue;
    if (!overlaps(box, boxOf(t)) || !touches(boxOf(t))) continue;
    struck.add(t.id);
    if (own) {
      rule.tapped!(w, t, hit);
      continue;
    }
    const a = hit.attacker;
    t.hp -= hit.dmg * (a?.type === 'fighter' ? a.stats.dmg : 1);
    t.flash = 5;
    if (hit.source === 'melee' && a) a.hitstop = Math.max(a.hitstop, 3);
    w.emit('guard', t.x, t.y - t.h / 2, { tag: t.kind, n: hit.dmg });
    rule.struck?.(w, t, a, hit);
    if (t.hp <= 0) shatter(w, t);
  }
}

/** Only a blow of the weapon moves one's own things, or a spell would set off what it lays. */
const isBlow = (hit: Hit): boolean => hit.source === 'melee' || hit.arm === true;

/** Side rays that a pane adds to a shot, and what each of them deals. */
export const SPLIT = { angle: 13, share: 0.4 } as const;

/** Whether something in its way ends a shot. A pane splits those of its owner instead. */
export function stopShot(w: World, s: Shot, box: Box): boolean {
  for (const t of w.things) {
    if (t.dead) continue;
    const rule = THINGS[t.kind];
    if (t.team === s.team) {
      if (rule.splits && !s.split && !s.orbit && overlaps(box, boxOf(t))) splitShot(w, s, t);
      continue;
    }
    if (!rule.stops || !overlaps(box, boxOf(t))) continue;
    t.hp -= s.hit.dmg;
    t.flash = 5;
    w.emit('guard', s.x, s.y, { tag: t.kind, n: s.hit.dmg });
    rule.struck?.(w, t, s.hit.attacker, s.hit);
    if (t.hp <= 0) shatter(w, t);
    return true;
  }
  return false;
}

function splitShot(w: World, s: Shot, t: Thing): void {
  s.split = true;
  w.emit('reflect', s.x, s.y, { id: t.id, tag: 'pane' });
  for (const off of [SPLIT.angle, -SPLIT.angle]) {
    const [c, n] = [Math.cos(off * DEG), Math.sin(off * DEG)];
    const { share } = SPLIT;
    const hit = { ...s.hit, dmg: s.hit.dmg * share, growth: s.hit.growth * share, heavy: false };
    w.shoot(s.kind, s.team, s.x, s.y, s.vx * c - s.vy * n, s.vx * n + s.vy * c, hit, {
      r: s.r * 0.8,
      life: Math.max(20, Math.min(60, s.life - s.age)),
      gravity: s.gravity,
      pierce: s.pierce,
      ghost: s.ghost,
      split: true,
    });
  }
}

/** Tells everything a fighter has out that they have started a swing. */
export function onSwing(w: World, f: Fighter, heavy: boolean): void {
  for (const t of w.things) if (t.owner === f && !t.dead) THINGS[t.kind].swing?.(w, t, heavy);
}
