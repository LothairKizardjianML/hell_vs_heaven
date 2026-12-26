import type { Tones } from '../art/carve';
import type { WeaponClass } from '../content/weapons';
import type { Brush } from './brush';
import type { Part } from './doll';
import { P } from './palette';

/** What each step of rarity is made of: body, fittings, and the fire that lives in it. */
interface Make {
  body: Tones;
  fit: Tones;
  glow: Tones | null;
}
const frost: Tones = [0x0a1a34, 0x1c4a84, 0x3484cc, 0x6cbcf4, 0xbce6ff, 0xffffff];
const hex: Tones = [0x1e0a34, 0x4c1c84, 0x8a3ccc, 0xc07cf8, 0xe8c4ff, 0xffffff];
const star: Tones = [0x0c2a3c, 0x1f6c8c, 0x3cb0cc, 0x8ce8f4, 0xdcfcff, 0xffffff];
const HELL: readonly Make[] = [
  { body: P.scorched, fit: P.brass, glow: null },
  { body: P.scorched, fit: P.brass, glow: frost },
  { body: P.scorched, fit: P.brass, glow: hex },
  { body: P.scorched, fit: P.tarnish, glow: P.grace },
  { body: P.soot, fit: P.tarnish, glow: P.ember },
];
const HEAVEN: readonly Make[] = [
  { body: P.pale, fit: P.brass, glow: null },
  { body: P.pale, fit: P.brass, glow: frost },
  { body: P.pale, fit: P.brass, glow: hex },
  { body: P.pale, fit: P.tarnish, glow: P.grace },
  { body: P.pale, fit: P.tarnish, glow: star },
];

type Paint = (b: Brush, m: Make, rank: number) => void;

/** Cord wound around a grip, from one end to the other. */
function wrap(b: Brush, from: number, to: number, half: number, t: Tones, step = 0.62): void {
  for (let x = from; x <= to; x += step)
    b.stroke(`${x},${half} ${x + 0.22},0 ${x + 0.3},${-half}`, t[1], 0.13, 0.9);
}

/** A line of fire along a blade, or the plain groove where it would run. */
function vein(b: Brush, line: string, m: Make, w: number): void {
  b.stroke(line, m.body[0], w);
  if (!m.glow) return;
  b.stroke(line, m.glow[1], w * 0.8, 0.9);
  b.stroke(line, m.glow[3], w * 0.4);
}

/** The ground edge of a blade, the one thing about it that is kept clean. */
const edge = (b: Brush, line: string, m: Make, w = 0.18): void => {
  b.stroke(line, m.body[4], w * 1.8, 0.7);
  b.stroke(line, m.body[5], w * 0.8, 0.95);
};

const PAINT: Record<WeaponClass, { box: Part['box']; paint: Paint }> = {
  /** A greatsword whose edge runs in waves, like a flame that was struck cold. */
  hellfang: {
    box: [-8, -4.4, 28.5, 4.4],
    paint(b, m, rank) {
      b.form('!-6.2,-.42 -2,-.4 !1.6,-.5 !1.6,.5 -2,.4 !-6.2,.42', P.leather, { shade: 0.25 });
      wrap(b, -5.8, 1, 0.42, P.leather);
      b.form('!-6,-.6 -6.8,-.85 !-7.6,0 -6.8,.85 !-6,.6', m.fit, { shade: 0.25 });
      const top =
        '!2.4,-0.7 5,-1.11 8,-0.78 11,-1.18 14,-0.78 17,-1.11 20,-0.7 23,-0.89 !27.2,0.07';
      b.form(`${top} 23,0.7 20,0.55 17,0.96 14,0.67 11,1.07 8,0.7 5,1.04 !2.4,0.7`, m.body, {
        shade: 0.7,
        glint: 0.1,
      });
      edge(b, top.replace(/!/g, ''), m);
      if (m.glow) b.glow(12, 0, 8, m.glow[2], 0.3);
      vein(b, '3,0 12,-.05 23.4,.05', m, 0.42);
      if (!m.glow) b.stroke('3.4,.24 12,.2 22.6,.28', m.body[4], 0.1, 0.7);
      if (rank >= 3)
        for (const x of [6.5, 9.5, 12.5, 15.5, 18.5])
          b.stroke(`!${x - 0.4},.05 !${x},-.7 !${x + 0.5},-.1 !${x + 0.2},.6`, m.glow![3], 0.13);
      // The guard: two bars of iron, twisted while they were hot.
      b.form(
        '!1.5,-.5 1.3,-2 !.5,-3.9 2,-2.4 !2.5,-.6 !2.6,.6 2.9,2.2 !4,3.7 1.9,2.6 !1.5,.6',
        m.fit,
        { shade: 0.3 },
      );
      b.gem(2.05, 0, 0.3, m.glow ?? P.ember, m.fit);
    },
  },
  /** A harvest blade as long as an arm span, on a crooked branch. */
  scythe: {
    box: [-18.4, -6.4, 32.4, 19.6],
    paint(b, m, rank) {
      b.form(
        '!-16,1 -8,-.6 0,-.45 10,.1 !24.6,-2 !24.8,-1.1 10,1 0,.45 -8,.4 !-15.6,1.9',
        P.driftwood,
        { shade: 0.35, lift: -0.6 },
      );
      for (const o of ['-14,1.1 -8,0 -2,0', '2,.1 10,.6 20,-.9'])
        b.stroke(o, P.driftwood[0], 0.1, 0.8);
      wrap(b, -9.6, -7, 0.5, P.leather, 0.4);
      wrap(b, -1.6, 1.4, 0.5, P.leather, 0.4);
      b.form('!-15.4,.9 -16.8,.6 !-17.8,2.2 -16.4,2.2 !-15,2', m.fit, { shade: 0.25 });
      b.form(
        '!22.6,-3 26.6,-3.2 29.8,-.6 31,3.6 29.8,8.8 26,14 !18.6,18.6 23.6,13.4 26.4,8.2 27,3.6 25.6,.4 !23.2,-.6',
        m.body,
        { shade: 0.8, glint: 0.12 },
      );
      edge(b, '23.4,-.5 25.7,.5 27.1,3.7 26.5,8.2 23.7,13.3 18.9,18.4', m, 0.22);
      if (m.glow) b.glow(29, 5, 6, m.glow[2], 0.35);
      vein(b, '26.6,-1.4 29,1.4 29.2,6 27,11', m, 0.3);
      for (const [x, y] of rank >= 3
        ? [
            [29.9, 0],
            [30.9, 4.4],
            [29.4, 9.4],
          ]
        : [])
        b.form(`!${x - 0.5},${y - 0.9} !${x + 1.3},${y + 0.2} !${x - 0.6},${y + 0.8}`, m.fit, {
          shade: 0.2,
        });
      // The skull of a goat holds the blade.
      b.form('!23.4,-2.6 22,-4.4 20,-4.3 !18.8,-2.4 20,-5.4 22.8,-5.6 !24.6,-3', P.horn, {
        shade: 0.3,
      });
      b.form('!21.8,-2.3 23.2,-3.6 25,-3.2 25.7,-1.8 24.8,-.4 !23.2,.9 22.3,.2 !21.8,-1', P.bone, {
        shade: 0.5,
        lift: -0.6,
      });
      b.flat('23.7,-2.5 24.6,-2.4 24.4,-1.6 23.7,-1.7', 0x080606);
      if (m.glow) b.gem(24.1, -2, 0.2, m.glow);
      for (const x of [21.4, 22, 22.6])
        b.stroke(`${x},-1.9 ${x + 0.1},-1 ${x},.1`, P.leather[2], 0.2);
    },
  },
  /** The long skull of a beast, bound to a post with iron. */
  maul: {
    box: [-10, -10.6, 27.6, 11],
    paint(b, m, rank) {
      b.form('!-8.4,-.5 3,-.55 !15,-.65 !15,.65 3,.55 !-8.4,.5', P.driftwood, {
        shade: 0.35,
        lift: -0.6,
      });
      wrap(b, -7.4, -3, 0.5, P.leather, 0.45);
      wrap(b, -0.8, 2.2, 0.55, P.leather, 0.45);
      b.form('!-8,-.8 -9,-.8 !-9.6,0 -9,.8 !-8,.8', m.fit, { shade: 0.25 });
      for (const h of [
        '!15.2,3.4 18.2,4 19.6,6.4 !17.6,10.4 17.9,6.8 !14.4,4.8',
        '!14.8,-3.2 18,-3.9 19.4,-6.2 !17.2,-10 17.6,-6.6 !14.2,-4.6',
      ])
        b.form(h, P.horn, { shade: 0.45 });
      for (const s of [1, -1])
        for (const [x, y] of [
          [16.6, 4.7],
          [18, 5.8],
          [18.1, 7.2],
        ])
          b.stroke(
            `${x},${y * s} ${x + 0.6},${(y - 0.4) * s} ${x + 1.2},${(y - 0.6) * s}`,
            P.horn[0],
            0.12,
          );
      b.form(
        '!13.6,-3 15.6,-4.6 19,-4.6 21.8,-3.2 24.4,-2 !26.8,-1.1 26.8,1.2 !24.6,2.2 21.8,3.4 19,4.6 15.6,4.6 !13.6,3',
        P.bone,
        { shade: 1.2, glint: 0.3, lift: -0.7 },
      );
      for (const s of [-1, 1]) {
        b.flat(
          `!17.4,${3.4 * s} 19.6,${3.5 * s} !20.8,${2.2 * s} 19.6,${1.2 * s} !17.8,${1.4 * s}`,
          0x080606,
        );
        if (m.glow) b.gem(19.2, 2.3 * s, 0.34, m.glow);
        b.stroke(`16.6,${4 * s} 19.6,${4.1 * s} 22,${2.8 * s}`, P.bone[0], 0.16, 0.8);
        b.stroke(`21.6,${1 * s} 23.6,${0.9 * s} 25.6,${0.5 * s}`, P.bone[0], 0.14, 0.8);
      }
      b.flat('!23.6,-.5 25,0 !23.6,.5 22.8,0', 0x080606);
      b.stroke('15.4,-2 16.6,-1 16.4,.2 17.4,1', P.bone[0], 0.13);
      if (rank >= 2) b.stroke('15.6,2.4 16.8,1.8 17.6,2.6', m.glow![3], 0.2);
      b.form('!12.8,-3.4 14.3,-3.8 !14.9,3.6 13.4,3.9', m.fit, { shade: 0.35 });
      b.form('!21.4,-3.6 22.3,-3.4 !22.5,3.3 21.6,3.6', m.fit, { shade: 0.3 });
      if (m.glow) b.gem(13.9, 0, 0.4, m.glow, m.fit);
    },
  },
  /** Three long hooks strapped over the knuckles. */
  claws: {
    box: [-3, -4.4, 14.4, 6],
    paint(b, m, rank) {
      for (const [y, l] of [
        [1.4, 11],
        [-1.4, 11.4],
        [0, 13.2],
      ]) {
        const [mx, my] = [l * 0.55, y * 1.5 - 1.3];
        b.form(
          `!.6,${y - 0.42} ${mx},${my} !${l},${y * 1.7 + 1.2} ${mx},${my + 1} !.6,${y + 0.42}`,
          m.body,
          { shade: 0.3, glint: 0.08 },
        );
        edge(b, `1.2,${y - 0.3} ${mx},${my + 0.1} ${l - 0.2},${y * 1.7 + 1}`, m, 0.14);
        if (m.glow) b.stroke(`2,${y} ${mx},${my + 0.6} ${l - 2},${y * 1.7 + 0.5}`, m.glow[3], 0.16);
      }
      b.form('!-1.6,-1.6 0,-2.1 !2,-1.7 2.4,0 !2,1.7 0,2 !-1.6,1.5 -1.9,0', m.fit, {
        shade: 0.5,
      });
      for (const y of [-1.3, 0, 1.3])
        b.form(`!.9,${y - 0.42} !2.9,${y - 0.1} !.9,${y + 0.4}`, m.body, { shade: 0.2 });
      b.engrave('-1.2,-1.1 -.2,-1.4 .7,-1.2', m.fit, 0.1);
      b.engrave('-1.2,1 -.2,1.3 .7,1.1', m.fit, 0.1);
      if (m.glow) b.gem(-0.4, 0, rank >= 3 ? 0.5 : 0.36, m.glow, m.fit);
    },
  },
  /** A knight's sword: narrow, straight, and longer than it should be. */
  blade: {
    box: [-7.4, -4.4, 28.4, 4.4],
    paint(b, m, rank) {
      b.form('!-5.4,-.4 -2,-.44 !1.4,-.38 !1.4,.38 -2,.44 !-5.4,.4', P.leather, { shade: 0.25 });
      wrap(b, -5, 0.8, 0.42, P.leather);
      b.form('-5.2,0 -5.6,-.75 -6.2,-.8 -6.8,0 -6.2,.8 -5.6,.75', m.fit, { shade: 0.25 });
      b.form('!2,-.95 10,-.85 20,-.72 !27.6,0 20,.72 10,.85 !2,.95', m.body, {
        shade: 0,
        glint: 0,
      });
      // One side of the ridge holds the light, the other the dusk.
      b.flat('!2,0 27.4,0 20,.68 10,.8 !2,.9', m.body[1], 0.85);
      b.flat('!2.2,-.75 10,-.66 20,-.54 !26,-.1 !2.2,-.12', m.body[4], 0.45);
      edge(b, '2.4,-.84 10,-.74 20,-.6 27.3,-.02', m, 0.13);
      vein(b, '2.6,0 12,0 19.4,0', m, 0.34);
      if (m.glow) {
        b.glow(11, 0, 7, m.glow[2], 0.3);
        if (rank >= 2)
          for (const x of [6, 9, 12, 15])
            b.stroke(`!${x - 0.3},-.4 !${x + 0.2},0 !${x - 0.3},.4`, m.glow[3], 0.13);
      }
      // A plain cross, its ends turned a little toward the point.
      for (const s of [1, -1]) {
        b.form(
          `!1.2,${0.3 * s} 1.3,${2 * s} !1.9,${3.9 * s} 2.7,${3.7 * s} 2.1,${2 * s} !2.1,${0.3 * s}`,
          m.fit,
          { shade: 0.25 },
        );
      }
      b.form('!1,-.7 2.2,-.8 !3.4,0 2.2,.8 !1,.7', m.fit, { shade: 0.25 });
      if (m.glow) b.gem(1.7, 0, 0.28, m.glow, m.fit);
    },
  },
  /** A long spear with what is left of a banner below its head. */
  lance: {
    box: [-20.4, -4.4, 40.4, 8.6],
    paint(b, m, rank) {
      b.form('!-17,-.38 0,-.42 !27,-.4 !27,.4 0,.42 !-17,.38', P.driftwood, {
        shade: 0.25,
        lift: -0.4,
      });
      b.stroke('-15,.05 0,.1 24,.05', P.driftwood[0], 0.08, 0.7);
      wrap(b, -9.6, -7, 0.44, P.leather, 0.4);
      wrap(b, -1, 1.8, 0.46, P.leather, 0.4);
      b.form('!-20,0 -17.6,-.7 !-16.4,-.3 !-16.4,.3 -17.6,.7', m.fit, { shade: 0.2 });
      b.form(
        '!19.8,.3 23.8,.3 23.9,3.4 !23.4,8 !22.6,5 !21.9,7 !21.2,4.6 !20.2,6.4 !20,3',
        P.oxblood,
        { shade: 0.7, glint: 0.1 },
      );
      for (const o of ['20.8,.6 20.8,3 21,5', '22.6,.6 22.8,3.4 22.8,5.6'])
        b.stroke(o, P.oxblood[0], 0.2, 0.7);
      for (const x of [19.4, 23.6])
        b.form(`!${x},-.62 !${x + 0.7},-.62 !${x + 0.7},.62 !${x},.62`, m.fit, { shade: 0.2 });
      for (const s of [1, -1])
        b.form(
          `!26.6,${0.4 * s} 26.8,${1.8 * s} !25.8,${3.8 * s} 27.8,${2.8 * s} !28.6,${0.6 * s}`,
          m.body,
          { shade: 0.25 },
        );
      b.form('!27,-.7 29.4,-1.5 32.4,-1.15 !39.8,0 32.4,1.15 29.4,1.5 !27,.7', m.body, {
        shade: 0,
        glint: 0,
      });
      b.flat('!27.2,0 39.6,0 32.4,1.08 29.4,1.4 !27.1,.62', m.body[1], 0.85);
      edge(b, '27.4,-.72 29.5,-1.36 32.4,-1.02 39.4,-.03', m, 0.13);
      if (m.glow) b.glow(31, 0, 5, m.glow[2], 0.35);
      vein(b, rank > 0 ? '28,0 32,0 37,0' : '28,0 31,0 35,0', m, 0.24);
      b.form('!25.4,-.75 27.2,-.85 !27.6,0 27.2,.85 !25.4,.75', m.fit, { shade: 0.25 });
    },
  },
  /** A lantern of the old church on a chain, still burning. */
  censer: {
    box: [-7, -5, 30.4, 5],
    paint(b, m, rank) {
      b.form('!-5,-.45 0,-.5 !4,-.45 !4,.45 0,.5 !-5,.45', P.driftwood, {
        shade: 0.25,
        lift: -0.4,
      });
      wrap(b, -4.4, 3, 0.46, P.leather, 0.5);
      b.form('!-4.7,-.7 -5.6,-.8 !-6.6,0 -5.6,.8 !-4.7,.7', m.fit, { shade: 0.25 });
      b.form('!3.6,-.8 5,-.7 !5.6,0 5,.7 !3.6,.8', m.fit, { shade: 0.2 });
      for (let x = 6; x < 16.4; x += 1.24) {
        for (const s of [-1, 1]) {
          b.stroke(`${x - 0.6},0 ${x},${0.42 * s} ${x + 0.72},0`, m.fit[0], 0.34, 1, 0.8);
          b.stroke(
            `${x - 0.6},0 ${x},${0.42 * s} ${x + 0.72},0`,
            m.fit[s < 0 ? 4 : 2],
            0.18,
            1,
            0.8,
          );
        }
      }
      const hot = m.glow ?? P.grace;
      const lit = [-2.1, -0.7, 0.7, 2.1];
      // Behind the bars, the coals.
      b.form('!19,-2.7 22,-3.3 25.6,-2.4 !26.4,0 25.6,2.4 22,3.3 !19,2.7', hot, {
        shade: 1,
        glint: 0,
        lift: -1.4,
      });
      b.flat('20,-1.4 23,-1.8 25.2,0 23,1.8 20,1.4 21,0', hot[3], 0.8);
      b.flat('20.8,-.7 23,-.9 24.2,0 23,.9 20.8,.7', hot[5], 0.8);
      for (const y of lit)
        b.form(
          `!19,${y - 0.16} 22.4,${y * 1.35 - 0.2} !25.8,${y * 0.8 - 0.14} !25.8,${y * 0.8 + 0.14} 22.4,${y * 1.35 + 0.2} !19,${y + 0.16}`,
          m.body,
          { shade: 0.12, glint: 0.1 },
        );
      for (const [x, h] of [
        [19, 3.1],
        [22.1, 3.7],
        [25.2, 2.8],
      ])
        b.form(
          `!${x - 0.3},${-h} !${x + 0.3},${-h} ${x + 0.6},0 !${x + 0.3},${h} !${x - 0.3},${h} ${x + 0.1},0`,
          m.fit,
          { shade: 0.2 },
        );
      b.form('!15.8,-.5 17.2,-1.2 !19,-3.4 !19,3.4 17.2,1.2 !15.8,.5', m.fit, { shade: 0.5 });
      if (rank >= 2) b.gem(18, 0, 0.36, hot, m.fit);
      b.form('!25.4,-2.6 26.6,-1.6 !29.6,0 26.6,1.6 !25.4,2.6', m.fit, { shade: 0.35 });
      b.glow(22.4, 0, 4.4, hot[3], 0.35);
    },
  },
  /** A tall bow of horn and old gold. Whoever holds it draws the string. */
  bow: {
    box: [-5.2, -16, 3.6, 16],
    paint(b, m, rank) {
      for (const s of [1, -1]) {
        b.form(
          `!.1,${1.4 * s} 1.5,${1.4 * s} 2.7,${5 * s} 1.5,${9.4 * s} -1.8,${12.8 * s} !-4.2,${15.4 * s} -2.9,${12.3 * s} .3,${9 * s} 1.5,${5 * s}`,
          m.body,
          { shade: 0.35 },
        );
        b.stroke(`1.4,${2 * s} 2.2,${5 * s} 1,${9 * s} -2.2,${12.4 * s}`, m.fit[3], 0.13);
        for (const y of [4, 7, 10])
          b.form(
            `!${1.5 - (y - 5) ** 2 * 0.06},${(y - 0.3) * s} !${2.9 - (y - 5) ** 2 * 0.07},${(y - 0.3) * s} !${2.8 - (y - 5) ** 2 * 0.08},${(y + 0.3) * s} !${1.4 - (y - 5) ** 2 * 0.07},${(y + 0.3) * s}`,
            m.fit,
            { shade: 0.12 },
          );
        b.form(`!-2.8,${12.2 * s} -2,${13 * s} !-4.6,${15.8 * s} -3.9,${13.8 * s}`, m.fit, {
          shade: 0.2,
        });
        if (m.glow) b.gem(1.9, 5.5 * s, rank >= 3 ? 0.34 : 0.26, m.glow, m.fit);
      }
      b.form('!-.1,-1.9 1.3,-1.7 1.6,0 1.3,1.7 !-.1,1.9 .1,0', P.leather, { shade: 0.3 });
      for (let y = -1.4; y < 1.6; y += 0.4)
        b.stroke(`0,${y} .7,${y + 0.12} 1.5,${y}`, P.leather[4], 0.09, 0.7);
    },
  },
};

const HELLISH: readonly WeaponClass[] = ['hellfang', 'scythe', 'maul', 'claws'];

/** A weapon in the hand, its grip at (0, 0) and its tip to the right. */
export function armPart(cls: WeaponClass, rarity: number): Part {
  const { box, paint } = PAINT[cls];
  const make = (HELLISH.includes(cls) ? HELL : HEAVEN)[rarity];
  return { box, paint: (b) => paint(b, make, rarity) };
}
