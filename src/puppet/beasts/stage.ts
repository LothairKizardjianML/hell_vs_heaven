import type { Tones } from '../../art/carve';
import { css, type G } from '../brush';
import { CONTOUR, type Look, type Part } from '../doll';
import type { Stand } from '../puppet';
import { paintSoon, wardrobe, type Wardrobe } from '../wardrobe';
import { poseAt, type Clip, type P2 } from './clips';

/** A painted piece. One that is stretched between two joints says how long its bone was painted. */
export interface Piece extends Part {
  long?: number;
  /** No line around it: fire and smoke have no edge. */
  bare?: boolean;
}

/** A creature that does not stand on two legs. */
export interface Creature<P extends object = Record<string, number>> extends Look {
  id: string;
  rest: P;
  clips: Record<string, Clip<P>>;
  pieces: Record<string, Piece>;
  /** Half the width of a square around it that holds all of it, and how high its middle is. */
  reach: number;
  middle: number;
  /** `t` is how far through its clip it is, `now` counts seconds. */
  draw(s: Stage, p: P, t: number, now: number): void;
}

type Frame = readonly [number, number, number, number, number, number];

/** Skin hung between the fingers of a wing. */
interface Web {
  edge: readonly P2[];
  /** Folds, each from one point to another. */
  folds: readonly (readonly [P2, P2])[];
  tones: Tones;
  /** Where the light on it starts. */
  from: P2;
}

interface Op {
  m: Frame;
  far: boolean;
  key?: string;
  web?: Web;
  glow?: readonly [number, number, number];
}

const RAD = Math.PI / 180;

/** Where a creature lays out its pieces for one picture. It draws nothing itself. */
export class Stage {
  readonly ops: Op[] = [];
  private m: Frame = [1, 0, 0, 1, 0, 0];
  private away = false;

  constructor(private readonly longOf: (key: string) => number) {}

  /** Lays out in a frame moved to a point, turned clockwise by some degrees, and stretched. */
  at(x: number, y: number, deg: number, draw: () => void, sx = 1, sy = sx): void {
    const old = this.m;
    this.m = this.frame(x, y, deg, sx, sy);
    draw();
    this.m = old;
  }

  /** Everything laid out inside stands in the shadow of the rest. */
  far(draw: () => void, away = true): void {
    const old = this.away;
    this.away ||= away;
    draw();
    this.away = old;
  }

  put(key: string, x = 0, y = 0, deg = 0, sx = 1, sy = sx): void {
    this.ops.push({ key, m: this.frame(x, y, deg, sx, sy), far: this.away });
  }

  /** A piece from one joint to the next. */
  bone(key: string, a: P2, b: P2, wide = 1): void {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const long = Math.hypot(dx, dy);
    this.put(key, a[0], a[1], Math.atan2(-dx, dy) / RAD, wide, long / this.longOf(key));
  }

  /** The same piece over and over along a curve, from its start to its end. */
  row(
    key: string,
    at: (u: number) => P2,
    n: number,
    size: (u: number) => number,
    { from = 0, to = 1, back = false } = {},
  ): void {
    for (let k = 0; k < n; k++) {
      const i = back ? n - 1 - k : k;
      const u = from + ((to - from) * i) / Math.max(1, n - 1);
      const [a, b] = [at(Math.max(0, u - 0.02)), at(Math.min(1, u + 0.02))];
      const [x, y] = at(u);
      this.put(key, x, y, Math.atan2(b[1] - a[1], b[0] - a[0]) / RAD, size(u));
    }
  }

  web(web: Web): void {
    this.ops.push({ web, m: this.m, far: this.away });
  }

  /** Light that lies over whatever is behind it. */
  glow(x: number, y: number, r: number, color: number, alpha: number): void {
    this.ops.push({ glow: [r, color, alpha], m: this.frame(x, y, 0, 1, 1), far: false });
  }

  private frame(x: number, y: number, deg: number, sx: number, sy: number): Frame {
    const [a, b, c, d, e, f] = this.m;
    const [cos, sin] = [Math.cos(deg * RAD), Math.sin(deg * RAD)];
    return [
      (a * cos + c * sin) * sx,
      (b * cos + d * sin) * sx,
      (c * cos - a * sin) * sy,
      (d * cos - b * sin) * sy,
      e + a * x + c * y,
      f + b * x + d * y,
    ];
  }
}

/** Where all pieces of a creature are in one pose. */
export function layOut(c: Creature, pose: Record<string, number>, t: number, now: number): Stage {
  const stage = new Stage((key) => c.pieces[key]?.long ?? 1);
  c.draw(stage, pose, t, now);
  return stage;
}

const pieceOf = (c: Creature, key: string): Part | undefined => c.pieces[key];

/** The skin of a wing sags between its fingers. */
function skin(edge: readonly P2[]): Path2D {
  const p = new Path2D();
  edge.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
}

function hang(g: G, { edge, folds, tones, from }: Web, far: boolean, color?: number, w = 0): void {
  const p = skin(edge);
  if (color !== undefined) {
    g.fillStyle = g.strokeStyle = css(color);
    g.lineWidth = w * 2;
    g.lineJoin = 'round';
    g.fill(p);
    g.stroke(p);
    return;
  }
  const r = Math.max(...edge.map(([x, y]) => Math.hypot(x - from[0], y - from[1])));
  const wash = g.createRadialGradient(...from, 0, ...from, r);
  wash.addColorStop(0, css(tones[1]));
  wash.addColorStop(0.45, css(tones[far ? 1 : 2]));
  wash.addColorStop(1, css(tones[far ? 2 : 3]));
  g.fillStyle = wash;
  g.fill(p);
  g.save();
  g.clip(p);
  g.lineCap = 'round';
  for (const [[ax, ay], [bx, by]] of folds)
    for (const [c, width, alpha, off] of [
      [tones[0], 1.5, 0.28, 0],
      [tones[0], 0.5, 0.5, 0],
      [tones[4], 0.4, far ? 0.12 : 0.3, 0.8],
    ] as const) {
      g.globalAlpha = alpha;
      g.strokeStyle = css(c);
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(ax + off, ay);
      g.quadraticCurveTo((ax + bx) / 2 + off, (ay + by) / 2 + 2, bx + off, by);
      g.stroke();
    }
  g.globalAlpha = 0.5;
  g.strokeStyle = css(tones[0]);
  g.lineWidth = 1.2;
  g.stroke(p);
  g.restore();
}

function shine(g: G, [r, color, alpha]: readonly [number, number, number]): void {
  const w = g.createRadialGradient(0, 0, 0, 0, 0, r);
  const hex = css(color);
  w.addColorStop(0, hex);
  w.addColorStop(0.3, `${hex}90`);
  w.addColorStop(1, `${hex}00`);
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha *= alpha;
  g.fillStyle = w;
  g.fillRect(-r, -r, r * 2, r * 2);
}

/** Seconds in which most of the old movement is gone when a new one starts. */
const EASE = { blow: 0.035, usual: 0.08 } as const;

/** A creature that moves without steps between its drawings. */
export class Beast {
  private shown: Record<string, number> | null = null;
  private readonly gap: Record<string, number> = {};
  private clip = 'idle';
  private at = 0;
  private clock = NaN;
  private fresh = false;

  constructor(private readonly of: Creature) {}

  /** Says which moment of which movement to show next. */
  play(clip: string, t: number): void {
    const loops = this.of.clips[clip].loops;
    this.fresh ||= clip !== this.clip || (!loops && t < this.at - 0.2);
    this.clip = clip;
    this.at = t;
  }

  private pose(dt: number, t: number): Record<string, number> {
    const want = poseAt(this.of.rest, this.of.clips[this.clip], t);
    const { gap, shown } = this;
    if (this.fresh && shown) for (const f in want) gap[f] = shown[f] - want[f];
    const ease = this.clip.endsWith('.hit') || this.clip === 'hurt' ? EASE.blow : EASE.usual;
    const left = this.fresh ? 1 : Math.exp(-dt / ease);
    for (const f in want) want[f] += gap[f] = (gap[f] ?? 0) * left;
    this.fresh = false;
    return (this.shown = want);
  }

  draw(g: G, s: Stand, flat?: number): void {
    const dt = Number.isNaN(this.clock) ? 0 : Math.max(0, Math.min(0.05, s.time - this.clock));
    this.clock = Number.isNaN(this.clock) ? s.time : Math.max(this.clock, s.time);
    const c = this.of;
    const t = c.clips[this.clip].loops
      ? ((this.at % 1) + 1) % 1
      : Math.max(0, Math.min(1, this.at));
    const stage = layOut(c, this.pose(dt, t), t, s.time);
    const { size = 1, sx = 1, sy = 1, facing } = s;
    const m = g.getTransform();
    const clothes = wardrobe(c, Math.hypot(m.a, m.b) * size, pieceOf);
    g.save();
    g.translate(s.x, s.y);
    g.scale(facing * size * sx, size * sy);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    // First the line around all of it, or nothing but its outline.
    this.lay(g, stage, clothes, flat ?? c.ink, flat === undefined);
    if (flat === undefined) this.lay(g, stage, clothes);
    g.restore();
  }

  private lay(g: G, { ops }: Stage, clothes: Wardrobe, color?: number, contour = false): void {
    for (const { m, key, far, web, glow } of ops) {
      if (glow && color !== undefined) continue;
      if (contour && key && this.of.pieces[key]?.bare) continue;
      g.save();
      g.transform(...m);
      if (key) {
        const t = clothes.get(key, far);
        if (t) g.drawImage(clothes.image(t, color), t.x, t.y, t.w, t.h);
      } else if (web) hang(g, web, far, color, this.of.line ?? CONTOUR);
      else if (glow) shine(g, glow);
      g.restore();
    }
  }
}

/** Has all pieces of a creature painted soon, before it is met. */
export function groom(c: Creature, scale: number): void {
  paintSoon(wardrobe(c, scale, pieceOf), [], Object.keys(c.pieces));
}

/** A creature under a type that does not tell its pose, which only its own drawing has to know. */
export const creature = <P extends object>(c: Creature<P>): Creature => c as unknown as Creature;
