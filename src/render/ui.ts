import { paragraph, text, tall } from '../art/font';
import { icon, weaponArt, type IconId } from '../art/icons';
import { css, mix, shade } from '../art/pixels';
import { drawRite } from '../art/rite-icons';
import { DECREES, type Decree } from '../content/decrees';
import { FACTIONS, type Faction } from '../content/factions';
import { SKILLS, type SpellId } from '../content/skills';
import { RARITY_COLORS } from '../content/weapons';
import { clamp, easeOut } from '../core/math';
import { describeChoice, melds, needsSlot, type Build, type Choice, type Mate } from '../sim/build';
import { drawMates } from './spell-cards';
import type { Item } from '../sim/items';

type G = CanvasRenderingContext2D;

export const rect = (g: G, x: number, y: number, w: number, h: number, c: number, a = 1): void => {
  g.fillStyle = css(c, a);
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

/** A framed box with cut corners, in a faction's colours or a plain one. */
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
  const back = mix(shade(color, 0.13), 0x0c0a0a, 0.6);
  rect(g, x + 2, y, w - 4, h, back, alpha);
  rect(g, x, y + 2, 2, h - 4, back, alpha);
  rect(g, x + w - 2, y + 2, 2, h - 4, back, alpha);
  const line = lit ? mix(color, 0xffe8b0, 0.45) : mix(shade(color, 0.6), 0x6a5836, 0.5);
  rect(g, x + 2, y, w - 4, 1, line);
  rect(g, x + 2, y + h - 1, w - 4, 1, shade(line, 0.7));
  rect(g, x, y + 2, 1, h - 4, line);
  rect(g, x + w - 1, y + 2, 1, h - 4, shade(line, 0.7));
  for (const [cx, cy] of [
    [1, 1],
    [w - 2, 1],
    [1, h - 2],
    [w - 2, h - 2],
  ])
    rect(g, x + cx, y + cy, 1, 1, line);
  if (lit) {
    rect(g, x + 3, y + 2, w - 6, 1, color, 0.5);
    rect(g, x + 3, y + h - 3, w - 6, 1, color, 0.3);
  }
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
  rect(g, x - 1, y - 1, w + 2, h + 2, 0x0c0908);
  rect(g, x, y, w, h, shade(color, 0.22));
  const fill = Math.round(w * clamp(k, 0, 1));
  rect(g, x, y, fill, h, color);
  rect(g, x, y, fill, 1, mix(color, 0xffffff, 0.45));
  if (h > 3) rect(g, x, y + h - 1, fill, 1, shade(color, 0.7));
}

export function drawIcon(g: G, id: IconId, x: number, y: number, scale = 1): void {
  const img = icon(id);
  g.drawImage(img, Math.round(x), Math.round(y), img.width * scale, img.height * scale);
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
    const img = weaponArt(c.weapon.cls, faction, c.weapon.rarity);
    const s = scale * 0.75;
    g.drawImage(
      img,
      Math.round(cx - (img.width * s) / 2),
      Math.round(cy - (img.height * s) / 2),
      img.width * s,
      img.height * s,
    );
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
  drawIcon(g, id, cx - 9 * scale, cy - 9 * scale, scale);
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
  text(g, title, mid, y0 - 30, { align: 'center', scale: 2, color: pale, alpha: k });

  cards.forEach((d, i) => {
    const on = i === sel && t > 12;
    const slide = (1 - easeOut(clamp((t - i * 4) / 16, 0, 1))) * 60;
    const { color } = d;
    const x = x0 + i * (cw + gap);
    const y = y0 + slide - (on ? 5 : 0);
    g.globalAlpha = clamp((t - i * 4) / 12, 0, 1);
    panel(g, x, y, cw, ch, color, on);
    rect(g, x + 4, y + 6, cw - 8, pic, color, on ? 0.2 : 0.1);
    d.art(x + cw / 2, y + 6 + pic / 2, (on ? 2.5 : 2) * (pic < PICTURE ? 0.6 : 1));
    let ty = y + pic + 13;
    ty +=
      paragraph(g, d.title, x + cw / 2, ty, cw - pad * 2, {
        align: 'center',
        color: on ? 0xffffff : 0xe4dac4,
      }) + 1;
    ty +=
      paragraph(g, d.tag, x + cw / 2, ty, cw - pad * 2, {
        align: 'center',
        color: mix(color, 0xffffff, 0.15),
      }) + 5;
    ty +=
      paragraph(g, d.text, x + cw / 2, ty, cw - pad * 2, { align: 'center', color: 0xc4b8a0 }) + 5;
    if (d.mates) {
      drawMates(g, d.mates, x + cw / 2, ty);
      ty += MATES;
    }
    if (d.bond) {
      rect(g, x + pad + 8, ty - 2, cw - pad * 2 - 16, 1, 0xd8b060, d.bond.done ? 0.9 : 0.3);
      paragraph(g, d.bond.text, x + cw / 2, ty + 3, cw - pad * 2, {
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
    if (more) rect(g, x + 2, y + 21, 20, 1, 0xffffff, 0.9);
    else if (k > 0) {
      // While a second cast is kept, what still has to come back only casts a light shadow.
      rect(g, x + 2, y + 2, 20, Math.ceil(20 * k), 0x080606, spare ? 0.35 : 0.74);
      rect(g, x + 2, y + 2 + Math.ceil(20 * k), 20, 1, 0xffffff, 0.6);
    }
    if (spare) rect(g, x + 3, y + 3, 4, 4, 0xffffff, 0.95);
    for (let i = 0; i < rites; i++) rect(g, x + 25, y + 3 + i * 5, 2, 3, EVOLVED);
    // A fused spell has two long pips, the others three.
    const n = fused ? 2 : 3;
    const w = fused ? 9 : 6;
    for (let i = 0; i < n; i++)
      rect(
        g,
        x + 2 + i * (w + (fused ? 2 : 1)),
        y + 25,
        w,
        2,
        i < rank ? (fused ? EVOLVED : 0xffe070) : 0x3a322a,
      );
  }
  if (key) text(g, key, x + 12, y - 9, { align: 'center', color: 0xd4c8ac });
}

/** A strip of colour that fades out to both sides, with a hairline above and below. */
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
  const x = Math.round(cx - w / 2);
  const fade = (a: number, c: number): CanvasGradient => {
    const f = g.createLinearGradient(x, 0, x + w, 0);
    f.addColorStop(0, css(c, 0));
    f.addColorStop(0.3, css(c, a));
    f.addColorStop(0.7, css(c, a));
    f.addColorStop(1, css(c, 0));
    return f;
  };
  g.fillStyle = fade(alpha, color);
  g.fillRect(x, Math.round(y), w, h);
  if (!lines) return;
  g.fillStyle = fade(Math.min(1, alpha * 2), mix(color, 0xfff0c0, 0.4));
  g.fillRect(x, Math.round(y), w, 1);
  g.fillRect(x, Math.round(y) + h - 1, w, 1);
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
    if (on) band(g, cx, top, 230, step - 4, 0xc89440, 0.42 + Math.sin(time * 3) * 0.08);
    text(g, label, cx, top + (step - 4 - 7) / 2, {
      align: 'center',
      color: on ? 0xfff4d4 : 0xb0a48c,
    });
  });
}

/** Rounds won so far, as filled squares out of the number needed. */
export function drawPips(
  g: G,
  cx: number,
  y: number,
  won: number,
  target: number,
  color: number,
): void {
  const x0 = cx - (target * 11 - 3) / 2;
  for (let i = 0; i < target; i++) {
    rect(g, x0 + i * 11, y, 8, 8, 0x0c0908);
    rect(g, x0 + i * 11 + 1, y + 1, 6, 6, i < won ? color : 0x3a322a);
  }
}

export const clock = (frames: number): string => {
  const s = Math.max(0, Math.ceil(frames / 60));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
