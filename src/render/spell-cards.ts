import { SIZE, icon } from '../art/icons';
import { text } from '../art/font';
import type { Mate } from '../sim/build';

/** Width of one pair of pictures. */
const PAIR = 42;

/**
 * What a spell can be fused with: the picture of the other one, an arrow, and that of what they
 * make. Pairs with a spell that is not known yet are dim.
 */
export function drawMates(
  g: CanvasRenderingContext2D,
  mates: readonly Mate[],
  cx: number,
  y: number,
): void {
  const x0 = Math.round(cx - (mates.length * PAIR + (mates.length - 1) * 2) / 2);
  mates.forEach((m, i) => {
    const x = x0 + i * (PAIR + 2);
    const k = m.ripe ? 1 : m.known ? 0.85 : 0.34;
    if (m.known) {
      g.fillStyle = m.ripe ? 'rgba(255, 210, 122, 0.3)' : 'rgba(255, 210, 122, 0.12)';
      g.fillRect(x, y, PAIR, 20);
    }
    g.globalAlpha = k;
    g.drawImage(icon(m.with), x + 1, y + 1, SIZE, SIZE);
    g.drawImage(icon(m.makes), x + PAIR - 1 - SIZE, y + 1, SIZE, SIZE);
    g.globalAlpha = 1;
    text(g, '→', x + PAIR / 2, y + 7, { align: 'center', color: m.known ? 0xffdc80 : 0x7c6c50 });
  });
}
