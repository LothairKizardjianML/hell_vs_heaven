import { along, joints, type Joints, type Pt } from '../art/figure';
import { makeCanvas, type Sprite } from '../art/pixels';
import { ANIMS, LOOPING, PLANTED, type AnimId, type Pose } from '../art/poses';
import { later } from '../art/sprites';
import { css, type G } from './brush';
import { Chain } from './chain';
import { CONTOUR, bake, fineFor, flatten, type Doll, type Mood, type Tex } from './doll';
import { Ribbon } from './ribbon';

/** Where a figure stands and how it is seen in one picture. */
export interface Stand {
  x: number;
  y: number;
  facing: number;
  /** Seconds. Everything that moves by itself follows this clock. */
  time: number;
  /** How much larger than life. */
  size?: number;
  /** Squash and stretch about the feet. */
  sx?: number;
  sy?: number;
  /** Radians, about the middle of the body. */
  spin?: number;
  /** Height of the ground below, for cloth that would fall through it. */
  floor?: number;
  mood?: Mood;
}

const RAD = Math.PI / 180;
const FIELDS = [
  'dy',
  'crouch',
  'shift',
  'lean',
  'twist',
  'head',
  'lf',
  'kf',
  'lb',
  'kb',
  'af',
  'ef',
  'ab',
  'eb',
  'wp',
  'wing',
  'flow',
  'two',
] as const satisfies readonly (keyof Pose)[];

/** Seconds in which most of the old gesture is gone when a new one starts. */
const EASE = { blow: 0.03, usual: 0.065, hurt: 0.022 } as const;
const BLINK = { every: 3.7, long: 0.13 } as const;

const turn = (d: number): number => ((((d + 180) % 360) + 360) % 360) - 180;

/** The painted pieces of a doll at one fineness. */
class Wardrobe {
  private readonly made = new Map<string, Tex>();
  private readonly white = new Map<Tex, Map<number, HTMLCanvasElement>>();

  constructor(
    private readonly doll: Doll,
    private readonly k: number,
  ) {}

  get(key: string, far: boolean): Tex | null {
    const name = far ? `${key}|far` : key;
    let t = this.made.get(name);
    if (!t) {
      const part = partOf(this.doll, key);
      if (!part) return null;
      this.made.set(name, (t = bake(part, this.doll, this.k, far)));
    }
    return t;
  }

  flat(t: Tex, color: number): HTMLCanvasElement {
    let by = this.white.get(t);
    if (!by) this.white.set(t, (by = new Map()));
    let img = by.get(color);
    if (!img) by.set(color, (img = flatten(t.line, color)));
    return img;
  }
}

function partOf(d: Doll, key: string) {
  if (key.startsWith('head:')) return d.head(key.slice(5) as Mood);
  if (key === 'chest') return d.chest;
  if (key === 'hips') return d.hips2;
  if (key === 'weapon') return d.weapon;
  if (key === 'halo') return d.halo?.part;

  return d.limbs[key as keyof Doll['limbs']];
}

const wardrobes = new WeakMap<Doll, Map<number, Wardrobe>>();
function wardrobe(d: Doll, k: number): Wardrobe {
  let by = wardrobes.get(d);
  if (!by) wardrobes.set(d, (by = new Map()));
  let w = by.get(k);
  if (!w) by.set(k, (w = new Wardrobe(d, k)));
  return w;
}

interface Placed {
  key: string;
  at: Pt;
  deg: number;
  far?: boolean;
  sx?: number;
  sy?: number;
}

/**
 * A figure that moves without steps between its drawings: its joints are worked out anew for every
 * picture, a new gesture grows out of the one before, and cloth and hair follow by their own weight.
 */
export class Puppet {
  private shown: Pose | null = null;
  private readonly gap: Partial<Record<(typeof FIELDS)[number], number>> = {};
  private sink = 0;
  private anim: AnimId = 'idle';
  private at = 0;
  private planted = true;
  private clock = NaN;
  private chains: Chain[];
  /** The head comes a moment after the shoulders. */
  private nod = { x: 0, v: 0, was: 0 };
  private hipY = 0;
  /** How open the wings are. They are wide, so they come late and swing past. */
  private wing = { x: 0.12, v: 0 };

  constructor(
    private doll: Doll,
    private readonly seed = 0,
  ) {
    this.chains = doll.cloths.map((c, i) => new Chain(c.spec, seed + i));
  }

  /** Puts on another outfit, or takes up another weapon, without a break in the motion. */
  wear(doll: Doll): void {
    if (doll === this.doll) return;
    if (doll.cloths.length !== this.chains.length)
      this.chains = doll.cloths.map((c, i) => new Chain(c.spec, this.seed + i));
    this.doll = doll;
  }

  /** Says which moment of which gesture to show next. */
  play(anim: AnimId, t: number): void {
    const again = !LOOPING.has(anim) && t < this.at - 0.2;
    this.fresh ||= anim !== this.anim || again;
    this.anim = anim;
    this.at = t;
  }
  private fresh = false;

  private pose(dt: number): Pose {
    const want: Pose = { ...ANIMS[this.anim](this.at, this.doll.actor) };
    const { gap, shown } = this;
    if (this.fresh && shown)
      for (const f of FIELDS) {
        const d = shown[f] - want[f];
        gap[f] = f === 'wp' ? turn(d) : d;
      }
    const blow = this.doll.actor.blow(this.anim as never) !== null && !LOOPING.has(this.anim);
    const ease = this.anim === 'hurt' ? EASE.hurt : blow ? EASE.blow : EASE.usual;
    const left = this.fresh ? 1 : Math.exp(-dt / ease);
    for (const f of FIELDS) {
      const d = (gap[f] = (gap[f] ?? 0) * left);
      want[f] += d;
    }
    // The head is heavy: it stays behind when the body starts, and nods when it stops.
    const { nod } = this;
    const push = dt > 0 ? (want.lean - nod.was) / dt : 0;
    nod.was = want.lean;
    nod.v += (-nod.x * 260 - nod.v * 20 - push * 0.9) * dt;
    nod.x = Math.max(-16, Math.min(16, nod.x + nod.v * dt));
    want.head += nod.x;
    const { wing } = this;
    // Small steps, or a slow picture would throw them about.
    for (let k = 0; k < 4; k++) {
      wing.v += ((want.wing - wing.x) * 420 - wing.v * 22) * (dt / 4);
      wing.x += wing.v * (dt / 4);
    }
    // Breath, which only shows when nothing else moves.
    const calm = this.anim === 'idle' || this.anim === 'crouch' ? 1 : 0.25;
    const breath = Math.sin(this.clock * 2.1 + this.seed) * calm;
    want.ab += breath * 1.4;
    want.head -= breath * 0.8;
    this.breath = breath;
    this.shown = want;
    this.fresh = false;
    return want;
  }
  private breath = 0;

  /** A wing, feather by feather, from the wrist to the back. */
  private fan(root: Pt, far: boolean): Placed[] {
    const open = this.wing.x;
    const beat = Math.sin(this.clock * 1.7 + this.seed + (far ? 0.5 : 0)) * 0.03;
    const o = Math.max(-0.1, Math.min(1.25, open + beat));
    const lag = Math.max(-1, Math.min(1, this.wing.v * 0.09));
    const [x, y] = far ? [root[0] + 2.6, root[1] - 1] : root;
    const wrist: Pt = [x - 4.4 - o * 7.5, y - 5.6 - o * 5.2];
    const out: Placed[] = [];
    const row = (key: string, n: number, long: (v: number) => number, spread: number): void => {
      for (let i = 0; i < n; i++) {
        const v = i / (n - 1);
        const at: Pt = [wrist[0] + (x - wrist[0]) * v * 0.92, wrist[1] + (y - wrist[1]) * v ** 1.2];
        // Folded, they hang side by side. Open, the outer ones point away.
        const deg = 9 - v * 12 + o * (92 - v * 74) * spread + lag * 26 * (1 - v);
        const s = long(v);
        out.push({ key, at, deg, far, sx: 0.8 + s * 0.2, sy: s });
      }
    };
    row('quill', 13, (v) => 1.12 - v * 0.52 + o * 0.12, 1);
    row('down', 12, (v) => 1.25 - v * 0.35, 0.92);
    row('down', 10, (v) => 0.72 - v * 0.12, 0.84);
    return out;
  }

  private lay(
    p: Pose,
    j: Joints,
    mood: Mood,
  ): { behind: Placed[]; back: Placed[]; front: Placed[] } {
    const { doll } = this;
    const leg = (i: 0 | 1): Placed[] => {
      const [up, bend] = i ? [p.lb, p.kb] : [p.lf, p.kf];
      const far = i === 1;
      const low = this.planted && j.foot[i][1] > -3.4;
      const pitch = low ? 0 : Math.max(-20, Math.min(70, (bend - up) * 0.7 + 12));
      return [
        { key: 'foot', at: j.foot[i], deg: pitch, far },
        { key: 'shin', at: j.knee[i], deg: bend - up, far },
        { key: 'thigh', at: j.hipOf[i], deg: -up, far },
      ];
    };
    const arm = (i: 0 | 1): Placed[] => {
      const [up, bend] = i ? j.far : [p.af, p.ef];
      const far = i === 1;
      const out: Placed[] = [
        { key: 'upper', at: j.shoulder[i], deg: -up, far },
        { key: 'fore', at: j.elbow[i], deg: -(up + bend), far },
      ];
      if (doll.weapon && (i === 0 || doll.pair))
        out.push({ key: 'weapon', at: j.hand[i], deg: -(i ? j.wp - 14 : j.wp), far });
      out.push({ key: 'hand', at: j.hand[i], deg: -(up + bend), far });
      out.push({ key: 'shoulder', at: j.shoulder[i], deg: p.lean * 0.7 - up * 0.22, far });
      return out;
    };
    const swell = 1 + this.breath * 0.012;
    // Plates on the hips ride on the thighs, and stay between them.
    const plate = (i: 0 | 1, share: number): Placed => ({
      key: 'tasset',
      at: [j.hip[0] + (i ? 1 : -0.9), j.hip[1] - 0.6],
      deg: -(i ? p.lb : p.lf) * share,
      far: i === 1,
    });
    const back = [...arm(1), ...leg(1), plate(1, 0.5), ...leg(0)];
    const front: Placed[] = [
      { key: 'hips', at: j.hip, deg: p.lean * 0.45 },
      { key: 'chest', at: j.chest, deg: p.lean, sx: 1 / swell, sy: swell },
      plate(0, 0.55),
      { key: `head:${mood}`, at: j.neck, deg: p.lean * 0.5 + p.head },
      ...arm(0),
    ];
    const behind: Placed[] = [];
    if (doll.halo) {
      const deg = p.lean * 0.5 + p.head;
      const [c, n] = [Math.cos(deg * RAD), Math.sin(deg * RAD)];
      const [a, b] = doll.halo.at;
      behind.push({
        key: 'halo',
        at: [j.neck[0] + a * c - b * n, j.neck[1] + a * n + b * c],
        deg: this.clock * doll.halo.turn,
      });
    }
    if (doll.winged) {
      const [a, b] = doll.winged;
      const [c, n] = [Math.cos(p.lean * RAD), Math.sin(p.lean * RAD)];
      const root: Pt = [j.chest[0] + a * c - b * n, j.chest[1] + a * n + b * c];
      behind.push(...this.fan(root, true), ...this.fan(root, false));
    }
    return { behind, back, front };
  }

  private mood(asked?: Mood): Mood {
    if (asked) return asked;
    if (this.anim === 'hurt') return 'hurt';
    const calm = this.anim === 'idle' || this.anim === 'win' || this.anim === 'crouch';
    if (!calm) return 'fierce';
    const t = (this.clock + this.seed * 1.31) % BLINK.every;
    return t < BLINK.long ? 'shut' : 'calm';
  }

  /** The string of a bow follows the far hand, with an arrow on it while it is drawn. */
  private bowstring(g: G, p: Pose, j: Joints, arrow: number, flat?: number): void {
    const { grip = 0 } = this.doll;
    const drawn = p.two > 0.05;
    const [c, n] = [Math.cos(j.wp * RAD), -Math.sin(j.wp * RAD)];
    const at = (a: number, b: number): Pt => [
      j.hand[0][0] + a * c - b * n,
      j.hand[0][1] + a * n + b * c,
    ];
    const nock = at(drawn ? Math.min(-3.8, grip * p.two) : -3.8, 0);
    const line = (color: number, w: number, ...pts: Pt[]): void => {
      g.beginPath();
      for (const q of pts) g.lineTo(q[0], q[1]);
      g.strokeStyle = css(flat ?? color);
      g.lineWidth = w;
      g.stroke();
    };
    g.lineJoin = 'round';
    line(0xd8ccb0, 0.14, at(-3.8, -14.4), nock, at(-3.8, 14.4));
    if (!drawn) return;
    line(this.doll.ink, 0.5, nock, at(6.4, 0));
    line(arrow, 0.28, nock, at(6, 0));
    line(0xfffbe8, 0.42, at(6, 0), at(7.6, 0));
    line(0xfffbe8, 0.5, nock, at(grip * p.two + 1.8, 0));
  }

  /** Moves on to the time of `s` and draws the figure. `flat` paints all of it in one colour. */
  draw(g: G, s: Stand, flat?: number): void {
    const dt = Number.isNaN(this.clock) ? 0 : Math.max(0, Math.min(0.05, s.time - this.clock));
    // Afterimages are taken a little ahead of the picture.
    this.clock = Number.isNaN(this.clock) ? s.time : Math.max(this.clock, s.time);
    const p = this.pose(dt);
    const planted = PLANTED.has(this.anim);
    const bones = this.doll as never;
    const j = joints(bones, p, planted);
    // When feet leave or meet the ground the body does not jump.
    if (planted !== this.planted) this.sink += this.hipY - j.hip[1];
    this.planted = planted;
    this.sink *= Math.exp(-dt / 0.05);
    this.hipY = j.hip[1];
    this.paint(g, s, p, j, dt, flat);
  }

  private paint(g: G, s: Stand, p: Pose, j: Joints, dt: number, flat?: number): void {
    const { doll } = this;
    const { size = 1, sx = 1, sy = 1, spin = 0, facing } = s;
    const m = g.getTransform();
    const scale = Math.hypot(m.a, m.b) * size;
    const clothes = wardrobe(doll, fineFor(scale));
    const [x, y] = [s.x / size, s.y / size];
    // From the frame of the figure to that of the world, for whatever hangs from it.
    const [cos, sin] = [Math.cos(spin), Math.sin(spin)];
    const out = ([a, b]: Pt): [number, number] => {
      const px = a * facing * sx;
      const py = (b + this.sink) * sy + 13;
      return [x + px * cos - py * sin, y - 13 + px * sin + py * cos];
    };
    const local = (at: Pt, deg: number) => {
      const [c, n] = [Math.cos(deg * RAD), Math.sin(deg * RAD)];
      return (a: number, b: number): Pt => [at[0] + a * c - b * n, at[1] + a * n + b * c];
    };
    const frames = {
      head: local(j.neck, p.lean * 0.5 + p.head),
      chest: local(j.chest, p.lean),
    };
    const floor = (s.floor ?? Infinity) / size - 0.3;
    const ribbons = doll.cloths.map((c, i) => {
      const [at, deg] = c.root(j, p, frames);
      const [rx, ry] = out(at);
      const chain = this.chains[i];
      chain.move(dt, rx, ry, deg * facing + (spin / RAD) * -1, floor);
      return () =>
        new Ribbon(g, chain.x, chain.y, facing, c.wide, s.time + i, c.ripple, floor + 0.3);
    });
    const { behind, back, front } = this.lay(p, j, this.mood(s.mood));
    g.save();
    g.scale(size, size);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    const cloth = (layer: string, color?: number, line = 0): void =>
      doll.cloths.forEach((c, i) => {
        if (c.layer !== layer) return;
        const r = ribbons[i]();
        c.draw(r, color);
        if (line) r.ink(color!, line);
      });
    const inside = (draw: () => void): void => {
      g.save();
      g.translate(x, y - 13);
      g.rotate(spin);
      g.translate(0, 13);
      g.scale(facing * sx, sy);
      g.translate(0, this.sink);
      draw();
      g.restore();
    };
    const pieces = (list: readonly Placed[], color?: number): void =>
      inside(() => {
        for (const { key, at, deg, far = false, sx: kx = 1, sy: ky = 1 } of list) {
          const t = clothes.get(key, far);
          if (!t) continue;
          g.save();
          g.translate(at[0], at[1]);
          g.rotate(deg * RAD);
          if (kx !== 1 || ky !== 1) g.scale(kx, ky);
          const img =
            color === undefined ? t.img : color === doll.ink ? t.line : clothes.flat(t, color);
          g.drawImage(img, t.x, t.y, t.w, t.h);
          g.restore();
        }
      });
    // First the line around all of it, or nothing but its outline.
    const under = flat ?? doll.ink;
    for (const l of ['back', 'hair', 'front']) cloth(l, under, CONTOUR * 2);
    pieces([...behind, ...back, ...front], under);
    if (flat === undefined) {
      pieces(behind);
      cloth('back');
      cloth('hair');
      pieces(back);
      cloth('front');
      pieces(front);
    }
    const { string } = doll;
    if (string !== undefined) inside(() => this.bowstring(g, p, j, string, flat));
    g.restore();
  }

  /** The figure as it stands now, in one colour, to be left behind as an afterimage. */
  echo(s: Stand, color: number, k = 3): Sprite {
    const [w, h, ox, oy] = [132, 132, 66, 79];
    const img = makeCanvas(w * k, h * k);
    const g = img.getContext('2d')!;
    g.setTransform(k, 0, 0, k, (ox - s.x) * k, (oy - s.y) * k);
    this.draw(g, s, color);
    return { img, ox, oy, k };
  }

  /** Where the tip of something held `len` from the grip is, in the frame of the figure. */
  tip(len: number): Pt {
    const p = this.shown ?? ANIMS.idle(0, this.doll.actor);
    const j = joints(this.doll as never, p, this.planted);
    return along(j.hand[0], len, j.wp + 90);
  }
}

/** Has all that a doll needs at a size painted soon, rather than in the middle of a fight. */
export function dress(doll: Doll, scale: number): void {
  const w = wardrobe(doll, fineFor(scale));
  const single = ['chest', 'hips', 'halo', 'head:calm', 'head:shut', 'head:fierce', 'head:hurt'];
  const pairs = [...Object.keys(doll.limbs), 'weapon'];
  later([
    ...single.map((key) => () => void w.get(key, false)),
    ...pairs.flatMap((key) => [false, true].map((far) => () => void w.get(key, far))),
  ]);
}
