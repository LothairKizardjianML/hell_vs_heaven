import { lordShot, type LordShot } from '../art/bosses/shots';
import { glow } from '../art/light';
import { drift } from '../art/paint';
import { css, paste } from '../art/pixels';
import { LIT } from '../art/tones';
import { bossOf } from '../content/bosses';
import { clamp, type Box } from '../core/math';
import { LORE, warning } from '../sim/bosses';
import { hand, WINGS } from '../sim/bosses/archangel';
import { jets } from '../sim/bosses/cerberus';
import { jaws, sweepAngle } from '../sim/bosses/dragon';
import { STONE } from '../sim/bosses/gargoyle';
import { floorOf, STOREY } from '../sim/bosses/kit';
import { ECHO, STAVE } from '../sim/bosses/seraphine';
import { core, looks } from '../sim/bosses/wheel';
import type { Enemy, Shot, Sign } from '../sim/entities';
import type { World } from '../sim/world';
import type { P2 } from '../puppet/beasts/clips';
import { arc, column, mote, ring, snap, threat } from './strokes';
import type { Motion, Shown } from './troupe';

/** What the moves of the lords look like beyond their own bodies: fire, light, songs and eyes. */

type G = CanvasRenderingContext2D;
type View = [g: G, w: World, e: Enemy, time: number, k: number];
const { hell: FIRE, heaven: HOLY } = LIT;
const RED = 0xff2030;
const FAR = 700;

/** Shows a lord a second time: under which name, what it does there, and how it stands. */
export type Double = (name: string, now: Motion, how: Shown) => void;

/** How far a warning has come, 0 to 1. */
const nearness = (e: Enemy): number => {
  const m = LORE[bossOf(e).id].moves[e.pattern];
  return m ? clamp(e.t / warning(m.wind, e.phase === 2), 0, 1) : 0;
};
const blinks = (w: World): boolean => w.frame % 6 < 3;

/** Lays a soft outline through points along one side, and back along the other. */
function flow(g: G, there: readonly P2[], back: readonly P2[]): void {
  const side = (pts: readonly P2[]): void => {
    for (let i = 1; i < pts.length; i++) {
      const [p, q] = [pts[i - 1], pts[i]];
      g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    g.lineTo(...pts[pts.length - 1]);
  };
  g.beginPath();
  g.moveTo(...there[0]);
  side(there);
  g.lineTo(...back[back.length - 1]);
  side([...back].reverse());
  g.closePath();
  g.fill();
}

/** Something that pours from a point along an angle, in layers that each move at their own pace. */
function stream(
  g: G,
  x: number,
  y: number,
  a: number,
  long: number,
  half: number,
  tones: readonly number[],
  time: number,
  { root = 0.4, rough = 0.3, alpha = 1, end = 0, sag = 0 } = {},
): void {
  if (half < 0.3 || long < 1) return;
  const [dx, dy] = [Math.cos(a), Math.sin(a)];
  // It may set out from another height than the one it settles at.
  const off = (t: number): number => {
    const u = Math.min(1, t / 64);
    return sag * (1 - u * u * (3 - 2 * u));
  };
  const step = rough || sag ? 7 : 40;
  const n = Math.max(2, Math.ceil(long / step));
  const at = (t: number, side: number, l: number): P2 => {
    const k = 1 - l / tones.length;
    const grow = root + (1 - root) * Math.min(1, t / 70);
    const wave = 1 - rough + rough * drift(t * 0.045 - time * 13, 31 + l * 2 + side);
    const close = end ? Math.max(0, Math.min(1, (long - t) / end)) ** 0.6 : 1;
    const h = half * k * grow * wave * close * side;
    const slope = Math.atan((off(t + 1) - off(t - 1)) / 2) * Math.sign(dx || 1);
    const [nx, ny] = [-Math.sin(a + slope), Math.cos(a + slope)];
    return [x + dx * t + nx * h, y + dy * t + off(t) + ny * h];
  };
  const old = g.globalAlpha;
  tones.forEach((color, l) => {
    g.fillStyle = css(color);
    g.globalAlpha = alpha;
    const edge = (side: number): P2[] =>
      Array.from({ length: n + 1 }, (_, i) => at((i / n) * long, side, l));
    flow(g, edge(1), edge(-1));
  });
  // Tongues come loose along its edges, and streaks of light run inside.
  if (rough > 0.2)
    for (let i = 0; i < Math.min(26, long / 16); i++) {
      const t = (time * 300 + i * 61.8) % Math.max(60, long - 20);
      const side = i % 2 ? 1 : -1;
      const l = 12 + (i % 4) * 5;
      const inner = i % 3 === 0;
      const reach = inner ? 0.24 : 0.92;
      const lie = (u: number, k: number): P2 => {
        const p = at(t + u * l, side, 0);
        const c = at(t + u * l, 0, 0);
        return [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k];
      };
      g.fillStyle = css(tones[inner ? tones.length - 1 : 1]);
      g.globalAlpha = alpha * 0.8;
      flow(
        g,
        [lie(0, reach), lie(0.5, reach + 0.2), lie(1, reach + (inner ? 0 : 0.34))],
        [lie(0, reach), lie(0.5, reach - 0.06), lie(1, reach + (inner ? 0 : 0.34))],
      );
    }
  g.globalAlpha = old;
}

/** Fire that stands as tall as the space it burns. `k` runs from 0 to 1 over its life. */
export function blaze(
  g: G,
  x: number,
  y: number,
  w: number,
  h: number,
  k: number,
  time: number,
): void {
  const up = Math.min(1, k * 5 + 0.3);
  const half = w * 0.62 * Math.sqrt(1 - k * k);
  stream(g, x, y, -Math.PI / 2, h * up, half, FIRE.slice(1), time + x, { root: 1, end: 34 });
  shine(g, 0xff7a28, x, y - h * 0.3, h * 0.5, 0.5 * (1 - k));
}

/** The line along which something is about to come. */
const aimed = (g: G, x: number, y: number, a: number, half: number, k: number, on: boolean): void =>
  stream(g, x, y, a, FAR, half, [RED], 0, {
    root: 1,
    rough: 0,
    alpha: 0.12 + 0.14 * k + (on ? 0.14 : 0),
  });

const shine = (g: G, color: number, x: number, y: number, r: number, alpha: number): void => {
  g.globalCompositeOperation = 'screen';
  g.globalAlpha = clamp(alpha, 0, 1);
  g.drawImage(glow(color), x - r, y - r, r * 2, r * 2);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
};

const danger = (g: G, w: World, b: Box, k: number): void =>
  threat(g, b.x, b.y + b.h, b.w, b.h, k, blinks(w));

/** Under the lords: where it will hurt. */
const WARNINGS: Record<string, (...v: View) => void> = {
  breath(g, w, e, _time, k) {
    // The fire will reach the wall, whatever is in between.
    for (const b of jets(w, { ...e, t: FAR })) danger(g, w, b, k);
  },
  sweep(g, w, e, _time, k) {
    const [x, y] = jaws(e);
    aimed(g, x, y, sweepAngle(e), 8, k, blinks(w));
    // Which way it will turn, and how far.
    const [from, to] = e.facing > 0 ? [0.73, -1.08] : [Math.PI - 0.73, Math.PI + 1.08];
    arc(g, x, y, 84, from, from + (to - from) * k, 2, RED, { blunt: true });
  },
  plunge(g, w, e, _time, k) {
    const h = floorOf(w) - e.y;
    danger(g, w, { x: e.aimX - e.w / 2, y: floorOf(w) - h, w: e.w, h }, k);
  },
  gaze(g, w, e, _time, k) {
    const [x, y] = core(e);
    const n = looks(e);
    for (let i = 0; i < n; i++) {
      const a = e.aimX + (i / n) * Math.PI * 2;
      aimed(g, x, y, a, 6, k, blinks(w));
      arc(g, x, y, 50, a, a + e.aimY * 0.7 * k, 4, RED);
    }
  },
  wings(g, w, e, _time, k) {
    const { from, to, h } = WINGS;
    for (const x of [e.x + from, e.x - to]) danger(g, w, { x, y: e.y - h, w: to - from, h }, k);
  },
};

/** The mouths of Cerberus while they breathe, from the lowest head to the highest. */
const MOUTHS: readonly P2[] = [
  [48, -17],
  [51, -42],
  [42, -60],
];

/** Over the lords, while a blow lasts. `e.t` counts its frames. */
const BLOWS: Record<string, (...v: View) => void> = {
  breath(g, w, e, time) {
    const out = clamp((62 - e.t) / 8, 0, 1);
    const awake = MOUTHS.filter((_, i) => i !== e.aimY);
    for (const [i, b] of jets(w, e).entries()) {
      const x = e.facing > 0 ? b.x : b.x + b.w;
      const y = b.y + b.h / 2;
      const a = e.facing > 0 ? 0 : Math.PI;
      // Out of the mouth of its own head first, then along the whole storey.
      const [mx, my] = [e.x + e.facing * awake[i][0], e.y + awake[i][1]];
      const half = (b.h / 2) * out * 1.15;
      const long = b.w + Math.abs(x - mx);
      stream(g, mx, y, a, long, half, FIRE.slice(1), time + b.y, { root: 0.3, sag: my - y });
      shine(g, 0xff7a28, mx, my, 44, 0.6 * out);
    }
  },
  sweep(g, _w, e, time) {
    const [x, y] = jaws(e);
    stream(g, x, y, sweepAngle(e), FAR, 11, FIRE.slice(1), time, { root: 0.45 });
    shine(g, 0xff7a28, x, y, 70, 0.8);
  },
  gaze(g, _w, e, time) {
    const [x, y] = core(e);
    const n = looks(e);
    const on = Math.min(1, e.t / 6, (152 - e.t) / 6);
    const tones = HOLY.slice(2);
    for (let i = 0; i < n; i++) {
      const a = e.aimX + (i / n) * Math.PI * 2;
      // It leaves the great eye itself to be seen.
      const [ax, ay] = [x + Math.cos(a) * 14, y + Math.sin(a) * 14];
      stream(g, ax, ay, a, FAR, 7.5 * on, tones, time, { root: 0.5, rough: 0.12 });
    }
    shine(g, 0xffe9a0, x, y, 74, 0.8 * on);
  },
  perch(g, _w, e) {
    if (e.t < STONE.from) return;
    // How long there is left to crack it.
    const k = (e.t - STONE.from) / (STONE.to - STONE.from);
    const from = -Math.PI / 2;
    g.globalAlpha = 0.35;
    ring(g, e.x, e.y - 24, 38, 1, 0xb2b6a8);
    g.globalAlpha = 1;
    arc(g, e.x, e.y - 24, 38, from, from + Math.PI * 2 * k, 1.5, k > 0.7 ? RED : 0xffc060, {
      blunt: true,
    });
  },
  gale(g, _w, e, time) {
    g.strokeStyle = '#c8b8a4';
    g.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const u = (time * 1.9 + i * 0.137) % 1;
      const x = e.x + e.facing * (24 + u * 260);
      const y = e.y - 20 + drift(i * 3.3, 5) * (16 + u * 62);
      g.globalAlpha = 0.55 * Math.sin(u * Math.PI);
      const l = 10 + (i % 4) * 7;
      g.lineWidth = i % 3 ? 0.5 : 0.9;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + (e.facing * l) / 2, y - 1.4, x + e.facing * l, y + 0.6);
      g.stroke();
    }
    g.globalAlpha = 1;
  },
  wings(g, _w, e, time) {
    // They open to their full width at once, and go out like a candle.
    const k = clamp(e.t / 20, 0, 1);
    const wide = 9 * (1 - k * k);
    for (const dir of [1, -1])
      for (let i = 0; i < 7; i++) {
        const up = 0.06 + i * 0.2;
        const a = dir > 0 ? -up : Math.PI + up;
        stream(g, e.x + dir * 14, e.y - 42, a, 190 - i * 9, wide, HOLY.slice(2), time + i, {
          root: 0.25,
          rough: 0.1,
          end: 70,
        });
      }
    shine(g, 0xffe9a0, e.x, e.y - 42, 170, 0.9 * (1 - k));
  },
  behold(g, w, e) {
    g.globalAlpha = 0.8 * (1 - clamp(e.t / 20, 0, 1)) ** 2;
    g.fillStyle = '#fffdf0';
    g.fillRect(0, 0, w.map.pxW, w.map.pxH);
    g.globalAlpha = 1;
  },
};

/** The lines that a hymn is written on. The one that is missing is where nobody sings. */
function stave(g: G, w: World, e: Enemy, time: number, k: number): void {
  const { lines, low } = STAVE;
  const y0 = floorOf(w) - low;
  const right = e.x < w.map.pxW / 2;
  for (let i = 0; i < lines; i++) {
    if (i === e.aimY) continue;
    const y = snap(y0 - i * STOREY);
    const long = w.map.pxW * Math.min(1, k * 1.6);
    g.fillStyle = css(RED);
    g.globalAlpha = 0.1 + (blinks(w) && k < 1 ? 0.1 : 0);
    g.fillRect(right ? 0 : w.map.pxW - long, y - 6, long, 12);
    g.globalAlpha = 0.55;
    g.fillStyle = css(HOLY[4]);
    for (const d of [-6, 0, 6]) g.fillRect(right ? 0 : w.map.pxW - long, y + d, long, 0.5);
    // Beats run along it in the direction of the song.
    for (let x = (time * 70) % 56; x < long; x += 56)
      g.fillRect(snap(right ? x : w.map.pxW - x), y - 6, 1, 12);
  }
  g.globalAlpha = 1;
}

/** Whether the player looks at the great eye, shown over their head while it still sleeps. */
function look(g: G, w: World, e: Enemy, time: number, k: number): void {
  const [x, y] = core(e);
  g.globalAlpha = 0.4 + 0.5 * k;
  ring(g, x, y, 120 - 82 * k, 1.5, 0xfbeab0);
  ring(g, x, y, 170 - 130 * k, 0.5, 0xffffff);
  g.globalAlpha = 1;
  shine(g, 0xffe9a0, x, y, 60 + 60 * k, 0.3 + 0.6 * k);
  for (const f of w.fighters) {
    if (f.state === 'dead') continue;
    const sees = f.facing === (Math.sign(e.x - f.x) || 1);
    const top = f.y - 48 + Math.sin(time * 8) * 1.5;
    paste(g, lordShot('eye', sees ? 2 : 0), f.x, top, 0.8);
    if (!sees) continue;
    g.fillStyle = css(RED);
    if (blinks(w) || k < 0.5) mote(g, f.x + f.facing * 2, top, 2);
  }
}

/** One who sings with her. Shows where it aims, holds that line, and then its voice is a blade. */
function echo(g: G, w: World, s: Sign, time: number, double: Double): void {
  const left = s.life - s.t;
  const facing = Math.cos(s.a) < 0 ? -1 : 1;
  const come = Math.min(1, s.t / 14) * Math.min(1, left / 5);
  shine(g, 0xfbeab0, s.x, s.y, 46, 0.7 * come);
  const now: Motion =
    left <= ECHO.hold ? { anim: 'cast', t: 0.35 } : { anim: 'idle', t: time * 0.8 };
  double(`echo${s.x},${s.y}`, now, { x: s.x, y: s.y + 30, facing, alpha: 0.62 * come });
  if (left > ECHO.hold) return;
  if (left > ECHO.sing) {
    aimed(g, s.x, s.y, s.a, 6, 1 - (left - ECHO.sing) / (ECHO.hold - ECHO.sing), blinks(w));
    return;
  }
  const k = Math.sin((left / ECHO.sing) * Math.PI) ** 0.5;
  stream(g, s.x, s.y, s.a, FAR, 8 * k, HOLY.slice(2), time, { root: 0.6, rough: 0.2 });
}

function eye(g: G, w: World, s: Sign): void {
  const left = s.life - s.t;
  const open = left < 10 ? 3 : Math.min(2, Math.floor(s.t / 5));
  if (left <= 12) aimed(g, s.x, s.y, s.a, 3, 1 - left / 12, blinks(w));
  shine(g, 0xffe9a0, s.x, s.y, 24, 0.5);
  paste(g, lordShot('eye', open), snap(s.x), snap(s.y));
  if (open === 0) return;
  const [px, py] = [s.x + Math.cos(s.a) * 3.4, s.y + Math.sin(s.a) * 2.2];
  ring(g, px, py, 3, 3, left < 10 ? 0xc82828 : 0x4c90c0);
  ring(g, px, py, 1.5, 1.5, 0x08080e);
}

/** The spear where it stands. It gathers light before it bursts, and trembles before it is called. */
function planted(g: G, s: Sign, time: number): void {
  const k = Math.min(1, s.t / 24);
  shine(g, 0xffe9a0, s.x, s.y, 20 + 34 * k, 0.4 + 0.5 * k);
  if (s.t < 24) {
    g.globalAlpha = 0.4 + 0.6 * k;
    ring(g, s.x, s.y - 6, 34 - 28 * k, 1, 0xffffff);
    g.globalAlpha = 1;
  }
  g.save();
  g.translate(snap(s.x), snap(s.y));
  g.rotate(s.a + (s.t > 24 ? Math.sin(time * 60) * 0.03 : 0));
  paste(g, lordShot('spear'));
  g.restore();
}

/** Where something will come down, or up. */
function mark(g: G, w: World, e: Enemy, s: Sign, time: number): void {
  const k = s.t / s.life;
  const wide = e.w;
  if (e.faction === 'heaven') {
    g.globalCompositeOperation = 'screen';
    column(g, s.x, s.y, wide * (0.5 + 0.5 * k), 260, HOLY.slice(2), 0.25 + 0.5 * k, time);
    g.globalCompositeOperation = 'source-over';
  } else shine(g, 0xff7a28, s.x, s.y, wide * 0.8, 0.4 + 0.6 * k);
  threat(g, s.x - wide / 2, s.y, wide, 56, k, blinks(w));
}

/** Drawn behind the lord. */
export function omens(g: G, w: World, e: Enemy, time: number): void {
  const k = nearness(e);
  if (e.state === 'windup') WARNINGS[e.pattern]?.(g, w, e, time, k);
  const sings = e.state === 'strike' || e.state === 'windup';
  if (e.pattern === 'hymn' && sings) stave(g, w, e, time, e.state === 'strike' ? 1 : k);
  for (const s of e.signs) if (s.kind === 'mark') mark(g, w, e, s, time);
}

/** Drawn over everyone. */
export function wonders(g: G, w: World, e: Enemy, time: number, double: Double): void {
  if (e.state === 'strike') BLOWS[e.pattern]?.(g, w, e, time, 1);
  if (e.state === 'windup' && e.pattern === 'behold') look(g, w, e, time, nearness(e));
  if (e.state === 'windup' && e.pattern === 'javelin') {
    const [x, y] = hand(e);
    const f = w.fighters[0];
    aimed(g, x, y, Math.atan2(f.y - f.h / 2 - y, f.x - x), 5, nearness(e), blinks(w));
  }
  if (e.state === 'guard') {
    // Do not strike this.
    const mid = e.facing > 0 ? 0 : Math.PI;
    const color = e.hitstop > 0 ? 0xffffff : 0xfbeab0;
    g.globalAlpha = 0.35;
    arc(g, e.x, e.y - 28, 38, mid - 1.3, mid + 1.3, 8, color);
    g.globalAlpha = 1;
    arc(g, e.x, e.y - 28, 38, mid - 1.2, mid + 1.2, 2, color);
    arc(g, e.x, e.y - 28, 33, mid - 0.7, mid + 0.3, 1, 0xffffff);
  }
  for (const s of e.signs) {
    if (s.kind === 'echo') echo(g, w, s, time, double);
    if (s.kind === 'eye') eye(g, w, s);
    if (s.kind === 'spear') planted(g, s, time);
  }
}

const THROWN = new Set<string>(['rock', 'magma', 'wolf', 'note', 'sword', 'spear']);

/** Draws a shot of a lord. Says whether it was one. */
export function thrown(g: G, s: Shot, time: number): boolean {
  if (!THROWN.has(s.kind)) return false;
  const kind = s.kind as LordShot;
  const dir = s.vx < 0 ? -1 : 1;
  let rot = Math.atan2(s.vy, Math.abs(s.vx));
  if (kind === 'rock') rot = time * 7 + s.id;
  // A blade that hangs still already points at what it will fall on.
  if (kind === 'sword') rot = Math.PI / 2;
  if (kind === 'wolf' || kind === 'note') rot = 0;
  g.save();
  g.translate(snap(s.x), snap(s.y));
  if (kind === 'sword' && s.vy === 0) {
    g.translate(0, Math.sin(time * 5 + s.id) * 1.5);
    g.globalAlpha = Math.min(1, s.age / 14);
  }
  g.scale(dir, 1);
  g.rotate(rot);
  paste(g, lordShot(kind, time * 14 + s.id), 0, 0, kind === 'rock' ? s.r / 5 : 1);
  g.restore();
  return true;
}
