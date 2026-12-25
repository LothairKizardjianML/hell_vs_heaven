import type { Slab, Tones } from '../carve';
import {
  birds,
  courses,
  dice,
  drift,
  fog,
  halo,
  hazed,
  lancet,
  nibble,
  oval,
  sky,
  veil,
  weather,
} from '../paint';
import { spot } from '../light';
import { sheet, type Painter } from '../sheet';
import { mix } from '../pixels';
import { T } from '../tones';

/**
 * The Silent Cloister. A nave whose pillars are angels. They hold the vault on their wings, heads
 * bowed, and every one of them has a finger to its lips. Rain and doves come in where one gave up.
 */

const AIR = 0x8088a0;
const R = (v: number): number => Math.round(v * 2) / 2;

/** An angel that is also a pillar. Its feet are at (0, 0), its wings meet the vault. */
function keeper(s: Slab, t: Tones, h: number, broken: boolean): void {
  s.at(
    0,
    0,
    0,
    () => {
      // Wings first, folded upward into ribs of the vault.
      for (const f of broken ? [-1] : [-1, 1]) {
        s.carve(
          [
            f * 10,
            -130,
            f * 24,
            -150,
            f * 34,
            -196,
            f * 62,
            -250,
            f * 74,
            -250,
            f * 48,
            -190,
            f * 40,
            -140,
            f * 30,
            -70,
            f * 18,
            -40,
            f * 14,
            -80,
          ],
          t,
          { rim: 4, lift: -0.3 },
        );
        for (let i = 0; i < 5; i++)
          s.score(
            [
              f * (18 + i * 3.4),
              -56 - i * 12,
              f * (26 + i * 4),
              -140 - i * 10,
              f * (44 + i * 6),
              -200 - i * 9,
            ],
            t[1],
          );
      }
      if (broken) s.carve('10,-128 26,-146 30,-130 22,-104 14,-92', t, { rim: 2.4 });
      s.carve('-22,0 ~-28,-60 -17,-112 ~0,-124 17,-112 ~28,-60 24,0', t, { as: 'round', rim: 11 });
      for (const [a, b] of [
        ['-14,0 ~-20,-60 -8,-104 ~-12,-56 -6,0', '-5,0 ~-11,-56 -7,-104'],
        ['4,0 ~0,-50 4,-92 ~12,-50 12,0', '13,0 ~13,-50 5,-92'],
      ]) {
        s.fill(a, t[1]);
        s.score(b, t[4]);
      }
      s.carve('-20,-112 ~-24,-134 0,-138 ~24,-134 20,-112 ~0,-100 -20,-112', t, {
        as: 'round',
        rim: 7,
      });
      // One hand holds the robe, the other asks for silence.
      s.carve('-20,-120 ~-32,-104 -24,-84 ~-10,-78 0,-84 -2,-92 ~-16,-92 -16,-108', t, {
        as: 'round',
        rim: 4,
      });
      s.carve('20,-122 ~32,-112 26,-100 ~16,-104 8,-126 4,-142 8,-143 14,-128', t, {
        as: 'round',
        rim: 3.6,
      });
      // Bowed, hooded head.
      s.carve('-13,-132 ~-16,-156 0,-162 ~17,-158 15,-134 ~8,-124 -4,-126', t, {
        as: 'round',
        rim: 6,
      });
      s.fill('-4,-150 ~4,-156 11,-148 ~12,-136 5,-132 ~-3,-136 -4,-150', t[1]);
      s.carve('-1,-147 ~4,-151 9,-146 ~10,-138 5,-134 ~0,-138 -1,-147', t, { rim: 1.6 });
      s.score('0,-143 3,-142', t[1]);
      s.score('6,-142 9,-143', t[1]);
      // The plinth.
      s.carve('-32,0 32,0 34,10 -34,10', t, { rim: 2, lift: 0.3 });
      s.carve('-30,10 30,10 30,60 -30,60', t, { rim: 2.6, lift: -0.3 });
      s.carve('-22,20 22,20 22,50 -22,50', t, { rim: 1.4, lift: -0.8 });
    },
    h,
    h,
  );
}

export const cloister: Painter = [
  // Outside: a white sky, and light that has nowhere else to go.
  sheet(1000, 520, 500, 300, 0.03, (s) => {
    sky(
      s,
      [
        [-300, 0x606c88],
        [-150, 0x7c88a0],
        [-40, 0xa0a8b0],
        [60, 0xc4c0b4],
        [220, 0x9498a4],
      ],
      4,
      101,
      9,
    );
    halo(
      s,
      40,
      -60,
      360,
      220,
      [
        [0xfffaea, 0.9],
        [0xfaf0d8, 0.7],
        [0xeee4d0, 0.52],
        [0xd8d2c8, 0.36],
        [0xbcbcc0, 0.2],
      ],
      15,
    );
  }),
  // The end wall: tall windows, most of the glass gone.
  sheet(
    1200,
    480,
    600,
    290,
    0.06,
    (s) => {
      const t = hazed(T.marble, 0x9098aa, 0.6);
      s.carve('-600,140 -600,-290 600,-290 600,140', t, { rim: 1, lift: -0.4 });
      courses(s, -600, -280, 600, 130, 12, t[2], 290, 0.3);
      const COLORS = [0x6c84a8, 0xb89058, 0x9a5c60, 0x7c9488, 0xd8bc80, 0x54648c];
      for (let i = -5; i <= 5; i++) {
        const x = i * 104 + 40;
        const w = i === 0 ? 74 : 48;
        const top = i === 0 ? -236 : -196;
        const hole = (g: number): number[] => {
          const p: number[] = [x - w / 2 - g, 40 + g, x - w / 2 - g, top + w * 0.9];
          for (let j = 1; j < 9; j++) {
            const u = j / 9;
            p.push(
              x + (u * 2 - 1) * (w / 2 + g),
              top +
                w * 0.9 -
                Math.sin(Math.PI * u) ** 0.8 * (w * 0.9 + g) * (1 - Math.abs(u - 0.5) * 0.24),
            );
          }
          p.push(x + w / 2 + g, top + w * 0.9, x + w / 2 + g, 40 + g);
          return p;
        };
        s.carve(hole(7), t, { rim: 3, lift: 0.4 });
        s.gouge(hole(0));
        // What glass is left clings to the lead.
        const cols = i === 0 ? 6 : 4;
        const cw = w / cols;
        for (let c = 0; c < cols; c++)
          for (let r = 0; r < 18; r++) {
            const [gx, gy] = [x - w / 2 + c * cw, 30 - r * 14];
            // Whole stretches fell out together.
            const whole = drift(c * 0.6 + i * 3.1, 288) + drift(r * 0.42 + i * 5, 289 + i);
            if (gy < top + 26 || whole < 0.06) continue;
            // A border of two colours around pale medallions.
            const edge = c === 0 || c === cols - 1;
            const col = edge
              ? COLORS[r % 2 ? 0 : 5]
              : COLORS[r % 5 === 2 ? 2 : r % 5 === 1 || r % 5 === 3 ? 1 : 4];
            s.fill(
              [gx, gy, gx + cw, gy, gx + cw, gy - 13, gx, gy - 13],
              mix(col, 0xe8e0d0, 0.2),
              0.8,
            );
            s.fill(
              [gx + cw * 0.5, gy, gx + cw, gy, gx + cw, gy - 13],
              mix(col, 0xfff4d8, 0.45),
              0.7,
            );
          }
        for (let c = 1; c < cols; c++)
          s.carve(
            [
              x - w / 2 + c * cw - 1,
              40,
              x - w / 2 + c * cw - 1,
              top + 22,
              x - w / 2 + c * cw + 1,
              top + 22,
              x - w / 2 + c * cw + 1,
              40,
            ],
            t,
            { rim: 0.8, cast: false },
          );
        for (const q of [0.2, 0.5, 0.78])
          s.line([x - w / 2, 40 + (top - 40) * q, x + w / 2, 40 + (top - 40) * q], t[1]);
      }
      s.carve('-600,48 600,48 600,56 -600,56', t, { rim: 1.8, lift: 0.4 });
      // Stalls for a choir that is not coming.
      for (let i = 0; i < 42; i++) {
        const x = -590 + i * 28.6;
        s.carve([x, 120, x, 74, x + 6, 66, x + 18, 66, x + 24, 74, x + 24, 120], t, {
          rim: 1.4,
          lift: -0.3,
        });
        s.fill([x + 5, 118, x + 5, 80, x + 19, 80, x + 19, 118], t[1]);
      }
      weather(s, -600, -280, 600, 130, 291, {
        much: 0.5,
        dark: 0x4a5068,
        light: 0xffffff,
        runs: 0.5,
      });
      veil(s, 20, 150, 0x9ca2b0, 0.8, { steps: 6, seed: 292, only: true });
      veil(s, -160, -300, 0x56607c, 0.7, { steps: 6, seed: 293, only: true });
    },
    {
      live(g, time) {
        // Light leans in through every window.
        for (let i = -5; i <= 5; i++) {
          const x = i * 104 + 40;
          const w = i === 0 ? 74 : 48;
          for (const [k, a] of [
            [1, 0.05],
            [0.6, 0.06],
          ]) {
            g.globalAlpha = a + 0.014 * Math.sin(time * 0.4 + i * 1.3);
            g.fillStyle = '#fff2d4';
            g.beginPath();
            g.moveTo(x - (w / 2) * k, -170);
            g.lineTo(x + (w / 2) * k, -170);
            g.lineTo(x + (w / 2) * k - 110, 190);
            g.lineTo(x - (w / 2) * k - 150, 190);
            g.fill();
          }
        }
        g.globalAlpha = 1;
      },
    },
  ),
  sheet(
    1300,
    480,
    650,
    290,
    0.12,
    (s) => {
      const t = hazed(T.marble, AIR, 0.34);
      // Ribs of the vault run between the pillars, one bay of them down.
      for (let i = -3; i < 3; i++) {
        const [x0, x1] = [i * 190 + 60, (i + 1) * 190 + 60];
        if (i === 0) {
          s.carve(
            [
              x0 + 58,
              -190,
              x0 + 76,
              -224,
              x0 + 98,
              -246,
              x0 + 92,
              -234,
              x0 + 78,
              -210,
              x0 + 66,
              -184,
            ],
            t,
            { rim: 2.4 },
          );
          continue;
        }
        const m = (x0 + x1) / 2;
        const arc: number[] = [];
        for (let j = 0; j <= 14; j++) {
          const u = j / 14;
          arc.push(x0 + 56 + (x1 - x0 - 112) * u, -190 - Math.sin(u * Math.PI) ** 0.7 * 66);
        }
        s.carve([x0 + 40, -290, ...arc.slice(0, 2), ...arc, x1 - 40, -290], t, {
          rim: 5,
          lift: -0.8,
        });
        oval(s, m, -258, 9, 7, t[4]);
        oval(s, m, -258, 6, 5, t[2]);
      }
      for (let i = -3; i <= 3; i++) s.at(i * 190 + 60, 62, 0, () => keeper(s, t, 1, i === 1));
      // Rubble of the bay that fell, and what grew there since.
      for (let i = 0; i < 15; i++) {
        const x = 90 + dice(i, 294) * 130;
        const w = 5 + dice(i, 295) * 13;
        s.at(x, 118 - dice(i, 296) * 16, dice(i, 297) * 80 - 40, () =>
          s.carve(
            [-w, w * 0.6, -w * 0.8, -w * 0.5, w * 0.5, -w * 0.7, w, w * 0.2, w * 0.5, w * 0.7],
            t,
            { rim: 2.4 },
          ),
        );
      }
      for (let i = 0; i < 40; i++) {
        const x = 84 + dice(i, 298) * 140;
        s.line(
          [x, 110, x + (dice(i, 299) - 0.5) * 7, 92 - dice(i, 300) * 18],
          mix(0x7c8452, AIR, 0.3),
        );
        if (i % 4 === 0) s.dots([x, 90 - dice(i, 300) * 18], 0xf4e0b0);
      }
      s.carve('-650,122 650,122 650,190 -650,190', t, { rim: 2, lift: -0.6 });
      weather(s, -640, -280, 640, 130, 301, {
        much: 0.7,
        dark: 0x3c4460,
        light: 0xfff8e8,
        runs: 0.5,
      });
      nibble(s, 101, 0.1);
      veil(s, 40, 150, 0x8c94a6, 0.86, { steps: 7, seed: 302, only: true });
      veil(s, -170, -290, 0x4c5674, 0.6, { steps: 5, seed: 303, only: true });
    },
    {
      live(g, time) {
        // Candles at their feet. Somebody comes at night.
        for (let i = -3; i <= 3; i++)
          for (let k = 0; k < 5; k++) {
            if (dice(i, k + 304) > 0.62) continue;
            const x = i * 190 + 60 - 26 + k * 13;
            const f = Math.sin(time * 8 + i + k * 2.1);
            spot(g, x, 55, 8, 0xffc070, 0.36 + 0.05 * f);
            g.fillStyle = '#e8dcc0';
            g.fillRect(R(x - 1), 57, 2, 5);
            g.fillStyle = '#ffe0a0';
            g.fillRect(R(x - 0.5), 54.5 - (f > 0.5 ? 0.5 : 0), 1, 2.5);
          }
        birds(
          g,
          [0, 1, 2, 3, 4].map((i) => {
            const a = time * 0.3 + i * 1.3;
            return [
              150 + Math.cos(a) * (54 + i * 9),
              -150 + Math.sin(a * 1.3) * 34 - i * 6,
              2,
              i,
            ] as const;
          }),
          time,
          '#e8ecf4',
        );
      },
    },
  ),
  sheet(1024, 130, 0, -20, 0.18, (s) => fog(s, 0xa8aeb8, 7), { drift: 1.8 }),
  // Piers close by, with censers between them.
  sheet(
    1500,
    540,
    750,
    310,
    0.32,
    (s) => {
      const t = hazed(T.marble, 0x4c546c, 0.5);
      for (const x of [-590, -310, 350, 630]) {
        for (const [u, w] of [
          [-17, 9],
          [17, 9],
          [0, 14],
        ])
          s.carve([x + u - w, 230, x + u - w, -310, x + u + w, -310, x + u + w, 230], t, {
            as: 'round',
            rim: w * 0.9,
            lift: -0.5,
          });
        for (const y of [-170, 60]) {
          s.carve([x - 32, y, x + 32, y, x + 29, y + 10, x - 29, y + 10], t, { rim: 2, lift: 0.3 });
        }
        s.carve([x + 26, -160, x + 120, -310, x + 140, -310, x + 28, -130], t, {
          rim: 3,
          lift: -0.7,
        });
        s.carve([x - 26, -160, x - 120, -310, x - 140, -310, x - 28, -130], t, {
          rim: 3,
          lift: -0.7,
        });
        lancet(s, x, 40, 16, 60, t[0]);
        s.carve([x - 5, 40, x - 4, 14, x - 5, 4, x, -1, x + 5, 4, x + 4, 16, x + 5, 40], t, {
          as: 'round',
          rim: 2.4,
        });
      }
      weather(s, -640, -300, 690, 200, 310, {
        much: 0.7,
        dark: 0x20263c,
        light: 0xe8ecf4,
        runs: 0.5,
      });
      nibble(s, 103, 0.12);
      s.rim(0xf4ead0, 0.4, 1);
      veil(s, 70, 230, 0x565e76, 0.92, { steps: 6, seed: 311, only: true });
    },
    {
      live(g, time) {
        for (const [x, l, ph] of [
          [-450, 250, 0],
          [30, 170, 1.7],
          [490, 230, 3.1],
        ]) {
          const a = Math.sin(time * 0.75 + ph) * 0.2;
          const [ex, ey] = [x + Math.sin(a) * l, -310 + Math.cos(a) * l];
          for (let i = 0; i < l; i += 4) {
            g.fillStyle = i % 8 ? '#8c7448' : '#5c4c34';
            g.fillRect(R(x + Math.sin(a) * i - 0.5), R(-310 + Math.cos(a) * i), 1, 4);
          }
          for (let r = 0; r < 24; r++) {
            const w =
              r < 5
                ? 2 + r
                : r < 9
                  ? 7.5
                  : r < 11
                    ? 10
                    : 10 * Math.sqrt(Math.max(0, 1 - ((r - 11) / 13) ** 2));
            const ox = ex + Math.sin(a) * r;
            g.fillStyle = '#6a5230';
            g.fillRect(R(ox - w), R(ey + r), R(w * 2), 1);
            g.fillStyle = r === 9 || r === 10 ? '#f0d890' : '#b8924c';
            g.fillRect(R(ox - w * 0.3), R(ey + r), R(w * 1.1), 1);
            g.fillStyle = '#f0d890';
            g.fillRect(R(ox + w * 0.36), R(ey + r), R(w * 0.24), 1);
          }
          for (let i = 0; i < 14; i++) {
            const q = (time * 0.22 + i / 14) % 1;
            const back = Math.sin(time * 0.75 + ph - q * 2) * 0.2;
            g.globalAlpha = 0.2 * (1 - q);
            g.fillStyle = '#e8e8ec';
            g.fillRect(
              R(x + Math.sin(back) * l + Math.sin(q * 6 + i) * 4 - 1 - q * 5),
              R(ey - 4 - q * 90),
              R(2 + q * 10),
              R(1 + q * 3),
            );
          }
          g.globalAlpha = 1;
        }
      },
    },
  ),
  sheet(1, 1, 0, 0, 0, () => {}, {
    live(g, time) {
      for (let i = 0; i < 46; i++) {
        const y =
          ((dice(i, 312) * 420 - time * (2 + dice(i, 313) * 3)) % 420) +
          (dice(i, 312) * 420 - time * (2 + dice(i, 313) * 3) < 0 ? 420 : 0) -
          210;
        const x = (dice(i, 314) - 0.5) * 900 + Math.sin(time * 0.3 + i) * 14;
        g.globalAlpha = 0.16 + 0.24 * Math.sin(time * 0.9 + i * 2) ** 2;
        g.fillStyle = '#fff4d8';
        g.fillRect(R(x), R(((y + 210) % 420) - 210), 0.5, 0.5);
      }
      g.globalAlpha = 1;
    },
  }),
];
