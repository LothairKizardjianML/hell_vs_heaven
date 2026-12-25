import { ARMS } from './arms';
import type { Bind, Enemy, EnemyKind, Entity, Fighter, Hit } from './entities';
import { SKILL_CASTS, isBared } from './spells';
import { answerBells, mirrored, shielded } from './spells/heaven';
import { PACT } from './spells/hell';
import { dropGear } from './gear';
import { hasRite } from './rites';
import type { World } from './world';
import { DECREE, avenging } from './decrees';
import { HERALD, drink, lastWords, shelteredBy, soak } from './traits';
import { counts } from './entities';
import { B } from '../core/buttons';
import { MOVES, marksAnyway } from '../content/weapons';
import { DEG, clamp } from '../core/math';

/** Scale from weapon damage to arena percent. */
export const ARENA_DAMAGE = 0.6;
const CRIT = 1.6;
/** What some relics are worth to a blow. */
const EDGE = {
  /** Loaded Die: critical hits on top of what they do anyway. */
  die: 1.25,
  /** Bone Plate: what a shield still loses. */
  plate: 0.6,
  /** Smoke Vial: the first blow after a dash. */
  smoke: 1.4,
} as const;
/** Hell: burning hits pile up cinders, and a heavy weapon hit sets them all off. */
export const CINDERS = 3;
const RUPTURE = { base: 6, each: 4, r: 32 } as const;
/**
 * Heaven: the third mark brings down a verdict, which veils whoever placed it. It falls harder in a
 * hunt, where foes seldom live long enough to be marked three times.
 */
export const MARKS = 3;
const VERDICT = { dmg: 5, dmgRun: 22, more: 3, ward: 3, wardRun: 8, wardTime: 5 * 60 } as const;
/**
 * Frames before the same foe can be marked again, and how long marks last. A duel asks for more
 * time, or spells that strike over and over would bring down a verdict all by themselves.
 */
const MARK_GAP = 18;
const MARK_GAP_DUEL = 44;
const MARK_TIME = 6 * 60;
/** How far the marks of the slain fly to find another foe. */
export const MARK_FLIGHT = 180;
/** Martyr's Horn: how long a hit is remembered, and what the answer deals. */
const GRUDGE_TIME = 4 * 60;
const GRUDGE_DAMAGE = 1.5;
/** Most health one hit can steal in phase 1, or big late damage would heal everything. */
const LEECH_CAP = 0.01;
/** Health that Hell takes from each foe it slays in the hunt. */
const KILL_HEAL = 5;
/** Overall strength of the damage-to-launch link. Raise it for shorter matches. */
const GROWTH = 1.2;

/** The block bubble. Strength is in arena percent; times are in frames. */
export const SHIELD = {
  max: 36,
  /** Lost each frame while held, and regained each frame while not. */
  drain: 0.1,
  regen: 0.07,
  heavy: 1.3,
  /** A hit this soon after raising it is a perfect block. */
  perfect: 4,
  /** What a broken shield comes back with, and how long the break stuns. */
  afterBreak: 14,
  dizzy: 150,
  dizzyRun: 80,
} as const;

/** What came of a hit. Anything but a miss is truthy. */
export const enum Contact {
  Miss = 0,
  Block = 1,
  Hit = 2,
}

export const isPerfect = (f: Fighter): boolean => f.state === 'shield' && f.t <= SHIELD.perfect;

export function breakShield(w: World, f: Fighter): void {
  f.shield = SHIELD.afterBreak;
  f.state = 'dizzy';
  f.t = 0;
  f.stun = w.mode === 'run' ? SHIELD.dizzyRun : SHIELD.dizzy;
  f.stunHits = 0;
  f.vx = 0;
  f.vy = -5;
  f.grounded = false;
  f.invuln = Math.max(f.invuln, 14);
  w.emit('shatter', f.x, f.y - f.h / 2, { id: f.id, tag: f.faction });
}

/** Takes a hit on the shield. `dmg` is what it would have dealt, before armour. */
function block(w: World, t: Fighter, hit: Hit, dmg: number, x: number, y: number): void {
  const a = hit.attacker;
  const close = isClose(hit);
  if (isPerfect(t) && !hit.soft) {
    w.emit('parry', x, y, { id: t.id, tag: t.faction });
    if (!a || !close) return;
    if (a.type === 'fighter') {
      a.state = 'lag';
      a.t = 0;
      a.lag = 32;
    } else if (a.kind === 'boss') a.poise += a.maxHp * 0.06;
    else {
      a.state = 'stun';
      a.t = 0;
      a.stun = 55;
    }
    return;
  }
  const cost =
    dmg *
    ARENA_DAMAGE *
    (hit.heavy ? SHIELD.heavy : 1) *
    (t.stats.relics.includes('plate') ? EDGE.plate : 1) *
    (w.decree === 'ruin' ? DECREE.ruin : 1);
  t.shield -= cost;
  if (t.shield <= 0) {
    breakShield(w, t);
    return;
  }
  w.emit('guard', x, y, { id: t.id, n: cost, tag: t.faction });
  if (hit.soft) return;
  t.stun = 4 + Math.floor(cost * 0.7);
  t.vx = hit.dir * (1 + cost * 0.16);
  // Foes in phase 1 crowd in, so one block covers a moment and not one frame.
  if (w.mode === 'run') t.invuln = Math.max(t.invuln, 18);
  const stop = Math.round(clamp(3 + cost * 0.3, 3, 8));
  t.hitstop = stop;
  if (a && hit.source === 'melee') {
    a.hitstop = stop;
    a.vx -= hit.dir * 1.2;
  }
}

/** Whether whoever dealt a blow stands right there. */
export const isClose = (hit: Hit): boolean => hit.source === 'melee' || hit.source === 'body';

/** How long someone cannot be held again after being held, and how well big foes resist. */
const GRIP = { loose: { run: 50, arena: 190 }, arena: 0.8, boss: 0.35, big: 0.7 } as const;

/** Holds someone in place. Returns false if they cannot be held right now. */
export function bindTo(w: World, t: Entity, bind: Bind): boolean {
  if (t.loose > 0 || t.invuln > 0) return false;
  if (
    t.type === 'enemy' ? t.dead || t.state === 'spawn' || t.state === 'under' : t.state === 'dead'
  )
    return false;
  const k =
    t.type === 'fighter'
      ? w.mode === 'arena'
        ? GRIP.arena
        : 0.6
      : t.kind === 'boss'
        ? GRIP.boss
        : t.kind === 'brute' || t.kind === 'invader' || t.elite
          ? GRIP.big
          : 1;
  const frames = Math.round(bind.t * k);
  t.bind = { ...bind, t: frames };
  t.loose = frames + GRIP.loose[w.mode];
  t.state = 'stun';
  t.t = 0;
  t.stun = frames;
  t.vx = 0;
  t.vy = 0;
  if (t.type === 'fighter') {
    t.skill = null;
    t.fastFall = false;
    t.tow = null;
    t.stunHits = 0;
  } else {
    t.struck.clear();
    t.hurler = null;
  }
  w.emit('snap', t.x, t.y - t.h / 2, { tag: bind.kind, id: t.id, n: frames });
  return true;
}

/** A light blow glances off an invader, who answers at once. */
function parryBy(w: World, t: Enemy, hit: Hit, x: number, y: number): void {
  w.emit('guard', x, y, { id: t.id, n: 4, tag: t.faction });
  t.vx = hit.dir * 1.4;
  t.hitstop = 5;
  const a = hit.attacker;
  if (a?.type !== 'fighter' || hit.source !== 'melee') return;
  a.hitstop = 5;
  a.vx -= hit.dir * 1.6;
  if (t.t < 8) return;
  t.pattern = t.kind === 'boss' ? 'answer' : 'combo';
  t.state = 'windup';
  t.t = 0;
  t.struck.clear();
  w.emit('warn', t.x, t.y - t.h - 6, { id: t.id, tag: t.kind });
}

export function heal(w: World, f: Fighter, amount: number): void {
  if (f.state === 'dead' || amount <= 0) return;
  if (w.mode === 'run') {
    if (f.hp >= f.stats.maxHp) return;
    f.hp = Math.min(f.stats.maxHp, f.hp + amount);
  } else {
    if (f.percent <= 0) return;
    f.percent = Math.max(0, f.percent - amount * 0.35);
  }
  if (amount >= 1) w.emit('heal', f.x, f.y - f.h, { n: amount, id: f.id });
}

/** Launch speed in the arena: grows with the damage already taken. */
export const launchSpeed = (
  hit: Pick<Hit, 'base' | 'growth'>,
  percent: number,
  kb: number,
  weight: number,
): number => ((hit.base + hit.growth * GROWTH * percent) * kb) / weight;

/** Extra frames a hooked foe stays helpless. */
const HOOK_STUN = 12;

/** Frames of helplessness for a launch speed. */
export const stunFrames = (launch: number): number => Math.floor(7 + launch * 2.7);

/** Deals a hit and reports whether it landed, was blocked, or touched nothing. */
export function applyHit(w: World, t: Entity, hit: Hit, x: number, y: number): Contact {
  if (t.invuln > 0 && hit.source !== 'burn') return Contact.Miss;
  if (t.type === 'enemy' ? t.dead || t.state === 'spawn' : t.state === 'dead') return Contact.Miss;

  const a = hit.attacker;
  if (hit.out && a) hit = { ...hit, dir: Math.sign(t.x - a.x) || hit.dir };
  const attacker = a?.type === 'fighter' ? a : null;
  const direct = hit.source !== 'burn' && hit.source !== 'proc';
  let dmg = hit.dmg;
  let crit = false;
  let kb = 1;
  /** What the arena leaves of all damage. */
  let scale = 1;
  /** A guard was broken. */
  let opened = false;
  if (attacker) {
    dmg *= attacker.stats.dmg * (byArm(hit) ? 1 : attacker.stats.spells);
    kb = attacker.stats.kb;
    if (attacker.grudge > 0 && hit.heavy && byArm(hit)) {
      dmg *= GRUDGE_DAMAGE;
      attacker.grudge = 0;
    }
    if (attacker.smoke > 0 && byArm(hit)) dmg *= EDGE.smoke;
    if (direct && avenging(w, attacker)) {
      dmg *= DECREE.vengeance.dmg;
      kb *= DECREE.vengeance.kb;
    }
    if (hit.source === 'melee') {
      dmg *= ARMS[attacker.moveCls].power?.(w, attacker, t) ?? 1;
      if (attacker.running) dmg *= 1 + attacker.stats.rush;
    }
    if (direct && w.rng.chance(attacker.stats.crit)) {
      crit = true;
      dmg *= CRIT * (attacker.stats.relics.includes('die') ? EDGE.die : 1);
      kb *= 1.08;
    }
  }

  if (t.type === 'fighter') {
    if (hit.source !== 'burn' && counts(hit)) {
      if (t.aegis > 0) {
        if (a && hit.source === 'melee') a.hitstop = 8;
        mirrored(w, t, a, hit);
        return Contact.Block;
      }
      if (isBared(t) && !hit.soft && SKILL_CASTS[t.skill!].bared!(w, t, t.skillRank, a, hit))
        return Contact.Block;
      if (!hit.soft && shielded(w, t)) return Contact.Block;
    }
    // The mirror stops side effects as well, but they catch no light.
    if (t.aegis > 0 && hit.source !== 'burn') return Contact.Block;
    // Hooks drag a foe out from behind a shield.
    if (t.state === 'shield' && hit.source !== 'burn' && !hit.pull) {
      block(w, t, hit, dmg, x, y);
      return Contact.Block;
    }
    dmg *= t.stats.taken;
    if (t.ward > 0) {
      const soaked = Math.min(t.ward, dmg);
      t.ward -= soaked;
      dmg -= soaked;
      if (t.ward <= 0) {
        w.emit('ward', t.x, t.y - t.h / 2, { id: t.id, tag: 'gone' });
        ARMS[t.build.weapon.cls].unveiled?.(w, t);
      }
    }
    if (t.debt > 0) {
      // Nothing is felt under a Blood Debt, but all of it is written down.
      t.owed += w.mode === 'arena' ? dmg * ARENA_DAMAGE : dmg;
      t.flash = 5;
      w.emit('guard', x, y, { id: t.id, n: dmg, tag: 'debt' });
      return Contact.Block;
    }
    if (w.mode === 'arena') {
      scale = ARENA_DAMAGE;
      dmg *= scale;
      t.percent = Math.min(999, t.percent + dmg);
    } else t.hp -= dmg;
    if (attacker) t.lastHitBy = attacker.id;
    if (a?.type === 'enemy' && direct) drink(w, a);
    if (hit.source !== 'burn' && t.stats.relics.includes('horn')) t.grudge = GRUDGE_TIME;
  } else {
    if (t.state === 'guard' && direct && (a ? Math.sign(a.x - t.x) : -hit.dir) !== -t.facing) {
      if (!hit.heavy && !hit.pull) {
        parryBy(w, t, hit, x, y);
        return Contact.Block;
      }
      opened = true;
    }
    if (shelteredBy(w, t)) dmg *= HERALD.taken;
    const plated = t.plate > 0;
    t.hp -= soak(t, hit, dmg);
    if (plated && t.plate <= 0) opened = true;
  }

  if (attacker) attacker.tally.dealt += dmg;
  // Whoever had come to their senses is at the start of a new string.
  if (attacker && byArm(hit) && !attacker.connected && t.state !== 'stun' && !stout(t))
    attacker.route = [];
  t.flash = 5;

  // Whoever is held stays where they are until enough blows have fallen.
  const held = t.bind !== null && !hit.soft && --t.bind.blows > 0;
  const firm =
    t.type === 'fighter' &&
    t.state === 'skill' &&
    !hit.heavy &&
    !hit.pull &&
    hasRite(t, t.casting, 'unmoved');
  if (hit.slows) t.slow = Math.max(t.slow, hit.slows);
  if (!hit.soft && !hit.binds && !held && !firm) {
    t.bind = null;
    if (t.type === 'fighter') launchFighter(w, t, hit, kb);
    else if (t.plate <= 0) staggerEnemy(t, hit, kb, dmg);
    const stop = Math.round(clamp((hit.heavy ? 6 : 3) + dmg * 0.18 + (crit ? 3 : 0), 2, 12));
    t.hitstop = Math.max(t.hitstop, stop);
    if (a && hit.source === 'melee') a.hitstop = stop;
  } else if (held && a && hit.source === 'melee') a.hitstop = 4;
  if (hit.binds) bindTo(w, t, { blows: 1, ...hit.binds });
  if (opened && t.type === 'enemy') {
    t.state = 'stun';
    t.t = 0;
    t.stun = 60;
    t.poise = 0;
    w.emit('shatter', t.x, t.y - t.h / 2, { id: t.id, tag: t.faction });
  }

  w.emit('hit', x, y, {
    n: dmg,
    crit,
    heavy: hit.heavy,
    dir: hit.dir,
    tag: hit.source === 'burn' ? 'burn' : hit.element,
    id: t.id,
  });

  if (attacker) {
    const wet = attacker.wet > 0 && byArm(hit);
    if (wet) attacker.wet = 0;
    const blow = wet ? { ...hit, dooms: true, burns: attacker.faction === 'hell' } : hit;
    onHitEffects(w, attacker, t, blow, dmg, direct);
  }
  if (t.type === 'fighter' && a && direct && t.stats.relics.includes('thorns'))
    applyHit(
      w,
      a,
      { ...hit, dmg: (dmg * THORNS) / scale, attacker: null, source: 'proc', soft: true },
      a.x,
      a.y - a.h / 2,
    );

  if (t.type === 'enemy' && t.hp <= 0) killEnemy(w, t, attacker);
  return Contact.Hit;
}

/** Different blows in a row that open the way for a weapon's last one. */
export const RIPE_ROUTE = 3;
/** Frames a string waits for its next blow. */
const ROUTE_TIME = 40;

export const isRipe = (f: Fighter): boolean => f.routeT > 0 && f.route.length >= RIPE_ROUTE;

/** Notes that a blow landed, so that it can go over into another. */
export function landBlow(w: World, f: Fighter): void {
  if (f.connected) return;
  f.connected = true;
  f.routeT = ROUTE_TIME;
  if (f.move === 'finish') f.route = [];
  else if (!f.route.includes(f.move)) {
    f.route.push(f.move);
    if (f.route.length === RIPE_ROUTE) w.emit('ripe', f.x, f.y - f.h / 2, { id: f.id });
  }
}

/** Share of a blow that the Crown of Thorns hands back. */
const THORNS = 1 / 3;

const byArm = (hit: Hit): boolean => hit.source === 'melee' || hit.arm === true;

const isSideEffect = (hit: Hit): boolean =>
  hit.source === 'proc' || hit.source === 'shot' || hit.source === 'zone';

/** A launch this hard pays off a Blood Debt. */
const PAID_LAUNCH = 5.5;

function launchFighter(w: World, t: Fighter, hit: Hit, kb: number): void {
  const percent = w.mode === 'arena' ? t.percent : 0;
  let speed = launchSpeed(hit, percent, kb, t.stats.weight);
  let angle = hit.angle;
  let dir = hit.dir;
  if (hit.pull && hit.attacker) {
    dir = Math.sign(hit.attacker.x - t.x) || 1;
    speed = clamp(Math.abs(hit.attacker.x - t.x) / 15, 3, 9);
    angle = 24;
  }
  // Explosions and stray shots add damage, but never cut a stronger launch short.
  if (!hit.pull && isSideEffect(hit) && t.state === 'stun' && Math.hypot(t.vx, t.vy) > speed)
    return;
  // The victim can bend the launch a little by holding a direction.
  const ix = (t.input & B.Right ? 1 : 0) - (t.input & B.Left ? 1 : 0);
  const iy = (t.input & B.Up ? 1 : 0) - (t.input & B.Down ? 1 : 0);
  if (!hit.pull) angle += clamp(iy * 9 - ix * dir * 9, -12, 12);

  t.vx = Math.cos(angle * DEG) * speed * dir;
  t.vy = -Math.sin(angle * DEG) * speed;
  // A spike on a grounded target bounces it.
  if (t.vy > 0 && t.grounded) t.vy *= -0.75;
  t.facing = -dir || t.facing;
  t.stunHits = t.state === 'stun' ? t.stunHits + 1 : 0;
  // Long combos give less and less stun, so nothing goes on forever.
  t.stun = Math.max(5, Math.floor(stunFrames(speed) * Math.pow(0.9, t.stunHits)));
  // Dragging a foe in is only worth it if there is time to hit them on arrival.
  if (hit.pull) t.stun += HOOK_STUN;
  t.stun += hit.holds ?? 0;
  if (w.mode === 'run') {
    t.stun = Math.min(t.stun, 16);
    t.invuln = 48;
  }
  if (hit.attacker?.type === 'fighter' && speed > PAID_LAUNCH) hit.attacker.paid = true;
  t.tow = null;
  t.state = 'stun';
  t.t = 0;
  t.skill = null;
  t.fastFall = false;
  t.grounded = false;
}

/**
 * Foes thrown at this speed knock others over, for as long as they keep up the least of it. Damage
 * follows speed, and grows once more with launch power, so that counts in a hunt as well.
 */
export const HURL = {
  start: 3,
  min: 2.2,
  dmg: 3.6,
  /** Heavy hits throw farther. */
  heavy: 1.7,
  /** What the thrown one keeps of its speed after a clash, and what it hands on. */
  keep: 0.45,
  pass: 0.75,
  /** Speed that breaks a foe against a wall, and how long that dazes it. */
  wall: 2.6,
  daze: 14,
} as const;

/** Foes that take many blows before they stagger. Blows on them count on, stunned or not. */
const stout = (t: Entity): boolean =>
  t.type === 'enemy' &&
  (t.kind === 'boss' || t.kind === 'invader' || t.kind === 'brute' || t.elite);

function staggerEnemy(t: Enemy, hit: Hit, kb: number, dmg: number): void {
  t.poise += dmg * (hit.heavy ? 1.6 : 1);
  const limit =
    t.kind === 'boss' || t.kind === 'invader'
      ? t.maxHp * 0.22
      : t.kind === 'brute' || t.elite
        ? t.maxHp * 0.35
        : 0;
  if (t.poise < limit) return;
  t.poise = 0;
  const speed = (hit.base * kb * (hit.heavy ? HURL.heavy : 1)) / t.mass;
  let dir = hit.dir;
  if (hit.pull && hit.attacker) {
    dir = Math.sign(hit.attacker.x - t.x) || 1;
    t.vx = (dir * clamp(Math.abs(hit.attacker.x - t.x) / 13, 3, 10)) / t.mass;
    t.vy = -2.5;
  } else {
    t.vx = Math.cos(hit.angle * DEG) * speed * dir;
    t.vy = -Math.sin(hit.angle * DEG) * speed;
    if (t.vy > 0 && t.grounded) t.vy *= -0.75;
  }
  t.state = 'stun';
  t.t = 0;
  t.stun = t.kind === 'boss' ? 34 : Math.floor(12 + speed * 3);
  // Its own attack is over, so the list of those it struck can serve the throw.
  t.struck.clear();
  t.hurler =
    Math.hypot(t.vx, t.vy) >= HURL.start && hit.attacker?.type === 'fighter' ? hit.attacker : null;
}

function onHitEffects(
  w: World,
  a: Fighter,
  t: Entity,
  hit: Hit,
  dmg: number,
  direct: boolean,
): void {
  if (!direct) return;
  a.tally.hits++;
  a.hitCount++;
  const { relics } = a.stats;
  if (byArm(hit)) a.smoke = 0;
  // At its last rank Blood Pact lasts as long as the blows keep landing, up to a point.
  if (a.pact > 0 && a.pactRank >= 3 && byArm(hit))
    a.pact = Math.max(a.pact, Math.min(a.pact + PACT.gain, PACT.most));
  if (byArm(hit)) answerBells(w, a);
  const { leech } = a.stats;
  if (leech > 0) {
    const most = w.mode === 'run' ? a.stats.maxHp * LEECH_CAP : Infinity;
    heal(w, a, Math.min(dmg * leech, most));
  }
  if (hit.drinks) heal(w, a, hit.drinks);
  if (a.faction === 'hell') sear(w, a, t, hit);
  else if (a.stats.burn > 0 || hit.dooms || hit.source !== 'melee') addMark(w, a, t, hit.dooms);
  if (hit.source === 'melee') ARMS[a.moveCls].land?.(w, a, t, hit);
  if (hit.arm && a.state === 'attack' && MOVES[a.moveCls][a.move].arrows.length) landBlow(w, a);

  const element = a.faction === 'hell' ? 'fire' : 'holy';
  const proc = (d: number, base: number): Hit => ({
    dmg: d,
    angle: 65,
    base,
    growth: 0.02,
    dir: hit.dir,
    heavy: false,
    source: 'proc',
    element,
    attacker: a,
  });
  if (hit.heavy && byArm(hit)) {
    if (relics.includes('ember')) w.blast(t.x, t.y - t.h / 2, 30, a.team, proc(14, 2.8));
    if (relics.includes('hourglass')) a.cd = a.cd.map((n) => Math.max(0, n - 150));
  }
  if (relics.includes('fang') && a.hitCount % 8 === 0) heal(w, a, 9);
  if (relics.includes('bell') && a.hitCount % 7 === 0)
    w.zone('bolt', a.team, t.x, t.y, 26, 150, proc(9, 2.2), { delay: 8, life: 7 });
}

/** Hell's fire: burning hits deepen the burn, and a heavy blow makes all of it erupt. */
function sear(w: World, a: Fighter, t: Entity, hit: Hit): void {
  if (t.burn && hit.heavy && hit.source === 'melee') {
    const { stacks } = t.burn;
    t.burn = null;
    w.emit('rupture', t.x, t.y - t.h / 2, { n: stacks, id: t.id });
    w.blast(t.x, t.y - t.h / 2, RUPTURE.r, a.team, {
      dmg: RUPTURE.base + RUPTURE.each * stacks,
      angle: 65,
      base: 2.6,
      growth: 0.02,
      dir: hit.dir,
      heavy: false,
      source: 'proc',
      element: 'fire',
      attacker: a,
    });
    return;
  }
  const lit = hit.source === 'melee' && ARMS[a.moveCls].burns?.(a, hit);
  if (a.stats.burn <= 0 && !hit.burns && !lit) return;
  const stacks = hit.dooms ? CINDERS : Math.min(CINDERS, (t.burn?.stacks ?? 0) + 1);
  t.burn = {
    stacks,
    ticks: 5,
    // Every hit relights it, so in the arena it has to stay a small extra.
    dmg: 1.3 * (0.6 + 0.2 * stacks) * Math.max(1, a.stats.burn) * (w.mode === 'arena' ? 0.5 : 1),
    t: 0,
    from: a,
  };
}

/** Heaven's light: marks gather on a foe, and the last one is the verdict. */
export function addMark(w: World, a: Fighter, t: Entity, all = false): void {
  if (!all && t.marks && t.marks.t < (w.mode === 'run' ? MARK_GAP : MARK_GAP_DUEL)) return;
  const n = all ? MARKS : (t.marks?.n ?? 0) + 1;
  if (n < MARKS) {
    t.marks = { n, t: 0 };
    w.emit('mark', t.x, t.y - t.h / 2, { n, id: t.id });
    return;
  }
  t.marks = null;
  w.zone(
    'verdict',
    a.team,
    t.x,
    t.y,
    30,
    150,
    {
      dmg:
        (w.mode === 'run' ? VERDICT.dmgRun : VERDICT.dmg) +
        // The first rank is what lets a weapon mark. The bow does so anyway, and gains by it here.
        VERDICT.more * Math.max(0, a.stats.burn - (marksAnyway(a.build.weapon.cls) ? 0 : 1)),
      angle: 75,
      base: 2.4,
      growth: 0.02,
      dir: a.facing,
      heavy: false,
      source: 'proc',
      element: 'holy',
      attacker: a,
    },
    { delay: 9, life: 6 },
  );
  addVeil(w, a);
}

/** Marks are not lost with whoever bore them: they fly on to the next foe, and add up there. */
function passMarks(w: World, e: Enemy, by: Fighter): void {
  if (!e.marks) return;
  const next = w.nearestFoe(by.team, e.x, e.y - e.h / 2, MARK_FLIGHT);
  if (!next) return;
  w.emit('pass', e.x, e.y - e.h / 2, { n: e.marks.n, id: next.id });
  const n = e.marks.n + (next.marks?.n ?? 0);
  e.marks = null;
  if (n >= MARKS) addMark(w, by, next, true);
  else next.marks = { n, t: 0 };
}

/** Veils a fighter in light, unless a stronger veil is still up. */
export function addVeil(w: World, f: Fighter, share = 1): void {
  const ward = (w.mode === 'run' ? VERDICT.wardRun : VERDICT.ward) * share;
  if (f.ward <= 0) w.emit('ward', f.x, f.y - f.h / 2, { id: f.id });
  f.ward = Math.max(f.ward, ward);
  f.wardT = VERDICT.wardTime;
}

/** Experience for each kind of foe. */
const XP: Record<EnemyKind, number> = {
  grunt: 8,
  hopper: 7,
  flyer: 8,
  caster: 10,
  charger: 11,
  brute: 18,
  digger: 12,
  mourner: 12,
  invader: 45,
  boss: 90,
};

function killEnemy(w: World, e: Enemy, by: Fighter | null): void {
  e.dead = true;
  lastWords(w, e);
  if (!e.raised && !e.small && e.thief === 0 && e.kind !== 'boss' && e.kind !== 'invader') {
    const { kind, x, y, maxHp, dmg } = e;
    w.fallen.push({ kind, x, y, maxHp, dmg, at: w.frame });
  }
  w.emit(e.kind === 'boss' ? 'bosskill' : 'kill', e.x, e.y - e.h / 2, {
    tag: e.faction,
    n: e.w,
    id: e.id,
  });
  if (by) {
    by.paid = true;
    by.tally.kills++;
    if (by.faction === 'hell') heal(w, by, KILL_HEAL);
    else passMarks(w, e, by);
  }
  for (const item of e.carries) dropGear(w, item, e.x, e.y - e.h / 2);
  if (e.raised) return;
  const xp = XP[e.kind] * (e.elite ? 2 : e.small ? 0.5 : 1);
  const orbs = clamp(Math.round(xp / 4), 2, 14);
  for (let i = 0; i < orbs; i++) w.drop('xp', e.x, e.y - e.h / 2, xp / orbs);
  const coins = (e.kind === 'boss' ? 10 : e.elite ? 5 : w.rng.int(1, 2)) * e.loot;
  for (let i = 0; i < coins; i++) w.drop('coin', e.x, e.y - e.h / 2, 5);
  if (w.rng.chance(e.kind === 'boss' || e.kind === 'invader' ? 1 : e.elite ? 0.4 : 0.09))
    w.drop('heart', e.x, e.y - e.h / 2, 18);
}

/** Runs what clings to an entity: fire, marks and veil. */
export function stepStatus(w: World, t: Entity): void {
  if (t.marks && ++t.marks.t > MARK_TIME) t.marks = null;
  if (t.loose > 0) t.loose--;
  if (t.type === 'fighter' && t.wardT > 0 && --t.wardT === 0) t.ward = 0;
  const b = t.burn;
  if (!b) return;
  if (++b.t % 20 !== 0) return;
  if (--b.ticks <= 0) t.burn = null;
  applyHit(
    w,
    t,
    {
      dmg: b.dmg,
      angle: 0,
      base: 0,
      growth: 0,
      dir: 0,
      heavy: false,
      source: 'burn',
      element: b.from?.faction === 'heaven' ? 'holy' : 'fire',
      attacker: b.from,
      soft: true,
    },
    t.x,
    t.y - t.h / 2,
  );
}
