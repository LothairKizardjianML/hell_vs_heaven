import {
  drawCharger,
  drawDigger,
  drawFlyer,
  drawHopper,
  drawMound,
  type BeastAnim,
} from './beasts';
import { drawFigure } from './figure';
import { heroKit, type Body } from './heroes';
import { sprite, type Sprite } from './pixels';
import { ANIMS, ANIM_FRAMES, PLANTED, type Actor, type AnimId } from './poses';
import { drawRig, type Look } from './rig';
import type { Faction } from '../content/factions';
import type { Weapon } from '../content/weapons';

const rigs = new WeakMap<Look | Body, Map<string, Sprite>>();
const heroes = new Map<string, Body>();
const PLAIN: Actor = { stance: {}, trail: () => null };
const beasts = new Map<string, Sprite>();

/** One frame of a two-legged character, drawn on first use. `t` runs 0 to 1. */
export function rigFrame(look: Look | Body, anim: AnimId, t: number, loops = false): Sprite {
  const n = ANIM_FRAMES[anim];
  const i = loops
    ? ((Math.floor(t * n) % n) + n) % n
    : Math.min(n - 1, Math.max(0, Math.round(t * (n - 1))));
  let frames = rigs.get(look);
  if (!frames) rigs.set(look, (frames = new Map()));
  const key = anim + i;
  let s = frames.get(key);
  if (!s) {
    const k = loops ? i / n : n === 1 ? 0 : i / (n - 1);
    s =
      'thigh' in look
        ? drawFigure(look, ANIMS[anim](k, look.actor), PLANTED.has(anim)).sprite()
        : sprite(
            drawRig(look, ANIMS[anim](k, PLAIN), PLANTED.has(anim)),
            look.frame[2],
            look.frame[3],
          );
    frames.set(key, s);
  }
  return s;
}

export function heroFor(faction: Faction, alt: boolean, weapon: Weapon): Body {
  const key = `${faction}${alt}${weapon.cls}${weapon.rarity}`;
  let look = heroes.get(key);
  if (!look) heroes.set(key, (look = heroKit(faction, alt, weapon)));
  return look;
}

function beast(key: string, make: () => Sprite): Sprite {
  let s = beasts.get(key);
  if (!s) beasts.set(key, (s = make()));
  return s;
}

const frame = (t: number, n: number): number => ((Math.floor(t * n) % n) + n) % n;

export function chargerFrame(f: Faction, anim: BeastAnim, t: number): Sprite {
  const i = frame(t, 8);
  return beast(`c${f}${anim}${i}`, () => sprite(drawCharger(f, anim, i / 8), 32, 39));
}

export function flyerFrame(f: Faction, anim: BeastAnim, t: number): Sprite {
  const i = frame(t, 8);
  return beast(`f${f}${anim}${i}`, () => sprite(drawFlyer(f, anim, i / 8), 32, 36));
}

export function hopperFrame(f: Faction, squash: number, t: number): Sprite {
  const q = Math.round(squash * 3);
  const i = frame(t, 6);
  return beast(`h${f}${q}${i}`, () => sprite(drawHopper(f, q / 3, i / 6), 24, 35));
}

export function diggerFrame(anim: BeastAnim, t: number): Sprite {
  const i = frame(t, 8);
  return beast(`d${anim}${i}`, () => sprite(drawDigger(anim, i / 8), 32, 66));
}

export const moundSprite = (wide: number): Sprite =>
  beast(`m${wide}`, () => sprite(drawMound(wide), 24, 14));

/** Frames to draw ahead of time, a few at each step. */
let ahead: (() => void)[] = [];

/** Puts a character's animations in line to be drawn before they are needed. */
export function prepare(look: Look | Body, anims: readonly AnimId[], first = false): void {
  const jobs = anims.flatMap((id) => {
    const n = ANIM_FRAMES[id];
    const loops = LOOPING.has(id);
    return Array.from({ length: n }, (_, i) => () => {
      rigFrame(look, id, loops ? i / n + 1e-6 : n === 1 ? 0 : i / (n - 1), loops);
    });
  });
  ahead = first ? [...jobs, ...ahead] : [...ahead, ...jobs];
}

/** Draws waiting frames until `ms` milliseconds have gone by. */
export function drawAhead(ms: number): void {
  const end = performance.now() + ms;
  while (ahead.length > 0 && performance.now() < end) ahead.shift()!();
}

/** Draws every frame a fighter can need, so that none is made mid-fight. */
export function preloadHero(look: Body): void {
  for (const id of Object.keys(ANIMS) as AnimId[]) {
    const n = ANIM_FRAMES[id];
    const loops = LOOPING.has(id);
    for (let i = 0; i < n; i++)
      rigFrame(look, id, loops ? i / n + 1e-6 : n === 1 ? 0 : i / (n - 1), loops);
  }
}

export const LOOPING = new Set<AnimId>(['idle', 'run', 'fall', 'glide', 'win', 'hurt']);
