import { boxOf, groundAhead, moveBody, touchesHazard } from './body';
import { bossBrain, stepSigns } from './bosses';
import { HURL, applyHit, stepStatus } from './combat';
import type { Enemy, EnemyKind, Fallen, Fighter, Hit } from './entities';
import { bodyHit, face, go, hitOf, newEnemy, quake, swipe, warn } from './foe';
import { T, TILE } from './tilemap';
import { stepTraits } from './traits';
import type { World } from './world';
import { bossOf } from '../content/bosses';
import { ENEMIES } from '../content/enemies';
import { approach, clamp, overlaps } from '../core/math';

export { ENEMY_TEAM, depthDamage, depthHealth, newEnemy } from './foe';
export { enrage } from './bosses';

/** What is left of the speed of a foe that wades through something thick. */
const MIRE = 0.42;
/** How far a likeness draws foes. */
const LURE = 210;

/** Whom a foe is after: the player, or a likeness of them that stands closer. */
function prey(w: World, e: Enemy): Fighter {
  const f = w.fighters[0];
  const t = w.things.find(
    (o) => o.kind === 'likeness' && !o.dead && Math.hypot(o.x - e.x, o.y - e.y) < LURE,
  );
  return t ? { ...f, x: t.x, y: t.y, vx: 0, vy: 0, state: 'free', moveT: 99, grounded: true } : f;
}

export function stepEnemy(w: World, e: Enemy): void {
  if (e.flash > 0) e.flash--;
  if (e.signs.length) stepSigns(e);
  stepStatus(w, e);
  if (e.dead) return;
  if (e.hitstop > 0) {
    e.hitstop--;
    return;
  }
  e.t++;
  if (e.rest > 0) e.rest--;
  const foe = prey(w, e);
  const boss = e.kind === 'boss';
  const flies = e.kind === 'flyer' || (boss && bossOf(e).flies === true);
  const falls = !flies || (boss && bossOf(e).heavy === true);

  // A lord who is out of reach goes on with the move that took it there.
  if (e.state === 'under') return boss ? bossBrain(w, e, foe) : burrow(w, e, foe);
  if (e.state === 'spawn') {
    if (e.t > 30) go(e, 'roam');
    return;
  }
  if (e.slow > 0) e.slow--;
  if (e.state === 'stun' && e.bind) {
    // Light lifts whoever it holds. Everything else pins them down where they are.
    e.vx = 0;
    if (e.bind.kind === 'light') e.vy = e.t < 26 ? -1.1 : Math.sin(e.t * 0.1) * 0.15;
    else if (!flies) e.vy = Math.min(e.vy + 0.34, 7);
    else e.vy = 0;
    if (--e.bind.t <= 0) {
      e.bind = null;
      e.stun = e.t + 10;
    }
  } else if (e.state === 'stun') {
    e.vx *= e.grounded ? 0.86 : 0.97;
    if (falls || e.vy < 0) e.vy = Math.min(e.vy + 0.34, 7);
    else e.vy *= 0.9;
    if (e.t >= e.stun) {
      go(e, 'roam');
      e.rest = Math.max(e.rest, 16);
    }
  } else {
    if (e.thief > 0) thiefBrain(w, e, foe);
    else BRAINS[e.kind](w, e, foe);
    if (e.traits.length > 0) stepTraits(w, e, foe);
    if (!flies) e.vy = Math.min(e.vy + 0.4, 7);
  }

  if (flies) e.drop = 2;
  const rush = e.vx;
  const mire = e.slow > 0 && e.state !== 'stun' ? MIRE : 1;
  e.vx *= mire;
  moveBody(w.map, e);
  e.vx /= mire;
  if (e.hurler) tumble(w, e, e.hurler, rush);

  // Whatever falls into lava climbs back out hurt.
  if (!flies && touchesHazard(w.map, e)) {
    e.hp -= e.maxHp * 0.12;
    e.vy = -7;
    e.vx = (w.rng.chance(0.5) ? 1 : -1) * 2;
    e.flash = 5;
    if (e.hp <= 0) e.hp = 1;
  }
  if (e.y > w.map.pxH + 60) {
    e.y = 4 * TILE;
    e.vy = 0;
  }
}

/** A thrown foe knocks over whoever it meets, and breaks against walls. `rush` is its speed along x. */
function tumble(w: World, e: Enemy, by: Fighter, rush: number): void {
  if (e.state !== 'stun') {
    e.hurler = null;
    return;
  }
  const dir = Math.sign(rush) || 1;
  const crash = (speed: number, more: Partial<Hit>): Hit => ({
    dmg: speed * HURL.dmg * by.stats.kb,
    angle: 40,
    base: speed * HURL.pass,
    growth: 0,
    dir,
    heavy: false,
    source: 'proc',
    element: 'none',
    attacker: by,
    ...more,
  });
  if (e.wall !== 0 && Math.abs(rush) >= HURL.wall) {
    e.hurler = null;
    e.stun += HURL.daze;
    e.vx = -rush * 0.25;
    w.emit('slam', e.x + (dir * e.w) / 2, e.y - e.h / 2, { n: Math.abs(rush), dir });
    applyHit(w, e, crash(Math.abs(rush), { soft: true }), e.x, e.y - e.h / 2);
    return;
  }
  const speed = Math.hypot(rush, e.vy);
  if (speed < HURL.min) return;
  for (const o of w.enemies) {
    if (o === e || o.dead || o.state === 'under' || e.struck.has(o.id)) continue;
    if (!overlaps(boxOf(e), boxOf(o))) continue;
    const [x, y] = [(e.x + o.x) / 2, (e.y - e.h / 2 + o.y - o.h / 2) / 2];
    if (!applyHit(w, o, crash(speed, {}), x, y)) continue;
    w.emit('clash', x, y, { n: speed, dir });
    e.struck.add(o.id);
    // What was knocked over does not knock back.
    o.struck.add(e.id);
    e.vx *= HURL.keep;
    e.hitstop = Math.max(e.hitstop, 4);
    applyHit(w, e, crash(speed * 0.5, { soft: true }), x, y);
    return;
  }
}

const canSee = (e: Enemy, f: Fighter, rx: number, ry: number): boolean =>
  f.state !== 'dead' && Math.abs(f.x - e.x) < rx && Math.abs(f.y - e.y) < ry;

/** The last of a pack go looking for the player, so that nobody has to look for them. */
const SEEK = { left: 2, speed: 1.5, jump: -7.6, near: 40 } as const;

const seeks = (w: World, e: Enemy): boolean =>
  w.enemies.length <= SEEK.left && e.thief === 0 && w.fighters[0].state !== 'dead';

/** Heads for the player over gaps and walls, and down from platforms. */
function come(w: World, e: Enemy, f: Fighter, speed: number): void {
  const [dx, dy] = [Math.abs(f.x - e.x), f.y - e.y];
  if (dx > SEEK.near) face(e, f);
  e.vx = approach(e.vx, e.facing * Math.max(speed, SEEK.speed), 0.15);
  if (!e.grounded) return;
  if (dy > SEEK.near && dx < 120 && !w.map.solidAt(e.x, e.y + 2)) {
    e.drop = 10;
    return;
  }
  const blocked = e.wall !== 0 || (dy < SEEK.near && !groundAhead(w.map, e, e.facing));
  const above = dy < -SEEK.near && dx < 90 && w.rng.chance(0.03);
  if (!blocked && !above) return;
  e.vy = SEEK.jump;
  e.grounded = false;
}

/** Walks back and forth without leaving its ledge. */
function patrol(w: World, e: Enemy, speed: number): void {
  if (seeks(w, e)) return come(w, e, w.fighters[0], speed);
  if (e.grounded && (e.wall !== 0 || !groundAhead(w.map, e, e.facing)))
    e.facing = e.wall !== 0 ? -e.wall : -e.facing;
  e.vx = approach(e.vx, e.facing * speed, 0.15);
}

/** Walks at the player, stopping at ledges unless it is one of the last. */
function stalk(w: World, e: Enemy, f: Fighter, speed: number): void {
  face(e, f);
  const stop = e.grounded && !groundAhead(w.map, e, e.facing);
  if ((stop || e.wall !== 0) && seeks(w, e)) return come(w, e, f, speed);
  e.vx = approach(e.vx, stop ? 0 : e.facing * speed, 0.2);
}

/** Gold thieves never fight. They run, hop over whatever is in the way, and vanish in the end. */
function thiefBrain(w: World, e: Enemy, f: Fighter): void {
  if (canSee(e, f, 230, 140) || e.pattern === 'seen') {
    e.pattern = 'seen';
    if (--e.thief <= 0) {
      e.dead = true;
      w.emit('escape', e.x, e.y - e.h / 2, { tag: e.faction });
      return;
    }
    const near = Math.abs(f.x - e.x) < 150;
    if (near && e.wall === 0 && e.rest === 0) e.facing = f.x > e.x ? -1 : 1;
    // Cornered, it turns and leaps past the player.
    if (e.wall !== 0) {
      e.facing = -e.wall;
      e.rest = 50;
    }
    e.vx = approach(e.vx, e.facing * (near ? 2.3 : 1.2), 0.3);
    const blocked = e.wall !== 0 || !groundAhead(w.map, e, e.facing);
    if (e.grounded && (blocked || (near && w.rng.chance(0.03)))) {
      e.vy = -7.6;
      e.grounded = false;
    }
  } else patrol(w, e, 0.6);
}

type Brain = (w: World, e: Enemy, f: Fighter) => void;

const BRAINS: Record<EnemyKind, Brain> = {
  grunt(w, e, f) {
    const speed = ENEMIES.grunt.speed;
    if (e.state === 'roam') {
      if (!canSee(e, f, 190, 44)) return patrol(w, e, speed * 0.6);
      stalk(w, e, f, speed * 1.35);
      if (e.rest === 0 && canSee(e, f, 36, 26)) warn(w, e);
    } else if (e.state === 'windup') {
      e.vx *= 0.8;
      if (e.t > 21) go(e, 'strike');
    } else if (e.state === 'strike') {
      if (e.t === 1) e.vx = e.facing * 3.2;
      e.vx *= 0.93;
      if (e.t < 9) swipe(w, e, 28, 22, 1, 40);
      if (e.t > 14) go(e, 'recover');
    } else {
      e.vx *= 0.8;
      if (e.t > 26) {
        go(e, 'roam');
        e.rest = 24;
      }
    }
  },

  hopper(w, e, f) {
    if (e.state === 'roam') {
      if (e.grounded) e.vx *= 0.7;
      if (e.t > 34 && e.grounded) {
        if (canSee(e, f, 220, 120) || seeks(w, e)) face(e, f);
        else if (e.wall !== 0) e.facing = -e.wall;
        else if (w.rng.chance(0.3)) e.facing *= -1;
        e.struck.clear();
        go(e, 'windup');
      }
    } else if (e.state === 'windup') {
      if (e.t > 14) {
        e.vy = -6.6;
        e.vx = e.facing * ENEMIES.hopper.speed;
        e.grounded = false;
        go(e, 'strike');
      }
    } else if (e.state === 'strike') {
      if (e.wall !== 0) e.facing = -e.wall;
      e.vx = e.facing * ENEMIES.hopper.speed;
      bodyHit(w, e, 1);
      if (e.t > 4 && e.grounded) go(e, 'roam');
    } else go(e, 'roam');
  },

  flyer(w, e, f) {
    const speed = ENEMIES.flyer.speed;
    const cy = f.y - 13;
    if (e.state === 'roam') {
      if (!canSee(e, f, 260, 190) && !seeks(w, e)) {
        e.vx = approach(e.vx, Math.sin(w.frame / 70 + e.id) * 0.6, 0.05);
        e.vy = Math.cos(w.frame / 40 + e.id) * 0.4;
        return;
      }
      face(e, f);
      // Hovers up and to one side, then dives.
      const tx = f.x - e.facing * 74;
      const ty = cy - 46 + Math.sin(w.frame / 18 + e.id) * 10;
      e.vx = approach(e.vx, clamp((tx - e.x) * 0.05, -speed, speed), 0.09);
      e.vy = approach(e.vy, clamp((ty - e.y + 8) * 0.05, -speed, speed), 0.09);
      if (e.rest === 0 && Math.hypot(f.x - e.x, cy - e.y) < 130) warn(w, e);
    } else if (e.state === 'windup') {
      e.vx *= 0.85;
      e.vy *= 0.85;
      if (e.t === 18) {
        const d = Math.hypot(f.x - e.x, cy - (e.y - 8)) || 1;
        e.aimX = (f.x - e.x) / d;
        e.aimY = (cy - (e.y - 8)) / d;
      }
      if (e.t > 26) go(e, 'strike');
    } else if (e.state === 'strike') {
      e.vx = e.aimX * 4.4;
      e.vy = e.aimY * 4.4;
      bodyHit(w, e, 1);
      if (e.t > 28 || e.wall !== 0 || e.grounded) go(e, 'recover');
    } else {
      e.vx *= 0.94;
      e.vy = approach(e.vy, -1, 0.1);
      if (e.t > 34) {
        go(e, 'roam');
        e.rest = 50;
      }
    }
  },

  caster(w, e, f) {
    if (e.state === 'roam') {
      if (!canSee(e, f, 250, 130)) return patrol(w, e, 0.4);
      face(e, f);
      // Backs away when crowded, if there is floor to back onto.
      const near = Math.abs(f.x - e.x) < 70 && Math.abs(f.y - e.y) < 40;
      const back = near && groundAhead(w.map, e, -e.facing);
      e.vx = approach(e.vx, back ? -e.facing * 0.9 : 0, 0.1);
      if (e.rest === 0) warn(w, e);
    } else if (e.state === 'windup') {
      e.vx *= 0.8;
      face(e, f);
      if (e.t > 34) {
        const x = e.x + e.facing * 10;
        const y = e.y - 16;
        const dx = f.x - x;
        const dy = f.y - 13 - y;
        if (e.faction === 'hell') {
          // Lobs a fireball so it comes down on the target.
          const time = clamp(Math.abs(dx) / 3.2, 24, 64);
          w.shoot(
            'ember',
            e.team,
            x,
            y,
            dx / time,
            dy / time - 0.07 * time,
            hitOf(e, 1, 45, { source: 'shot' }),
            {
              r: 5,
              gravity: 0.14,
              blast: 18,
              life: 150,
            },
          );
        } else {
          const d = Math.hypot(dx, dy) || 1;
          w.shoot(
            'arrow',
            e.team,
            x,
            y,
            (dx / d) * 4.2,
            (dy / d) * 4.2,
            hitOf(e, 1, 30, { source: 'shot' }),
            { r: 4, life: 90 },
          );
        }
        w.emit('shoot', x, y, { tag: e.faction === 'hell' ? 'fire' : 'arrow' });
        go(e, 'recover');
      }
    } else if (e.t > 22) {
      go(e, 'roam');
      e.rest = 66;
    }
  },

  charger(w, e, f) {
    if (e.state === 'roam') {
      patrol(w, e, ENEMIES.charger.speed);
      if (e.rest === 0 && canSee(e, f, 180, 34)) {
        face(e, f);
        warn(w, e);
      }
    } else if (e.state === 'windup') {
      e.vx = approach(e.vx, -e.facing * 0.4, 0.2);
      if (e.t > 28) go(e, 'strike');
    } else if (e.state === 'strike') {
      e.vx = e.facing * 4.3;
      bodyHit(w, e, 1);
      if (e.wall !== 0) {
        e.vx = -e.facing * 2;
        e.vy = -3;
        go(e, 'recover');
        e.rest = 90;
        w.emit('land', e.x, e.y, { n: 6 });
      } else if (e.t > 48 || (e.grounded && !groundAhead(w.map, e, e.facing))) {
        go(e, 'recover');
        e.rest = 60;
      }
    } else {
      e.vx *= 0.88;
      if (e.t > 34) go(e, 'roam');
    }
  },

  brute(w, e, f) {
    const speed = ENEMIES.brute.speed;
    if (e.state === 'roam') {
      if (!canSee(e, f, 200, 60)) return patrol(w, e, speed);
      stalk(w, e, f, speed * 1.4);
      if (e.rest === 0 && canSee(e, f, 54, 50)) warn(w, e);
    } else if (e.state === 'windup') {
      e.vx *= 0.8;
      if (e.t > 36) go(e, 'strike');
    } else if (e.state === 'strike') {
      if (e.t < 7) swipe(w, e, 48, 44, 1, 50);
      if (e.t === 3) quake(w, e, 0.6, 3);
      if (e.t > 16) go(e, 'recover');
    } else if (e.t > 40) {
      go(e, 'roam');
      e.rest = 40;
    }
  },

  digger: diggerBrain,
  mourner: mournerBrain,
  invader: invaderBrain,
  boss: bossBrain,
};

/** Frames of a digger's warning, its bite, the rest after it, and its way back down. */
export const DIG = { warn: 32, bite: 10, open: 84, down: 20, wide: 30, tall: 54 } as const;
/** Longest it stays below, and how far it can tell where its prey stands. */
const BELOW = { most: 170, least: 34, sense: 300 };

/** Whether there is earth to dig in right under a foe. */
const onEarth = (w: World, e: Enemy): boolean =>
  e.grounded && w.map.solidAt(e.x, e.y + 2) && !touchesHazard(w.map, e);

function diggerBrain(w: World, e: Enemy, f: Fighter): void {
  e.vx *= e.grounded ? 0.7 : 0.98;
  if (e.state === 'roam') {
    face(e, f);
    // Boards are no place for it, so it lets itself fall.
    if (e.grounded && !w.map.solidAt(e.x, e.y + 2)) e.drop = 10;
    else if (e.rest === 0 && onEarth(w, e) && canSee(e, f, BELOW.sense, 220)) {
      go(e, 'recover');
      e.pattern = 'down';
      w.emit('dig', e.x, e.y, { n: 1 });
    }
  } else if (e.state === 'windup') {
    if (e.t > DIG.warn) {
      go(e, 'strike');
      w.emit('dig', e.x, e.y, { n: 2 });
    }
  } else if (e.state === 'strike') {
    const box = { x: e.x - DIG.wide / 2, y: e.y - DIG.tall, w: DIG.wide, h: DIG.tall };
    w.strike(box, e.team, hitOf(e, 1, 78, { base: 4.6 }), e.struck);
    if (e.t > DIG.bite) {
      go(e, 'recover');
      e.pattern = 'open';
    }
  } else if (e.pattern === 'down') {
    if (e.t > DIG.down) go(e, 'under');
  } else if (e.t > DIG.open) {
    go(e, 'roam');
    e.rest = 12;
  }
}

/** Moves through the earth toward the player, and up below them. */
function burrow(w: World, e: Enemy, f: Fighter): void {
  const dx = f.x - e.x;
  const lost = !canSee(e, f, BELOW.sense * 1.4, 400);
  const there = Math.abs(dx) < 7 && f.grounded;
  if (!there && !lost) {
    e.facing = dx > 0 ? 1 : -1;
    const x = e.x + clamp(dx, -ENEMIES.digger.speed, ENEMIES.digger.speed);
    const y = surface(w, e.x, x, e.y);
    if (y !== null) {
      e.x = x;
      e.y = y;
    } else if (e.t > BELOW.least) e.t = BELOW.most;
  }
  if (w.frame % 7 === 0) w.emit('dig', e.x, e.y, { n: 0 });
  if ((there && e.t > BELOW.least) || e.t >= BELOW.most) {
    e.vx = e.vy = 0;
    e.grounded = true;
    warn(w, e);
  }
}

/** Tiles a digger can climb or go down at once inside a cliff. */
const CLIFF = 10;

/**
 * Height of the surface at `x` for a digger that is under (x0, y), or null where the earth ends.
 * It follows solid ground up and down, but never crosses open air.
 */
function surface(w: World, x0: number, x: number, y: number): number | null {
  const { map } = w;
  const [from, to] = [Math.floor(x0 / TILE), Math.floor(x / TILE)];
  if (from === to) return y;
  const row = Math.round(y / TILE);
  let ty = row;
  if (map.solid(to, row)) while (map.solid(to, ty - 1) && row - ty < CLIFF) ty--;
  else for (; !map.solid(to, ty); ty++) if (!map.solid(from, ty) || ty - row >= CLIFF) return null;
  const above = map.get(to, ty - 1);
  return above === T.Solid || above === T.Hazard ? null : ty * TILE;
}

/** Frames of a mourner's prayer for the dead, and of the one against the living. */
export const PRAYER = { raise: 78, smite: 34, delay: 42 } as const;
/** How long the fallen can be called back, from how far, how often, and how whole they return. */
const GRIEF = { time: 420, range: 230, most: 3, hp: 0.5 };

/** Whom a mourner would call back: whoever fell last within its reach. */
const mourned = (w: World, e: Enemy): Fallen | undefined =>
  w.fallen
    .filter(
      (d) =>
        d.kind !== 'mourner' &&
        w.frame - d.at < GRIEF.time &&
        Math.hypot(d.x - e.x, d.y - e.y) < GRIEF.range,
    )
    .pop();

function mournerBrain(w: World, e: Enemy, f: Fighter): void {
  if (e.state === 'roam') {
    if (!canSee(e, f, 280, 160)) return patrol(w, e, 0.4);
    face(e, f);
    // Keeps away from the living.
    const near = Math.abs(f.x - e.x) < 100 && Math.abs(f.y - e.y) < 50;
    const back = near && groundAhead(w.map, e, -e.facing);
    e.vx = approach(e.vx, back ? -e.facing * ENEMIES.mourner.speed : 0, 0.1);
    if (e.rest > 0) return;
    const dead = e.phase <= GRIEF.most ? mourned(w, e) : undefined;
    e.pattern = dead ? 'raise' : 'smite';
    if (dead) {
      e.aimX = dead.x;
      e.aimY = dead.y;
      if (Math.abs(dead.x - e.x) > 3) e.facing = dead.x > e.x ? 1 : -1;
      w.emit('pray', e.x, e.y - e.h, { id: e.id });
    }
    warn(w, e);
  } else if (e.state === 'windup') {
    e.vx *= 0.8;
    if (e.pattern === 'raise') {
      if (e.t > PRAYER.raise) {
        const dead = w.fallen.filter((d) => d.x === e.aimX && d.y === e.aimY).pop();
        if (dead) callBack(w, e, dead);
        go(e, 'recover');
      }
    } else if (e.t > PRAYER.smite) {
      const y = w.map.floorBelow(f.x, f.y - 6, 12);
      if (y !== null && canSee(e, f, 300, 200))
        w.zone('column', e.team, f.x, y, 34, 66, hitOf(e, 1, 70, { source: 'zone' }), {
          delay: PRAYER.delay,
          life: 8,
        });
      go(e, 'recover');
    }
  } else if (e.t > 30) {
    go(e, 'roam');
    e.rest = e.pattern === 'raise' ? 50 : 80;
  }
}

function callBack(w: World, e: Enemy, d: Fallen): void {
  w.fallen = w.fallen.filter((o) => o !== d);
  e.phase++;
  const back = newEnemy(w, d.kind, e.faction, d.x, d.y, 1);
  back.maxHp = d.maxHp;
  back.hp = d.maxHp * GRIEF.hp;
  back.dmg = d.dmg;
  back.loot = 0;
  back.raised = true;
  w.enemies.push(back);
  w.emit('raise', d.x, d.y - back.h / 2, { tag: e.faction });
}

/** Warning frames for each attack of an invader. */
export const INVADER_WINDUP: Record<string, number> = { combo: 20, thrust: 28, crush: 38 };
/** Frame of a combo on which the second cut lands. */
const SECOND_CUT = 20;
const GUARD_TIME = 40;

/**
 * Fights the way the other player will: closes in, guards against swings it sees coming, steps
 * back, and answers. Heavy hits, hooks and blows from behind get past its guard.
 */
function invaderBrain(w: World, e: Enemy, f: Fighter): void {
  const { speed } = ENEMIES.invader;
  const dx = Math.abs(f.x - e.x);
  const dy = f.y - e.y;
  if (e.state === 'roam') {
    if (f.state === 'dead') return patrol(w, e, speed * 0.4);
    face(e, f);
    // Reacts once to each swing, as its foe starts it.
    if (f.state === 'attack' && f.moveT <= 1 && f.hitstop === 0 && dx < 70 && Math.abs(dy) < 40) {
      const roll = w.rng.next();
      if (roll < 0.4) {
        e.vx = 0;
        return go(e, 'guard');
      }
      if (roll < 0.55 && e.grounded && groundAhead(w.map, e, -e.facing)) {
        e.vx = -e.facing * 4.5;
        e.vy = -3;
        e.grounded = false;
        e.rest = Math.max(e.rest, 12);
        return;
      }
    }
    if (e.rest === 0 && e.grounded && Math.abs(dy) < 30 && dx < 130) {
      if (dx < 40) e.pattern = w.rng.chance(0.7) ? 'combo' : 'crush';
      else if (dx > 75) e.pattern = 'thrust';
      if (dx < 40 || dx > 75) {
        e.vx = 0;
        return warn(w, e);
      }
    }
    if (!e.grounded) return;
    e.vx = approach(e.vx, dx > 26 ? e.facing * speed : 0, 0.2);
    const blocked = dx > 26 && (e.wall !== 0 || !groundAhead(w.map, e, e.facing));
    if (blocked || (dy < -40 && dx < 90 && w.rng.chance(0.06))) {
      e.vy = -8.4;
      e.vx = e.facing * speed * 1.5;
      e.grounded = false;
    } else if (dy > 40 && dx < 60) e.drop = 6;
  } else if (e.state === 'guard') {
    e.vx *= 0.7;
    if (e.t > GUARD_TIME) go(e, 'roam');
  } else if (e.state === 'windup') {
    e.vx *= 0.8;
    if (e.t < 10) face(e, f);
    if (e.t >= INVADER_WINDUP[e.pattern]) go(e, 'strike');
  } else if (e.state === 'strike') {
    if (e.pattern === 'thrust') {
      e.vx = e.t < 12 ? e.facing * 6.5 : e.vx * 0.8;
      if (e.t < 12) swipe(w, e, 38, 14, 1.1, 30, 8);
      if (e.t > 18) go(e, 'recover');
    } else if (e.pattern === 'crush') {
      if (e.t === 1) e.vx = e.facing * 3;
      e.vx *= 0.9;
      if (e.t < 7) swipe(w, e, 46, 34, 1.6, 48);
      if (e.t > 16) go(e, 'recover');
    } else {
      if (e.t === 1 || e.t === SECOND_CUT) {
        e.struck.clear();
        e.vx = e.facing * 3.4;
      }
      e.vx *= 0.88;
      if (e.t < 6) swipe(w, e, 36, 26, 0.7, 30);
      if (e.t >= SECOND_CUT && e.t < SECOND_CUT + 6) swipe(w, e, 38, 28, 0.9, 42);
      if (e.t > SECOND_CUT + 12) go(e, 'recover');
    }
  } else {
    e.vx *= 0.8;
    // Time to punish what was dodged.
    if (e.t > (e.pattern === 'crush' ? 42 : 30)) {
      go(e, 'roam');
      e.rest = 26 + w.rng.int(0, 24);
    }
  }
}
