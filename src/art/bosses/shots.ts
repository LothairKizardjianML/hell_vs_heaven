import { joint, tread, TAU, wave, type P2 } from '../../puppet/beasts/clips';
import { lick, lump } from '../bursts';
import { Slab } from '../carve';
import { limb, oval } from '../paint';
import type { Sprite } from '../pixels';
import { LIT, T } from '../tones';

/** What the lords throw, and what they leave standing. All of it points right. */
export type LordShot = 'rock' | 'magma' | 'wolf' | 'note' | 'sword' | 'spear' | 'eye';
const FRAMES: Record<LordShot, number> = {
  rock: 3,
  magma: 4,
  wolf: 6,
  note: 4,
  sword: 1,
  spear: 1,
  eye: 4,
};
const { hell: FIRE, heaven: HOLY } = LIT;

/** One of the pack that Cerberus calls: ash in the shape of a wolf, burning from the shoulders back. */
function wolf(s: Slab, t: number): void {
  const bob = wave(t) * 1.6;
  const leg = (x: number, y: number, phase: number, way: number, far: boolean): void => {
    const [fx, fy] = tread(t + phase, 8, 6);
    const root: P2 = [x + (far ? 2 : 0), y + bob];
    const foot: P2 = [x + fx, 9 + fy];
    const knee = joint(root, foot, 6.6, 6.6, way);
    s.shaded(far ? -1 : 0, () => {
      limb(s, ...root, ...knee, 2.4, 1.4, T.basalt, 1.4);
      limb(s, ...knee, ...foot, 1.3, 0.9, T.basalt, 0.8);
      limb(s, foot[0] - 0.4, foot[1], foot[0] + 2.4, foot[1] + 0.2, 0.9, 0.7, T.basalt, 0.6);
    });
  };
  // Fire streams off its back.
  for (let i = 0; i < 6; i++) {
    const [x, y] = [7 - i * 4.6, -5.4 + i * 0.5 + bob];
    const l = 11 + ((i * 5) % 4) * 2;
    for (const [k, c] of [
      [1, FIRE[2]],
      [0.72, FIRE[3]],
      [0.4, FIRE[4]],
    ])
      s.at(x, y, -68, () => lick(s, 0, 0, l * k, 2.6 * k, wave(t + i * 0.23) * 2 - 3, c));
  }
  leg(-9, 0, 0.06, -1, true);
  leg(8, -1, 0.56, 1, true);
  s.carve(
    [
      -13,
      -4 + bob,
      -6,
      -7 + bob,
      4,
      -7 + bob,
      11,
      -8 + bob,
      12,
      -1 + bob,
      6,
      2 + bob,
      -4,
      -bob,
      -12,
      1 + bob,
    ],
    T.basalt,
    { as: 'round', rim: 3 },
  );
  // Embers show through its ribs.
  for (let i = 0; i < 4; i++)
    s.score([-2 + i * 2.4, -4.4 + bob, -1 + i * 2.4, -0.4 + bob], i % 2 ? FIRE[4] : FIRE[3]);
  leg(-11, 0, 0, -1, false);
  leg(7, -1, 0.5, 1, false);
  s.at(12, -7 + bob, 8 + bob * 2, () => {
    s.carve('-4,-2 0,-5.4 4,-4 11,-1.4 12,.6 5,1.6 0,3.4 -4,3', T.basalt, { as: 'round', rim: 2 });
    s.carve('1,2 9.6,3 8.6,4.8 0,4.8', T.basalt, { rim: 1 });
    s.fill('4,1.6 11,.8 9,3 3,3', FIRE[3]);
    for (const x of [5, 7, 9]) s.fill([x, 1, x + 1, 1, x + 0.5, 2.8], T.bone[5]);
    s.carve('-1,-4.4 -4.4,-10 2.6,-5', T.basalt, { as: 'ridge' });
    s.fill('3.6,-2.8 6,-2.2 4,-1.4', FIRE[5]);
  });
}

function draw(kind: LordShot, i: number): Slab {
  const t = i / FRAMES[kind];
  if (kind === 'sword') {
    // Hung in the air by nothing, and wider than any man could lift.
    const s = new Slab(92, 34, 62, 17);
    s.fill('-52,0 -20,-6 24,0 -20,6', HOLY[2], 0.35);
    s.carve('-28,-4.4 14,-3.8 25,0 14,3.8 -28,4.4', T.silver, { as: 'ridge', top: 5 });
    s.score('-26,0 16,0', HOLY[4]);
    for (const x of [-20, -12, -4, 4]) s.score([x, -1.6, x + 3, 1.6], T.silver[1]);
    s.carve('-31,-11 -27,-12 -26,-4 -26,4 -27,12 -31,11 -32,0', T.gilt, { rim: 1.6, top: 5 });
    s.carve('-46,-1.6 -31,-1.6 -31,1.6 -46,1.6', T.leather, { rim: 0.8 });
    for (const x of [-43, -39, -35]) s.score([x, -1.6, x + 1.6, 1.6], T.gilt[3]);
    oval(s, -48, 0, 3, 3, T.gilt[1]);
    oval(s, -48, 0, 2.2, 2.2, T.gilt[4]);
    oval(s, -28.6, 0, 1.8, 2.4, HOLY[5]);
    s.ink(0x15111a);
    return s;
  }
  if (kind === 'spear') {
    // The one that Raguel carries, seen by itself. Its point is where it strikes.
    const s = new Slab(116, 26, 100, 13);
    s.fill('-60,0 -10,-3.4 10,0 -10,3.4', HOLY[3], 0.4);
    s.carve('-80,-.9 -16,-.9 -16,.9 -80,.9', T.leather, { rim: 0.6 });
    for (let x = -76; x < -20; x += 9)
      s.carve([x, -1.4, x + 2, -1.4, x + 2, 1.4, x, 1.4], T.gilt, { rim: 0.5, top: 5 });
    for (let k = 0; k < 8; k++)
      s.at(-17, 0, k * 45 + 22, () => s.carve('2,-1 7.4,0 2,1', T.gilt, { as: 'ridge', top: 5 }));
    oval(s, -17, 0, 3.6, 3.6, HOLY[2]);
    oval(s, -17, 0, 2.2, 2.2, 0xffffff);
    s.carve('-15,-1.6 -9,-4 8,0 -9,4 -15,1.6', T.silver, { as: 'ridge', top: 5 });
    s.line('-12,0 5,0', HOLY[4]);
    s.ink(0x15111a);
    return s;
  }
  const s = new Slab(72, 60, 40, 34);
  switch (kind) {
    case 'rock': {
      const o: number[] = [];
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * TAU;
        const r = 6.4 * (0.82 + ((k * 7 + i * 3) % 5) * 0.08);
        o.push(Math.cos(a) * r, Math.sin(a) * r);
      }
      s.carve(o, T.slate, { rim: 2.6 });
      s.score('-4,-1 0,.6 1,4', T.slate[0]);
      s.score('0,.6 3.6,-1.6', T.slate[0]);
      s.dots('-2,-3 2,-3.4 -3,2', T.slate[5]);
      s.ink(0x0c0a0f);
      break;
    }
    case 'magma':
      for (const [k, c] of [
        [1.25, FIRE[1]],
        [1, FIRE[2]],
        [0.76, FIRE[3]],
        [0.46, FIRE[4]],
      ])
        for (const u of [-0.6, 0, 0.6])
          s.at(-2, u * 7 * k, -90, () =>
            lick(s, 0, 0, (24 - Math.abs(u) * 9) * k, 4.6 * k, wave(t + u) * 3, c),
          );
      lump(s, 0, 0, 8.4, FIRE[2], 3 + i);
      lump(s, 0.4, -0.4, 6.6, FIRE[4], 7 + i);
      // Crust that has begun to set in front, and breaks as it flies.
      s.carve('3,-7 7.4,-4.4 9,.6 6.4,1.4 3.4,-1.6 2.6,-4', T.basalt, { rim: 1.2 });
      s.carve('4.4,2.6 7.6,2.4 5.6,6.4 1.4,7.8 1.8,4.6', T.basalt, { rim: 1.2 });
      s.carve('-3.6,-7.4 .8,-8 1,-5.4 -2.6,-4.6', T.basalt, { rim: 1 });
      s.score([2.6, -2.6, 4.4, 1 + wave(t), 1.6, 3], FIRE[5]);
      break;
    case 'wolf':
      wolf(s, t);
      s.ink(0x140a0a);
      break;
    case 'note': {
      // A bell that has come loose from the song. It rings as it flies.
      const sway = wave(t) * 16;
      s.fill([-26, 0, -6, -3, 4, 0, -6, 3], HOLY[3], 0.45);
      s.at(0, -5, sway, () => {
        s.carve('-1.4,-2.4 1.4,-2.4 1.2,.6 -1.2,.6', T.gilt, { rim: 0.6 });
        s.carve('-2.6,0 2.6,0 ~4,6 6.4,9.6 -6.4,9.6 ~-4,6 -2.6,0', T.gilt, {
          as: 'round',
          rim: 2.4,
          top: 5,
        });
        s.score('-5.4,8 5.4,8', T.gilt[1]);
        s.at(0, 9.6, -sway * 2, () => oval(s, 0, 1.4, 1.5, 1.7, HOLY[5]));
      });
      s.ink(0x2a1a0a);
      break;
    }
    default: {
      // An eye in the air: shut, waking, open, staring.
      const open = [0.06, 0.4, 0.8, 1.1][i];
      for (let k = 0; k < 7; k++) {
        const a = -Math.PI + (k / 6) * Math.PI;
        s.line(
          [
            Math.cos(a) * 9,
            Math.sin(a) * 7 * open - 0.6,
            Math.cos(a) * 12.5,
            Math.sin(a) * (7 * open + 4) - 0.6,
          ],
          HOLY[4],
        );
      }
      oval(s, 0, 0, 10.4, 6.8 * open + 1.2, T.gilt[1]);
      oval(s, 0, 0, 9.6, 6.6 * open + 0.4, T.gilt[4]);
      oval(s, 0, 0, 8.4, 6 * open, T.marble[4]);
      oval(s, -1, -1, 6.4, 4.4 * open, T.marble[5]);
      s.ink(0x15111a);
    }
  }
  return s;
}

const cache = new Map<string, Sprite>();
/** `t` counts pictures. */
export function lordShot(kind: LordShot, t = 0): Sprite {
  const n = FRAMES[kind];
  const i = ((Math.floor(t) % n) + n) % n;
  let s = cache.get(kind + i);
  if (!s) cache.set(kind + i, (s = draw(kind, i).sprite()));
  return s;
}
/** For looking at them without a browser. */
export const cutShot = draw;
