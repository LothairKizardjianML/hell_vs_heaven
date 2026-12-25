import { FOE_LOOKS } from '../art/looks';
import { paste, type Sprite } from '../art/pixels';
import { ANIMS, type AnimId } from '../art/poses';
import {
  chargerFrame,
  diggerFrame,
  flyerFrame,
  heroFor,
  hopperFrame,
  LOOPING,
  rigFrame,
} from '../art/sprites';
import { ARSENAL } from '../content/weapons';

/** Every sprite on one page, for checking the art. Open the game with ?gallery. */
export function showGallery(canvas: HTMLCanvasElement): void {
  document.body.style.overflow = 'auto';
  document.body.style.display = 'block';
  const g = canvas.getContext('2d')!;
  const S = 3;
  canvas.width = 1560;
  canvas.height = 2800;
  g.imageSmoothingEnabled = false;
  const paint = (): void => {
    const now = performance.now() / 1000;
    g.fillStyle = '#4b4a5e';
    g.fillRect(0, 0, canvas.width, canvas.height);
    const put = (s: Sprite, x: number, y: number): void => paste(g, s, x, y, S);
    const params = new URLSearchParams(location.search);
    const freeze = params.get('t');
    const t = freeze !== null ? Number(freeze) : (now * 0.9) % 1;
    let y = 130;
    for (const [faction, alt, cls] of [
      ['hell', false, 'scythe'],
      ['heaven', false, 'censer'],
      ['hell', true, 'maul'],
      ['heaven', true, 'bow'],
    ] as const) {
      const look = heroFor(faction, alt, { cls, rarity: alt ? 2 : 0, affixes: [] });
      (Object.keys(ANIMS) as AnimId[]).forEach((id, i) => {
        const row = Math.floor(i / 13);
        put(rigFrame(look, id, t, LOOPING.has(id)), 60 + (i % 13) * 118, y + row * 130);
      });
      y += 270;
    }
    (['hell', 'heaven'] as const).forEach((f) => {
      ARSENAL[f].forEach((cls, i) =>
        put(
          rigFrame(heroFor(f, false, { cls, rarity: 3, affixes: [] }), 'idle', t, true),
          80 + i * 150 + (f === 'hell' ? 0 : 640),
          y,
        ),
      );
    });
    y += 150;
    for (const f of ['hell', 'heaven'] as const) {
      const L = FOE_LOOKS;
      let x = 70;
      for (const [k, w] of [
        ['grunt', 110],
        ['caster', 130],
        ['brute', 200],
      ] as const) {
        put(rigFrame(L[k][f], 'run', t, true), x, y);
        put(rigFrame(L[k][f], k === 'caster' ? 'cast' : 'light3', t), x + w, y);
        x += w * 2;
      }
      put(chargerFrame(f, 'move', t), x, y);
      put(chargerFrame(f, 'strike', t), x + 140, y);
      put(flyerFrame(f, 'move', t), x + 270, y - 20);
      put(flyerFrame(f, 'strike', t), x + 390, y - 20);
      put(hopperFrame(f, 0, t), x + 490, y);
      put(hopperFrame(f, Math.sin(t * 6.28), t), x + 580, y);
      y += 200;
    }
    y += 160;
    (['hell', 'heaven'] as const).forEach((f, i) => {
      const L = FOE_LOOKS.boss[f];
      put(rigFrame(L, 'idle', t, true), 200 + i * 780, y);
      put(rigFrame(L, 'heavy', t), 570 + i * 780, y);
    });
    y += 190;
    (['move', 'windup', 'strike', 'hurt'] as const).forEach((a, i) =>
      put(diggerFrame(a, t), 110 + i * 170, y),
    );
    (['idle', 'run', 'raise', 'cast', 'hurt'] as const).forEach((a, i) =>
      put(rigFrame(FOE_LOOKS.mourner.heaven, a, t, LOOPING.has(a)), 830 + i * 145, y),
    );
    if (freeze === null) requestAnimationFrame(paint);
  };
  paint();
}
