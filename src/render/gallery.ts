import { ANIMS, LOOPING, type AnimId } from '../art/poses';
import { ARSENAL } from '../content/weapons';
import { GREAT_BEASTS, SMALL_BEASTS } from '../puppet/beasts';
import { Beast, type Creature } from '../puppet/beasts/stage';
import { heroDoll } from '../puppet/cast';
import type { Doll } from '../puppet/doll';
import { FOE_DOLLS, FOE_SIZE } from '../puppet/foes';
import { LORD_DOLLS, LORD_SIZE } from '../puppet/lords';
import { Puppet, type Stand } from '../puppet/puppet';

const WIDE = 1560;
/** Pixels to a unit. */
const S = 3;

/** One figure on the page, that keeps repeating one movement. */
interface Shown {
  /** Where its row begins, and how high that is. */
  top: number;
  high: number;
  draw(time: number, t: number): void;
}

/** Every painted figure on one page, for checking the art. Open the game with ?gallery. */
export function showGallery(canvas: HTMLCanvasElement): void {
  document.documentElement.style.height = 'auto';
  Object.assign(document.body.style, { overflow: 'visible', display: 'block', height: 'auto' });
  const g = canvas.getContext('2d')!;
  const all: Shown[] = [];
  let [x, y, row] = [0, 0, 0];
  /** Finds the next free place, `w` wide and `h` high, and says where feet go. */
  const place = (w: number, h: number): Pick<Shown, 'top' | 'high'> & Pick<Stand, 'x' | 'y'> => {
    if (x + w > WIDE) [x, y, row] = [0, y + row, 0];
    row = Math.max(row, h);
    x += w;
    return { x: x - w / 2, y: y + h * 0.86, top: y, high: h };
  };
  const line = (): void => void ([x, y, row] = [0, y + row, 0]);
  const doll = (of: Doll, anim: AnimId, size = 1): void => {
    const p = new Puppet(of, all.length);
    const { top, high, ...at } = place(118 * size, 122 * size);
    all.push({
      top,
      high,
      draw(time, t) {
        p.play(anim, LOOPING.has(anim) ? time * 0.9 : t);
        p.draw(g, { ...at, facing: 1, size: size * S, time, floor: at.y });
      },
    });
  };
  const beast = (of: Creature, clip: string): void => {
    const p = new Beast(of);
    const { top, high, ...at } = place(of.reach * 1.5 * S, (of.reach + of.middle) * S * 0.72);
    all.push({
      top,
      high,
      draw(time, t) {
        p.play(clip, of.clips[clip].loops ? time : t);
        p.draw(g, { ...at, facing: 1, size: S, time });
      },
    });
  };

  for (const [faction, alt, cls] of [
    ['hell', false, 'scythe'],
    ['heaven', false, 'censer'],
    ['hell', true, 'maul'],
    ['heaven', true, 'bow'],
  ] as const) {
    const of = heroDoll(faction, alt, { cls, rarity: alt ? 2 : 0, affixes: [] });
    for (const id of Object.keys(ANIMS) as AnimId[]) doll(of, id);
    line();
  }
  for (const f of ['hell', 'heaven'] as const)
    for (const cls of ARSENAL[f]) doll(heroDoll(f, false, { cls, rarity: 3, affixes: [] }), 'idle');
  line();
  for (const f of ['hell', 'heaven'] as const) {
    for (const kind of ['grunt', 'caster', 'brute'] as const)
      for (const id of ['run', kind === 'caster' ? 'cast' : 'light3'] as const)
        doll(FOE_DOLLS[kind][f], id, FOE_SIZE[kind]);
    for (const both of Object.values(SMALL_BEASTS))
      for (const clip of Object.keys(both[f].clips)) beast(both[f], clip);
    line();
  }
  for (const id of ['idle', 'raise', 'cast', 'hurt'] as const) doll(FOE_DOLLS.mourner.heaven, id);
  line();
  for (const of of Object.values(LORD_DOLLS))
    for (const id of ['idle', 'heavy'] as const) doll(of, id, LORD_SIZE);
  line();
  for (const of of Object.values(GREAT_BEASTS)) {
    for (const clip of Object.keys(of.clips)) if (!clip.endsWith('.rise')) beast(of, clip);
    line();
  }

  // The page is as long as it must be, but only what is in sight gets drawn.
  const page = document.createElement('div');
  page.style.height = `${y + row}px`;
  canvas.after(page);
  Object.assign(canvas.style, { position: 'fixed', left: '0', top: '0' });
  const freeze = new URLSearchParams(location.search).get('t');
  const paint = (): void => {
    const time = freeze === null ? performance.now() / 1000 : Number(freeze);
    const [from, high] = [window.scrollY, window.innerHeight];
    if (canvas.height !== high) [canvas.width, canvas.height] = [WIDE, high];
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#4b4a5e';
    g.fillRect(0, 0, WIDE, high);
    g.translate(0, -from);
    for (const s of all)
      if (s.top + s.high > from && s.top < from + high) s.draw(time, (time * 0.9) % 1);
    requestAnimationFrame(paint);
  };
  paint();
}
