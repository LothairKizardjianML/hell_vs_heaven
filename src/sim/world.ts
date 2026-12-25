import { boxOf, makeBody, moveBody } from './body';
import { Contact, SHIELD, applyHit, heal, isPerfect } from './combat';
import { stepGear } from './gear';
import { stepEnemy } from './enemies';
import type {
  Enemy,
  Entity,
  Fallen,
  Fighter,
  GameEvent,
  GameEventType,
  Gear,
  Hit,
  Pickup,
  PickupKind,
  Shot,
  ShotKind,
  Thing,
  Zone,
  ZoneKind,
} from './entities';
import { stepFighter } from './fighter';
import { bellBox, stepBell, strikeBell, type Bell } from './bell';
import { findPlanks, stepPlanks, type Plank } from './planks';
import { stepScales, type Scales } from './scales';
import { soulBox, stepSoul, strikeSoul, type Soul } from './soul';
import { stepThings, stopShot, strikeThings } from './things';
import { T, TILE, type TileMap } from './tilemap';
import { overlaps, type Box } from '../core/math';
import type { Decree } from '../content/decrees';
import type { Rng } from '../core/rng';

export type Mode = 'run' | 'arena';

export interface Ledge {
  x: number;
  y: number;
  /** Direction from the ledge toward the stage. */
  dir: number;
}

/** Radians per frame. */
const ORBIT_SPEED = 0.11;

/** How far above holy ground shots still hang in its light. */
const STILL_ABOVE = 40;

/** Frames that a patient shot can wait for a foe. */
const PATIENCE = 420;

/** Shield strength that each pulse of holy ground gives back. */
const MEND = 4;

export class World {
  frame = 0;
  events: GameEvent[] = [];
  fighters: Fighter[] = [];
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  zones: Zone[] = [];
  pickups: Pickup[] = [];
  /** What spells have set down or let loose. */
  things: Thing[] = [];
  /** Weapons and relics lying on the ground. */
  gear: Gear[] = [];
  /** Foes that fell lately, oldest first. */
  fallen: Fallen[] = [];
  ledges: Ledge[] = [];
  readonly planks: Plank[];
  /** Drifts through the arena now and then. */
  soul: Soul | null = null;
  /** What makes some stages special. */
  scales: Scales | null = null;
  bell: Bell | null = null;
  /** The rule of this duel, if there is one. */
  decree: Decree | null = null;
  /** What is to happen a few frames from now. */
  private later: { at: number; run: () => void }[] = [];
  /** Set once a room is cleared: every pickup flies to the player. */
  vacuum = false;
  private nextId = 1;

  constructor(
    readonly mode: Mode,
    readonly map: TileMap,
    readonly rng: Rng,
  ) {
    if (mode === 'arena') this.ledges = findLedges(map);
    this.planks = findPlanks(map);
  }

  id(): number {
    return this.nextId++;
  }

  emit(type: GameEventType, x: number, y: number, extra: Partial<GameEvent> = {}): void {
    this.events.push({
      type,
      x,
      y,
      n: 0,
      dir: 0,
      tag: '',
      id: 0,
      heavy: false,
      crit: false,
      ...extra,
    });
  }

  /** Takes the events gathered since the last call. */
  drain(): GameEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  *foes(team: number): Generator<Entity> {
    for (const e of this.enemies) if (e.team !== team && !e.dead && e.state !== 'under') yield e;
    for (const f of this.fighters) if (f.team !== team && f.state !== 'dead') yield f;
  }

  /** Runs something `frames` from now. */
  after(frames: number, run: () => void): void {
    this.later.push({ at: this.frame + frames, run });
  }

  /** Closest living foe of `team` to a point, within `range`. */
  nearestFoe(team: number, x: number, y: number, range: number, facing = 0): Entity | null {
    let best: Entity | null = null;
    let bestD = range;
    for (const e of this.foes(team)) {
      // Foes behind count as farther away, so aimed skills prefer the front.
      const behind = facing !== 0 && Math.sign(e.x - x) === -facing ? 1.8 : 1;
      const d = Math.hypot(e.x - x, e.y - e.h / 2 - y) * behind;
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  /** Hits every foe inside a box, once per `struck` set. Returns the best contact made. */
  strike(
    box: Box,
    team: number,
    hit: Hit,
    struck: Set<number>,
    /** A finer test than the box, for shapes that do not fill it. */
    touches: (target: Box) => boolean = () => true,
  ): Contact {
    if (this.soul && !struck.has(this.soul.id)) {
      const { id } = this.soul;
      if (touches(soulBox(this.soul)) && strikeSoul(this, box, hit)) struck.add(id);
    }
    if (this.bell && touches(bellBox(this.bell))) strikeBell(this, box, hit);
    strikeThings(this, box, team, hit, struck, touches);
    let best = Contact.Miss;
    for (const e of [...this.foes(team)]) {
      if (struck.has(e.id) || !overlaps(box, boxOf(e)) || !touches(boxOf(e))) continue;
      const cx = Math.max(box.x, Math.min(e.x, box.x + box.w));
      const cy = Math.max(box.y, Math.min(e.y - e.h / 2, box.y + box.h));
      const c = applyHit(this, e, hit, cx, cy);
      if (c) struck.add(e.id);
      best = Math.max(best, c);
    }
    return best;
  }

  shoot(
    kind: ShotKind,
    team: number,
    x: number,
    y: number,
    vx: number,
    vy: number,
    hit: Hit,
    extra: Partial<Shot> = {},
  ): Shot {
    const shot: Shot = {
      id: this.id(),
      kind,
      x,
      y,
      vx,
      vy,
      r: 6,
      team,
      hit,
      life: 120,
      age: 0,
      gravity: 0,
      pierce: false,
      ghost: false,
      blast: 0,
      returns: false,
      orbit: null,
      again: 0,
      wait: 0,
      patient: false,
      split: false,
      end: null,
      struck: new Set(),
      dead: false,
      ...extra,
    };
    this.shots.push(shot);
    return shot;
  }

  zone(
    kind: ZoneKind,
    team: number,
    x: number,
    y: number,
    w: number,
    h: number,
    hit: Hit,
    extra: Partial<Zone> = {},
  ): Zone {
    const zone: Zone = {
      id: this.id(),
      kind,
      x,
      y,
      w,
      h,
      delay: 0,
      life: 10,
      age: 0,
      every: 0,
      heal: 0,
      follow: 0,
      escort: false,
      still: false,
      end: null,
      team,
      hit,
      owner: null,
      struck: new Map(),
      ...extra,
    };
    this.zones.push(zone);
    return zone;
  }

  /** An explosion centred on a point. */
  blast(x: number, y: number, r: number, team: number, hit: Hit): void {
    this.zone(hit.element === 'holy' ? 'holyblast' : 'blast', team, x, y + r, r * 2, r * 2, hit, {
      life: 6,
    });
    this.emit('explode', x, y, { n: r, tag: hit.element });
  }

  /** Whether a shot is caught in holy ground of the other side, where it can hardly move. */
  private hangs(s: Shot): boolean {
    return this.zones.some(
      (z) =>
        z.still &&
        z.team !== s.team &&
        Math.abs(s.x - z.x) < z.w / 2 &&
        s.y < z.y + 4 &&
        s.y > z.y - z.h - STILL_ABOVE,
    );
  }

  /** Whether fire of a team is burning inside a box. */
  burnsIn(team: number, box: Box): boolean {
    return (
      this.zones.some(
        (z) =>
          z.team === team &&
          z.age > z.delay &&
          (z.hit.burns || z.kind === 'blast') &&
          overlaps(box, { x: z.x - z.w / 2, y: z.y - z.h, w: z.w, h: z.h }),
      ) ||
      this.shots.some(
        (s) =>
          s.team === team &&
          s.hit.burns &&
          s.kind !== 'pot' &&
          overlaps(box, { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 }),
      )
    );
  }

  drop(kind: PickupKind, x: number, y: number, value: number): void {
    const body = makeBody(x, y, 8, 8);
    body.vx = this.rng.range(-2, 2);
    body.vy = this.rng.range(-4.5, -2.5);
    this.pickups.push({ kind, body, value, age: 0, dead: false });
  }

  step(inputs: readonly number[]): void {
    this.frame++;
    this.fighters.forEach((f, i) => stepFighter(this, f, inputs[i] ?? 0));
    for (const e of this.enemies) stepEnemy(this, e);
    this.enemies = this.enemies.filter((e) => !e.dead);
    const due = this.later.filter((l) => l.at <= this.frame);
    this.later = this.later.filter((l) => l.at > this.frame);
    for (const l of due) l.run();
    stepSoul(this);
    stepPlanks(this);
    stepScales(this);
    stepBell(this);
    stepThings(this);
    this.stepShots();
    this.stepZones();
    this.stepPickups();
    stepGear(this);
  }

  private stepShots(): void {
    for (const s of this.shots) {
      if (s.wait > 0) {
        this.hover(s);
        continue;
      }
      s.age++;
      s.vy += s.gravity;
      const owner = s.hit.attacker;
      if (s.again > 0 && s.age % s.again === 0) s.struck.clear();
      if (s.orbit && owner) circle(s, s.orbit, owner);
      if (s.returns && owner) {
        // Curves back to whoever threw it, and may cut again on the way.
        const half = s.life / 2;
        if (s.age === Math.floor(half)) s.struck.clear();
        if (s.age > half * 0.55) {
          const dx = owner.x - s.x;
          const dy = owner.y - owner.h / 2 - s.y;
          const d = Math.hypot(dx, dy) || 1;
          const pace = Math.min(8, 1 + (s.age - half * 0.55) * 0.2);
          s.vx += (dx / d) * 0.45;
          s.vy += (dy / d) * 0.45;
          const v = Math.hypot(s.vx, s.vy) || 1;
          if (v > pace) {
            s.vx *= pace / v;
            s.vy *= pace / v;
          }
          if (s.age > half && d < 14) s.dead = true;
        }
      }
      const k = this.hangs(s) ? 0.1 : 1;
      s.x += s.vx * k;
      s.y += s.vy * k;

      if (s.kind === 'shock') {
        // Shockwaves hug the floor and stop at walls and edges.
        const floor = this.map.floorBelow(s.x, s.y - 8, 2);
        if (floor === null || this.map.solidAt(s.x, s.y - 6)) s.dead = true;
      } else if (s.bounces) rebound(this.map, s);
      else if (!s.ghost && this.map.solidAt(s.x, s.y)) {
        s.x -= s.vx;
        s.y -= s.vy;
        s.dead = true;
      }

      if (!s.dead) {
        s.hit.dir = Math.sign(s.vx) || 1;
        const box = { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 };
        if (stopShot(this, s, box)) s.dead = true;
        else if (!this.reflect(s, box) && this.strike(box, s.team, s.hit, s.struck) && !s.pierce)
          s.dead = true;
      }
      if (s.age >= s.life) s.dead = true;
      if (s.dead) {
        if (s.blast > 0)
          this.blast(s.x, s.y, s.blast, s.team, { ...s.hit, source: 'zone', dmg: s.hit.dmg * 0.4 });
        else this.emit('hit', s.x, s.y, { tag: 'fizzle' });
        s.end?.(s);
      }
    }
    this.shots = this.shots.filter((s) => !s.dead);
  }

  /** Keeps a shot at its owner's side, then lets it fly at the nearest foe. */
  private hover(s: Shot): void {
    const owner = s.hit.attacker;
    if (!owner || (owner.type === 'fighter' && owner.state === 'dead')) {
      s.dead = true;
      return;
    }
    s.x += owner.vx;
    s.y += owner.vy;
    if (--s.wait > 0) return;
    const speed = Math.hypot(s.vx, s.vy);
    const foe = this.nearestFoe(s.team, s.x, s.y, 250, owner.facing);
    // A patient one stays at its owner's side until there is somebody to fly at.
    if (!foe && s.patient && s.age++ < PATIENCE) {
      s.wait = 1;
      return;
    }
    s.age = 0;
    if (foe) {
      const dx = foe.x - s.x;
      const dy = foe.y - foe.h / 2 - s.y;
      const d = Math.hypot(dx, dy) || 1;
      s.vx = (dx / d) * speed;
      s.vy = (dy / d) * speed;
    } else {
      s.vx = owner.facing * speed;
      s.vy = 0;
    }
    this.emit('shoot', s.x, s.y, { tag: 'holy' });
  }

  /** Turns a shot around at an Aegis, a perfect block, or a dash with the Mirror Shard. */
  private reflect(s: Shot, box: Box): boolean {
    for (const f of this.fighters) {
      if (f.team === s.team || f.state === 'dead' || !overlaps(box, boxOf(f))) continue;
      const mirror = f.state === 'dash' && f.stats.relics.includes('mirror');
      const perfect = isPerfect(f) && !s.hit.pull;
      if (f.aegis <= 0 && !mirror && !perfect) continue;
      if (f.aegis > 0) f.caught++;
      this.turn(s, f);
      return true;
    }
    return false;
  }

  /** Sends a shot back where it came from, in the name of `f`. */
  turn(s: Shot, f: Fighter): void {
    s.team = f.team;
    s.hit = { ...s.hit, attacker: f, pull: false };
    s.vx *= -1.2;
    s.vy *= -1.2;
    s.returns = false;
    s.orbit = null;
    s.age = 0;
    s.struck.clear();
    this.emit('reflect', s.x, s.y, { id: f.id });
  }

  private stepZones(): void {
    for (const z of [...this.zones]) {
      z.age++;
      if (z.age <= z.delay) continue;
      if (z.follow > 0) {
        const foe = this.nearestFoe(z.team, z.x, z.y - 14, 220);
        if (foe) z.x += Math.max(-z.follow, Math.min(z.follow, foe.x - z.x));
        z.y = this.map.floorBelow(z.x, z.y - 40, 14) ?? z.y;
      }
      if (
        z.age === z.delay + 1 &&
        z.kind !== 'blast' &&
        z.kind !== 'holyblast' &&
        z.kind !== 'fire'
      )
        this.emit('explode', z.x, z.y - 8, { n: z.w / 2, tag: z.kind });
      if (z.escort && z.owner) {
        z.x = z.owner.x;
        z.y = z.owner.y;
        if (z.owner.state === 'dead') z.life = 0;
      }
      const box = { x: z.x - z.w / 2, y: z.y - z.h, w: z.w, h: z.h };
      if (this.soul && !z.struck.has(this.soul.id)) {
        const { id } = this.soul;
        if (strikeSoul(this, box, z.hit)) z.struck.set(id, Infinity);
      }
      strikeBell(this, box, z.hit);
      if (z.age === z.delay + 1) strikeThings(this, box, z.team, z.hit, new Set());
      for (const e of [...this.foes(z.team)]) {
        const next = z.struck.get(e.id);
        if (next !== undefined && (z.every === 0 || z.age < next)) continue;
        if (!overlaps(box, boxOf(e))) continue;
        const dir = Math.sign(e.x - z.x) || 1;
        if (applyHit(this, e, { ...z.hit, dir }, e.x, e.y - e.h / 2))
          z.struck.set(e.id, z.age + z.every);
      }
      if (
        z.heal > 0 &&
        z.owner &&
        z.owner.state !== 'dead' &&
        z.age % 30 === 0 &&
        overlaps(box, boxOf(z.owner))
      ) {
        heal(this, z.owner, z.heal);
        z.owner.shield = Math.min(SHIELD.max, z.owner.shield + MEND);
      }
    }
    const over = this.zones.filter((z) => z.age >= z.delay + z.life);
    this.zones = this.zones.filter((z) => z.age < z.delay + z.life);
    for (const z of over) z.end?.(z);
  }

  private stepPickups(): void {
    const f = this.fighters[0];
    for (const p of this.pickups) {
      const b = p.body;
      p.age++;
      const dx = f.x - b.x;
      const dy = f.y - 12 - b.y;
      const d = Math.hypot(dx, dy) || 1;
      if (f.state !== 'dead' && p.age > 22 && (d < 64 || this.vacuum)) {
        const pull = this.vacuum ? 7 : 5;
        b.vx += ((dx / d) * pull - b.vx) * 0.25;
        b.vy += ((dy / d) * pull - b.vy) * 0.25;
        b.x += b.vx;
        b.y += b.vy;
        if (d < 14) {
          p.dead = true;
          this.emit('pickup', b.x, b.y, { tag: p.kind, n: p.value });
        }
      } else {
        b.vy = Math.min(b.vy + 0.3, 6);
        if (b.grounded) b.vx *= 0.85;
        moveBody(this.map, b);
      }
    }
    this.pickups = this.pickups.filter((p) => !p.dead);
  }
}

/** Sends a shot along a circle around its owner. */
function circle(s: Shot, o: { angle: number; r: number }, owner: Entity): void {
  o.angle += ORBIT_SPEED;
  s.vx = owner.x + Math.cos(o.angle) * o.r - s.x;
  s.vy = owner.y - owner.h / 2 + Math.sin(o.angle) * o.r * 0.4 - s.y;
  if (owner.type === 'fighter' && owner.state === 'dead') s.dead = true;
}

/** Corners of solid ground that a falling fighter can hang from. */
export function findLedges(map: TileMap): Ledge[] {
  const out: Ledge[] = [];
  // Planks come and go, so the ground beside them has an edge as well.
  const open = (tx: number, ty: number): boolean =>
    map.get(tx, ty) === T.Empty || map.get(tx, ty) === T.Plank;
  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++) {
      if (!map.solid(tx, ty) || map.get(tx, ty - 1) !== T.Empty) continue;
      for (const dir of [1, -1]) {
        const out1 = tx - dir;
        const clear = [-1, 0, 1, 2].every((k) => open(out1, ty + k));
        if (clear) out.push({ x: (dir > 0 ? tx : tx + 1) * TILE, y: ty * TILE, dir });
      }
    }
  return out;
}

/** Turns a shot back at the wall it is about to enter. */
function rebound(map: TileMap, s: Shot): void {
  if (map.solidAt(s.x + Math.sign(s.vx) * s.r, s.y)) {
    s.x -= s.vx;
    s.vx = -s.vx;
  }
  if (map.solidAt(s.x, s.y + Math.sign(s.vy) * s.r)) {
    s.y -= s.vy;
    s.vy = -s.vy;
  }
}
