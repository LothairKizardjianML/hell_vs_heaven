import { OATHS } from '../content/upgrades';
import { LINE, measure, paragraph, text, wrap } from '../art/font';
import { icon, weaponArt, type IconId } from '../art/icons';
import { mix, paste } from '../art/pixels';
import { heroFor, rigFrame } from '../art/sprites';
import { ENEMIES, bossName } from '../content/enemies';
import { DECREES, type Decree } from '../content/decrees';
import { FACTIONS } from '../content/factions';
import { TRAITS } from '../content/traits';
import { RARITY_COLORS, weaponName } from '../content/weapons';
import { clamp } from '../core/math';
import type { Input } from '../input/input';
import type { ArenaMatch } from '../sim/arena';
import { describeChoice, trophyLabel, xpNeeded, type Build } from '../sim/build';
import type { Fighter } from '../sim/entities';
import { BAG_SLOTS, fusionsOf } from '../sim/items';
import { RANKS, STREAK_NAMES } from '../sim/streak';
import {
  RESPAWN_FRAMES,
  ROOM_LABELS,
  TWISTS,
  type Refill,
  type RunSession,
  type ShopItem,
} from '../sim/run';
import {
  DECREE_COLOR,
  TROPHY_COLOR,
  band,
  bar,
  cardColor,
  choiceArt,
  drawIcon,
  drawSkill,
  panel,
  rect,
} from './ui';
import type { View, WorldView } from './world-view';

type G = CanvasRenderingContext2D;

function skills(g: G, f: Fighter, x: number, y: number, keys: [string, string]): void {
  const color = FACTIONS[f.faction].color;
  ([0, 1] as const).forEach((i) => {
    const s = f.build.skills[i];
    drawSkill(
      g,
      (s?.id ?? null) as IconId | null,
      s?.level ?? 0,
      s?.form !== undefined,
      // Shown as ready while a second press would dive.
      s?.id === 'ascend' && f.perch > 0 && !f.grounded ? 0 : f.cd[i] / f.cdMax[i],
      x + i * 29,
      y,
      keys[i],
      color,
    );
  });
}

const relicRow = (g: G, b: Build, x: number, y: number): void =>
  b.relics.forEach((r, i) => drawIcon(g, r, x + i * 19, y));

/** The oaths by name, or by the sign of the passive they grow from where names would not fit. */
function oathList(g: G, f: Fighter, x: number, y: number, names: boolean): void {
  f.stats.oaths.forEach((id, i) => {
    const o = OATHS.find((k) => k.id === id)!;
    if (names) {
      text(g, o.name, x, y + i * 10, { color: 0xd8b060 });
      return;
    }
    const [px, py] = [x + (i % 3) * 20, y + Math.floor(i / 3) * 20];
    panel(g, px, py, 18, 18, 0xd8b060);
    drawIcon(g, o.needs[0][0], px, py);
  });
}

/** The bag, how full it is, and a glow once something in it can be fused. */
function bagButton(g: G, b: Build, x: number, y: number, key: string, time: number): void {
  // What can be paid for right now, or else what to save for.
  const all = fusionsOf(b);
  const ready = all.find((f) => f.price <= b.coins);
  const next = ready ?? all[0];
  panel(g, x, y, 24, 24, ready ? 0xff4e3a : 0x8a7650, !!ready && time % 0.8 < 0.5);
  drawIcon(g, 'bag', x + 3, y + 1);
  text(g, `${b.bag.length}/${BAG_SLOTS}`, x + 12, y + 26, {
    align: 'center',
    color: b.bag.length >= BAG_SLOTS ? 0xff9a6a : 0xb4a88c,
  });
  text(g, key, x + 12, y - 9, { align: 'center', color: 0xd4c8ac });
  if (next) {
    const what = next.trait ? 'Melting' : 'Fusion';
    text(g, ready ? `${what} ready` : `${what}: ${next.price}`, x + 30, y + 8, {
      color: ready ? 0xffb08a : 0x9c8c78,
    });
  }
}

/** Darkens the sky behind the readout, which is pale and would be lost against Heaven's. */
function shadeTop(g: G, v: View): void {
  const fade = g.createLinearGradient(0, v.y, 0, v.y + 88);
  fade.addColorStop(0, 'rgba(8, 6, 6, 0.62)');
  fade.addColorStop(0.6, 'rgba(8, 6, 6, 0.4)');
  fade.addColorStop(1, 'rgba(8, 6, 6, 0)');
  g.fillStyle = fade;
  g.fillRect(v.x, v.y, v.w, 88);
}

/** Phase 1 readout for one player, inside their part of the screen. */
/** The streak of a hunt: its name, and a notch for every rank. */
function streakBar(g: G, s: RunSession, x: number, y: number): void {
  const { streak, faction } = s;
  if (streak.kills === 0) return;
  const { rank } = streak;
  const color = streak.fading ? 0x8c8478 : rank > 0 ? FACTIONS[faction].color : 0xb4a88c;
  text(g, STREAK_NAMES[faction].name, x, y, { color: rank > 0 ? color : 0xb4a88c });
  const [w, gap] = [15, 2];
  RANKS.forEach((n, i) => {
    const from = i ? RANKS[i - 1] : 0;
    bar(g, x + 1 + i * (w + gap), y + 12, w, 2, (streak.kills - from) / (n - from), color);
  });
}

export function drawRunHud(
  g: G,
  s: RunSession,
  v: View,
  input: Input,
  player: 0 | 1,
  wv: WorldView,
  time: number,
  decree: Decree | null,
  /** Frames since the hunt began. */
  age: number,
): void {
  const f = s.fighter;
  const b = s.build;
  const fac = FACTIONS[b.faction];
  // The shared clock hangs over the split, so both sides keep clear of it.
  const split = v.w < 640;
  const x = v.x + (split && player === 1 ? 42 : 8);
  const k = clamp(f.hp / f.stats.maxHp, 0, 1);
  const hurt = k < 0.3 && Math.sin(time * 10) > 0;
  shadeTop(g, v);
  bar(g, x, 9, 112, 8, k, hurt ? 0xffffff : 0xb8302c);
  text(g, `${Math.max(0, Math.ceil(f.hp))}/${f.stats.maxHp}`, x + 56, 10, { align: 'center' });
  bar(g, x, 20, 112, 3, b.xp / xpNeeded(b.level), 0x7ca0b8);
  text(g, `Lv ${b.level}`, x, 27, { color: 0xb8ccd4 });
  drawIcon(g, b.faction === 'hell' ? 'coins' : 'halocoin', x + 32, 22);
  text(g, `${b.coins}`, x + 51, 27, { color: 0xffe9a0 });
  streakBar(g, s, x + 119, 9);
  // The score hangs beside the relics of the second player.
  relicRow(g, b, split && player === 1 ? x + 1 : x - 2, 39);
  const bosses = s.world.enemies.filter((e) => e.kind === 'boss');
  const boss = bosses.length > 0;
  const low = v.x + 8;
  // On half a screen, a boss's health runs right across.
  oathList(g, f, split ? low : x, split && boss ? 75 : 60, !split);

  skills(g, f, low, v.y + v.h - 34, [input.label(player, 'Skill1'), input.label(player, 'Skill2')]);
  const w = weaponArt(b.weapon.cls, b.faction, b.weapon.rarity);
  panel(g, low + 60, v.y + v.h - 34, 24, 24, RARITY_COLORS[b.weapon.rarity]);
  g.drawImage(w, low + 61, v.y + v.h - 33, 22, 22);
  bagButton(g, b, low + 89, v.y + v.h - 34, input.label(player, 'Bag'), time);

  const right = v.x + v.w - (split && player === 0 ? 42 : 8);
  text(g, `Room ${s.room}`, right, 9, { align: 'right', color: fac.pale });
  text(g, ROOM_LABELS[s.type], right, 20, { align: 'right', color: 0xb4a88c });
  if (decree) {
    const { name, text: rule } = DECREES[decree];
    // The score hangs in the middle at this height.
    const edge = right - (split && player === 0 ? 8 : 0);
    text(g, `Decree of ${name}`, edge, 42, { align: 'right', color: DECREE_COLOR });
    if (!s.pick) announce(g, v, age, `Decree of ${name}`, `Next duel: ${rule}`, DECREE_COLOR);
  }

  if (b.trophies)
    text(g, trophyLabel(b.trophies), right, boss ? 31 : 53, {
      align: 'right',
      color: TROPHY_COLOR,
    });

  if (boss) {
    // A pair shares the width that one boss would take.
    const n = bosses.length;
    const all = Math.min(n > 1 ? 340 : 260, v.w - (n > 1 ? 24 : 40));
    const w2 = (all - (n - 1) * 8) / n;
    bosses.forEach((e, i) => {
      const bx = v.x + (v.w - all) / 2 + i * (w2 + 8);
      const name = bossName(e.faction, e.variant);
      text(g, n > 1 ? name.split(',')[0] : name, bx + w2 / 2, 54, {
        align: 'center',
        color: 0xffd0b0,
      });
      bar(g, bx, 65, w2, 5, e.hp / e.maxHp, 0xff4030);
    });
    if (s.later && !s.pick)
      text(g, `Slay ${n > 1 ? 'both' : 'it'} for a trophy`, v.x + v.w / 2, 75, {
        align: 'center',
        color: TROPHY_COLOR,
      });
    if (!s.pick) drawTraits(g, s, v);
  } else if (!s.cleared) {
    const n = s.world.enemies.length;
    text(g, `${n} left`, right, 31, { align: 'right', color: 0xff9a8a });
    drawTwist(g, s, v, time);
    if (!s.pick) drawTraits(g, s, v);
    if (s.invader)
      announce(
        g,
        v,
        s.invaded,
        'Invasion',
        `A ${ENEMIES.invader.names[s.invader.faction]} hunts you`,
        0xd04030,
      );
    arrow(g, s, v, wv, time);
  } else if (!s.pick && s.fade === 0) {
    const closed = s.chest && !s.chest.open;
    text(g, closed ? 'Open the chest →' : 'Choose a door →', v.x + v.w / 2, 50, {
      align: 'center',
      color: 0xffe9a0,
      alpha: 0.7 + 0.3 * Math.sin(time * 5),
    });
  }

  drawShop(g, s, v, wv, time);

  if (s.news && !s.pick) announce(g, v, s.news.t, s.news.title, s.news.text, 0xe0b860);

  if (f.state === 'dead') {
    rect(g, v.x, v.y, v.w, v.h, 0x080404, 0.5);
    const mid = v.x + v.w / 2;
    band(g, mid, v.y + v.h / 2 - 38, v.w, 76, 0x050303, 0.8, false);
    text(g, 'You fell', mid, v.y + v.h / 2 - 26, {
      align: 'center',
      scale: 4,
      color: 0xb8382c,
      alpha: Math.min(1, f.t / 25),
    });
    if (s.grave)
      text(
        g,
        `${s.grave.coins} ${FACTIONS[s.faction].soul} lie where you fell. Go back for them.`,
        mid,
        v.y + v.h / 2 + 22,
        { align: 'center', color: 0xffe9a0 },
      );
    text(
      g,
      `Back in ${Math.max(1, Math.ceil((RESPAWN_FRAMES - f.t) / 60))}`,
      v.x + v.w / 2,
      v.y + v.h / 2 + 8,
      { align: 'center', color: 0xffc0b0 },
    );
  }
  if (s.fade > 0) rect(g, v.x, v.y, v.w, v.h, 0x000000, 1 - Math.abs(s.fade - 14) / 14);
}

/** Shelves and stall, kept inside the player's own half of the screen. */
function drawShop(g: G, s: RunSession, v: View, wv: WorldView, time: number): void {
  if (!s.refill && !s.shop.length) return;
  g.save();
  g.beginPath();
  g.rect(v.x, v.y, v.w, v.h);
  g.clip();
  const x = v.x - wv.cam.x;
  const y = v.y - wv.cam.y;
  if (s.refill) drawRefill(g, s, s.refill, x + s.refill.x, y + s.refill.y, time);
  for (const item of s.shop) drawShelf(g, s, item, x + item.x, y + item.y, time);
  g.restore();
}

/** Where goods lie for sale, and the colour of the cloth under each. */
export function stallsOf(s: RunSession): { x: number; y: number; color: number }[] {
  const list = s.shop.map(({ x, y, sold, choice }) => ({
    x,
    y,
    color: sold ? 0x7c7068 : cardColor(describeChoice(choice, s.build).rarity, s.build.faction),
  }));
  if (s.refill) list.push({ x: s.refill.x, y: s.refill.y, color: 0xa89878 });
  return list;
}

function drawShelf(g: G, s: RunSession, item: ShopItem, x: number, y: number, time: number): void {
  if (item.sold) return;
  const d = describeChoice(item.choice, s.build);
  const color = cardColor(d.rarity, s.build.faction);
  choiceArt(g, item.choice, s.build.faction, x, y - 28 + Math.sin(time * 3 + item.x) * 2, 1);
  const can = s.build.coins >= item.price;
  text(g, `${item.price}`, x, y - 9, { align: 'center', color: can ? 0xffe9a0 : 0xff7070 });
  // A glint marks what would complete a fusion or an oath.
  if (d.bond?.done && time % 0.8 < 0.5)
    text(g, '!', x + 11, y - 44, { align: 'center', color: 0xff8a5a });
  if (Math.abs(s.fighter.x - item.x) >= 16) return;
  const w = 136;
  const lines = wrap(d.text, w - 12).length;
  const bond = d.bond ? wrap(d.bond.text, w - 12).length : 0;
  const h = 34 + lines * LINE + (bond ? bond * LINE + 5 : 0);
  const top = y - 66 - h;
  panel(g, x - w / 2, top, w, h, color, true);
  text(g, d.title, x, top + 6, { align: 'center' });
  text(g, d.tag, x, top + 17, { align: 'center', color: mix(color, 0xffffff, 0.15) });
  paragraph(g, d.text, x, top + 29, w - 12, { align: 'center', color: 0xc4b8a0 });
  if (d.bond)
    paragraph(g, d.bond.text, x, top + 34 + lines * LINE, w - 12, {
      align: 'center',
      color: d.bond.done ? 0xffd070 : 0x8c7c60,
    });
}

/** The stall where coins turn into other goods. */
function drawRefill(g: G, s: RunSession, r: Refill, x: number, y: number, time: number): void {
  drawIcon(g, 'refill', x - 9, y - 37 + Math.sin(time * 3 + r.x) * 2);
  const can = s.build.coins >= r.price;
  text(g, `${r.price}`, x, y - 9, { align: 'center', color: can ? 0xffe9a0 : 0xff7070 });
}

/** A banner across the screen for a few moments. `t` counts frames since it began. */
function announce(g: G, v: View, t: number, title: string, line: string, color: number): void {
  if (t > 150) return;
  const alpha = Math.min(1, t / 15, (150 - t) / 30);
  const mid = v.x + v.w / 2;
  const y = v.y + v.h * 0.3;
  const lines = wrap(line, v.w - 60).length;
  band(g, mid, y - 12, v.w, 38 + lines * LINE, 0x050303, 0.75 * alpha, false);
  text(g, title, mid, y - 4, { align: 'center', scale: 2, color, alpha });
  paragraph(g, line, mid, y + 18, v.w - 60, { align: 'center', color: 0xe0d4bc, alpha });
}

/** Points at the nearest foe when none is on screen. */
/** Names the surprise of a room, with the time left to catch a thief. */
function drawTwist(g: G, s: RunSession, v: View, time: number): void {
  if (!s.twist || s.pick) return;
  const t = TWISTS[s.twist];
  const thief = s.world.enemies.find((e) => e.thief > 0);
  const caught = s.twist === 'thief' && !thief && !s.outcome;
  const x = v.x + v.w / 2;
  text(g, t.name, x, 54, { align: 'center', color: 0xffd050 });
  const line = caught
    ? 'Caught!'
    : s.outcome || (thief ? `${t.text}: ${Math.ceil(thief.thief / 60)}` : t.text);
  const alpha = thief && thief.thief < 300 ? 0.6 + 0.4 * Math.sin(time * 12) : 0.85;
  text(g, line, x, 65, { align: 'center', color: 0xe8dcc4, alpha });
}

/** Tells what the elites and the special foes of a room can do, for as long as they live. */
function drawTraits(g: G, s: RunSession, v: View): void {
  const { enemies } = s.world;
  const kinds = [...new Set(enemies.map((e) => e.kind))].flatMap((k) => {
    const { hint, names } = ENEMIES[k];
    return hint ? [{ name: names[s.faction], text: hint, color: 0xe8c890 }] : [];
  });
  const traits = [
    ...kinds,
    ...[...new Set(enemies.flatMap((e) => e.traits))].map((t) => TRAITS[t]),
  ];
  const right = v.x + v.w - 8;
  // On half a screen the bag's remark on fusion needs the room at the bottom.
  const low = v.w < 640 && fusionsOf(s.build).length > 0 ? 50 : 16;
  traits.forEach((t, i) => {
    const y = v.y + v.h - low - (traits.length - 1 - i) * LINE;
    const split = right - measure(t.text) - 6;
    const left = split - measure(t.name);
    rect(g, left - 4, y - 2, right - left + 8, LINE, 0x080606, 0.5);
    text(g, t.text, right, y, { align: 'right', color: 0xd8ccb0 });
    text(g, t.name, split, y, { align: 'right', color: t.color });
  });
}

function arrow(g: G, s: RunSession, v: View, wv: WorldView, time: number): void {
  const p = s.grave;
  if (p && (p.x < wv.cam.x || p.x > wv.cam.x + v.w)) {
    const right = p.x > s.fighter.x;
    text(g, right ? '→' : '←', right ? v.x + v.w - 18 : v.x + 18, v.y + v.h / 2 - 20, {
      align: 'center',
      scale: 2,
      color: 0xffe9a0,
      alpha: 0.7 + 0.3 * Math.sin(time * 5),
    });
  }
  const { enemies } = s.world;
  if (!enemies.length || enemies.some((e) => e.x > wv.cam.x && e.x < wv.cam.x + v.w)) return;
  const near = enemies.reduce((a, b) =>
    Math.abs(a.x - s.fighter.x) < Math.abs(b.x - s.fighter.x) ? a : b,
  );
  const right = near.x > s.fighter.x;
  const x = right ? v.x + v.w - 18 : v.x + 18;
  text(g, right ? '→' : '←', x + Math.sin(time * 7) * 3, v.y + v.h / 2, {
    align: 'center',
    scale: 2,
    color: 0xff8a6a,
  });
}

/** Percent, lives and skills for both fighters. */
export function drawArenaHud(
  g: G,
  m: ArenaMatch,
  input: Input,
  names: [string, string],
  alts: [boolean, boolean],
  time: number,
  solo: boolean,
): void {
  m.world.fighters.forEach((f, i) => {
    const fac = FACTIONS[f.faction];
    const w = 184;
    const x = i === 0 ? 100 : 640 - 100 - w;
    const y = 306;
    panel(g, x, y, w, 46, fac.color, false, 0.84);
    const s = rigFrame(heroFor(f.faction, alts[i], f.build.weapon), 'idle', time * 0.8, true);
    g.save();
    g.beginPath();
    g.rect(x + 2, y + 2, 40, 42);
    g.clip();
    paste(g, s, x + 20, y + 62, 1.6);
    g.restore();
    text(g, names[i], x + 46, y + 5, { color: fac.pale });
    const p = Math.round(f.percent);
    const heat = clamp(p / 150, 0, 1);
    const color =
      heat < 0.5 ? mix(0xffffff, 0xffc040, heat * 2) : mix(0xffc040, 0xff2020, heat * 2 - 1);
    const jolt = f.flash > 0 ? (m.world.frame % 2 ? 2 : -2) : 0;
    text(g, f.stocks > 0 ? `${p}%` : 'Out', x + 46 + jolt, y + 16, { scale: 2, color });
    for (let n = 0; n < f.stocks; n++) {
      rect(g, x + 46 + n * 11, y + 35, 8, 7, 0x0c0908);
      rect(g, x + 47 + n * 11, y + 36, 6, 5, fac.color);
      rect(g, x + 47 + n * 11, y + 36, 6, 1, 0xffffff, 0.6);
    }
    for (let n = 0; n < Math.min(f.build.trophies, 3); n++)
      g.drawImage(icon('trophy'), x + 92 + n * 10, y + 33, 11, 11);
    const human = i === 0 || !solo;
    skills(
      g,
      f,
      x + w - 60,
      y + 15,
      human ? [input.label(i as 0 | 1, 'Skill1'), input.label(i as 0 | 1, 'Skill2')] : ['', ''],
    );
  });
}

export const weaponTitle = (b: Build): string => weaponName(b.weapon);
