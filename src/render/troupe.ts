import type { Sprite } from '../art/pixels';
import { makeCanvas } from '../art/pixels';
import { LOOPING, type AnimId } from '../art/poses';
import { lerp } from '../core/math';
import type { G } from '../puppet/brush';
import type { Doll } from '../puppet/doll';
import { Puppet, type Stand } from '../puppet/puppet';

/** A moment of a gesture. */
export interface Motion {
  anim: AnimId;
  t: number;
}

export interface Shown extends Omit<Stand, 'time'> {
  alpha?: number;
  /** Paints all of it in one colour. */
  flat?: number;
  /** A line of this colour around it. */
  rim?: number;
}

interface Player {
  puppet: Puppet;
  now: Motion;
  before: Motion;
  used: number;
}

/** Room around the middle of a figure, for the longest weapon at arm's length. */
const REACH = 66;
/** Pictures after which someone who is no longer shown is forgotten. */
const FORGET = 240;
const RIM = 0.55;

const layer = makeCanvas(1, 1);

/** Draws something on a layer of its own first, so that it can fade as one. */
function apart(g: G, s: Shown, draw: (h: G) => void, lay: (h: HTMLCanvasElement) => void): void {
  const { a, b } = g.getTransform();
  const k = Math.hypot(a, b);
  const side = Math.ceil(REACH * 2 * (s.size ?? 1) * k);
  if (layer.width < side) layer.width = layer.height = side;
  const h = layer.getContext('2d')!;
  h.setTransform(1, 0, 0, 1, 0, 0);
  h.clearRect(0, 0, side, side);
  const [x, y, w] = [s.x - side / k / 2, s.y - 13 * (s.size ?? 1) - side / k / 2, side / k];
  h.setTransform(k, 0, 0, k, -x * k, -y * k);
  draw(h);
  g.save();
  g.imageSmoothingEnabled = true;
  g.translate(x, y);
  g.scale(w / side, w / side);
  lay(layer);
  g.restore();
}

/** The painted figures of one view, each with its own way of moving on. */
export class Troupe {
  private readonly all = new Map<string, Player>();
  private n = 0;

  /** Call at each step: who it is, what they wear, and what they are doing. */
  move(id: string, doll: Doll, now: Motion): void {
    const p = this.all.get(id);
    if (!p) {
      const puppet = new Puppet(doll, this.all.size);
      this.all.set(id, { puppet, now, before: now, used: this.n });
      return;
    }
    p.puppet.wear(doll);
    // Only the same gesture has a moment in between.
    const same = p.now.anim === now.anim && (LOOPING.has(now.anim) || now.t >= p.now.t);
    p.before = same && Math.abs(now.t - p.now.t) < 0.5 ? p.now : now;
    p.now = now;
    p.used = this.n;
  }

  /** `k` says how far the picture lies between the last two steps. */
  draw(g: G, id: string, k: number, time: number, how: Shown): void {
    const p = this.all.get(id);
    if (!p) return;
    const { alpha = 1, flat, rim, ...at } = how;
    p.puppet.play(p.now.anim, lerp(p.before.t, p.now.t, k));
    const stand: Stand = { ...at, time };
    if (rim !== undefined)
      apart(
        g,
        how,
        (h) => p.puppet.draw(h, stand, rim),
        (img) => {
          const px = (RIM * img.width) / (REACH * 2 * (how.size ?? 1));

          for (let i = 0; i < 8; i++)
            g.drawImage(img, Math.cos((i * Math.PI) / 4) * px, Math.sin((i * Math.PI) / 4) * px);
        },
      );
    if (alpha >= 1 && g.globalAlpha >= 1) return p.puppet.draw(g, stand, flat);
    apart(
      g,
      how,
      (h) => p.puppet.draw(h, stand, flat),
      (img) => {
        g.globalAlpha *= alpha;
        g.drawImage(img, 0, 0);
      },
    );
  }

  /** An afterimage in one colour. */
  echo(id: string, time: number, how: Shown, color: number): Sprite | null {
    const p = this.all.get(id);
    if (!p) return null;
    p.puppet.play(p.now.anim, p.now.t);
    return p.puppet.echo({ ...how, time }, color);
  }

  /** Lets go of those who have not been seen for a while. */
  step(): void {
    this.n++;
    if (this.n % FORGET) return;
    for (const [id, p] of this.all) if (this.n - p.used > FORGET) this.all.delete(id);
  }
}
