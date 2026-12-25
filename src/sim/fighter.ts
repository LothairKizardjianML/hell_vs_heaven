import { SOUL } from './soul';
import { swingBox, swingTouches } from './swing';
import { T, TILE } from './tilemap';
import { ARMS } from './arms';
import { boxOf, groundAhead, makeBody, moveBody, onPlatformOnly } from './body';
import { arenaStats, computeStats, type Build } from './build';
import { Contact, SHIELD, applyHit, breakShield, isRipe, landBlow, stepStatus } from './combat';
import { DECREE } from './decrees';
import type { Fighter, FighterState, Hit } from './entities';
import { begin, castable, hasRite, keepSpare, loosed, pay } from './rites';
import { SKILL_CASTS } from './spells';
import { bleed } from './spells/hell';
import { diveBurst, diveStrike } from './spells/dives';
import { settle } from './spells/fused';
import { DIVE, lower } from './spells/heaven';
import { STREAK } from './streak';
import { onSwing } from './things';
import type { Mode, World } from './world';
import { MOVES, type Move, type MoveId } from '../content/weapons';
import { SKILLS } from '../content/skills';
import { B } from '../core/buttons';
import { approach, clamp, overlaps } from '../core/math';

/** Movement constants, in pixels and frames at 60 steps a second. */
export const MOVE = {
  gravity: 0.42,
  maxFall: 6.4,
  fastFall: 9,
  jump: 7.5,
  airJump: 6.9,
  groundAccel: 0.42,
  airAccel: 0.26,
  groundFriction: 0.36,
  airFriction: 0.06,
  coyote: 7,
  buffer: 8,
  wallSlide: 1.5,
  wallJumpX: 3.5,
  wallJumpY: 7,
  dashSpeed: 6.6,
  dashFrames: 11,
  /** Top speed kept when jumping out of a dash. */
  dashJump: 4.6,
  glideSpeed: 1.7,
  glideFrames: 80,
  /** Upward speed of Hell's rising uppercut. */
  rise: 5.1,
  chargeFrames: 40,
  /** What is left of running, jumping and dashing for whoever wades through something thick. */
  mire: { run: 0.5, jump: 0.78, dash: 0.7 },
  /** Speed at which a hook drags its owner to a wall. */
  tow: 9.5,
} as const;

export const FIGHTER_W = 12;
export const FIGHTER_H = 26;

/** The buttons of the spell slots, in order. */
export const SPELL_KEYS = ['skill1', 'skill2', 'skill3'] as const;
export const SPELL_BUTTONS = [B.Skill1, B.Skill2, B.Skill3] as const;

export function newFighter(w: World, slot: number, build: Build, x: number, y: number): Fighter {
  const stats = w.mode === 'arena' ? arenaStats(build) : computeStats(build);
  return {
    ...makeBody(x, y, FIGHTER_W, FIGHTER_H),
    type: 'fighter',
    id: w.id(),
    team: slot,
    slot,
    faction: build.faction,
    facing: slot === 0 ? 1 : -1,
    hitstop: 0,
    invuln: 0,
    flash: 0,
    burn: null,
    marks: null,
    bind: null,
    slow: 0,
    loose: 0,
    build,
    stats,
    hp: stats.maxHp,
    percent: 0,
    stocks: 3,
    state: 'free',
    t: 0,
    input: 0,
    prev: 0,
    buf: { jump: 0, attack: 0, heavy: 0, dash: 0, skill1: 0, skill2: 0, skill3: 0 },
    coyote: 0,
    jumpsLeft: stats.airJumps,
    dashesLeft: stats.airDashes,
    dashCd: 0,
    dashX: 0,
    dashY: 0,
    wallJumps: 0,
    glide: 0,
    rose: false,
    fastFall: false,
    jumpHeld: false,
    downHeld: 0,
    move: 'light1',
    moveCls: build.weapon.cls,
    moveT: 0,
    charge: 0,
    combo: 0,
    comboT: 0,
    route: [],
    routeT: 0,
    connected: false,
    struck: new Set(),
    skill: null,
    skillRank: 1,
    casting: 0,
    channel: 0,
    bearing: 0,
    from: { x, y },
    dive: 0,
    diveOf: 'ascend',
    cd: SPELL_KEYS.map(() => 0),
    cdMax: SPELL_KEYS.map(() => 1),
    again: SPELL_KEYS.map(() => 0),
    tow: null,
    hauled: [],
    stun: 0,
    stunHits: 0,
    lag: 0,
    ledge: -1,
    ledgeCd: 0,
    ledgeGrabs: 0,
    shield: SHIELD.max,
    aegis: 0,
    aegisRank: 1,
    caught: 0,
    streak: 0,
    pact: 0,
    pactRank: 1,
    debt: 0,
    debtRank: 1,
    owed: 0,
    spare: SPELL_KEYS.map(() => false),
    uttered: SPELL_KEYS.map(() => false),
    wet: 0,
    paid: false,
    grudge: 0,
    surge: 0,
    frenzy: 0,
    frenzyT: 0,
    smoke: 0,
    running: false,
    ward: 0,
    wardT: 0,
    hitCount: 0,
    lastHitBy: 0,
    safeX: x,
    safeY: y,
    tally: { dealt: 0, kills: 0, bestCombo: 0, hits: 0 },
  };
}

/** Recomputes stats after the build changes, giving any extra health at once. */
export function refreshStats(f: Fighter, mode: Mode): void {
  const old = f.stats.maxHp;
  f.stats = mode === 'arena' ? arenaStats(f.build) : computeStats(f.build);
  if (f.stats.maxHp > old) f.hp += f.stats.maxHp - old;
  f.hp = Math.min(f.hp, f.stats.maxHp);
}

export function setState(f: Fighter, s: FighterState): void {
  f.state = s;
  f.t = 0;
}

export const currentMove = (f: Fighter): Move => MOVES[f.moveCls][f.move];

const held = (f: Fighter, b: number): boolean => (f.input & b) !== 0;
const axisX = (f: Fighter): number => (held(f, B.Right) ? 1 : 0) - (held(f, B.Left) ? 1 : 0);
const axisY = (f: Fighter): number => (held(f, B.Down) ? 1 : 0) - (held(f, B.Up) ? 1 : 0);

export function stepFighter(w: World, f: Fighter, input: number): void {
  f.prev = f.input;
  f.input = input;
  if (f.state === 'dead') {
    f.t++;
    return;
  }
  const pressed = input & ~f.prev;
  const tick = (key: keyof Fighter['buf'], b: number): void => {
    f.buf[key] = pressed & b ? MOVE.buffer : Math.max(0, f.buf[key] - 1);
  };
  tick('jump', B.Jump);
  tick('attack', B.Attack);
  tick('heavy', B.Heavy);
  tick('dash', B.Dash);
  SPELL_KEYS.forEach((key, i) => tick(key, SPELL_BUTTONS[i]));

  if (f.invuln > 0) f.invuln--;
  if (f.flash > 0) f.flash--;
  if (f.dashCd > 0) f.dashCd--;
  // Whatever breaks the fall ends the dive.
  if (!f.fastFall) f.dive = 0;
  if (f.dive > 0) diveStrike(w, f);
  if (f.ledgeCd > 0) f.ledgeCd--;
  const haste = (f.surge > 0 ? SOUL.haste : 1) + (w.decree === 'haste' ? DECREE.haste : 0);
  if (f.surge > 0) f.surge--;
  if (f.smoke > 0) f.smoke--;
  if (f.slow > 0) f.slow--;
  if (f.frenzyT > 0 && --f.frenzyT === 0) f.frenzy = 0;
  f.cd = f.cd.map((n) => Math.max(0, n - haste));
  SPELL_KEYS.forEach((_, i) => keepSpare(f, i));
  if (f.wet > 0) f.wet--;
  f.again = f.again.map((n) => Math.max(0, n - 1));
  if (f.pact > 0) f.pact--;
  if (f.grudge > 0) f.grudge--;
  if (f.aegis > 0 && --f.aegis === 0) lower(w, f);
  if (f.debt > 0 && --f.debt === 0) settle(w, f);
  stepStatus(w, f);

  if (f.hitstop > 0) {
    f.hitstop--;
    return;
  }
  f.t++;
  if (f.state !== 'shield' && f.state !== 'dizzy')
    f.shield = Math.min(SHIELD.max, f.shield + SHIELD.regen);
  f.downHeld = held(f, B.Down) ? f.downHeld + 1 : 0;
  if (f.comboT > 0 && --f.comboT === 0) f.combo = 0;
  if (f.state !== 'attack' && f.routeT > 0 && --f.routeT === 0) f.route = [];

  switch (f.state) {
    case 'free':
      if (f.tow) stepTow(f, f.tow);
      else stepFree(w, f, pressed);
      break;
    case 'attack':
      stepAttack(w, f);
      break;
    case 'skill':
      stepSkill(w, f);
      break;
    case 'dash':
      stepDash(w, f);
      break;
    case 'shield':
      stepShield(w, f);
      break;
    case 'stun':
      stepStun(w, f, pressed);
      break;
    case 'dizzy':
      stepDizzy(f, pressed);
      break;
    case 'ledge':
      stepLedge(w, f, pressed);
      return;
    case 'lag':
      friction(f, MOVE.groundFriction);
      gravity(f);
      if (f.t >= f.lag) setState(f, 'free');
      break;
  }

  const fell = f.vy;
  const wasGrounded = f.grounded;
  moveBody(w.map, f);
  if (f.grounded) land(w, f, wasGrounded, fell);
  else if (f.coyote > 0) f.coyote--;
  if (w.mode === 'arena') grabLedge(w, f);
}

function land(w: World, f: Fighter, wasGrounded: boolean, fell: number): void {
  f.coyote = MOVE.coyote;
  f.jumpsLeft = f.stats.airJumps;
  f.dashesLeft = f.stats.airDashes;
  f.wallJumps = 0;
  f.glide = 0;
  f.rose = false;
  f.ledgeGrabs = 0;
  if (!onPlatformOnly(w.map, f)) {
    f.safeX = f.x;
    f.safeY = f.y;
  }
  if (wasGrounded) return;
  const hard = f.fastFall;
  f.fastFall = false;
  if (hard && f.dive > 0) {
    diveBurst(w, f);
    f.lag = DIVE.lag[w.mode];
    setState(f, 'lag');
  }
  f.dive = 0;
  if (fell > 2) w.emit('land', f.x, f.y, { n: fell, id: f.id });
  const slamming = f.state === 'attack' && f.move === 'slam' && f.moveT >= currentMove(f).startup;
  if (slamming || (hard && f.stats.relics.includes('boots'))) {
    const boots = f.stats.relics.includes('boots');
    const size = boots && slamming ? 112 : 72;
    w.zone(
      'quake',
      f.team,
      f.x,
      f.y,
      size,
      20,
      meleeHit(f, { dmg: slamming ? 10 : 8, angle: 78, base: 4, growth: 0.03 }, true),
      {
        life: 5,
      },
    );
  }
  if (f.state === 'attack') {
    const light = !currentMove(f).heavy;
    if (slamming || light) {
      f.lag = slamming ? 15 : 4;
      setState(f, 'lag');
    }
  }
}

const meleeHit = (
  f: Fighter,
  h: { dmg: number; angle: number; base: number; growth: number },
  heavy: boolean,
): Hit => ({
  ...h,
  dir: f.facing,
  heavy,
  source: heavy ? 'zone' : 'melee',
  element: f.stats.burn > 0 ? (f.faction === 'hell' ? 'fire' : 'holy') : 'none',
  attacker: f,
});

function gravity(f: Fighter, k = 1): void {
  if (f.fastFall) f.vy = MOVE.fastFall;
  else f.vy = Math.min(f.vy + MOVE.gravity * k, MOVE.maxFall);
}

function friction(f: Fighter, n: number): void {
  f.vx = approach(f.vx, 0, n);
}

/** Run and drift. Speed above the limit bleeds off slowly, so momentum carries. */
function steer(f: Fighter, k = 1): void {
  const dir = axisX(f);
  const mire = f.slow > 0 ? MOVE.mire.run : 1;
  const top = f.stats.speed * mire * (1 + STREAK.speed * f.streak);
  const accel = (f.grounded ? MOVE.groundAccel : MOVE.airAccel) * k;
  if (dir === 0) friction(f, f.grounded ? MOVE.groundFriction : MOVE.airFriction);
  else if (Math.abs(f.vx) > top && Math.sign(f.vx) === dir)
    f.vx = approach(f.vx, dir * top, f.grounded ? 0.16 : 0.05);
  else f.vx = approach(f.vx, dir * top, accel);
}

function stepFree(w: World, f: Fighter, pressed: number): void {
  const dir = axisX(f);
  if (dir !== 0) f.facing = dir;
  if (tryAct(w, f)) return;
  if (f.grounded && held(f, B.Block) && f.shield > 2) {
    f.stun = 0;
    setState(f, 'shield');
    w.emit('shield', f.x, f.y - f.h / 2, { id: f.id, tag: f.faction });
    return;
  }
  steer(f);

  if (f.grounded) {
    if (f.downHeld === 9 && onPlatformOnly(w.map, f)) {
      f.drop = 8;
      f.grounded = false;
    }
  } else {
    if (pressed & B.Down && f.vy > -2.5) f.fastFall = true;
    // Letting go early makes a shorter jump.
    if (f.jumpHeld && !held(f, B.Jump)) {
      f.jumpHeld = false;
      if (f.vy < -3) f.vy *= 0.5;
    }
  }

  const floating = held(f, B.Jump) && Math.abs(f.vy) < 1.1;
  gravity(f, floating ? 0.6 : 1);

  if (!f.grounded && f.vy > 0 && !f.fastFall) {
    if (f.wall !== 0 && dir === f.wall) f.vy = Math.min(f.vy, MOVE.wallSlide);
    else if (
      f.faction === 'heaven' &&
      held(f, B.Jump) &&
      !f.jumpHeld &&
      f.glide < MOVE.glideFrames
    ) {
      f.glide++;
      f.vy = Math.min(f.vy, MOVE.glideSpeed);
    }
  }
  if (f.vy > 0) f.jumpHeld = false;
}

/** Frames before anything else can start after lowering the shield. */
const SHIELD_DROP = 10;
/** Shorter when an attack is waiting, so that the press is not lost. */
const SHIELD_ATTACK = 6;

function stepShield(w: World, f: Fighter): void {
  friction(f, 0.2);
  gravity(f);
  if (!f.grounded) {
    setState(f, 'free');
    return;
  }
  // Blocked hits push back, but never off the edge.
  if (f.vx !== 0 && !groundAhead(w.map, f, Math.sign(f.vx))) f.vx = 0;
  if (f.stun > 0) {
    f.stun--;
    return;
  }
  f.shield -= SHIELD.drain;
  if (f.shield <= 0) {
    breakShield(w, f);
    return;
  }
  const dir = axisX(f);
  if (dir !== 0) f.facing = dir;
  // Jumps and dashes come straight out. Everything else has to lower it first.
  if (tryDash(w, f) || tryJump(w, f)) return;
  const act = Math.max(f.buf.attack, f.buf.heavy, ...SPELL_KEYS.map((key) => f.buf[key])) > 0;
  if (act || !held(f, B.Block)) {
    f.lag = act ? SHIELD_ATTACK : SHIELD_DROP;
    setState(f, 'lag');
  }
}

/** Mashing buttons shakes it off sooner. */
function stepDizzy(f: Fighter, pressed: number): void {
  friction(f, 0.2);
  gravity(f);
  if (pressed) f.stun -= 4;
  if (f.t >= f.stun) setState(f, 'free');
}

/** Starts whatever action is buffered. Returns true if the state changed. */
function tryAct(w: World, f: Fighter): boolean {
  return trySkill(w, f) || tryDash(w, f) || tryAttack(w, f) || tryJump(w, f);
}

function tryJump(w: World, f: Fighter): boolean {
  if (f.buf.jump <= 0) return false;
  if (f.grounded && held(f, B.Down) && onPlatformOnly(w.map, f)) {
    f.buf.jump = 0;
    f.drop = 8;
    f.grounded = false;
    return false;
  }
  let type: 'jump' | 'airjump' = 'jump';
  if (f.coyote > 0) f.vy = -MOVE.jump * (f.slow > 0 ? MOVE.mire.jump : 1);
  else if (f.wall !== 0 && (w.mode === 'run' || f.wallJumps < 2)) {
    f.vy = -MOVE.wallJumpY;
    f.vx = -f.wall * MOVE.wallJumpX;
    f.facing = -f.wall;
    f.wallJumps++;
  } else if (f.jumpsLeft > 0) {
    f.jumpsLeft--;
    f.vy = -MOVE.airJump;
    const dir = axisX(f);
    if (dir !== 0 && Math.sign(f.vx) !== dir) f.vx = dir * f.stats.speed * 0.8;
    type = 'airjump';
  } else return false;
  f.buf.jump = 0;
  f.coyote = 0;
  f.jumpHeld = true;
  f.fastFall = false;
  f.grounded = false;
  if (f.state === 'dash') f.vx = clamp(f.vx, -MOVE.dashJump, MOVE.dashJump);
  if (f.state !== 'free') setState(f, 'free');
  w.emit(type, f.x, f.y, { id: f.id, tag: f.faction });
  if (type === 'airjump') downdraft(w, f);
  return true;
}

/** What the extra wings and the feather do to foes. */
export const FLIGHT = {
  /** Reach of a wing beat, to each side and downward, and its damage. It needs no wind-up, so it is worth less in a duel. */
  beat: { x: 26, y: 46, dmg: { run: 20, arena: 9 } },
  feather: { range: 240, speed: 7.5, dmg: 6 },
} as const;

const sideHit = (f: Fighter, dmg: number, dir: number): Hit => ({
  dmg,
  angle: 35,
  base: 2.6,
  growth: 0.012,
  dir,
  heavy: false,
  source: 'proc',
  element: 'none',
  attacker: f,
});

/** The beat of a Torn Wing knocks aside whoever is right below. */
function downdraft(w: World, f: Fighter): void {
  if (!f.stats.relics.includes('wing')) return;
  const { beat } = FLIGHT;
  w.emit('gust', f.x, f.y, { id: f.id, n: 2, tag: f.faction });
  const dmg = beat.dmg[w.mode];
  const below = { x: f.x - beat.x, y: f.y - 4, w: beat.x * 2, h: beat.y };
  for (const e of [...w.foes(f.team)])
    if (overlaps(below, boxOf(e)))
      applyHit(w, e, sideHit(f, dmg, Math.sign(e.x - f.x) || f.facing), e.x, e.y - e.h);
}

/** Looses a feather at the nearest foe, or straight ahead if there is none. */
function looseFeather(w: World, f: Fighter): void {
  const { range, speed, dmg } = FLIGHT.feather;
  const y = f.y - f.h / 2;
  const foe = w.nearestFoe(f.team, f.x, y, range);
  const [dx, dy] = foe ? [foe.x - f.x, foe.y - foe.h / 2 - y] : [f.dashX, f.dashY];
  const d = Math.hypot(dx, dy) || 1;
  w.shoot('feather', f.team, f.x, y, (dx / d) * speed, (dy / d) * speed, sideHit(f, dmg, 1), {
    r: 5,
    life: Math.ceil(range / speed),
  });
}

function tryDash(w: World, f: Fighter): boolean {
  if (f.buf.dash <= 0 || f.dashCd > 0) return false;
  const aloft = !f.grounded && f.coyote <= 0;
  if (aloft) {
    if (f.dashesLeft <= 0) return false;
    f.dashesLeft--;
  }
  f.buf.dash = 0;
  let dx = axisX(f);
  let dy = f.grounded ? Math.min(0, axisY(f)) : axisY(f);
  if (dx === 0 && dy === 0) dx = f.facing;
  const len = Math.hypot(dx, dy);
  dx /= len;
  dy /= len;
  f.dashX = dx;
  f.dashY = dy;
  if (dx !== 0) f.facing = Math.sign(dx);
  f.dashCd = f.stats.dashCooldown + MOVE.dashFrames;
  if (f.stats.relics.includes('smoke')) f.smoke = SMOKE_TIME;
  f.tow = null;
  f.invuln = Math.max(f.invuln, MOVE.dashFrames - 1);
  f.fastFall = false;
  f.struck.clear();
  setState(f, 'dash');
  w.emit('dash', f.x, f.y - f.h / 2, { dir: f.facing, id: f.id, tag: f.faction });
  if (aloft && f.stats.relics.includes('feather')) looseFeather(w, f);
  return true;
}

/** Frames after the start of a dash in which the Smoke Vial holds. */
const SMOKE_TIME = 60;

function stepDash(w: World, f: Fighter): void {
  const speed = MOVE.dashSpeed * (f.slow > 0 ? MOVE.mire.dash : 1);
  f.vx = f.dashX * speed;
  f.vy = f.dashY * speed * 0.9;
  if (f.stats.dashDamage > 0)
    w.strike(
      boxOf(f),
      f.team,
      {
        ...meleeHit(f, { dmg: f.stats.dashDamage, angle: 50, base: 1.6, growth: 0.01 }, false),
        source: 'skill',
      },
      f.struck,
    );
  if (f.t > 4) {
    if (f.buf.attack > 0 || f.buf.heavy > 0) {
      // A dash attack carries the dash's speed into the swing.
      const heavy = f.buf.heavy > 0;
      f.buf.attack = 0;
      f.buf.heavy = 0;
      startMove(w, f, heavy ? 'heavy' : 'light3');
      return;
    }
    if (f.buf.jump > 0 && tryJump(w, f)) return;
  }
  if (f.t >= MOVE.dashFrames) {
    f.vx *= 0.45;
    f.vy *= 0.35;
    setState(f, 'free');
  }
}

/** What links the blows of a string: frames before one can go over into the next, and extra stun. */
const LINK = { after: 3, holds: 5, pause: 4 } as const;

const STRING: readonly MoveId[] = ['light1', 'light2', 'light3'];

/** Which blow the buttons ask for, going by the direction held and the ground underfoot. */
function wanted(f: Fighter, heavy: boolean): MoveId {
  const y = axisY(f);
  const x = axisX(f);
  if (heavy) {
    if (isRipe(f)) return 'finish';
    return y < 0 ? 'heavyUp' : y > 0 ? (f.grounded ? 'heavyLow' : 'slam') : 'heavy';
  }
  if (!f.grounded) return y < 0 ? 'airUp' : y > 0 ? 'spike' : x !== 0 ? 'airSide' : 'air';
  if (y !== 0) return y < 0 ? 'up' : 'low';
  // A direction makes a lunge of it, at a run or out of a blow that landed.
  const links = f.state === 'attack' && f.connected && currentMove(f).links.includes('side');
  if (x !== 0 && (links || (f.combo === 0 && Math.abs(f.vx) >= RUNNING))) return 'side';
  return STRING[f.combo];
}

function tryAttack(w: World, f: Fighter): boolean {
  const heavy = f.buf.heavy > 0;
  if (!heavy && f.buf.attack <= 0) return false;
  const id = wanted(f, heavy);
  f.buf.heavy = 0;
  f.buf.attack = 0;
  startMove(w, f, id);
  return true;
}

/** Goes over from a blow into the next, if the weapon can. */
function tryLink(w: World, f: Fighter): boolean {
  const heavy = f.buf.heavy > 0;
  if (!heavy && f.buf.attack <= 0) return false;
  const at = STRING.indexOf(f.move);
  const next = at >= 0 && at < 2 ? at + 1 : 0;
  if (next) f.combo = next;
  const id = wanted(f, heavy);
  // The plain string goes on whether it hits or not. Everything else has to be earned.
  const plain = next > 0 && f.grounded && id === STRING[next];
  const linked =
    f.connected &&
    (id === 'finish' || (currentMove(f).links.includes(id) && !f.route.includes(id)));
  if (!plain && !linked) return false;
  f.buf.heavy = 0;
  f.buf.attack = 0;
  startMove(w, f, id);
  return true;
}

/** Speed from which a blow counts as struck at a run. */
const RUNNING = 1.8;

function startMove(w: World, f: Fighter, id: MoveId): void {
  const dir = axisX(f);
  if (dir !== 0) f.facing = dir;
  f.move = id;
  f.moveCls = f.build.weapon.cls;
  f.moveT = 0;
  f.charge = 0;
  f.connected = false;
  f.running = Math.abs(f.vx) >= RUNNING;
  // A new set, since arrows of the last blow may still be using the old one.
  f.struck = new Set();
  f.fastFall = false;
  setState(f, 'attack');
  if (id === 'slam') {
    f.vy = -2.5;
    f.vx *= 0.4;
  }
  w.emit('swing', f.x, f.y - f.h / 2, {
    id: f.id,
    dir: f.facing,
    tag: id,
    heavy: currentMove(f).heavy,
    // Shown when a blow struck at a run is worth more.
    n: f.running && f.stats.rush > 0 ? 1 : 0,
  });
}

/** Hell climbs with an upward heavy, once each time it leaves the ground. */
export const canRise = (f: Fighter): boolean => f.faction === 'hell' && !f.rose;

function stepAttack(w: World, f: Fighter): void {
  const m = currentMove(f);
  if (
    m.chargeAt !== undefined &&
    f.moveT === m.chargeAt &&
    held(f, B.Heavy) &&
    f.charge < MOVE.chargeFrames
  ) {
    f.charge++;
    if (f.charge === MOVE.chargeFrames) w.emit('charge', f.x, f.y - f.h / 2, { id: f.id });
    friction(f, 0.3);
    gravity(f, 0.6);
    return;
  }
  f.moveT++;
  const active = f.moveT >= m.startup && f.moveT < m.startup + m.active;
  const last = m.windows[m.windows.length - 1];

  if (m.lunge && f.moveT === m.lunge.at) {
    const { vx, vy } = m.lunge;
    // What a run gives beyond the lunge is kept, but a step back is one from any speed.
    f.vx = vx > 0 && f.vx * f.facing > vx ? f.vx : vx * f.facing;
    if (vy !== undefined) {
      f.vy = vy;
      if (vy < 0) f.grounded = false;
    }
  }
  if (f.moveT === m.startup && f.move === 'heavyUp' && !f.grounded && canRise(f)) {
    f.rose = true;
    f.vy = -MOVE.rise;
    w.emit('airjump', f.x, f.y, { id: f.id, tag: f.faction });
    w.emit('shoot', f.x, f.y - 12, { tag: 'fire' });
  }
  if (f.grounded) {
    friction(f, 0.24);
    // Ground attacks stop at the edge.
    if (f.vx !== 0 && !groundAhead(w.map, f, Math.sign(f.vx))) f.vx = 0;
  } else steer(f, m.heavy ? 0.6 : 0.8);
  if (m.untilLand) {
    if (f.moveT < m.startup) gravity(f, 0.3);
    else f.vy = active ? 9 : Math.min(f.vy, MOVE.maxFall);
  } else {
    // Swinging in the air slows the fall, so heavy moves off the stage are a risk and not a death.
    gravity(f, m.heavy || f.connected ? 0.5 : 0.85);
    if (!f.grounded) f.vy = Math.min(f.vy, m.heavy ? 3.4 : 4.8);
  }

  if (f.moveT === m.startup) {
    ARMS[f.moveCls].swing?.(w, f, m);
    bleed(w, f, m.heavy);
    onSwing(w, f, m.heavy);
  }
  const h = active && m.windows.find((o) => f.moveT >= o.from && f.moveT < o.to);
  if (h) {
    if (f.moveT === h.from && h !== m.windows[0]) {
      // Every stroke can hit again, and only the last one has all the weight behind it.
      f.struck = new Set();
    }
    const power = f.charge / MOVE.chargeFrames;
    const heavy = m.heavy && h === last;
    const hit: Hit = {
      ...meleeHit(
        f,
        {
          dmg: h.dmg * (1 + 0.45 * power),
          angle: h.angle,
          base: h.base * (1 + 0.15 * power),
          growth: h.growth * (1 + 0.2 * power),
        },
        false,
      ),
      heavy,
      out: h.out,
      holds: m.links.length ? LINK.holds : h === last ? 0 : LINK.pause,
    };
    const n = w.strike(swingBox(h, f.x, f.y, f.facing), f.team, hit, f.struck, (b) =>
      swingTouches(h, f.x, f.y, f.facing, b),
    );
    // A blocked swing cannot be cancelled, so the defender gets a turn.
    if (n === Contact.Hit) onConnect(w, f, m);
  }
  const wave = f.move === 'light3' || f.move === 'heavy' || f.move === 'finish';
  if (f.moveT === m.startup && wave && f.stats.relics.includes('echo'))
    w.shoot(
      'wave',
      f.team,
      f.x + f.facing * 18,
      f.y - 14,
      f.facing * 6.5,
      0,
      {
        ...meleeHit(f, { dmg: 12, angle: 30, base: 2.8, growth: 0.03 }, false),
        source: 'shot',
      },
      { r: 11, life: 26, pierce: true },
    );

  const done = m.startup + m.active;
  // Blows go over into others: on a hit as soon as it is felt, otherwise once they are through.
  const felt = f.connected && f.moveT >= last.from + LINK.after;
  if ((felt || f.moveT > done + 1) && !m.untilLand && tryLink(w, f)) return;
  if (f.moveT > done + 1 && !m.untilLand) {
    // Any hit that lands can be cancelled.
    if (f.connected || w.mode === 'run') {
      if (tryDash(w, f)) return;
      if (f.connected && (trySkill(w, f) || tryJump(w, f))) return;
    }
  }
  if (f.moveT >= m.total) {
    f.combo = f.move === 'light1' ? 1 : f.move === 'light2' ? 2 : 0;
    f.comboT = 20;
    setState(f, 'free');
  }
}

function onConnect(w: World, f: Fighter, m: Move): void {
  if (f.connected) return;
  landBlow(w, f);
  if (m.hop) {
    f.vy = -m.hop;
    f.grounded = false;
  }
  if (m.id === 'air' && !f.grounded) f.vy = Math.min(f.vy, -1.2);
  if (m.id === 'spike') {
    // Bouncing off a foe gives back air movement.
    f.vy = -5.6;
    f.jumpsLeft = Math.max(f.jumpsLeft, w.mode === 'run' ? f.stats.airJumps : 1);
    f.dashesLeft = f.stats.airDashes;
  }
}

function trySkill(w: World, f: Fighter): boolean {
  for (let slot = 0; slot < SPELL_KEYS.length; slot++) {
    const key = SPELL_KEYS[slot];
    if (f.buf[key] <= 0) continue;
    const s = f.build.skills[slot];
    if (!s) {
      f.buf[key] = 0;
      continue;
    }
    const spec = SKILLS[s.id];
    const cast = SKILL_CASTS[s.id];
    if (f.again[slot] > 0 && cast.again) {
      f.casting = slot;
      if (cast.again(w, f, s.rank)) {
        f.again[slot] = 0;
        f.buf[key] = 0;
        return true;
      }
    }
    if (!castable(w, f, slot)) continue;
    f.buf[key] = 0;
    const dir = axisX(f);
    if (dir !== 0) f.facing = dir;
    f.skill = s.id;
    f.skillRank = s.rank;
    f.casting = slot;
    f.channel = 0;
    f.bearing = 0;
    pay(w, f, slot, Math.round(spec.cooldown * 60 * f.stats.cooldown));
    f.again[slot] = spec.again && s.rank >= (cast.againFrom ?? 1) ? spec.cast + spec.again : 0;
    f.struck.clear();
    f.fastFall = false;
    f.tow = null;
    setState(f, 'skill');
    w.emit('cast', f.x, f.y - f.h / 2, { id: f.id, tag: s.id, dir: f.facing });
    begin(w, f, slot);
    return true;
  }
  return false;
}

/** Share of the cooldown that is left even for the shortest puff of a held spell. */
const PUFF = 0.4;

/** Lets go of a held spell. The shorter it was, the sooner it is back. */
function endHold(w: World, f: Fighter): void {
  const { hold } = SKILLS[f.skill!];
  SKILL_CASTS[f.skill!].release?.(w, f, f.skillRank, f.channel);
  f.cd[f.casting] *= PUFF + (1 - PUFF) * (f.channel / hold!);
}

function stepSkill(w: World, f: Fighter): void {
  const id = f.skill!;
  const spec = SKILLS[id];
  const cast = SKILL_CASTS[id];
  if (f.t === spec.cast && f.channel === 0) {
    cast.fire?.(w, f, f.skillRank);
    loosed(w, f, f.casting, id);
  }
  const out = f.t >= spec.cast || f.channel > 0;
  if (out && f.buf.dash > 0 && hasRite(f, f.casting, 'wayout')) {
    if (spec.hold && f.t <= spec.cast) endHold(w, f);
    f.dashCd = 0;
    f.dashesLeft = Math.max(f.dashesLeft, 1);
    f.skill = null;
    if (tryDash(w, f)) return;
  }
  if (spec.hold && f.t === spec.cast) {
    // Time stands still in the cast for as long as the button is down.
    if (f.channel < spec.hold && held(f, SPELL_BUTTONS[f.casting])) {
      f.channel++;
      f.t--;
      cast.channel?.(w, f, f.skillRank, f.channel);
      const dir = id === 'noon' ? 0 : axisX(f);
      if (dir !== 0) f.facing = dir;
      if (f.grounded && dir === 0) friction(f, 0.3);
      else f.vx = approach(f.vx, dir * f.stats.speed * HELD.walk, 0.3);
      gravity(f, HELD.fall);
      f.vy = Math.min(f.vy, HELD.sink);
      return;
    }
    endHold(w, f);
  }
  if (f.t >= spec.cast && cast.during?.(w, f, f.skillRank)) {
    // The spell is steering the fighter this frame.
  } else if (f.state === 'skill') {
    if (f.grounded) friction(f, 0.3);
    else steer(f, 0.4);
    gravity(f, 0.5);
  }
  if (f.state === 'skill' && f.t >= spec.total) {
    f.skill = null;
    setState(f, 'free');
  }
}

/** How someone moves while holding a spell: how fast they walk, and how slowly they fall. */
const HELD = { walk: 0.42, fall: 0.4, sink: 1.5 } as const;

/** A hook that has caught a wall drags its owner there. */
function stepTow(f: Fighter, tow: { x: number; y: number; t: number }): void {
  const [dx, dy] = [tow.x - f.x, tow.y - f.y];
  const d = Math.hypot(dx, dy);
  if (--tow.t <= 0 || d < 14 || f.wall !== 0 || f.ceil || f.buf.jump > 0) {
    f.tow = null;
    f.vx *= 0.6;
    f.vy = Math.min(f.vy * 0.5, -2.4);
    return;
  }
  f.vx = (dx / d) * MOVE.tow;
  f.vy = (dy / d) * MOVE.tow;
  f.fastFall = false;
}

function stepStun(w: World, f: Fighter, pressed: number): void {
  const b = f.bind;
  if (b) {
    f.vx = 0;
    f.vy = b.kind === 'light' && f.t < 26 ? -1 : 0;
    // Whoever is held can struggle.
    if (pressed) b.t -= 3;
    if (--b.t > 0) return;
    f.bind = null;
    f.stunHits = 0;
    setState(f, 'free');
    return;
  }
  f.vx *= 0.978;
  if (f.vy < 0) f.vy *= 0.985;
  f.vy = Math.min(f.vy + 0.3, 8.5);
  if (f.grounded && f.t > 2) friction(f, 0.2);
  // Hard launches bounce off walls instead of sliding down them.
  const speed = Math.abs(f.vx);
  if (speed > 5 && w.map.solidAt(f.x + Math.sign(f.vx) * (f.w / 2 + speed), f.y - f.h / 2))
    f.vx *= -0.6;
  if (f.t >= f.stun) {
    f.stunHits = 0;
    setState(f, 'free');
  }
}

const HANG = FIGHTER_H - 5;

function grabLedge(w: World, f: Fighter): void {
  if (f.grounded || f.ledgeCd > 0 || f.ledgeGrabs >= 4 || f.vy < -1.5) return;
  if (f.state !== 'free' && !(f.state === 'skill' && f.t > SKILLS[f.skill!].cast + 6)) return;
  if (held(f, B.Down)) return;
  for (let i = 0; i < w.ledges.length; i++) {
    const l = w.ledges[i];
    const out = (l.x - f.x) * l.dir;
    const top = f.y - f.h - l.y;
    if (out < 2 || out > 17 || top < -14 || top > 12) continue;
    // No room to hang while a plank fills the gap.
    if (w.map.get(Math.floor((l.x - l.dir) / TILE), Math.floor(l.y / TILE)) !== T.Empty) continue;
    // Only one fighter can hold a ledge. The newcomer takes it.
    for (const o of w.fighters)
      if (o !== f && o.state === 'ledge' && o.ledge === i) {
        o.ledgeCd = 45;
        o.vy = -3;
        setState(o, 'free');
      }
    f.x = l.x - l.dir * (f.w / 2 + 1);
    f.y = l.y + HANG;
    f.vx = 0;
    f.vy = 0;
    f.facing = l.dir;
    f.ledge = i;
    f.jumpsLeft = f.stats.airJumps;
    f.dashesLeft = f.stats.airDashes;
    f.wallJumps = 0;
    f.rose = false;
    f.fastFall = false;
    if (f.ledgeGrabs++ === 0) f.invuln = Math.max(f.invuln, 32);
    f.skill = null;
    setState(f, 'ledge');
    w.emit('ledge', f.x, l.y, { id: f.id });
    return;
  }
}

function stepLedge(w: World, f: Fighter, pressed: number): void {
  const l = w.ledges[f.ledge];
  const dir = axisX(f);
  const letGo = (): void => {
    f.ledgeCd = 34;
    f.coyote = 0;
    setState(f, 'free');
  };
  if (f.t > 5 && f.buf.jump > 0) {
    letGo();
    f.buf.jump = 0;
    f.vy = -MOVE.jump;
    f.jumpHeld = true;
    w.emit('jump', f.x, f.y, { id: f.id });
  } else if (f.t > 8 && (pressed & B.Up || (f.t > 16 && (held(f, B.Up) || dir === l.dir)))) {
    // Climb up onto the stage.
    letGo();
    f.x = l.x + l.dir * (f.w / 2 + 6);
    f.y = l.y;
    f.invuln = Math.max(f.invuln, 10);
    f.lag = 9;
    f.grounded = true;
    setState(f, 'lag');
  } else if (
    (f.t > 5 && (pressed & B.Down || (pressed & (B.Left | B.Right) && dir === -l.dir))) ||
    f.t > 200
  ) {
    letGo();
  } else if (f.t > 5 && (f.buf.attack > 0 || f.buf.heavy > 0)) {
    letGo();
    f.x = l.x + l.dir * (f.w / 2 + 2);
    f.y = l.y;
    f.grounded = true;
    f.buf.attack = 0;
    f.buf.heavy = 0;
    startMove(w, f, 'light3');
    f.facing = l.dir;
  }
}

/** How near a foe has to be for a bow to be worth drawing. */
const BOW_REACH = 105;

/** Rough reach of the fighter's basic attack, for computer players. */
export const reachOf = (f: Fighter): number =>
  f.build.weapon.cls === 'bow'
    ? BOW_REACH
    : clamp(MOVES[f.build.weapon.cls].light1.windows[0].trail.r, 20, 60);
