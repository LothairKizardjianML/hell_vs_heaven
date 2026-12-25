import { clipsOf, haunch, joint, TAU, tread, wave, type Beast, type P2 } from './pose';
import type { Slab, Tones } from '../carve';
import { limb, oval } from '../paint';
import { T } from '../tones';

interface Beastly {
  dx: number;
  dy: number;
  pitch: number;
  long: number;
  high: number;
  pair: number;
  /** Forelegs: forward, and up. */
  paw: number;
  lift: number;
  /** Where the head is held, and how it is bowed. */
  hx: number;
  hy: number;
  head: number;
  jaw: number;
  /** The halo: how far it is drawn, how high above the head, and whether its eyes are open. */
  halo: number;
  up: number;
  eyes: number;
}

const rest: Beastly = {
  ...{ dx: 0, dy: 0, pitch: 0, long: 0, high: 0, pair: 0, paw: 0, lift: 0 },
  ...{ hx: 31, hy: -45, head: 18, jaw: 0, halo: 1, up: 0, eyes: 0.4 },
};
/** Skin like a statue's, and wool that has never been shorn. */
const SKIN = T.marble;
const FLEECE: Tones = [0x2a2630, 0x5c5660, 0x8f8782, 0xbdb3a2, 0xe6dcc4, 0xfffaea];
const LIGHT = 0xa8f0ff;

/** A curl of wool, wound like a shell. */
function curl(s: Slab, x: number, y: number, r: number, way: number, lift = 0): void {
  const o: number[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    o.push(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.94);
  }
  s.carve(o, FLEECE, { as: 'round', rim: r * 0.8, lift, top: 5 });
  const wind: number[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = i * 0.72;
    const q = r * (0.78 - i * 0.055);
    wind.push(x + way * Math.cos(a) * q, y + Math.sin(a) * q);
  }
  s.score(wind, FLEECE[2]);
}

/** A long lock of wool that hangs from (x, y) and turns up at its end. */
function lock(s: Slab, x: number, y: number, l: number, sway: number, lift = 0): void {
  const w = 1.7 + l * 0.12;
  const tip = -2.6 - l * 0.2 + sway;
  s.carve(
    [
      ...[x - w, y - 1, x, y - 2.4, x + w, y - 1, x + w * 0.9, y + l * 0.4],
      ...[x + tip * 0.35 + w * 0.5, y + l * 0.78, x + tip, y + l],
      ...[x + tip * 0.6 - w * 0.6, y + l * 0.62, x - w * 0.95, y + l * 0.34],
    ],
    FLEECE,
    { as: 'ridge', lift, top: 5 },
  );
}

/** A horn that winds outward from its root. Gold has been let into every ring. */
function horn(s: Slab, x: number, y: number, deg: number, size: number, turns: number): void {
  s.at(x, y, deg, () => {
    const n = 13;
    const at = (i: number): [number, number, number] => {
      const u = i / n;
      const a = -Math.PI * 0.5 - u * TAU * turns;
      const r = size * (1 - u * 0.62);
      return [Math.cos(a) * r, Math.sin(a) * r + size, size * 0.42 * (1 - u * 0.78)];
    };
    for (let i = 0; i < n; i++) {
      const [ax, ay, aw] = at(i);
      const [bx, by, bw] = at(i + 1);
      limb(s, ax, ay, bx + (bx - ax) * 0.15, by + (by - ay) * 0.15, aw, bw, T.horn, aw * 0.6);
      const [nx, ny] = [
        (-(by - ay) / Math.hypot(bx - ax, by - ay)) * bw,
        ((bx - ax) / Math.hypot(bx - ax, by - ay)) * bw,
      ];
      s.score([bx + nx, by + ny, bx - nx, by - ny], i % 3 === 1 ? T.gilt[4] : T.horn[1]);
    }
  });
}

function head(s: Slab, p: Beastly, t: number): void {
  if (p.halo > 0.05)
    s.at(-7, -17 - p.up, 0, () => {
      // Not a ring but a wheel of thorns, tilted toward whoever kneels.
      const n = 44;
      const [rx, ry] = [15 * p.halo, 5.4 * p.halo];
      for (let i = 0; i < n; i++) {
        const [a, b] = [(i / n) * TAU, ((i + 1.1) / n) * TAU];
        s.carve(
          [
            Math.cos(a) * (rx + 0.9),
            Math.sin(a) * (ry + 0.7),
            Math.cos(b) * (rx + 0.9),
            Math.sin(b) * (ry + 0.7),
            Math.cos(b) * (rx - 0.9),
            Math.sin(b) * (ry - 0.7),
            Math.cos(a) * (rx - 0.9),
            Math.sin(a) * (ry - 0.7),
          ],
          T.gilt,
          { rim: 0.6, top: 5, cast: false, lift: 1 },
        );
        if (i % 4 === 0) {
          const q = a + (t * TAU) / 11;
          s.line(
            [
              Math.cos(q) * (rx + 1),
              Math.sin(q) * (ry + 1),
              Math.cos(q) * (rx + 4.6),
              Math.sin(q) * (ry + 3),
            ],
            T.gilt[5],
          );
        }
      }
    });
  // Horns of the far side.
  s.shaded(-1, () => {
    horn(s, -1, -8, 26, 7.6, 0.98);
    horn(s, 2, -8, 64, 5, 0.86);
  });
  // The seventh stands alone, straight up.
  s.at(3.6, -8.4, 16, () => {
    s.carve('-2.6,1 -1.4,-10 .4,-19 1.6,-10 2.6,1', T.gilt, { as: 'ridge', top: 5 });
    for (const y of [-3, -6.4, -9.8, -13]) s.score([-2, y + 1, 2, y - 0.6], T.gilt[1]);
  });
  // A long calm face, too much like that of a man.
  s.carve(
    '-8,-5 ~-5,-10.6 2,-10 ~7,-9 9,-4 13.4,3 14.6,7 ~13.6,10.6 9.6,10 ~5,8.6 2,5 -3,5.4 -8,3',
    SKIN,
    { as: 'round', rim: 3, top: 5 },
  );
  s.carve('5,-8.6 9.4,-3 14,4.4 12,4.6 6.6,-2.4 3,-5', SKIN, { as: 'ridge', top: 5 });
  s.at(5, 7, p.jaw, () => {
    s.carve('-2,-.6 8.4,1.6 8,3.6 ~3,4.6 -2.4,2', SKIN, { as: 'round', rim: 1.4 });
    if (p.jaw > 8) s.fill('1,0 8,1.4 7,2.4 1,1.4', 0x4a1c20);
  });
  s.score('9.4,9 13.4,8.4', SKIN[1]);
  s.fill('12.6,5.8 13.8,6.2 13.2,7', SKIN[0]);
  // Seven eyes, never all looking at the same thing.
  for (const [x, y, r] of [
    [4.6, -2.4, 1.7],
    [1.4, -4.8, 1.2],
    [0.4, -1.2, 1.2],
    [7.6, 1.6, 1.1],
    [3.6, 2, 1],
  ]) {
    if (p.eyes < 0.2) {
      s.score([x - r, y, x, y + 0.6, x + r, y], SKIN[0]);
      continue;
    }
    oval(s, x, y, r * 1.1, r * (0.35 + p.eyes * 0.65), SKIN[0]);
    s.dots([x, y, x + 0.5, y], p.eyes > 0.8 ? 0xffffff : LIGHT);
  }
  // Ear, forelock, and the horns of the near side.
  s.carve('-4,-3 -13,.6 -11,3.4 -4,1.6', SKIN, { as: 'ridge', top: 5 });
  curl(s, -1, -9.4, 3.4, 1);
  curl(s, 2.6, -10, 2.6, -1, 1);
  horn(s, -5, -9, 2, 9.4, 1.06);
  horn(s, -1, -8.6, 44, 6.2, 0.94);
  horn(s, 1.6, -8, 82, 4.2, 0.8);
  // Its beard is braided, with a bell in it.
  s.carve('5,9.6 9,10.4 8,15 6.4,19 5,15', FLEECE, { rim: 1.2 });
  for (const y of [12, 14.6]) s.score([5.4, y, 8.2, y - 1], T.gilt[3]);
  s.carve('5,18.4 7.8,18.4 8.4,21.4 4.4,21.4', T.gilt, { rim: 0.7, top: 5 });
}

function draw(s: Slab, p: Beastly, t: number): void {
  const hip: P2 = [-19 + p.dx, -31 + p.dy];
  const q = (p.pitch * Math.PI) / 180;
  const L = (x: number, y: number): P2 => [
    hip[0] + x * Math.cos(q) - y * Math.sin(q),
    hip[1] + x * Math.sin(q) + y * Math.cos(q),
  ];
  const chest = L(34, -1);
  const leg = (hind: boolean, far: boolean): void => {
    const root = hind ? hip : chest;
    const [fx, fy] = tread(t + (hind ? 0.5 : 0) + (far ? 0.5 - p.pair * 0.38 : 0), p.long, p.high);
    const foot: P2 = [
      (hind ? -22 : 14) +
        p.dx * 0.5 +
        fx +
        (far ? 6 : 0) +
        (hind ? 0 : p.paw + (far ? p.lift * 0.16 : 0)),
      -2.4 + fy - (hind ? 0 : p.lift * (far ? 0.82 : 1)),
    ];
    s.shaded(far ? -1 : 0, () => {
      const top: P2 = [root[0] + (far ? 4 : 0), root[1] + 6];
      let from: P2;
      if (hind) {
        from = [foot[0] - 4, foot[1] - 10];
        const knee = joint(top, from, 10, 11, -1);
        haunch(s, top, knee, 9, 4, SKIN, 3.4);
        haunch(s, knee, from, 3.8, 2.1, SKIN, 1.6);
      } else {
        from = joint(top, foot, 13, 14, p.lift > 6 ? 1 : 0.4);
        haunch(s, top, from, 7.4, 3.2, SKIN, 3);
      }
      limb(s, ...from, foot[0], foot[1] - 1, 2.4, 1.9, SKIN, 1.3);
      s.score([from[0] + 0.6, from[1] + 2, foot[0] + 0.6, foot[1] - 3], SKIN[5]);
      const [x, y] = foot;
      // Wool above the hoof, and the hoof shod in gold.
      for (const k of [-1.6, 0, 1.6])
        s.carve([x + k - 1.2, y - 4, x + k + 1.2, y - 4, x + k - 0.6, y - 0.4], FLEECE, {
          as: 'ridge',
          top: 5,
        });
      s.carve([x - 2, y - 1.6, x + 2, y - 1.8, x + 4.4, y + 2.4, x - 2.8, y + 2.4], T.gilt, {
        as: 'ridge',
        top: 5,
      });
      s.score([x + 0.8, y - 1, x + 1.4, y + 2.2], T.gilt[0]);
    });
  };
  leg(true, true);
  leg(false, true);
  // A lion's tail, tufted.
  const wag = wave(t) * 3;
  const tail: P2 = [hip[0] - 21, hip[1] + 8 + wag];
  limb(s, hip[0] - 7, hip[1] - 4, hip[0] - 16, hip[1] - 5 + wag * 0.4, 2, 1.4, SKIN, 1);
  limb(s, hip[0] - 16, hip[1] - 5 + wag * 0.4, ...tail, 1.4, 1, SKIN, 0.8);
  curl(s, tail[0] - 0.6, tail[1] + 2, 3.8, 1);
  curl(s, tail[0] - 2, tail[1] + 6, 2.6, -1);

  // Neck, then the body, then the fleece that hangs over both.
  const face: P2 = [p.hx + p.dx, p.hy + p.dy];
  haunch(s, L(33, -6), [face[0] - 4, face[1] + 1], 12, 8, SKIN, 4);
  s.carve(
    [
      ...[...L(-9, 2), ...L(-8, -8), ...L(2, -12), ...L(18, -11), ...L(34, -14)],
      ...[...L(43, -8), ...L(44, 4), ...L(36, 13), ...L(20, 12), ...L(6, 9), ...L(-4, 9)],
    ],
    SKIN,
    { as: 'round', rim: 6, top: 5 },
  );
  // Old wounds, closed with gold.
  s.score([...L(-3, -6), ...L(1, 0), ...L(-1, 6)], T.gilt[4]);
  s.score([...L(1, 0), ...L(5, 1)], T.gilt[4]);
  // The fleece hangs in locks, row over row, the longest where the wind has never reached them.
  const sway = wave(t) * 0.7 + p.long * -0.16;
  for (const [y, from, to, step, l, lift] of [
    [6, 8, 37, 3.7, 11, -1],
    [1, 3, 41, 4, 11.4, 0],
    [-5, 1, 40, 4.1, 10, 0],
    [-10.4, 0, 38, 4.2, 8, 1],
  ])
    for (let x = from, i = 0; x <= to; x += step, i++) {
      const [cx, cy] = L(x, y - Math.max(0, x - 20) * 0.1);
      lock(s, cx, cy, l * (0.82 + ((i * 7) % 5) * 0.09), sway + Math.sin(i * 1.7) * 0.8, lift);
    }
  // Up the neck, like the mane of a lion.
  const root = L(37, -8);
  for (let r = 0; r < 3; r++)
    for (let i = 5; i >= 0; i--) {
      const u = i / 5;
      const x = root[0] + (face[0] - 8 - root[0]) * u + 7 - r * 6;
      const y = root[1] + (face[1] + 1 - root[1]) * u + 9 - r * 6;
      lock(s, x, y, 11.6 - u * 2.4 + r, sway - r * 0.6, r === 2 ? 1 : r === 0 ? -1 : 0);
    }
  for (const [x, y, r] of [
    [-4, -9, 3],
    [1, -12, 4.4],
    [8, -12, 3.2],
    [14, -13.6, 4.8],
    [21, -12.4, 3.4],
    [27, -15, 5],
  ]) {
    const [cx, cy] = L(x, y);
    curl(s, cx, cy, r, r > 4 ? 1 : -1);
  }
  leg(true, false);
  leg(false, false);
  s.at(face[0], face[1], p.head, () => head(s, p, t));
}

export const ram: Beast<Beastly> = {
  frame: [164, 136, 78, 114],
  ink: 0x17141c,
  back: [0xffe6a8, 0.5],
  rest,
  clips: clipsOf<Beastly>(
    {
      idle: {
        n: 8,
        span: 1,
        loops: true,
        keys: [
          [0, {}],
          [0.5, { dy: 0.7, hy: -43.6, up: 1.4 }],
          [1, {}],
        ],
      },
      walk: {
        n: 8,
        span: 1,
        loops: true,
        keys: [
          [0, { long: 9, high: 6 }],
          [0.5, { long: 9, high: 6, hy: -43, hx: 33, dy: -1, up: 1 }],
          [1, { long: 9, high: 6 }],
        ],
      },
      hurt: {
        n: 2,
        span: 1,
        loops: true,
        keys: [
          [0, { pitch: 5, dy: 4, hx: 30, hy: -27, head: 44, jaw: 14, eyes: 0, up: -4, paw: 4 }],
          [1, { pitch: 5, dy: 4, hx: 29, hy: -26, head: 38, jaw: 10, eyes: 0, up: -3, paw: 4 }],
        ],
      },
    },
    {
      charge: {
        span: 20,
        n: 8,
        loops: true,
        // It digs the ground with one hoof.
        warn: [
          [0.35, { dx: -4, hx: 27, hy: -30, head: 40, paw: 6, lift: 8 }],
          [0.6, { dx: -6, hx: 28, hy: -26, head: 46, paw: -3 }],
          [1, { dx: -9, dy: 4, pitch: 5, hx: 30, hy: -23, head: 52, paw: 4, eyes: 1 }],
        ],
        hit: [
          [0, { long: 15, high: 9, pair: 1, pitch: 5, hx: 36, hy: -25, head: 50, eyes: 1, up: -3 }],
          [
            0.5,
            {
              long: 15,
              high: 9,
              pair: 1,
              pitch: -3,
              dy: -3,
              hx: 38,
              hy: -28,
              head: 46,
              eyes: 1,
              up: -3,
            },
          ],
          [1, { long: 15, high: 9, pair: 1, pitch: 5, hx: 36, hy: -25, head: 50, eyes: 1, up: -3 }],
        ],
      },
      rear: {
        span: 50,
        n: 8,
        warn: [
          [1, { pitch: -42, dy: 3, dx: -4, paw: 6, lift: 34, hx: 10, hy: -78, head: -6, eyes: 1 }],
        ],
        hit: [
          [0.1, { pitch: 7, dy: 3, paw: 5, hx: 34, hy: -31, head: 40, eyes: 1 }],
          [0.6, { pitch: 5, dy: 2, paw: 5, hx: 34, hy: -34, head: 34, eyes: 1 }],
          [1, {}],
        ],
      },
      halo: {
        span: 40,
        n: 8,
        warn: [[1, { hx: 24, hy: -52, head: -16, halo: 1.35, up: 7, eyes: 0 }]],
        hit: [
          [0.08, { hx: 38, hy: -36, head: 44, halo: 0, eyes: 1 }],
          [0.8, { hx: 35, hy: -40, head: 26, halo: 0 }],
          [1, { halo: 0.3 }],
        ],
      },
      seals: {
        span: 34,
        n: 6,
        loops: true,
        warn: [[1, { hx: 25, hy: -56, head: -34, jaw: 22, up: 3, eyes: 0 }]],
        hit: [
          [0, { hx: 25, hy: -56, head: -34, jaw: 24, up: 4, eyes: 1 }],
          [0.5, { hx: 26, hy: -55, head: -31, jaw: 18, up: 6, halo: 1.12, eyes: 1 }],
          [1, { hx: 25, hy: -56, head: -34, jaw: 24, up: 4, eyes: 1 }],
        ],
      },
      graze: {
        span: 40,
        n: 6,
        loops: true,
        warn: [[1, { hx: 33, hy: -20, head: 62, eyes: 0, paw: 3, pitch: 4 }]],
        hit: [
          [0, { hx: 33, hy: -18, head: 62, eyes: 0, paw: 3, pitch: 4, halo: 1.15, up: 2 }],
          [
            0.5,
            { hx: 34, hy: -16, head: 68, eyes: 0, paw: 3, pitch: 4, halo: 1.25, up: 3, jaw: 8 },
          ],
          [1, { hx: 33, hy: -18, head: 62, eyes: 0, paw: 3, pitch: 4, halo: 1.15, up: 2 }],
        ],
      },
    },
  ),
  draw,
};
