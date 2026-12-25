import { css } from '../art/pixels';
import { Rng } from '../core/rng';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  color: number;
  gravity: number;
  drag: number;
  glow: boolean;
}

export interface Burst {
  n: number;
  colors: readonly number[];
  speed: [number, number];
  /** Centre direction and spread, in radians. */
  dir?: number;
  spread?: number;
  life?: [number, number];
  size?: [number, number];
  gravity?: number;
  drag?: number;
  glow?: boolean;
  /** Start points are scattered over this radius. */
  area?: number;
}

const MAX = 700;

/** Purely visual, so it has its own generator and never touches the simulation's. */
export class Particles {
  private list: Particle[] = [];
  readonly rng = new Rng(12345);

  burst(x: number, y: number, b: Burst): void {
    const { rng } = this;
    const {
      dir = 0,
      spread = Math.PI * 2,
      life = [14, 30],
      size = [1, 3],
      gravity = 0,
      drag = 0.94,
      glow = true,
      area = 0,
    } = b;
    for (let i = 0; i < b.n && this.list.length < MAX; i++) {
      const a = dir + (rng.next() - 0.5) * spread;
      const v = rng.range(b.speed[0], b.speed[1]);
      this.list.push({
        x: x + (rng.next() - 0.5) * area * 2,
        y: y + (rng.next() - 0.5) * area * 2,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        age: 0,
        life: rng.range(life[0], life[1]),
        size: rng.range(size[0], size[1]),
        color: rng.pick(b.colors),
        gravity,
        drag,
        glow,
      });
    }
  }

  step(): void {
    for (const p of this.list) {
      p.age++;
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.gravity;
      p.x += p.vx;
      p.y += p.vy;
    }
    this.list = this.list.filter((p) => p.age < p.life);
  }

  draw(g: CanvasRenderingContext2D): void {
    for (const glow of [false, true]) {
      g.globalCompositeOperation = glow ? 'lighter' : 'source-over';
      for (const p of this.list) {
        if (p.glow !== glow) continue;
        const k = 1 - p.age / p.life;
        const s = Math.max(1, Math.round(p.size * (0.35 + 0.65 * k) * 1.5)) / 2;
        g.fillStyle = css(p.color);
        g.globalAlpha = Math.min(1, k * 2);
        const x = Math.round((p.x - s / 2) * 2) / 2;
        const y = Math.round((p.y - s / 2) * 2) / 2;
        // Bits have no corners once they are large enough to show them.
        if (s > 1.5) {
          g.fillRect(x + 0.5, y, s - 1, s);
          g.fillRect(x, y + 0.5, s, s - 1);
        } else g.fillRect(x, y, s, s);
        // Whatever is fast leaves a streak.
        if (Math.abs(p.vx) + Math.abs(p.vy) < 1.4) continue;
        const t = Math.max(0.5, s / 2);
        for (const back of [0.6, 1.2])
          g.fillRect(
            Math.round((p.x - p.vx * back - t / 2) * 2) / 2,
            Math.round((p.y - p.vy * back - t / 2) * 2) / 2,
            t,
            t,
          );
      }
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
}
