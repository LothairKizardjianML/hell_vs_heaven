import { measure, paragraph, text, tall } from '../art/font';
import { FRAME_PAD, brush, frame, gem, pointer, post, rosette, rule, trough } from '../art/frames';
import { ARM_SIZE, SIZE, icon, weaponArt, type IconId } from '../art/icons';
import { DENSITY, css, mix } from '../art/pixels';
import type { AnimId } from '../art/poses';
import type { Doll } from '../puppet/doll';
import { Puppet } from '../puppet/puppet';
import { titleWidth } from '../art/titles';
import { drawRite } from '../art/rite-icons';
import { DECREES, type Decree } from '../content/decrees';
import { FACTIONS, type Faction } from '../content/factions';
import { SKILLS, type SpellId } from '../content/skills';
import { RARITY_COLORS, type Weapon } from '../content/weapons';
import { clamp, easeOut } from '../core/math';
import { describeChoice, melds, needsSlot, type Build, type Choice, type Mate } from '../sim/build';
import { drawMates } from './spell-cards';
import type { Item } from '../sim/items';

type G = CanvasRenderingContext2D;

/** Keeps a place on the grid of pixels that all pictures share. */
const snap = (v: number): number => Math.round(v * DENSITY) / DENSITY;

/** Draws a picture made at two pixels to a unit, with its corner at (x, y). */
const lay = (g: G, img: HTMLCanvasElement, x: number, y: number): void =>
  g.drawImage(img, snap(x), snap(y), img.width / DENSITY, img.height / DENSITY);

export const rect = (g: G, x: number, y: number, w: number, h: number, c: number, a = 1): void => {
  g.fillStyle = css(c, a);
  const [l, t] = [snap(x), snap(y)];
  g.fillRect(l, t, snap(x + w) - l, snap(y + h) - t);
};

/**
 * Dark stone in a metal frame, in a faction's colours or a plain one. Small ones are sockets, low
 * ones strips for a line of text, and all others tablets with a moulding.
 */
export function panel(
  g: G,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
  lit = false,
  alpha = 0.94,
): void {
  const { field, rim } = frame(snap(w), snap(h), color, lit);
  const old = g.globalAlpha;
  g.globalAlpha = old * alpha;
  lay(g, field, x - FRAME_PAD, y - FRAME_PAD);
  g.globalAlpha = old;
  lay(g, rim, x - FRAME_PAD, y - FRAME_PAD);
}

export function bar(
  g: G,
  x: number,
  y: number,
  w: number,
  h: number,
  k: number,
  color: number,
): void {
  lay(g, trough(snap(w), h), x - 5, y - 5);
  const fill = snap(w * clamp(k, 0, 1));
  if (fill <= 0) return;
  rect(g, x, y, fill, h, color);
  rect(g, x, y, fill, h > 4 ? 1 : 0.5, mix(color, 0xffe8d0, 0.45));
  if (h > 2) rect(g, x, y + h * 0.62, fill, h * 0.38, mix(color, 0x1c0a14, 0.34));
  // Its end is where the eye goes.
  rect(g, x + fill - 0.5, y, 0.5, h, mix(color, 0xffffff, 0.75));
}

/** Sizes that pictures are carved in. Others would blur the grid of pixels they all share. */
const carved = (scale: number): number => Math.max(1, Math.round(scale * 2)) / 2;

export function drawIcon(g: G, id: IconId, x: number, y: number, scale = 1): void {
  const k = carved(scale);
  g.drawImage(icon(id, k), snap(x), snap(y), SIZE * k, SIZE * k);
}

/** A weapon as a picture with its middle at a point, about `wide` units across. */
export function drawPrizeArm(
  g: G,
  w: Pick<Weapon, 'cls' | 'rarity'>,
  side: Faction,
  cx: number,
  cy: number,
  wide: number,
): void {
  const k = Math.round((wide / ARM_SIZE) * 14) / 14;
  const s = ARM_SIZE * k;
  g.drawImage(weaponArt(w.cls, side, w.rarity, k), snap(cx - s / 2), snap(cy - s / 2), s, s);
}

/** Picks the picture that stands for a card. */
export function choiceArt(
  g: G,
  c: Choice | Item,
  faction: Faction,
  cx: number,
  cy: number,
  scale: number,
  /** Whose card it is, to show the spell that a rite is for. */
  build?: Build,
): void {
  if (c.kind === 'weapon') {
    const k = carved(scale * 0.8);
    const s = ARM_SIZE * k;
    const img = weaponArt(c.weapon.cls, faction, c.weapon.rarity, k);
    g.drawImage(img, snap(cx - s / 2), snap(cy - s / 2), s, s);
    return;
  }
  if (c.kind === 'rite') {
    const s = build?.skills[c.slot];
    if (s) drawIcon(g, s.id, cx - 9 * scale, cy - 9 * scale, scale);
    drawRite(g, c.rite, cx + 3 * scale, cy + 2 * scale, scale);
    return;
  }
  const id: IconId =
    c.kind === 'heal'
      ? 'heal'
      : c.kind === 'coins'
        ? faction === 'hell'
          ? 'coins'
          : 'halocoin'
        : c.kind === 'union'
          ? c.union.makes
          : c.id;
  const k = carved(scale);
  drawIcon(g, id, cx - (SIZE * k) / 2, cy - (SIZE * k) / 2, k);
}

/** The colour of a fused spell. */
export const EVOLVED = 0xffd27a;

/** The colour of a rarity, or the side's own for things without one. */
export const cardColor = (rarity: number | null, f: Faction): number =>
  rarity === null ? mix(FACTIONS[f].color, 0x8c8078, 0.45) : RARITY_COLORS[rarity];

interface View {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** What a card shows, whatever it stands for. */
interface Card {
  title: string;
  tag: string;
  text: string;
  color: number;
  /** How rare it is, from 0 to 4. */
  rank: number;
  bond?: { text: string; done: boolean };
  /** What a spell fuses with, shown as pictures. */
  mates?: readonly Mate[];
  art: (cx: number, cy: number, scale: number) => void;
}

/** The pick-one-of-three screen for upgrades, drawn over a player's own half. */
export function drawChoices(
  g: G,
  view: View,
  title: string,
  choices: readonly Choice[],
  sel: number,
  t: number,
  build: Build,
  hint: string,
  /** The slot pointed at while a new spell looks for a place. */
  swap: number | null = null,
): void {
  const cards = choices.map((c): Card => {
    const d = describeChoice(c, build);
    return {
      ...d,
      color: d.evolves ? EVOLVED : cardColor(d.rarity, build.faction),
      rank: d.evolves ? 3 : (d.rarity ?? 0),
      art: (cx, cy, scale) => choiceArt(g, c, build.faction, cx, cy, scale, build),
    };
  });
  drawCards(g, view, title, cards, sel, t, FACTIONS[build.faction].pale, swap === null ? hint : '');
  const card = choices[sel];
  if (swap !== null && card.kind === 'learn' && needsSlot(build, card))
    drawSwap(g, view, build, card.id, swap, hint);
}

/** Asks whose place a new spell should take. */
function drawSwap(g: G, view: View, b: Build, id: SpellId, slot: number, hint: string): void {
  const mid = view.x + view.w / 2;
  const y = view.y + view.h / 2 - 34;
  const w = Math.min(view.w - 8, 300);
  rect(g, view.x, view.y, view.w, view.h, 0x050303, 0.55);
  panel(g, mid - w / 2, y - 10, w, 98, 0xffb040);
  text(g, 'Which spell makes way?', mid, y, { align: 'center', color: 0xffe0b0 });
  b.skills.forEach((s, i) => {
    if (!s) return;
    const on = i === slot;
    const x = mid + (i - 1) * 40;
    panel(g, x - 13, y + 15, 26, 26, on ? 0xffb040 : 0x6a5836, on);
    drawIcon(g, s.id, x - 9, y + 19);
  });
  const old = b.skills[slot];
  if (old)
    text(g, `${SKILLS[old.id].name}, rank ${old.rank}`, mid, y + 48, {
      align: 'center',
      color: 0xffffff,
    });
  const makes = melds(b, id, slot);
  const then = makes ? `They fuse into ${SKILLS[makes].name}` : 'The new one inherits its rank';
  text(g, then, mid, y + 60, { align: 'center', color: makes ? EVOLVED : 0xb4a88c });
  text(g, hint, mid, y + 74, { align: 'center', color: 0xb0a48c });
}

/** The colour of Purgatory's own laws. */
export const DECREE_COLOR = 0xc8a8ff;
export const TROPHY_COLOR = 0xf0c850;

/** The same screen for the rule of the next duel. */
export function drawDecrees(
  g: G,
  view: View,
  title: string,
  decrees: readonly Decree[],
  sel: number,
  t: number,
  hint: string,
): void {
  const cards = decrees.map((id): Card => {
    const d = DECREES[id];
    return {
      title: `Decree of ${d.name}`,
      tag: 'Binds both fighters',
      text: d.text,
      color: DECREE_COLOR,
      rank: 2,
      art: (cx, cy, scale) => drawIcon(g, d.icon, cx - 9 * scale, cy - 9 * scale, scale),
    };
  });
  drawCards(g, view, title, cards, sel, t, DECREE_COLOR, hint);
}

/** Height of a card's picture, and what is left of it when there is much to read. */
const PICTURE = 50;
const SMALL_PICTURE = 30;
/** Room for the pictures of what a spell fuses with. */
const MATES = 26;
/** Cards taller than this get the small picture. */
const ROOMY = 200;

/** The least height that holds everything a card says, for a text width. */
export const cardHeight = (
  d: Pick<Card, 'title' | 'tag' | 'text' | 'bond' | 'mates'>,
  width: number,
): number =>
  PICTURE +
  13 +
  (tall(d.title, width) + 1) +
  (tall(d.tag, width) + 5) +
  (tall(d.text, width) + 5) +
  (d.mates ? MATES : 0) +
  (d.bond ? 3 + tall(d.bond.text, width) : 0) +
  3;

function drawCards(
  g: G,
  view: View,
  title: string,
  cards: readonly Card[],
  sel: number,
  t: number,
  pale: number,
  hint: string,
): void {
  const k = easeOut(clamp(t / 16, 0, 1));
  rect(g, view.x, view.y, view.w, view.h, 0x080606, 0.62 * k);
  const wide = view.w > 400;
  const cw = wide ? 142 : 100;
  const pad = 7;
  // As tall as the longest card needs, so that no text runs out at the bottom.
  const full = Math.max(wide ? 158 : 172, ...cards.map((d) => cardHeight(d, cw - pad * 2)));
  const pic = full > ROOMY ? SMALL_PICTURE : PICTURE;
  const ch = full - PICTURE + pic;
  const gap = wide ? 14 : 4;
  const x0 = view.x + (view.w - (cw * 3 + gap * 2)) / 2;
  // Never so low that the hint below runs into the skill slots.
  const slots = view.y + view.h - 53;
  const y0 = Math.min(view.y + (view.h - ch) / 2 + 8, slots - 8 - ch);
  const mid = view.x + view.w / 2;
  g.globalAlpha = k;
  band(g, mid, y0 - 41, Math.min(view.w, 460), 30, 0x080506, 0.8, false);
  g.globalAlpha = 1;
  text(g, title, mid, y0 - 33, { align: 'center', scale: 2, color: pale, alpha: k });

  cards.forEach((d, i) => {
    const on = i === sel && t > 12;
    const slide = (1 - easeOut(clamp((t - i * 4) / 16, 0, 1))) * 60;
    const { color } = d;
    const x = x0 + i * (cw + gap);
    const y = snap(y0 + slide - (on ? 5 : 0));
    const cx = x + cw / 2;
    const small = pic < PICTURE;
    g.globalAlpha = clamp((t - i * 4) / 12, 0, 1);
    panel(g, x, y, cw, ch, color, on);
    const r = small ? 17 : 27;
    lay(g, rosette(r, color, d.rank, on), cx - r - 1, y + 7 + pic / 2 - r - 1);
    d.art(cx, y + 7 + pic / 2, (on ? 2.5 : 2) * (small ? 0.6 : 1));
    let ty = y + pic + 13;
    ty +=
      paragraph(g, d.title, cx, ty, cw - pad * 2, {
        align: 'center',
        color: on ? 0xfffaf0 : 0xe4dac4,
      }) + 1;
    ty +=
      paragraph(g, d.tag, cx, ty, cw - pad * 2, {
        align: 'center',
        color: mix(color, 0xffffff, 0.15),
      }) + 5;
    ty += paragraph(g, d.text, cx, ty, cw - pad * 2, { align: 'center', color: 0xc8bca6 }) + 5;
    if (d.mates) {
      drawMates(g, d.mates, cx, ty);
      ty += MATES;
    }
    if (d.bond) {
      const line = rule(cw - pad * 2 - 16, d.bond.done ? 0xe8b850 : 0x6c5838);
      lay(g, line, cx - line.width / 4, ty - 5);
      paragraph(g, d.bond.text, cx, ty + 3, cw - pad * 2, {
        align: 'center',
        color: d.bond.done ? 0xffdc80 : 0x9c8c68,
      });
    }
    g.globalAlpha = 1;
  });
  text(g, hint, mid, Math.min(y0 + ch + 14, slots), { align: 'center', color: 0xb0a48c, alpha: k });
}

/** A spell slot with its cooldown sweep, its rank and its key. */
export function drawSkill(
  g: G,
  id: IconId | null,
  rank: number,
  fused: boolean,
  k: number,
  x: number,
  y: number,
  key: string,
  color: number,
  /** Whether a second press would do something. */
  more = false,
  /** How many rites it bears, and whether a second cast of it is kept. */
  rites = 0,
  spare = false,
): void {
  panel(g, x, y, 24, 24, more ? EVOLVED : color, id !== null && (k <= 0 || more || spare));
  if (id) {
    drawIcon(g, id, x + 3, y + 3);
    if (more) lay(g, rule(20, 0xffffff), x + 2, y + 20);
    else if (k > 0) {
      const left = snap(20 * k);
      // While a second cast is kept, what still has to come back only casts a light shadow.
      rect(g, x + 2, y + 2, 20, left, 0x080606, spare ? 0.35 : 0.74);
      rect(g, x + 2, y + 2 + left, 20, 0.5, 0xffe8c0, 0.8);
    }
    if (spare) lay(g, gem(2, 0xffffff), x + 2, y + 2);
    for (let i = 0; i < rites; i++) lay(g, gem(1.5, EVOLVED), x + 23.5, y + 3 + i * 5);
    // A fused spell has two stones, the others three.
    const n = fused ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const lit = i < rank;
      const stone = gem(fused ? 2 : 1.5, lit ? (fused ? EVOLVED : 0xffd860) : 0x3a322a);
      lay(g, stone, x + 12 + (i - (n - 1) / 2) * (fused ? 7 : 6) - stone.width / 4, y + 23.5);
    }
  }
  if (key) text(g, key, x + 12, y - 9, { align: 'center', color: 0xd4c8ac });
}

/** A strip of dry brush, torn at both ends, with a thin rule above and below. */
export function band(
  g: G,
  cx: number,
  y: number,
  w: number,
  h: number,
  color: number,
  alpha: number,
  lines = true,
): void {
  const old = g.globalAlpha;
  g.globalAlpha = old * Math.min(1, alpha);
  lay(g, brush(snap(w), snap(h), color), cx - w / 2, y);
  g.globalAlpha = old;
  if (!lines) return;
  const line = rule(snap(w * 0.9), mix(color, 0xe8c070, 0.6));
  lay(g, line, cx - (w * 0.9) / 2, y - 3.5);
  lay(g, line, cx - (w * 0.9) / 2, y + h - 3.5);
}

/** A thin rule with a stone in its middle, centred on a point. */
export function divider(g: G, cx: number, y: number, w: number, color = 0xb08c50): void {
  const line = rule(snap(w), color);
  lay(g, line, cx - w / 2, y - 3.5);
}

/**
 * A word called out over the fight. Its letters fall into place one by one, stand for `hold` frames
 * and drop away again.
 */
export function proclaim(
  g: G,
  word: string,
  y: number,
  scale: number,
  color: number,
  t: number,
  hold = Infinity,
): void {
  const size = scale * 7;
  const wide = titleWidth(word, size);
  const out = clamp((t - hold) / 16, 0, 1);
  if (t < 0 || out >= 1) return;
  const ink = Math.min(1, t / 8) * (1 - out);
  band(g, 320, y - size * 0.22, wide + size * 2.4, size * 1.44, 0x0a0607, 0.66 * ink, false);
  [...word].forEach((c, i) => {
    const k = clamp((t - i * 2) / 7, 0, 1);
    const dy = -((1 - k) ** 2) * size + out ** 2 * (14 + ((i * 7) % 5) * 6);
    const x = 320 - wide / 2 + titleWidth(word.slice(0, i), size);
    text(g, c, x, y + dy, { scale, color, edge: 0x1c0a0a, alpha: k * (1 - out) });
  });
}

/** The iron post between two halves of the screen. */
export const divide = (g: G, x: number, h: number): void => lay(g, post(h), x - 5, 0);

/** Whoever stands in a menu, by what they wear and how large they are. */
const standing = new Map<string, Puppet>();

/** A champion larger than life, for menus, with its feet at (x, y). */
export function drawChampion(
  g: G,
  doll: Doll,
  anim: AnimId,
  x: number,
  y: number,
  size: number,
  left = false,
): void {
  const id = `${doll.id}|${size}`;
  let who = standing.get(id);
  if (!who) standing.set(id, (who = new Puppet(doll, left ? 2 : 0)));
  const time = performance.now() / 1000;
  who.play(anim, time * 0.7 + (left ? 0.4 : 0));
  who.draw(g, { x, y, facing: left ? -1 : 1, time, size, floor: y });
}

export function menuList(
  g: G,
  items: readonly string[],
  sel: number,
  cx: number,
  y: number,
  time: number,
  step = 20,
): void {
  items.forEach((label, i) => {
    const on = i === sel;
    const top = y + i * step;
    const line = top + (step - 4 - 7) / 2;
    if (on) {
      const w = measure(label);
      const nod = snap(Math.sin(time * 5) * 1.2);
      band(g, cx, top - 1, w + 110, step - 2, 0x6e3c16, 0.72, false);
      const tip = pointer();
      lay(g, tip, cx - w / 2 - 30 + nod, line - 2);
      g.save();
      g.translate(snap(cx + w / 2 + 30) - nod, snap(line - 2));
      g.scale(-1, 1);
      lay(g, tip, 0, 0);
      g.restore();
    }
    text(g, label, cx, line, { align: 'center', color: on ? 0xfff4d4 : 0xb8ac94 });
  });
}

/** Rounds won so far, as cut stones out of the number needed. */
/** What is left of something, as cut stones in a row. */
export function drawStones(g: G, x: number, y: number, n: number, color: number, r = 3): void {
  for (let i = 0; i < n; i++) lay(g, gem(r, color), x + i * (r * 2 + 2) - 1, y - 1);
}

export function drawPips(
  g: G,
  cx: number,
  y: number,
  won: number,
  target: number,
  color: number,
): void {
  const x0 = cx - (target * 11 - 3) / 2;
  for (let i = 0; i < target; i++) lay(g, gem(4, i < won ? color : null), x0 + i * 11 - 1, y - 1);
}

export const clock = (frames: number): string => {
  const s = Math.max(0, Math.ceil(frames / 60));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
