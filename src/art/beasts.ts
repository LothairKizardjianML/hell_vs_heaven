import { Slab, type Tones } from './carve';
import { dice, limb, oval } from './paint';
import { DENSITY, type Sprite } from './pixels';
import { T } from './tones';
import type { Faction } from '../content/factions';

export type BeastAnim = 'move' | 'windup' | 'strike' | 'hurt';

const TAU = Math.PI * 2;
const FIRE = [0xa8301a, 0xf07a28, 0xffc85c, 0xfff4c8];
type P = readonly [number, number];

const finish = (s: Slab, back: number, k: number, ink: number): Sprite => {
  s.rim(back, k);
  s.ink(ink);
  return s.sprite();
};

/** The joint between two bones that reach from `a` to `b`, on the side given by `way`. */
function joint(a: P, b: P, l0: number, l1: number, way: number): P {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const d = Math.max(0.1, Math.min(l0 + l1 - 0.05, Math.hypot(dx, dy)));
  const q = (l0 * l0 - l1 * l1 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l0 * l0 - q * q)) * way;
  const [ux, uy] = [dx / d, dy / d];
  return [a[0] + ux * q - uy * h, a[1] + uy * q + ux * h];
}

/** How far through its gallop each foot is, and how a foot travels: swept back low, brought forward high. */
const step = (t: number, long: number, high: number): P => {
  const q = ((t % 1) + 1) % 1;
  if (q < 0.45) return [long * (1 - (q / 0.45) * 2), 0];
  const k = (q - 0.45) / 0.55;
  return [long * (-1 + 2 * (k * k * (3 - 2 * k))), -Math.sin(k * Math.PI) * high];
};

/** Hellhound and Sun Lion: feet at (0, 0), 26 wide and 18 high where they can be hit. */
export function drawCharger(faction: Faction, anim: BeastAnim, t: number, size = 1): Sprite {
  const hell = faction === 'hell';
  const s = new Slab(84, 56, 42, 46, DENSITY * size);
  const run = anim === 'strike';
  const [long, high] = run ? [8.4, 4.6] : anim === 'move' ? [4, 2.4] : [0, 0];
  const beat = Math.sin(t * TAU);
  const low = anim === 'windup' ? 3.4 : anim === 'hurt' ? 1 : 0;
  const set = anim === 'windup' ? -2.6 : 0;
  // The back bends and stretches with every bound.
  const flex = run ? beat * 1.8 : beat * 0.3;
  const hipAt: P = [-9 + set, -13.6 + low * 0.5 - (run ? Math.max(0, beat) * 2 : 0)];
  const chestAt: P = [
    6.4 + set * 0.4,
    -14.6 + low + (run ? Math.min(0, beat) * 2 + 1 : flex * 0.4),
  ];
  const fur: Tones = hell ? T.char : T.marble;

  const leg = (hind: boolean, far: boolean): void => {
    const root = hind ? hipAt : chestAt;
    const phase = run ? (hind ? 0.5 : 0) + (far ? 0.12 : 0) : (hind ? 0.25 : 0) + (far ? 0.5 : 0);
    const [fx, fy] = step(t + phase, long, high);
    const plant = anim === 'windup' ? (hind ? -1.6 : 4.6) : anim === 'hurt' ? 3 : 0;
    const foot: P = [root[0] + (hind ? -0.6 : 1) + fx + plant + (far ? 2.4 : 0), -1.4 + fy];
    const top: P = [root[0] + (far ? 1.8 : 0), root[1] + 2];
    s.shaded(far ? -1 : 0, () => {
      if (hind) {
        // Thigh, then a hock that points back.
        const hock: P = [foot[0] - 2.4, foot[1] - 4.4];
        const knee = joint(top, hock, 5, 5, -1);
        limb(s, ...top, ...knee, 3.2, 1.8, fur, 1.6);
        limb(s, ...knee, ...hock, 1.7, 1, fur);
        limb(s, ...hock, ...foot, 1, 0.8, fur, 0.7);
      } else {
        const elbow = joint(top, foot, 5.6, 6.6, 1);
        limb(s, ...top, ...elbow, 2.6, 1.5, fur, 1.3);
        limb(s, ...elbow, ...foot, 1.4, 0.9, fur, 0.8);
      }
      s.carve(
        [
          foot[0] - 1.4,
          foot[1] - 0.6,
          foot[0] + 1.2,
          foot[1] - 0.8,
          foot[0] + 3,
          foot[1] + 0.8,
          foot[0] + 2.8,
          foot[1] + 1.4,
          foot[0] - 1.4,
          foot[1] + 1.4,
        ],
        fur,
        { rim: 0.6 },
      );
      s.dots([foot[0] + 3, foot[1] + 1, foot[0] + 1.8, foot[1] + 1], hell ? T.bone[4] : T.gilt[4]);
    });
  };
  leg(true, true);
  leg(false, true);

  const [hx, hy] = hipAt;
  const [cx, cy] = chestAt;
  const wag = Math.sin(t * TAU + 1) * 2;
  const tail: P = [hx - 9 - (run ? 3 : 0), hy - (run ? 1 : 4) + wag];
  if (hell) {
    limb(s, hx - 2, hy, hx - 6, hy + 1 + wag * 0.4, 1.2, 0.9, fur);
    limb(s, hx - 6, hy + 1 + wag * 0.4, ...tail, 0.9, 0.4, fur);
    // A length of the chain it broke.
    for (let i = 0; i < 5; i++)
      s.line(
        [
          cx + 3 - i * 2.6,
          cy + 6 + Math.sin(i + t * TAU) * 1.2 + i * 0.8,
          cx + 1.6 - i * 2.6,
          cy + 6.4 + Math.sin(i + t * TAU) * 1.2 + i * 0.8,
        ],
        T.iron[i % 2 ? 4 : 3],
      );
  } else {
    limb(s, hx - 2, hy, hx - 7, hy + 2 + wag * 0.4, 1.1, 0.8, fur);
    limb(s, hx - 7, hy + 2 + wag * 0.4, ...tail, 0.8, 0.5, fur);
    s.carve(
      [
        tail[0] + 1,
        tail[1] + 1.6,
        tail[0] - 3.4,
        tail[1] + 1,
        tail[0] - 2,
        tail[1] - 2.6,
        tail[0] + 1.4,
        tail[1] - 1.4,
      ],
      T.gilt,
      { as: 'ridge', top: 5 },
    );
  }
  // Body: haunch, a waist with nothing in it, and a deep chest.
  const mid: P = [(hx + cx) / 2, (hy + cy) / 2 - flex];
  s.carve(
    [
      hx - 4.4,
      hy + 1,
      hx - 3.4,
      hy - 3,
      hx,
      hy - 4,
      mid[0],
      mid[1] - 3.4,
      cx - 1,
      cy - 5,
      cx + 4,
      cy - 3.6,
      cx + 5.4,
      cy + 1,
      cx + 3,
      cy + 5.4,
      cx - 1.6,
      cy + 6,
      mid[0] + 1,
      mid[1] + 2.4,
      hx + 2.6,
      hy + 3.4,
      hx - 2,
      hy + 4,
    ],
    fur,
    { as: 'round', rim: 3.4 },
  );
  if (hell) {
    for (let i = 0; i < 5; i++) {
      // Fire shows between its ribs.
      const x = cx - 6.4 + i * 2;
      s.score(
        [x, cy - 3.4 + i * 0.1, x + 1, cy, x + 0.2, cy + 3.6 - (i === 0 ? 1.6 : 0)],
        i % 2 ? 0xf07a28 : 0xc8441c,
      );
      s.score([x + 0.5, cy - 3.2, x + 1.5, cy, x + 0.7, cy + 3.4], T.char[1]);
    }
    for (let i = 0; i < 8; i++) {
      // A burnt mane along the spine.
      const u = i / 7;
      const [x, y] = [
        hx + (cx + 3 - hx) * u,
        hy - 3.6 + (cy - 4 - hy + 3) * u - flex * Math.sin(u * Math.PI) * 0.8,
      ];
      s.carve(
        [x - 1, y + 1, x + 1, y + 1, x - 2.6 - (run ? 1.4 : 0), y - 2.4 - u * 1.6],
        T.basalt,
        { as: 'ridge' },
      );
    }
  } else {
    // Cracks, filled with gold by someone who cared.
    s.score([hx - 2, hy - 3, hx, hy, hx - 1.4, hy + 3], T.gilt[4]);
    s.score([mid[0] + 1, mid[1] - 3, mid[0] - 0.6, mid[1], mid[0] + 1, mid[1] + 2], T.gilt[4]);
  }
  leg(true, false);
  leg(false, false);

  const nod = anim === 'windup' ? 26 : run ? -6 + beat * 6 : anim === 'hurt' ? -30 : beat * 3;
  const open = run ? 20 : anim === 'windup' ? 9 : 2;
  s.at(cx + 5, cy - 3.6, nod, () => {
    if (hell) {
      s.carve('-4,-2 2,-4.4 5,-3 4.4,2 -1,4.6 -4,3', fur, { as: 'round', rim: 2 });
      s.at(4, 0.4, open, () => {
        s.carve('0,-.6 7.4,.4 7,1.8 1,2.4', T.bone, { rim: 0.7 });
        for (const x of [3, 4.4, 5.8]) s.line([x, 0.2, x, -1], T.bone[5]);
      });
      if (open > 6) s.fill('4,0 9,.4 8,2 4.6,1.8', 0xf07a28);
      // Skull laid bare to the ears.
      s.carve('1,-4 4,-4.6 7,-2.8 12,-1.4 12.4,.4 9,.8 4,1 1.4,0', T.bone, { rim: 1 });
      for (const x of [7, 8.6, 10.2, 11.4]) s.line([x, 0.6, x, 1.8], T.bone[5]);
      s.fill('5,-2.8 7,-2.4 6.4,-1.4 5,-1.6', 0x140608);
      s.dots('5.8,-2.2', 0xffb040);
      s.dots('11.6,-1', T.bone[0]);
      s.carve('1,-3.6 -3.4,-8 3,-5', fur, { as: 'ridge' });
      // The collar is still shut.
      s.carve('-4,-3 -1.6,-4 .6,4 -1.8,4.8', T.iron, { rim: 0.7 });
      for (const q of ['-3,-3.6 -5,-6.4 -1.6,-4.4', '-.4,2.4 1.6,5.8 -2,4.8'])
        s.carve(q, T.iron, { as: 'ridge', top: 5 });
    } else {
      // Mane of gilt, like rays cut in metal.
      for (let i = 0; i < 13; i++) {
        const a = 20 + i * 24;
        const l = 8.6 + (i % 2) * 2.2 + Math.sin(t * TAU + i) * 0.4;
        s.at(2, -0.4, a, () =>
          s.carve([2, -1.7, l * 0.6, -1.8, l, 0.6, l * 0.6, 1.4, 2, 1.7], T.gilt, {
            as: 'ridge',
            top: 5,
          }),
        );
      }
      s.at(4, 1.4, open, () => s.carve('0,-.6 6,.2 5.6,2 1,2.4', fur, { rim: 0.8 }));
      if (open > 6) s.fill('4,1 8.6,1.4 7,3 5,2.8', 0x6c1c1c);
      s.carve('-2,-3.6 2,-5 6,-3.6 9.6,-1.4 9.8,1 7.6,2 3,2.2 -1.4,2.4', fur, { rim: 1.3, top: 5 });
      s.line('3.4,-2 5.4,-1.8', 0x16141c);
      s.dots('4.4,-1.8', 0x70e8ff);
      s.dots('9.2,-1 9.6,-1', T.marble[1]);
      s.score('6,.8 9,.8', T.marble[1]);
      s.score('1,-4.6 2,-2 .8,1.6', T.gilt[4]);
    }
  });
  return finish(s, hell ? 0xe87838 : 0xffe2a0, 0.5, hell ? 0x0a0708 : 0x16141c);
}

/** Cinder Skull and Ophan. The middle of their 16 by 16 body is 8 above (0, 0). */
export function drawFlyer(faction: Faction, anim: BeastAnim, t: number, size = 1): Sprite {
  const s = new Slab(72, 60, 40, 38, DENSITY * size);
  const y = -8;
  const strike = anim === 'strike';
  if (faction === 'hell') {
    // Fire streams away from it, further when it dives.
    const long = strike ? 23 : 15;
    FIRE.slice(0, 3).forEach((c, k) => {
      const q = 1 - k * 0.27;
      for (let i = 0; i < 6; i++) {
        // Tongues fan out from behind it to above it, or trail straight back in a dive.
        const deg = strike ? 156 + i * 10 : 176 + i * 19;
        const a = ((deg + Math.sin((t + i * 0.27) * TAU) * 7) * Math.PI) / 180;
        const l = long * q * (0.62 + 0.38 * Math.abs(Math.sin((t + i * 0.37) * TAU)));
        const [ux, uy] = [Math.cos(a), Math.sin(a)];
        const r = 3.6 * q;
        const [bx, by] = [ux * 4, y + uy * 4];
        const [mx, my] = [bx + ux * l * 0.5 + uy * 1.6, by + uy * l * 0.5 - ux * 1.6];
        s.fill(
          [
            bx - uy * r,
            by + ux * r,
            mx - uy * r * 0.7,
            my + ux * r * 0.7,
            bx + ux * l,
            by + uy * l,
            mx + uy * r * 0.4,
            my - ux * r * 0.4,
            bx + uy * r,
            by - ux * r,
          ],
          c,
        );
      }
    });
    const jaw = strike ? 26 : anim === 'windup' ? 34 : 8 + Math.sin(t * TAU) * 5;
    s.at(0.4, y, anim === 'windup' ? -16 : anim === 'hurt' ? 24 : 0, () => {
      s.at(-1, 3.6, jaw, () => {
        s.carve('-1.6,0 6.4,1.6 7.4,3.4 6,5 0,4', T.bone, { rim: 1 });
        for (const x of [2.4, 3.8, 5.2, 6.4]) s.line([x, 1.6, x, 0], T.bone[5]);
      });
      if (jaw > 20) s.fill('0,3 6.6,3.4 5.4,6 1,5.6', FIRE[1]);
      s.carve('-7,-1 ~-7.4,-8.6 0,-9 ~7,-8.8 7.8,-2.6 8,1.6 6.4,4 2,4 -1,4.4 -4.4,3.4', T.bone, {
        as: 'round',
        rim: 3,
      });
      s.fill('1.6,-3.4 4.6,-3.6 5,-.8 3.4,.4 1.6,-.6', 0x1c0808);
      s.fill('6.2,-3.2 7.6,-3 7.6,-.6 6.4,-.4', 0x1c0808);
      s.dots('3,-2 3.5,-2 3,-1.5 3.5,-1.5 7,-1.8', FIRE[2]);
      s.fill('5.4,.6 6.4,.4 6.6,2 5.4,2', 0x1c0808);
      for (const x of [2.6, 4, 5.4, 6.8]) s.line([x, 3.2, x, 4.6], T.bone[x > 5 ? 5 : 4]);
      // It died of this one.
      s.fill('-4,-7.4 -2,-8.6 -1.6,-5.4 -2.8,-4.6', 0x1c0808);
      s.score('-2.4,-4.8 -1,-2.4 -2,-.4 -.8,1.6', T.bone[0]);
      s.dots('-3,-6.6 -2.4,-6', FIRE[1]);
    });
    return finish(s, 0xf07a28, 0.5, 0x0e0809);
  }
  // A wheel that turns inside another, and an eye that does not blink.
  const turn = t * 45;
  for (const f of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const beat = Math.sin(t * TAU + i * 0.5) * (strike ? 16 : 9);
      s.shaded(f > 0 ? -1 : 0, () =>
        s.at(
          f * 2 - 1,
          y - 2,
          f < 0 ? 180 - (28 - i * 26 + beat) : -(24 - i * 24 + beat) - (strike ? 40 : 0),
          () =>
            s.carve([4, -1.4, 10, -2.6, 19 - i * 3, 0.4, 10, 1.6, 4, 1.4], T.feather, {
              as: 'ridge',
              top: 5,
              lift: i === 0 ? 1 : 0,
            }),
        ),
      );
    }
  const ring = (rx: number, ry: number, tilt: number, t0: Tones, w: number): void =>
    s.at(0, y, tilt, () => {
      for (let i = 0; i < 20; i++) {
        const [a, b] = [(i / 20) * TAU, ((i + 1.06) / 20) * TAU];
        const at = (q: number, k: number): number[] => [
          Math.cos(q) * (rx + k),
          Math.sin(q) * (ry + k),
        ];
        s.carve([...at(a, w), ...at(b, w), ...at(b, -w), ...at(a, -w)], t0, {
          rim: 0.6,
          top: 5,
          cast: false,
        });
      }
    });
  ring(8.6, 8.6, turn, T.gilt, 1.2);
  for (let i = 0; i < 8; i++) {
    const a = ((turn + i * 45) * Math.PI) / 180;
    const [ex, ey] = [Math.cos(a) * 8.6, y + Math.sin(a) * 8.6];
    s.dots([ex - 0.5, ey, ex, ey, ex + 0.5, ey], 0xffffff);
    s.dots([ex, ey], anim === 'windup' ? 0xff3030 : 0x2c5078);
    limb(
      s,
      Math.cos(a) * 9.8,
      y + Math.sin(a) * 9.8,
      Math.cos(a) * 11.8,
      y + Math.sin(a) * 11.8,
      0.7,
      0.3,
      T.gilt,
      0.4,
    );
  }
  ring(6, 3.4 + Math.sin(t * TAU) * 0.8, -24, T.brass, 0.8);
  oval(s, 0.6, y, 4.4, 4.2, T.marble[1]);
  oval(s, 0.8, y - 0.2, 4, 3.8, T.marble[4]);
  oval(s, 1.2, y - 0.6, 3, 2.6, T.marble[5]);
  oval(s, 2, y, 1.9, 2, anim === 'windup' || strike ? 0xc82828 : 0x3c74a8);
  oval(s, 2.2, y, 0.9, 1.1, 0x101420);
  s.dots([1.6, y - 1, 1.6, y - 0.5], 0xffffff);
  s.score([-3, y + 1, -1.6, y + 1.6, -1.4, y + 3], T.blood[4]);
  return finish(s, 0xffe2a0, 0.4, 0x16141c);
}

/** Magma Slime and Cloudling, standing on (0, 0). `squash` is -1 flat to 1 tall. */
export function drawHopper(faction: Faction, squash: number, t: number, size = 1): Sprite {
  const s = new Slab(52, 46, 26, 40, DENSITY * size);
  const w = 10.6 - squash * 2.6;
  const h = 13 + squash * 4.4;
  const wob = Math.sin(t * TAU) * 0.6;
  if (faction === 'hell') {
    const body: number[] = [];
    for (let i = 0; i <= 14; i++) {
      const a = Math.PI + (i / 14) * Math.PI;
      const bump = Math.sin(i * 2.1 + t * TAU) * 0.5;
      body.push(Math.cos(a) * (w + bump), -1 + Math.sin(a) * (h + bump));
    }
    s.carve([...body, w + 1.4, 0.6, w * 0.4, 1.2, -w * 0.5, 1.2, -w - 1.4, 0.6], T.molten, {
      as: 'round',
      rim: 5,
      top: 5,
    });
    // Whoever it ate last.
    s.at(1.6, -h * 0.46, 14 + wob * 6, () => {
      s.carve('-3.4,-.6 -2.4,-4 1.4,-4.4 3.8,-2.4 3.8,.6 2,1.4 1.8,3 -1,3 -1.2,1.4', T.bone, {
        rim: 1,
        lift: -1,
      });
      s.fill('.2,-2 1.8,-2 1.6,-.4 .2,-.4', 0x5c140c);
      s.fill('2.6,-2 3.6,-1.8 3.4,-.4 2.6,-.4', 0x5c140c);
    });
    // Its skin cools into plates, and cracks again at every hop.
    const plate = (x: number, y: number, r: number, k: number): void => {
      const p: number[] = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + dice(k, 1) * 3;
        const q = r * (0.75 + dice(k, i + 2) * 0.5);
        p.push(x + Math.cos(a) * q * 1.3, y + Math.sin(a) * q);
      }
      s.carve(p, T.basalt, { rim: 0.8, cast: false, top: 5 });
    };
    plate(-w * 0.62, -h * 0.42, 3.2, 3);
    plate(-w * 0.22, -h * 0.86, 3.4, 5);
    plate(w * 0.42, -h * 0.84, 2.5, 8);
    plate(w * 0.78, -h * 0.3, 2.3, 11);
    plate(-w * 0.2, -1.6, 2.6, 13);
    plate(w * 0.36, -1.2, 2.2, 17);
    for (const [x, d] of [
      [-w * 0.8, 2],
      [w * 0.86, 3],
    ])
      s.line([x, 0, x, d], 0xffa038);
    s.gouge([-30, 1.3, 30, 1.3, 30, 6, -30, 6]);
    return finish(s, 0xffc060, 0.3, 0x12080a);
  }
  // Incense that has gathered into a shape, behind the mask of a child.
  const c = [0x5c5c70, 0x8c8a96, 0xc4beb8, 0xf4eedc];
  const puffs: readonly (readonly [number, number, number])[] = [
    [-0.72, 0.3, 0.42],
    [-0.4, 0.62, 0.5],
    [0.06, 0.78, 0.5],
    [0.5, 0.58, 0.48],
    [0.78, 0.28, 0.4],
    [0, 0.3, 0.7],
  ];
  c.forEach((col, k) => {
    for (const [i, [u, v, r]] of puffs.entries()) {
      const q = 1 - k * 0.2;
      const br = Math.sin(t * TAU + i) * 0.4;
      oval(s, u * w + k * 0.5, -v * h - k * 0.7 + br, r * w * 0.92 * q, r * h * 0.66 * q, col);
    }
  });
  for (let i = 0; i < 4; i++) {
    const x = -w * 0.8 + i * w * 0.5;
    s.fill([x - 1.6, -1, x + 1.6, -1, x - 2 + Math.sin(t * TAU + i) * 1.4, 1.4], c[1]);
  }
  s.at(2.4, -h * 0.5, -4 + wob * 5, () => {
    s.carve('-3.6,-1 -3,-4.4 0,-5.6 3.4,-4.6 4.4,-1.4 3.8,2.2 1,4.6 -2,3.4', T.marble, {
      rim: 1.1,
      top: 5,
    });
    s.fill('-1.4,-1.8 .4,-1.4 0,-.2 -1.2,-.6', 0x1a1822);
    s.fill('2,-1.6 3.6,-1.8 3.4,-.4 2.2,-.2', 0x1a1822);
    s.fill('.6,1.6 2,1.6 1.8,2.8 .8,2.8', 0x1a1822);
    s.score('-.6,0 -.8,2.6', 0x6c8cb0);
    s.score('3,0 3,1.8', 0x6c8cb0);
    s.score('0,-5.4 .8,-3.4 0,-2.4', T.gilt[4]);
  });
  for (let i = -7; i <= 7; i++)
    s.dots([i * 0.6 + 1, -h - 3.6 + wob + Math.cos(i * 0.22) * -0.8], T.gilt[i > 2 ? 5 : 3]);
  return finish(s, 0xffe2a0, 0.35, 0x1a1a26);
}

/**
 * Grave Maw: a throat as wide as a coffin that lives under graves. It stands out of the ground at
 * (0, 0), 18 wide and 32 high where it can be hit.
 */
export function drawDigger(anim: BeastAnim, t: number, size = 1): Sprite {
  const s = new Slab(84, 92, 40, 68, DENSITY * size);
  const beat = Math.sin(t * TAU);
  const bend = anim === 'windup' ? -5 : anim === 'strike' ? 5 : anim === 'hurt' ? -7 : beat * 1.8;
  const open =
    anim === 'strike' ? 44 : anim === 'windup' ? 26 : anim === 'hurt' ? 34 : 13 + beat * 6;
  const N = 7;
  const at = (i: number): P => {
    const u = i / N;
    return [bend * u * u * 1.6 + Math.sin(u * 4 + t * TAU) * 0.8, 14 - u * 41];
  };
  for (let i = 0; i < N; i++) {
    // Rings of hide, each swallowed by the one above.
    const [x, y] = at(i);
    const [x1, y1] = at(i + 1);
    const r = 8.6 + Math.sin((i / N) * 3 + t * TAU) * 0.8;
    s.carve(
      [
        x - r,
        y + 2,
        x - r * 1.06,
        y1 + 1,
        x1 - r * 0.9,
        y1 - 2,
        x1 + r * 0.9,
        y1 - 2,
        x + r * 1.06,
        y1 + 1,
        x + r,
        y + 2,
      ],
      T.char,
      { as: 'round', rim: 4.4, lift: i < 3 ? -1 : 0 },
    );
    s.score([x - r * 0.9, y1 + 1.4, x, y1 + 3, x + r * 0.9, y1 + 1.4], T.char[1]);
    for (const f of [-1, 1])
      if ((i + (f > 0 ? 1 : 0)) % 2)
        s.carve(
          [x + f * r * 0.9, y1, x + f * (r + 3.6), y1 - 2.4, x + f * r * 0.9, y1 + 3],
          T.bone,
          { as: 'ridge' },
        );
  }
  // The lid of someone's coffin has grown into its back.
  const [bx, by] = at(4);
  s.at(bx - 6.6, by - 1, 6 + bend, () => {
    s.carve('-2.6,-13 2,-13 4,-7 2.6,13 -3,13 -4,-7', T.wood, { rim: 1 });
    s.score('-1.6,-10 -1.6,11', T.wood[1]);
    s.score('.8,-11 .8,11', T.wood[2]);
    s.score('-2.4,-5 2.6,-5', T.brass[4]);
    s.score('.2,-9 .2,2', T.brass[4]);
    s.dots('-2.4,-11.6 1.6,-11.6 -2.4,11.6 1.6,11.6', T.iron[5]);
  });
  const [hx, hy] = at(N);
  // Four jaws around a throat that glows.
  s.at(hx, hy, bend * 2 + (anim === 'strike' ? 22 : 8), () => {
    const jaw = (a: number, far: boolean): void =>
      s.shaded(far ? -1 : 0, () =>
        s.at(0, 2, a, () => {
          s.carve('-5,2 ~-7.4,-6 -3,-14 ~-1,-18 1.4,-19.6 ~1.6,-13 3.6,-8 ~5.4,-3 4,3', T.char, {
            as: 'round',
            rim: 2.6,
          });
          s.fill('1.2,-15 ~1.6,-10 3.4,-6 3.6,1 .8,1 ~0,-8 1.2,-15', T.blood[2]);
          for (const [x, y] of [
            [1.8, -15],
            [2.4, -12],
            [3.2, -9],
            [4, -6],
            [4.2, -3],
          ])
            s.carve([x - 0.8, y - 1.2, x + 3.6, y - 0.6, x - 0.4, y + 1.2], T.bone, {
              as: 'ridge',
              lift: 1,
              top: 5,
            });
          s.carve('-.6,-18 1.4,-23.4 2,-17.6', T.bone, { as: 'ridge', top: 5 });
        }),
      );
    s.at(0, 0, 0, () => jaw(open * 0.55, true));
    s.at(0, 0, 0, () => jaw(-open * 0.5, true), -1, 1);
    oval(s, 0, -1, 6, 4.4, T.blood[1]);
    oval(s, 0, -1.4, 4, 2.6, 0xc8441c);
    oval(s, 0, -1.6, 2.2, 1.4, 0xffc060);
    jaw(open, false);
    s.at(0, 0, 0, () => jaw(open * 1.06, false), -1, 1);
  });
  return finish(s, 0xe87838, 0.45, 0x0c0808);
}

/** Broken earth around whatever comes out of it. The ground is at (0, 0). */
export function drawMound(wide: number): Sprite {
  // What passes below a wide one is a great deal larger.
  const big = wide > 20;
  const s = big ? new Slab(100, 32, 50, 26) : new Slab(60, 22, 30, 16);
  for (let k = 0; k < 2; k++)
    for (let i = 0; i < 9; i++) {
      const u = i / 4 - 1;
      const x = u * wide * 1.15;
      const h =
        (1 - Math.abs(u) * 0.7) * (k ? 3.6 : 7) * (0.6 + dice(i, wide + k) * 0.6) * (big ? 2 : 1);
      const r = (2 + dice(i, wide + 9 + k) * 1.8) * (big ? 2 : 1);
      const lean = u * 2.4;
      s.carve(
        [
          x - r,
          1.6,
          x - r * 0.9 + lean,
          -h * 0.7,
          x + lean,
          -h,
          x + r * 0.8 + lean,
          -h * 0.6,
          x + r,
          1.6,
        ],
        k ? T.ash : T.basalt,
        { rim: 1 },
      );
    }
  s.gouge('-30,1.4 30,1.4 30,8 -30,8');
  return finish(s, 0xe87838, 0.2, 0x0a080a);
}
