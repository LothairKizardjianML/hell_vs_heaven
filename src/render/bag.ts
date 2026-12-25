import { choiceArt, panel, rect } from './ui';
import type { View } from './world-view';
import { paragraph, text } from '../art/font';
import { FACTIONS } from '../content/factions';
import { RELICS } from '../content/upgrades';
import { RARITY_COLORS, WEAPON_SPECS, affixText, isWeaponClass } from '../content/weapons';
import { clamp } from '../core/math';
import type { Input } from '../input/input';
import { spotAt, type BagView, type Spot } from '../sim/bag';
import type { Build } from '../sim/build';
import {
  BAG_SLOTS,
  RELIC_SLOTS,
  describeItem,
  forgeHints,
  fusionsOf,
  itemsOf,
  rarityOf,
  worthOf,
  type Fusion,
  type Item,
} from '../sim/items';

type G = CanvasRenderingContext2D;

const W = 300;
const H = 272;
const CELL = 38;

/** What a player wears and carries, over their own half of the screen. */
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
  const y0 = view.y + (view.h - H) / 2 + 10;
  const mid = x0 + W / 2;
  panel(g, x0, y0, W, H, fac.color, true);
  const spot = spotAt(v, b);

  const cell = (i: Item | null, row: number, col: number, y: number): void => {
    const x = x0 + 14 + col * (CELL + 8) + (row === 0 && col > 0 ? 12 : 0);
    const on = v.row === row && v.col === col;
    const color = i ? RARITY_COLORS[rarityOf(i)] : 0x6a5a40;
    panel(g, x, y, CELL, CELL, color, on);
    if (i) {
      rect(g, x + 3, y + 3, CELL - 6, CELL - 6, color, on ? 0.26 : 0.13);
      choiceArt(g, i, b.faction, x + CELL / 2, y + CELL / 2, 1.5);
      if (i === v.held) rect(g, x + 3, y + 3, CELL - 6, CELL - 6, 0xffffff, 0.25);
    }
    const part =
      i && spot.kind === 'fusion' && [spot.fusion.a, spot.fusion.b].some((o) => alike(o, i));
    if (on || part) {
      // Four corners close in on what is meant.
      const d = 2 + (time % 0.8 < 0.4 ? 1 : 0);
      for (const [cx, sx] of [
        [x - d, 1],
        [x + CELL + d, -1],
      ])
        for (const [cy, sy] of [
          [y - d, 1],
          [y + CELL + d, -1],
        ]) {
          rect(g, sx > 0 ? cx : cx - 6, cy - (sy > 0 ? 0 : 1), 6, 1, 0xffe8b8);
          rect(g, cx - (sx > 0 ? 0 : 1), sy > 0 ? cy : cy - 6, 1, 6, 0xffe8b8);
        }
    }
  };

  text(g, 'Worn', x0 + 14, y0 + 10, { color: fac.pale });
  text(g, `${b.coins} ${fac.soul}`, x0 + W - 12, y0 + 10, { align: 'right', color: 0xffe9a0 });
  cell({ kind: 'weapon', weapon: b.weapon }, 0, 0, y0 + 22);
  for (let i = 0; i < RELIC_SLOTS; i++)
    cell(b.relics[i] ? { kind: 'relic', id: b.relics[i] } : null, 0, i + 1, y0 + 22);
  text(g, 'Bag', x0 + 14, y0 + 68, { color: fac.pale });
  for (let i = 0; i < BAG_SLOTS; i++) cell(b.bag[i] ?? null, 1, i, y0 + 80);
  if (b.spill) {
    text(g, 'No room', x0 + 14 + 4 * (CELL + 8), y0 + 68, { color: 0xff8a6a });
    cell(b.spill, 1, BAG_SLOTS, y0 + 80);
  }

  let y = y0 + 126;
  // Three rows fit; the list scrolls to keep the chosen one in sight.
  const from = Math.max(0, v.row - 4);
  fusionsOf(b).forEach((f, i) => {
    if (i < from || i > from + 2) return;
    const on = v.row === i + 2;
    const color = RARITY_COLORS[4];
    panel(g, x0 + 14, y, W - 28, 17, color, on);
    if (on) rect(g, x0 + 18, y + 2, W - 36, 13, color, 0.2);
    text(g, nameOf(f), x0 + 22, y + 5, {
      color: on ? 0xffffff : 0xffb09a,
    });
    text(g, `${f.price} ${fac.soul}`, x0 + W - 22, y + 5, {
      align: 'right',
      color: b.coins >= f.price ? 0xffe9a0 : 0xff6a5a,
    });
    y += 19;
  });

  const item = itemUnder(spot, b);
  if (item) {
    const d = describeItem(item);
    const color = RARITY_COLORS[d.rarity];
    y += 3;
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
  const hint = v.held
    ? `Choose the relic to replace. ${input.label(player, 'Dash')} to cancel`
    : [
        ...actionOf(spot, b).map((a) => `${act}: ${a}`),
        ...(spot.kind === 'bag' && spot.item
          ? [`${input.label(player, 'Heavy')}: sell for ${worthOf(spot.item)}`]
          : []),
        `${input.label(player, 'Bag')}: close`,
      ].join('   ');
  text(g, hint, mid, y0 + H - 14, { align: 'center', color: 0xb0a48c });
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
    case 'fusion':
      return b.coins >= s.fusion.price ? [s.fusion.trait ? 'melt' : 'fuse'] : [];
  }
}
