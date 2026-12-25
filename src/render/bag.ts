import { EVOLVED, choiceArt, drawIcon, panel, rect } from './ui';
import type { View } from './world-view';
import { paragraph, text } from '../art/font';
import { drawRite } from '../art/rite-icons';
import { FACTIONS } from '../content/factions';
import { RITES } from '../content/rites';
import { RIPE, SKILLS, isFused, topRank, type SkillId } from '../content/skills';
import { RELICS } from '../content/upgrades';
import { RARITY_COLORS, WEAPON_SPECS, affixText, isWeaponClass } from '../content/weapons';
import { clamp } from '../core/math';
import type { Input } from '../input/input';
import { ROW, forgeRows, spotAt, type BagView, type Spot } from '../sim/bag';
import { matesIn, skillName, type Build } from '../sim/build';
import {
  BAG_SLOTS,
  RELIC_SLOTS,
  UNION_PRICE,
  describeItem,
  forgeHints,
  itemsOf,
  rarityOf,
  worthOf,
  type Fusion,
  type Item,
} from '../sim/items';

type G = CanvasRenderingContext2D;

const W = 300;
const H = 318;
const CELL = 34;
const STEP = CELL + 10;
/** How many fusions are in sight at once. */
const SHOWN = 3;

/** What a player knows, wears and carries, over their own half of the screen. */
export function drawBag(
  g: G,
  view: View,
  v: BagView,
  b: Build,
  input: Input,
  player: 0 | 1,
  time: number,
): void {
  const fac = FACTIONS[b.faction];
  const k = clamp(v.t / 8, 0, 1);
  rect(g, view.x, view.y, view.w, view.h, 0x080606, 0.66 * k);
  const x0 = view.x + (view.w - W) / 2;
  const y0 = view.y + (view.h - H) / 2 + 2;
  const mid = x0 + W / 2;
  panel(g, x0, y0, W, H, fac.color, true);
  const spot = spotAt(v, b);
  /** Four corners close in on what is meant. */
  const mark = (x: number, y: number, w: number, h: number): void => {
    const d = 2 + (time % 0.8 < 0.4 ? 1 : 0);
    for (const [cx, sx] of [
      [x - d, 1],
      [x + w + d, -1],
    ])
      for (const [cy, sy] of [
        [y - d, 1],
        [y + h + d, -1],
      ]) {
        rect(g, sx > 0 ? cx : cx - 6, cy - (sy > 0 ? 0 : 1), 6, 1, 0xffe8b8);
        rect(g, cx - (sx > 0 ? 0 : 1), sy > 0 ? cy : cy - 6, 1, 6, 0xffe8b8);
      }
  };

  const cell = (i: Item | null, row: number, col: number, y: number): void => {
    const x = x0 + 14 + col * STEP + (row === ROW.worn && col > 0 ? 12 : 0);
    const on = v.row === row && v.col === col;
    const color = i ? RARITY_COLORS[rarityOf(i)] : 0x6a5a40;
    panel(g, x, y, CELL, CELL, color, on);
    if (i) {
      rect(g, x + 3, y + 3, CELL - 6, CELL - 6, color, on ? 0.26 : 0.13);
      choiceArt(g, i, b.faction, x + CELL / 2, y + CELL / 2, 1.4);
      if (i === v.held) rect(g, x + 3, y + 3, CELL - 6, CELL - 6, 0xffffff, 0.25);
    }
    const part =
      i && spot.kind === 'fusion' && [spot.fusion.a, spot.fusion.b].some((o) => alike(o, i));
    if (on || part) mark(x, y, CELL, CELL);
  };

  const spell = (slot: number, y: number): void => {
    const s = b.skills[slot];
    const x = x0 + 14 + slot * STEP;
    const on = v.row === ROW.spells && v.col === slot;
    panel(g, x, y, CELL, 28, s ? (isFused(s.id) ? EVOLVED : fac.color) : 0x6a5a40, on);
    if (s) {
      drawIcon(g, s.id, x + CELL / 2 - 9, y + 3);
      const n = topRank(s.id);
      for (let i = 0; i < n; i++)
        rect(g, x + CELL / 2 - n * 4 + i * 8, y + 23, 6, 2, i < s.rank ? 0xffe070 : 0x3a322a);
      if (slot === v.moving) rect(g, x + 3, y + 3, CELL - 6, 22, 0xffffff, 0.25);
    }
    const part = spot.kind === 'union' && spot.union.slots.includes(slot);
    if (on || part) mark(x, y, CELL, 28);
    // The button that casts it.
    const key = input.label(player, `Skill${(slot + 1) as 1 | 2 | 3}`);
    text(g, key, x + CELL + 1, y + 1, { color: 0x8c7c60 });
  };

  const [spells, worn, bag] = [y0 + 19, y0 + 63, y0 + 113];
  text(g, 'Spells', x0 + 14, spells - 11, { color: fac.pale });
  text(g, `${b.coins} ${fac.soul}`, x0 + W - 12, spells - 11, { align: 'right', color: 0xffe9a0 });
  b.skills.forEach((_, i) => spell(i, spells));
  text(g, 'Worn', x0 + 14, worn - 11, { color: fac.pale });
  cell({ kind: 'weapon', weapon: b.weapon }, ROW.worn, 0, worn);
  for (let i = 0; i < RELIC_SLOTS; i++)
    cell(b.relics[i] ? { kind: 'relic', id: b.relics[i] } : null, ROW.worn, i + 1, worn);
  text(g, 'Bag', x0 + 14, bag - 11, { color: fac.pale });
  for (let i = 0; i < BAG_SLOTS; i++) cell(b.bag[i] ?? null, ROW.bag, i, bag);
  if (b.spill) {
    text(g, 'No room', x0 + 14 + BAG_SLOTS * STEP, bag - 11, { color: 0xff8a6a });
    cell(b.spill, ROW.bag, BAG_SLOTS, bag);
  }

  let y = bag + CELL + 6;
  // The list scrolls to keep the chosen one in sight.
  const from = Math.max(0, v.row - ROW.forge - SHOWN + 1);
  forgeRows(b).forEach((f, i) => {
    if (i < from || i >= from + SHOWN) return;
    const on = v.row === i + ROW.forge;
    const spells = f.kind === 'union';
    const color = spells ? EVOLVED : RARITY_COLORS[4];
    const price = spells ? UNION_PRICE : f.fusion.price;
    panel(g, x0 + 14, y, W - 28, 17, color, on);
    if (on) rect(g, x0 + 18, y + 2, W - 36, 13, color, 0.2);
    const name = spells ? `Fuse into ${SKILLS[f.union.makes].name}` : nameOf(f.fusion);
    text(g, name, x0 + 22, y + 5, { color: on ? 0xffffff : spells ? 0xffe0a8 : 0xffb09a });
    text(g, `${price} ${fac.soul}`, x0 + W - 22, y + 5, {
      align: 'right',
      color: b.coins >= price ? 0xffe9a0 : 0xff6a5a,
    });
    y += 19;
  });

  y += 3;
  if (spot.kind === 'spell') {
    const s = b.skills[spot.slot];
    if (s) spellInfo(g, b, s.id, s.rank, x0, y);
    else text(g, 'An empty slot', x0 + 14, y, { color: 0x8c7c60 });
  } else if (spot.kind === 'union') spellInfo(g, b, spot.union.makes, 1, x0, y, spot.union.slots);
  const item = itemUnder(spot, b);
  if (item) {
    const d = describeItem(item);
    const color = RARITY_COLORS[d.rarity];
    text(g, d.title, x0 + 14, y, { color: 0xffffff });
    text(g, d.tag, x0 + W - 14, y, { align: 'right', color });
    y += 13 + paragraph(g, d.text, x0 + 14, y + 13, W - 28, { color: 0xc4b8a0 });
    const have = itemsOf(b);
    for (const h of forgeHints(item, b.faction)) {
      const done = have.some((o) => (o.kind === 'relic' ? o.id : o.weapon.cls) === h.needs);
      const name = isWeaponClass(h.needs) ? WEAPON_SPECS[h.needs].name : RELICS[h.needs].name;
      text(g, `+ ${name} = ${h.makes}`, x0 + 14, (y += 3), { color: done ? 0xffb09a : 0x8c7c60 });
      y += 8;
    }
  }

  const act = input.label(player, 'Attack');
  const stop = input.label(player, 'Dash');
  const hint = v.held
    ? `Choose the relic to replace. ${stop} to cancel`
    : v.moving !== null
      ? `Choose the slot to swap with. ${stop} to cancel`
      : [
          ...actionOf(spot, b).map((a) => `${act}: ${a}`),
          ...(spot.kind === 'bag' && spot.item
            ? [`${input.label(player, 'Heavy')}: sell for ${worthOf(spot.item)}`]
            : []),
          `${input.label(player, 'Bag')}: close`,
        ].join('   ');
  text(g, hint, mid, y0 + H - 13, { align: 'center', color: 0xb0a48c });
}

/** What a spell does at its rank, and what it can be fused with. */
function spellInfo(
  g: G,
  b: Build,
  id: SkillId,
  rank: number,
  x0: number,
  y: number,
  slots?: readonly [number, number],
): void {
  const s = SKILLS[id];
  const learned = s.ranks.slice(0, rank - 1).map((r) => `${r}.`);
  text(g, s.name, x0 + 14, y, { color: 0xffffff });
  const parts = slots?.map((i) => b.skills[i]).filter((o) => o !== null);
  text(
    g,
    parts ? parts.map(skillName).join(' + ') : `Rank ${rank} of ${topRank(id)}`,
    x0 + W - 14,
    y,
    {
      align: 'right',
      color: isFused(id) ? EVOLVED : 0xffe070,
    },
  );
  y += 13;
  y += paragraph(g, [s.text, ...learned].join(' '), x0 + 14, y, W - 28, { color: 0xc4b8a0 });
  for (const r of slots ? [] : (b.skills.find((o) => o?.id === id)?.rites ?? [])) {
    drawRite(g, r, x0 + 17, y + 3);
    text(g, RITES[r].name, x0 + 31, y + 2, { color: EVOLVED });
    y += 13;
  }
  for (const m of matesIn(b, id, rank)) {
    const wait = m.known && !m.ripe ? `, both at rank ${RIPE}` : '';
    text(g, `+ ${SKILLS[m.with].name} = ${SKILLS[m.makes].name}${wait}`, x0 + 14, (y += 3), {
      color: m.ripe ? 0xffdc80 : m.known ? 0xd0b078 : 0x8c7c60,
    });
    y += 8;
  }
}

/** Whether two entries stand for one and the same thing. */
const alike = (a: Item, b: Item): boolean =>
  a.kind === 'relic'
    ? b.kind === 'relic' && a.id === b.id
    : b.kind === 'weapon' && a.weapon === b.weapon;

function nameOf(f: Fusion): string {
  if (!f.trait || f.b.kind !== 'weapon' || f.makes.kind !== 'weapon')
    return `Fuse into ${describeItem(f.makes).title}`;
  return `Melt ${WEAPON_SPECS[f.b.weapon.cls].name}: ${affixText(f.makes.weapon, f.trait)}`;
}

function itemUnder(s: Spot, b: Build): Item | null {
  switch (s.kind) {
    case 'weapon':
      return { kind: 'weapon', weapon: b.weapon };
    case 'relic':
      return b.relics[s.slot] ? { kind: 'relic', id: b.relics[s.slot] } : null;
    case 'bag':
      return s.item;
    case 'fusion':
      return s.fusion.makes;
    case 'spell':
    case 'union':
      return null;
  }
}

/** What the main button would do, if anything. */
function actionOf(s: Spot, b: Build): string[] {
  switch (s.kind) {
    case 'weapon':
      return [];
    case 'relic':
      return b.relics[s.slot] && b.bag.length < BAG_SLOTS ? ['take off'] : [];
    case 'bag':
      return s.item ? [s.item.kind === 'weapon' ? 'wield' : 'wear'] : [];
    case 'spell':
      return b.skills[s.slot] ? ['move'] : [];
    case 'union':
      return b.coins >= UNION_PRICE ? ['fuse'] : [];
    case 'fusion':
      return b.coins >= s.fusion.price ? [s.fusion.trait ? 'melt' : 'fuse'] : [];
  }
}
