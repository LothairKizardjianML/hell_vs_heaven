import { glow as halo } from '../art/light';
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
    g.lineCap = 'round';
    for (const glow of [false, true]) {
      g.globalCompositeOperation = glow ? 'lighter' : 'source-over';
      for (const p of this.list) {
        if (p.glow !== glow) continue;
        const k = 1 - p.age / p.life;
        const r = Math.max(0.3, p.size * (0.3 + 0.7 * k) * 0.42);
        g.globalAlpha = Math.min(1, k * 2);
        // Whatever is fast is a streak, all else a round grain. Burning things have a halo.
        const v = Math.hypot(p.vx, p.vy);
        g.strokeStyle = g.fillStyle = css(p.color);
        if (v > 0.9) {
          const back = Math.min(2.6, 0.7 + v * 0.35);
          g.lineWidth = r * 1.5;
          g.beginPath();
          g.moveTo(p.x, p.y);
          g.lineTo(p.x - p.vx * back, p.y - p.vy * back);
          g.stroke();
        } else {
          g.beginPath();
          g.arc(p.x, p.y, r, 0, Math.PI * 2);
          g.fill();
        }
        if (glow) {
          g.globalAlpha *= 0.55;
          g.drawImage(halo(p.color), p.x - r * 5, p.y - r * 5, r * 10, r * 10);
        }
      }
    }
    g.lineCap = 'butt';
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
}
