import { Slab, type Tones } from '../carve';
import { courses, dice, fog, halo, hazed, nibble, oval, sky, veil, weather } from '../paint';
import { spot } from '../light';
import { sheet, type Painter } from '../sheet';
import { mix } from '../pixels';
import { T } from '../tones';

/**
 * The Crown Foundry. Two giants of iron have been pouring the same crown since the war began. It is
 * too large for any head there is. Nobody told them to stop.
 */

const AIR = 0x3c2424;
const R = (v: number): number => Math.round(v * 2) / 2;
const MOUTHS: [number, number, number][] = [];

/** A cog wheel looks the same again after an eighth of a turn. */
const TURNS = 10;
const wheels: HTMLCanvasElement[] = [];
function wheel(i: number): HTMLCanvasElement {
  if (wheels[i]) return wheels[i];
  const s = new Slab(120, 120, 60, 60);
  const t = hazed(T.iron, AIR, 0.42);
  const at = (a: number, r: number): number[] => [Math.cos(a) * r, Math.sin(a) * r];
  const a0 = (i / TURNS) * (Math.PI / 4);
  for (let k = 0; k < 8; k++) {
    const a = a0 + (k / 8) * Math.PI * 2;
    s.carve([...at(a - 0.3, 12), ...at(a - 0.07, 42), ...at(a + 0.07, 42), ...at(a + 0.3, 12)], t, {
      rim: 2,
      cast: false,
    });
  }
  for (let k = 0; k < 24; k++) {
    const a = a0 + (k / 24) * Math.PI * 2;
    s.carve(
      [...at(a - 0.06, 48), ...at(a - 0.045, 57), ...at(a + 0.045, 57), ...at(a + 0.06, 48)],
      t,
      { rim: 1, cast: false },
    );
  }
  for (let k = 0; k < 32; k++) {
    const [a, b] = [a0 + (k / 32) * Math.PI * 2, a0 + ((k + 1.05) / 32) * Math.PI * 2];
    s.carve([...at(a, 50), ...at(b, 50), ...at(b, 39), ...at(a, 39)], t, { rim: 2, cast: false });
  }
  s.carve(Array.from({ length: 12 }, (_, k) => at((k / 12) * Math.PI * 2, 14)).flat(), t, {
    as: 'round',
    rim: 5,
  });
  return (wheels[i] = s.canvas());
}

/** Back wall: furnaces like the pipes of an organ. */
function kilns(s: Slab): void {
  const t = hazed(T.iron, AIR, 0.56);
  MOUTHS.length = 0;
  s.fill([-500, -280, 500, -280, 500, 200, -500, 200], mix(t[1], AIR, 0.3));
  for (let i = -6; i <= 6; i++) {
    const x = i * 76;
    const top = -120 - (3 - Math.abs((i % 4) as number)) * 16;
    s.carve(
      [x - 32, 120, x - 32, top + 34, x - 18, top, x + 18, top, x + 32, top + 34, x + 32, 120],
      t,
      { rim: 4, lift: -0.2 },
    );
    courses(s, x - 31, top + 36, x + 31, 118, 9, t[1], 240 + i, 0.4);
    s.carve([x - 13, top + 2, x - 11, -300, x + 11, -300, x + 13, top + 2], t, {
      as: 'round',
      rim: 8,
    });
    for (let y = -280; y < top; y += 34)
      s.carve([x - 14, y, x + 14, y, x + 14, y + 6, x - 14, y + 6], t, { rim: 1.4, lift: 0.4 });
    for (let y = top + 22; y < 30; y += 46) {
      const lit = dice(i, y) > 0.42;
      s.carve(
        [x - 15, y + 24, x - 15, y + 4, x - 8, y - 4, x + 8, y - 4, x + 15, y + 4, x + 15, y + 24],
        t,
        { rim: 2, lift: 0.5 },
      );
      s.fill(
        [x - 11, y + 21, x - 11, y + 6, x - 6, y, x + 6, y, x + 11, y + 6, x + 11, y + 21],
        lit ? 0x7c2c18 : t[0],
      );
      if (lit) {
        s.fill([x - 8, y + 21, x - 6, y + 9, x + 1, y + 13, x + 6, y + 8, x + 8, y + 21], 0xc85a24);
        s.fill([x - 5, y + 21, x - 2, y + 15, x + 3, y + 17, x + 5, y + 21], 0xf0a04c);
        MOUTHS.push([x, y + 13, 1]);
      }
      for (const u of [-6, 0, 6]) s.line([x + u, y, x + u, y + 21], t[1]);
    }
  }
}

/** A giant of iron, bent over its work, facing right. Its feet are at (0, 0). */
function founder(s: Slab, t: Tones): void {
  s.carve('-44,0 -40,-54 -34,-92 -4,-92 -8,-48 -4,0', t, { as: 'round', rim: 12 });
  s.carve('4,0 0,-50 4,-92 32,-88 30,-48 38,0', t, { as: 'round', rim: 12 });
  s.carve('-50,2 -50,-10 0,-10 4,2', t, { rim: 3 });
  s.carve('0,2 0,-10 42,-10 50,2', t, { rim: 3 });
  // An apron of plates.
  s.carve('-38,-40 -40,-104 36,-104 38,-40 ~0,-30 -38,-40', t, { rim: 5, lift: -0.4 });
  for (const y of [-88, -72, -56]) s.score([-38, y, 37, y], t[0]);
  for (const x of [-24, 0, 24])
    for (const y of [-96, -80, -64, -48]) s.dots([x, y, x + 0.5, y], t[5]);
  // Back and chest, patched with other armours.
  s.carve('-44,-98 ~-62,-150 -36,-190 ~0,-214 44,-192 ~66,-160 40,-100', t, {
    as: 'round',
    rim: 24,
  });
  s.score('-40,-150 ~0,-136 46,-152', t[0]);
  s.score('0,-206 4,-138 -2,-102', t[0]);
  s.carve('-30,-186 -8,-194 -4,-168 -26,-160', t, { rim: 2, lift: 0.3 });
  for (const q of ['-27,-184', '-9,-190', '-7,-170', '-25,-164']) s.dots(q, t[5]);
  // The head is a kettle helm with a chimney, lit from inside.
  s.at(44, -196, 14, () => {
    s.carve('-20,8 -22,-16 ~-20,-34 0,-36 ~20,-34 24,-14 22,10 6,18', t, { as: 'round', rim: 9 });
    s.carve('-28,-12 30,-10 32,-4 -28,-6', t, { rim: 1.6, lift: 0.4 });
    s.fill('4,-3 24,-1 22,4 5,3', 0xf0a04c);
    s.fill('9,-2 20,-1 19,2 10,2', 0xffe8a8);
    for (const x of [6, 11, 16]) s.line([x, 7, x, 14], t[0]);
    s.carve('-14,-32 -14,-54 -4,-54 -4,-34', t, { rim: 2 });
    s.carve('-17,-54 -17,-60 -1,-60 -1,-54', t, { rim: 1.2, lift: 0.4 });
  });
  // Arms, driven by chains.
  s.carve(
    '-10,-190 ~14,-204 36,-186 ~64,-166 82,-138 76,-124 ~46,-140 20,-158 ~-6,-166 -10,-190',
    t,
    { as: 'round', rim: 11 },
  );
  s.carve(
    '70,-146 ~88,-148 96,-134 ~124,-132 150,-138 152,-124 ~118,-112 84,-118 ~68,-126 70,-146',
    t,
    { as: 'round', rim: 9 },
  );
  s.carve('100,-140 116,-142 118,-114 102,-112', t, { rim: 2.4, lift: 0.3 });
  s.carve('146,-142 164,-144 170,-132 164,-120 148,-120', t, { as: 'round', rim: 6 });
  s.carve('-26,-176 ~-34,-204 0,-210 ~30,-206 30,-178 ~0,-160 -26,-176', t, { rim: 6, lift: 0.4 });
  for (const q of ['-18,-182', '0,-172', '20,-182']) s.dots(q, t[5]);
}

export const foundry: Painter = [
  sheet(
    1000,
    600,
    500,
    280,
    0.05,
    (s) => {
      sky(
        s,
        [
          [-280, 0x140d10],
          [-120, 0x241617],
          [40, 0x3e2220],
          [200, 0x5c2c20],
          [320, 0x3e2220],
        ],
        4,
        81,
        8,
      );
      kilns(s);
      veil(s, -170, -290, 0x120c10, 0.94, { steps: 7, seed: 241 });
      weather(s, -500, -280, 500, 120, 242, {
        much: 0.5,
        dark: 0x100a0c,
        light: 0xb06a44,
        runs: 0.6,
      });
      halo(
        s,
        0,
        60,
        330,
        170,
        [
          [0xe88a3c, 0.42],
          [0xc8662c, 0.34],
          [0xa04c26, 0.28],
          [0x7c3820, 0.2],
          [0x5c2a1c, 0.12],
        ],
        11,
      );
    },
    {
      live(g, time) {
        MOUTHS.forEach(([x, y], i) =>
          spot(g, x, y, 22, 0xff7a30, 0.3 + 0.07 * Math.sin(time * (2.4 + (i % 3)) + i * 1.7)),
        );
      },
    },
  ),
  // Vats and flues between the wall and the giants.
  sheet(
    1200,
    440,
    600,
    270,
    0.09,
    (s) => {
      const t = hazed(T.iron, AIR, 0.4);
      for (const [x, w, y] of [
        [-420, 44, -40],
        [-300, 30, 0],
        [310, 34, -8],
        [430, 50, -54],
      ]) {
        s.carve([x - w, 120, x - w, y, x + w, y, x + w, 120], t, { as: 'round', rim: w * 0.6 });
        for (let q = y; q < 120; q += 30)
          s.carve([x - w - 3, q, x + w + 3, q, x + w + 3, q + 6, x - w - 3, q + 6], t, {
            rim: 1.6,
            lift: 0.4,
          });
        s.carve([x - 7, y, x - 7, -280, x + 7, -280, x + 7, y], t, { as: 'round', rim: 5 });
        s.carve(
          [
            x + (x < 0 ? 0 : -90),
            y - 60,
            x + (x < 0 ? 90 : 0),
            y - 60,
            x + (x < 0 ? 90 : 0),
            y - 50,
            x + (x < 0 ? 0 : -90),
            y - 50,
          ],
          t,
          { as: 'round', rim: 4 },
        );
      }
      s.carve('-600,120 -600,72 600,72 600,120', t, { rim: 3, lift: -0.6 });
      for (let x = -596; x < 600; x += 16)
        s.carve([x, 72, x, 58, x + 2, 58, x + 2, 72], t, { rim: 0.7 });
      s.carve('-600,56 600,56 600,60 -600,60', t, { rim: 1, lift: 0.4 });
      nibble(s, 71, 0.1);
      veil(s, 20, 130, 0x4c2820, 0.8, { steps: 6, seed: 243, only: true });
    },
    {
      live(g, time) {
        // Two wheels that never agree.
        for (const [x, y, v] of [
          [-208, -88, 0.5],
          [226, -110, -0.37],
        ]) {
          const i = ((Math.floor(time * v * TURNS) % TURNS) + TURNS) % TURNS;
          g.drawImage(wheel(i), x - 60, y - 60, 120, 120);
        }
      },
    },
  ),
  // The giants, the crucible, and the crown.
  sheet(
    1000,
    460,
    500,
    290,
    0.13,
    (s) => {
      const t = hazed(T.iron, AIR, 0.16);
      const brass = hazed(T.brass, AIR, 0.2);
      s.at(-176, 84, 0, () => founder(s, t));
      s.at(176, 84, 0, () => founder(s, t), -1, 1);
      // Chains hold the crucible as well.
      for (const x of [-46, 46])
        for (let y = -290, i = 0; y < -96; y += 7, i++)
          s.carve(
            i % 2
              ? [x - 1, y, x + 1, y, x + 1, y + 8, x - 1, y + 8]
              : [x - 3.4, y + 1, x + 3.4, y + 1, x + 3.4, y + 7, x - 3.4, y + 7],
            t,
            { rim: 1, cast: false },
          );
      s.carve('-60,-98 60,-98 56,-88 -56,-88', brass, { rim: 2.4, lift: 0.3 });
      s.carve(
        '-52,-88 52,-88 ~50,-46 24,-34 8,-30 6,-22 -6,-22 -8,-30 -24,-34 ~-50,-46 -52,-88',
        t,
        { as: 'round', rim: 16 },
      );
      s.carve('-20,-84 20,-84 16,-52 0,-44 -16,-52', brass, { rim: 2, lift: -0.4 });
      s.fill('-9,-74 9,-74 7,-58 0,-54 -7,-58', t[0]);
      s.fill('-54,-98 54,-98 50,-101 -50,-101', 0xffc060);
      // The crown in its mould, still open at one side, its points hot.
      s.carve('-112,86 -104,40 104,40 112,86', hazed(T.basalt, AIR, 0.1), { rim: 5 });
      for (let i = -4; i <= 4; i++) {
        const x = i * 21;
        const h = 34 - Math.abs(i) * 2 + (i % 2 ? 0 : 13);
        if (i === 3) {
          s.carve([x - 9, 44, x - 7, 26, x - 1, 30, x + 4, 20, x + 9, 44], brass, { as: 'ridge' });
          continue;
        }
        s.carve([x - 10, 44, x, 44 - h, x + 10, 44], brass, { as: 'ridge', lift: 0.2 });
        s.fill(
          [x - 3, 44 - h * 0.55, x, 44 - h, x + 3, 44 - h * 0.55, x, 44 - h * 0.4],
          i % 2 ? 0xf08a34 : 0xffc868,
        );
      }
      s.carve('-98,38 ~0,28 98,38 94,56 ~0,48 -94,56', brass, { rim: 3 });
      for (let i = -3; i <= 3; i++)
        oval(s, i * 25, 45 - (1 - (i / 4) ** 2) * 5, 4, 4, i % 2 ? 0x5c1c18 : 0xe0702c);
      weather(s, -260, -220, 260, 90, 244, {
        much: 0.9,
        dark: 0x0e080a,
        light: 0xd89868,
        runs: 0.5,
      });
      nibble(s, 73, 0.1);
      veil(s, 10, 120, 0x50281e, 0.86, { steps: 7, seed: 245, only: true });
    },
    {
      live(g, time) {
        // Metal pours for a while, stops, and pours again.
        const beat = time % 9;
        const on = beat < 6.4;
        const from = -22 + (on ? 0 : (beat - 6.4) * 170);
        const to = Math.min(38, -22 + beat * 130);
        if (from < to) {
          const w = on ? 3 + Math.sin(time * 9) * 0.5 : 2;
          g.fillStyle = '#e8641c';
          g.fillRect(R(-w), R(from), R(w * 2), R(to - from));
          g.fillStyle = '#ffb048';
          g.fillRect(R(-w + 1), R(from), R(w * 2 - 2), R(to - from));
          g.fillStyle = '#fff0b8';
          g.fillRect(-0.5, R(from), 1, R(to - from));
          spot(g, 0, 34, 44, 0xff8a38, 0.5 + 0.08 * Math.sin(time * 13));
          for (let i = 0; i < 12; i++) {
            const q = (time * 1.6 + i / 12) % 1;
            const a = (dice(i, Math.floor(time * 1.6 + i / 12)) - 0.5) * 2;
            g.fillStyle = q < 0.4 ? '#fff0b8' : '#ff8a38';
            g.fillRect(R(a * 46 * q), R(36 - q * 40 + q * q * 52), q < 0.6 ? 1 : 0.5, 1);
          }
        }
        spot(g, 0, -100, 36, 0xffa048, 0.42);
        for (const f of [-1, 1])
          spot(g, f * 118, -112, 14, 0xffa048, 0.36 + 0.08 * Math.sin(time * 2.2 + f));
      },
    },
  ),
  sheet(1024, 130, 0, 0, 0.18, (s) => fog(s, 0x5a3228, 7), { drift: 3 }),
  // Pillars of the hall, and what hangs between them.
  sheet(1500, 520, 750, 300, 0.32, (s) => {
    const t = hazed(T.iron, 0x1c1214, 0.44);
    for (const x of [-560, -300, 330, 590]) {
      s.carve([x - 24, 220, x - 20, -300, x + 20, -300, x + 24, 220], t, { rim: 5, lift: -0.4 });
      for (let y = -270; y < 200; y += 58) {
        s.carve([x - 29, y, x + 29, y, x + 29, y + 11, x - 29, y + 11], t, { rim: 2, lift: 0.2 });
        for (const u of [-22, -11, 0, 11, 22]) s.dots([x + u, y + 5, x + u + 0.5, y + 5], t[5]);
      }
      s.carve([x + 20, -210, x + 90, -300, x + 104, -300, x + 20, -186], t, {
        rim: 2.4,
        lift: -0.6,
      });
      s.carve([x - 20, -210, x - 90, -300, x - 104, -300, x - 20, -186], t, {
        rim: 2.4,
        lift: -0.6,
      });
    }
    // Blades hang from a rail to cool, sorted by a hand that died long ago.
    for (let i = 0; i < 26; i++) {
      const x = -470 + i * 38;
      if (Math.abs(x + 300) < 34 || Math.abs(x - 330) < 34) continue;
      const l = 40 + dice(i, 246) * 60;
      s.line([x, -300, x, -190], t[3]);
      const k = i % 3;
      if (k === 0)
        s.carve([x - 3, -190, x + 3, -190, x + 3, -190 + l, x, -178 + l, x - 3, -190 + l], t, {
          as: 'ridge',
        });
      else if (k === 1)
        s.carve(
          [x - 10, -190, x + 10, -190, x + 7, -176, x + 9, -164, x, -154, x - 9, -164, x - 7, -176],
          t,
          { as: 'round', rim: 5 },
        );
      else
        s.carve(
          [
            x - 1.4,
            -190,
            x + 1.4,
            -190,
            x + 1.4,
            -190 + l,
            x + 8,
            -196 + l,
            x + 4,
            -180 + l,
            x - 6,
            -178 + l,
            x - 1.4,
            -190 + l,
          ],
          t,
          { rim: 1.2 },
        );
    }
    nibble(s, 79, 0.1);
    s.rim(0xd87038, 0.34, 1);
    veil(s, 40, 220, 0x1c1214, 0.9, { steps: 6, seed: 247, only: true });
  }),
  sheet(1, 1, 0, 0, 0, () => {}, {
    live(g, time) {
      for (let i = 0; i < 40; i++) {
        const v = 16 + dice(i, 248) * 26;
        const y = 240 - ((dice(i, 249) * 480 + time * v) % 480);
        const x = (dice(i, 250) - 0.5) * 900 + Math.sin(time * 1.1 + i * 2) * 9;
        g.globalAlpha = 0.35 + 0.45 * Math.sin(time * 6 + i) ** 2;
        g.fillStyle = i % 3 ? '#ff8a38' : '#ffd080';
        g.fillRect(R(x), R(y), 0.5, i % 4 ? 0.5 : 1);
      }
      g.globalAlpha = 1;
    },
  }),
];
