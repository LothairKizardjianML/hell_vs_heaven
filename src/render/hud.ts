import { MASTERIES, OATHS } from '../content/upgrades';
import { paragraph, text } from '../art/font';
import { weaponArt, type IconId } from '../art/icons';
import { mix, paste } from '../art/pixels';
import { heroFor, rigFrame } from '../art/sprites';
import { ENEMIES, SECOND_BOSS } from '../content/enemies';
import { FACTIONS } from '../content/factions';
import { RARITY_COLORS, weaponName } from '../content/weapons';
import { clamp } from '../core/math';
import type { Input } from '../input/input';
import type { ArenaMatch } from '../sim/arena';
import { describeChoice, xpNeeded, type Build } from '../sim/build';
import type { Fighter } from '../sim/entities';
import { BAG_SLOTS, forgePrice, fusionsOf } from '../sim/items';
import { RESPAWN_FRAMES, ROOM_LABELS, TWISTS, type RunSession, type ShopItem } from '../sim/run';
import { band, bar, cardColor, drawIcon, drawSkill, panel, rect } from './ui';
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
      f.cd[i] / f.cdMax[i],
      x + i * 29,
      y,
      keys[i],
      color,
    );
  });
}

const relicRow = (g: G, b: Build, x: number, y: number): void =>
  b.relics.forEach((r, i) => drawIcon(g, r, x + i * 19, y));

/** The bag, how full it is, and a glow once something in it can be fused. */
function bagButton(g: G, b: Build, x: number, y: number, key: string, time: number): void {
  const match = fusionsOf(b).length > 0;
  const ready = match && b.coins >= forgePrice(b);
  panel(g, x, y, 24, 24, ready ? 0xff4e3a : 0x8a7650, ready && time % 0.8 < 0.5);
  drawIcon(g, 'bag', x + 3, y + 1);
  text(g, `${b.bag.length}/${BAG_SLOTS}`, x + 12, y + 26, {
    align: 'center',
    color: b.bag.length >= BAG_SLOTS ? 0xff9a6a : 0xb4a88c,
  });
  text(g, key, x + 12, y - 9, { align: 'center', color: 0xd4c8ac });
  if (match)
    text(g, ready ? 'Fusion ready' : `Fusion: ${forgePrice(b)}`, x + 30, y + 8, {
      color: ready ? 0xffb08a : 0x9c8c78,
    });
}

/** Phase 1 readout for one player, inside their part of the screen. */
export function drawRunHud(
  g: G,
  s: RunSession,
  v: View,
  input: Input,
  player: 0 | 1,
  wv: WorldView,
  time: number,
): void {
  const f = s.fighter;
  const b = s.build;
  const fac = FACTIONS[b.faction];
  // The shared clock hangs over the split, so both sides keep clear of it.
  const split = v.w < 640;
  const x = v.x + (split && player === 1 ? 42 : 8);
  const k = clamp(f.hp / f.stats.maxHp, 0, 1);
  const hurt = k < 0.3 && Math.sin(time * 10) > 0;
  bar(g, x, 9, 112, 8, k, hurt ? 0xffffff : 0xb8302c);
  text(g, `${Math.max(0, Math.ceil(f.hp))}/${f.stats.maxHp}`, x + 56, 10, { align: 'center' });
  bar(g, x, 20, 112, 3, b.xp / xpNeeded(b.level), 0x7ca0b8);
  text(g, `Lv ${b.level}`, x, 27, { color: 0xb8ccd4 });
  drawIcon(g, b.faction === 'hell' ? 'coins' : 'halocoin', x + 32, 22);
  text(g, `${b.coins}`, x + 51, 27, { color: 0xffe9a0 });
  relicRow(g, b, x - 2, 39);
  f.stats.oaths.forEach((id, i) =>
    text(g, OATHS.find((o) => o.id === id)!.name, x, 60 + i * 10, { color: 0xd8b060 }),
  );

  const low = v.x + 8;
  skills(g, f, low, v.y + v.h - 34, [input.label(player, 'Skill1'), input.label(player, 'Skill2')]);
  const w = weaponArt(b.weapon.cls, b.faction, b.weapon.rarity);
  panel(g, low + 60, v.y + v.h - 34, 24, 24, RARITY_COLORS[b.weapon.rarity]);
  g.drawImage(w, low + 61, v.y + v.h - 33, 22, 22);
  bagButton(g, b, low + 89, v.y + v.h - 34, input.label(player, 'Bag'), time);

  const right = v.x + v.w - (split && player === 0 ? 42 : 8);
  text(g, `Room ${s.room}`, right, 9, { align: 'right', color: fac.pale });
  text(g, ROOM_LABELS[s.type], right, 20, { align: 'right', color: 0xb4a88c });

  const boss = s.world.enemies.find((e) => e.kind === 'boss');
  if (boss) {
    const w2 = Math.min(260, v.w - 40);
    const bx = v.x + (v.w - w2) / 2;
    text(
      g,
      boss.variant ? SECOND_BOSS[boss.faction] : ENEMIES.boss.names[boss.faction],
      v.x + v.w / 2,
      50,
      {
        align: 'center',
        color: 0xffd0b0,
      },
    );
    bar(g, bx, 61, w2, 5, boss.hp / boss.maxHp, 0xff4030);
  } else if (!s.cleared) {
    const n = s.world.enemies.length;
    text(g, `${n} left`, right, 31, { align: 'right', color: 0xff9a8a });
    drawTwist(g, s, v, time);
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

  // Shop shelves
  for (const item of s.shop) {
    const sx = v.x + item.x - wv.cam.x;
    const sy = v.y + item.y - wv.cam.y;
    if (sx < v.x - 20 || sx > v.x + v.w + 20) continue;
    drawShelf(g, s, item, sx, sy, time);
  }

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

function drawShelf(g: G, s: RunSession, item: ShopItem, x: number, y: number, time: number): void {
  rect(g, x - 13, y - 14, 26, 14, 0x4a3040);
  rect(g, x - 14, y - 16, 28, 3, 0xd89a50);
  if (item.sold) return;
  const c = item.choice;
  const bob = Math.sin(time * 3 + item.x) * 2;
  const id: IconId =
    c.kind === 'heal'
      ? 'heal'
      : c.kind === 'mastery'
        ? MASTERIES[c.id].icon
        : c.kind === 'weapon'
          ? 'weapon'
          : c.id;
  drawIcon(g, id, x - 9, y - 37 + bob);
  const can = s.build.coins >= item.price;
  text(g, `${item.price}`, x, y - 9, { align: 'center', color: can ? 0xffe9a0 : 0xff7070 });
  if (Math.abs(s.fighter.x - item.x) < 16) {
    const d = describeChoice(c, s.build);
    panel(g, x - 62, y - 124, 124, 58, cardColor(d.rarity, s.build.faction), true);
    text(g, d.title, x, y - 118, { align: 'center' });
    text(g, d.tag, x, y - 107, { align: 'center', color: 0xffd890 });
    paragraph(g, d.text, x, y - 96, 114, { align: 'center', color: 0xc4b8a0 });
  }
}

/** A banner across the screen for a few moments. `t` counts frames since it began. */
function announce(g: G, v: View, t: number, title: string, line: string, color: number): void {
  if (t > 150) return;
  const alpha = Math.min(1, t / 15, (150 - t) / 30);
  const mid = v.x + v.w / 2;
  const y = v.y + v.h * 0.3;
  band(g, mid, y - 12, v.w, 48, 0x050303, 0.75 * alpha, false);
  text(g, title, mid, y - 4, { align: 'center', scale: 2, color, alpha });
  text(g, line, mid, y + 18, { align: 'center', color: 0xe0d4bc, alpha });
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
