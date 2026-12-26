import type { Sprite } from '../art/pixels';
import { makeCanvas } from '../art/pixels';
import { LOOPING, type AnimId } from '../art/poses';
import { lerp } from '../core/math';
import type { G } from '../puppet/brush';
import { Beast, type Creature } from '../puppet/beasts/stage';
import type { Doll } from '../puppet/doll';
import { Puppet, type Stand } from '../puppet/puppet';

/** A moment of a gesture, or of the clip of a creature. */
export interface Motion {
  anim: string;
  t: number;
}
/** Everything that is painted: figures on two legs, and creatures. */
export type Painted = Doll | Creature;
const isCreature = (of: Painted): of is Creature => 'clips' in of;

export interface Shown extends Omit<Stand, 'time'> {
  alpha?: number;
  /** Paints all of it in one colour. */
  flat?: number;
  /** A line of this colour around it. */
  rim?: number;
}

interface Player {
  of: Painted;
  puppet: Puppet | Beast;
  now: Motion;
  before: Motion;
  used: number;
}

/** Room around the middle of a figure, for the longest weapon at arm's length, and how high that is. */
const ROOM = { reach: 66, middle: 13 };
const roomOf = (of: Painted): typeof ROOM => (isCreature(of) ? of : ROOM);
/** Pictures after which someone who is no longer shown is forgotten. */
const FORGET = 240;
const RIM = 0.55;

const layer = makeCanvas(1, 1);

/** Draws something on a layer of its own first, so that it can fade as one. */
function apart(
  g: G,
  s: Shown,
  { reach, middle }: typeof ROOM,
  draw: (h: G) => void,
  lay: (stamp: (dx: number, dy: number) => void, k: number) => void,
): void {
  const { a, b } = g.getTransform();
  const k = Math.hypot(a, b);
  const side = Math.ceil(reach * 2 * (s.size ?? 1) * k);
  if (layer.width < side) layer.width = layer.height = side;
  const h = layer.getContext('2d')!;
  h.setTransform(1, 0, 0, 1, 0, 0);
  h.clearRect(0, 0, side, side);
  const [x, y, w] = [s.x - side / k / 2, s.y - middle * (s.size ?? 1) - side / k / 2, side / k];
  h.setTransform(k, 0, 0, k, -x * k, -y * k);
  draw(h);
  g.save();
  g.imageSmoothingEnabled = true;
  g.translate(x, y);
  g.scale(w / side, w / side);
  // The layer is as large as the largest figure so far, so only this one's part of it counts.
  lay((dx, dy) => g.drawImage(layer, 0, 0, side, side, dx, dy, side, side), k);
  g.restore();
}

/** The painted figures of one view, each with its own way of moving on. */
export class Troupe {
  private readonly all = new Map<string, Player>();
  private n = 0;

  /** Call at each step: who it is, what they wear, and what they are doing. */
  move(id: string, of: Painted, now: Motion): void {
    const p = this.all.get(id);
    if (!p || isCreature(p.of) !== isCreature(of) || (isCreature(of) && p.of !== of)) {
      const puppet = isCreature(of) ? new Beast(of) : new Puppet(of, this.all.size);
      this.all.set(id, { of, puppet, now, before: now, used: this.n });
      return;
    }
    p.of = of;
    if (p.puppet instanceof Puppet) p.puppet.wear(of as Doll);
    // Only the same gesture has a moment in between.
    const loops = isCreature(of) ? of.clips[now.anim].loops : LOOPING.has(now.anim as AnimId);
    const same = p.now.anim === now.anim && (loops || now.t >= p.now.t);
    p.before = same && Math.abs(now.t - p.now.t) < 0.5 ? p.now : now;
    p.now = now;
    p.used = this.n;
  }

  /** `k` says how far the picture lies between the last two steps. */
  draw(g: G, id: string, k: number, time: number, how: Shown): void {
    const p = this.all.get(id);
    if (!p) return;
    const { alpha = 1, flat, rim, ...at } = how;
    p.puppet.play(p.now.anim as AnimId, lerp(p.before.t, p.now.t, k));
    const room = roomOf(p.of);
    const stand: Stand = { ...at, time };
    if (rim !== undefined)
      apart(
        g,
        how,
        room,
        (h) => p.puppet.draw(h, stand, rim),
        (stamp, k) => {
          for (let i = 0; i < 8; i++)
            stamp(Math.cos((i * Math.PI) / 4) * RIM * k, Math.sin((i * Math.PI) / 4) * RIM * k);
        },
      );
    if (alpha >= 1 && g.globalAlpha >= 1) return p.puppet.draw(g, stand, flat);
    apart(
      g,
      how,
      room,
      (h) => p.puppet.draw(h, stand, flat),
      (stamp) => {
        g.globalAlpha *= alpha;
        stamp(0, 0);
      },
    );
  }

  /** The figure as it stands now, in one colour, to be left behind as an afterimage. */
  echo(id: string, time: number, how: Shown, color: number, k = 3): Sprite | null {
    const p = this.all.get(id);
    if (!p) return null;
    p.puppet.play(p.now.anim as AnimId, p.now.t);
    const { reach, middle } = roomOf(p.of);
    const { size = 1 } = how;
    const [r, oy] = [reach * size, (reach + middle) * size];
    const img = makeCanvas(r * 2 * k, r * 2 * k);
    const g = img.getContext('2d')!;
    g.setTransform(k, 0, 0, k, (r - how.x) * k, (oy - how.y) * k);
    p.puppet.draw(g, { ...how, time }, color);
    return { img, ox: r, oy, k };
  }

  /** Lets go of those who have not been seen for a while. */
  step(): void {
    this.n++;
    if (this.n % FORGET) return;
    for (const [id, p] of this.all) if (this.n - p.used > FORGET) this.all.delete(id);
  }
}
