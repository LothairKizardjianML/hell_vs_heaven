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
  { body: P.night, fit: P.tarnish, glow: null },
  { body: P.night, fit: P.tarnish, glow: frost },
  { body: P.night, fit: P.gold, glow: hex },
  { body: P.night, fit: P.gold, glow: P.grace },
  { body: P.night, fit: P.gold, glow: P.ember },
];
const HEAVEN: readonly Make[] = [
  { body: P.ivory, fit: P.tarnish, glow: null },
  { body: P.ivory, fit: P.gold, glow: frost },
  { body: P.ivory, fit: P.gold, glow: hex },
  { body: P.gold, fit: P.ivory, glow: P.grace },
  { body: P.ivory, fit: P.gold, glow: star },
];

type Paint = (b: Brush, m: Make, rank: number) => void;

/** Straps wound around a grip, from one end to the other. */
function wrap(b: Brush, from: number, to: number, half: number, t: Tones, step = 1.2): void {
  for (let x = from; x <= to; x += step)
    b.stroke(`${x},${half} ${x + 0.4},0 ${x + 0.6},${-half}`, t[4], 0.26);
}

/** A line of fire along a blade, or the plain groove where it would run. */
function vein(b: Brush, line: string, m: Make, w: number): void {
  b.stroke(line, m.body[0], w);
  if (!m.glow) return;
  b.stroke(line, m.glow[2], w * 0.72);
  b.stroke(line, m.glow[4], w * 0.34);
}

const PAINT: Record<WeaponClass, { box: Part['box']; paint: Paint }> = {
  /** A cleaver as long as its owner: one bright edge, a spine of teeth, coals in its fuller. */
  hellfang: {
    box: [-10, -7, 28.5, 7.6],
    paint(b, m, rank) {
      b.form('!-7,-.75 -2,-.6 !2.4,-.8 !2.4,.8 -2,.6 !-7,.75', P.leather, { shade: 0.3 });
      wrap(b, -6, 0, 0.7, P.leather);
      b.form('!-6.6,-1 -7.6,-1.5 !-9,-.2 -7.8,1.4 !-6.6,1', m.fit, { shade: 0.4 });
      b.gem(-7.6, 0, 0.5, m.glow ?? P.crimson);
      // Teeth along the spine.
      const more = rank >= 3 ? 1.35 : 1;
      for (const [x, h] of [
        [6.6, 1.8],
        [10, 2.4],
        [13.6, 2.7],
        [17.2, 2.3],
        [20.4, 1.7],
      ])
        b.form(`!${x - 1.6},1.2 !${x + 1.6},1.2 !${x + 2.8},${1.7 + h * more}`, m.body, {
          shade: 0.5,
          lift: 0.3,
        });
      b.form('!3,-1.7 7,-2.7 14,-3.2 20,-3.7 !27,-2.7 24.4,.2 !20.4,1.8 12,2.1 !3,1.7', m.body, {
        shade: 1.1,
        glint: 0,
      });
      // The edge, ground bright.
      b.flat('!3.6,-1.85 7,-2.7 14,-3.2 20,-3.7 !27,-2.7 23,-2.7 20,-2.5 14,-2 7,-1.6', P.linen[3]);
      b.stroke('4.4,-2.1 14,-3 20,-3.5 26.4,-2.7', 0xffffff, 0.3, 0.95);
      if (m.glow) b.glow(13, -0.3, 8, m.glow[2], 0.4);
      vein(b, '5,.2 12,-.4 !21.6,-1', m, 0.9);
      if (!m.glow) b.stroke('5.4,.4 12,-.1 21,-.65', m.body[4], 0.24);
      // The guard: two horns that grew the wrong way.
      b.form(
        '!2,-.6 1.4,-2.4 !-.6,-4.4 2.6,-3.8 !3.9,-1.2 !3.9,1.1 4.4,3 !6.2,4.6 2.9,4 !2,1.6',
        m.fit,
        { shade: 0.5 },
      );
      b.engrave('2.4,-1.2 2.2,-2.6 1.2,-3.6', m.fit);
      b.engrave('2.9,1.2 3.2,2.8 4.4,3.9', m.fit);
      b.gem(2.9, 0, 0.55, m.glow ?? P.ember, m.fit);
    },
  },
  /** A harvest blade on a crooked branch, held on by the skull of a ram. */
  scythe: {
    box: [-18.4, -7.4, 32.4, 19.6],
    paint(b, m, rank) {
      b.form(
        '!-16,1.3 -8,-1 0,-.8 10,.1 !24,-2.4 !24.2,-.8 10,1.7 0,.8 -8,.6 !-15.4,2.7',
        P.leather,
        { shade: 0.5, lift: 0.4 },
      );
      wrap(b, -9.6, -7.2, 0.8, P.linen, 0.8);
      wrap(b, -1.6, 1.4, 0.9, P.linen, 0.8);
      b.form('!-15.2,.9 -17,.6 !-18,2.8 -16.2,3.2 !-14.6,2.8', m.fit, { shade: 0.4 });
      b.form(
        '!21.4,-3.8 25.8,-4.2 29.6,-1.6 31.2,3 30,8.4 26.4,13.8 !18.6,18.6 23,13 24.8,8 25,3.4 !22,.6',
        m.body,
        { shade: 1, glint: 0 },
      );
      b.flat(
        '!22,.6 25,3.4 24.8,8 23,13 !18.6,18.6 24.2,13.4 26.3,8.2 26.4,3 !24.4,-.4',
        P.linen[3],
      );
      b.stroke('22.8,.6 25.3,3.4 25.1,8 23.4,12.8 19.6,17.4', 0xffffff, 0.32, 0.95);
      if (m.glow) b.glow(28, 5, 7, m.glow[2], 0.45);
      vein(b, '27.4,0 28.9,3.4 28.2,8 25.4,12.2', m, 0.62);
      if (rank >= 3)
        for (const [x, y] of [
          [30.6, 1.4],
          [30.6, 6],
          [28.6, 10.4],
        ])
          b.form(`!${x - 0.8},${y - 1.2} !${x + 1.6},${y + 0.4} !${x - 1},${y + 1}`, m.fit, {
            shade: 0.3,
          });
      // The skull, and its horns around the haft.
      b.form('!22.6,-3.6 21,-5.6 18.8,-5.4 !17.6,-3 18.8,-7 22.4,-7 !24.6,-4', P.horn, {
        shade: 0.5,
        lift: 0.6,
      });
      b.form('!20.4,-3 22.4,-5 25.2,-4.6 26.2,-2.6 25,-.6 !23,1.4 21.4,.4 !20.6,-1.2', P.bone, {
        shade: 0.7,
      });
      b.flat('23.4,-3.4 24.6,-3.2 24.4,-2 23.4,-2.2', P.bone[0]);
      b.gem(24, -2.7, 0.34, m.glow ?? P.ember);
      b.stroke('21.6,-.8 22.6,-.4 23.6,-.2', P.bone[0], 0.2);
    },
  },
  /** The skull of something larger than a man, bolted to a post. */
  maul: {
    box: [-10.6, -14.4, 28.4, 15],
    paint(b, m, rank) {
      b.form('!-8,-.8 3,-.9 !14,-1.1 !14,1.1 3,.9 !-8,.8', P.leather, { shade: 0.4, lift: 0.5 });
      wrap(b, -7, -3.4, 0.8, P.linen, 0.9);
      wrap(b, -0.4, 1.8, 0.9, P.linen, 0.9);
      b.form('!-7.6,-1.4 -9.4,-1.2 !-10.2,0 -9.4,1.2 !-7.6,1.4', m.fit, { shade: 0.4 });
      // Horns sweep to both sides, ringed like those of a bull.
      const horns = [
        '!15,5.4 18.8,6 20.6,9 !17.8,14.4 17.4,10 !14,7.4',
        '!14.6,-5 18.6,-5.8 20.4,-8.8 !17.4,-14 17,-9.8 !13.8,-7.2',
      ];
      for (const h of horns) b.form(h, P.horn, { shade: 0.7, lift: 0.5 });
      for (const s of [1, -1])
        for (const [x, y] of [
          [16.4, 7.2],
          [18, 8.6],
          [18.4, 10.4],
        ])
          b.stroke(
            `${x},${y * s} ${x + 1},${(y - 0.6) * s} ${x + 1.9},${(y - 0.8) * s}`,
            P.horn[1],
            0.2,
          );
      b.form(
        '!12.8,-4.4 15,-6.8 19,-7.2 23.6,-6 25.6,-3 !27.6,-1.6 27.4,2 !25.8,3.4 23.6,6.2 19,7.2 15,6.8 !12.8,4.4',
        P.bone,
        { shade: 1.7, glint: 0.5 },
      );
      for (const s of [-1, 1]) {
        b.flat(
          `!18.4,${4.9 * s} 21,${5.2 * s} !23,${3.4 * s} 21.6,${1.7 * s} !19,${1.8 * s}`,
          P.bone[0],
        );
        b.gem(20.8, 3.2 * s, 0.6, m.glow ?? P.ember);
        b.stroke(`17.8,${5.8 * s} 20.8,${6.1 * s} 23.4,${4.2 * s}`, P.bone[1], 0.3);
      }
      b.flat('!23.6,-.7 24.6,0 !23.6,.7 22.8,0', P.bone[0]);
      for (const y of [-1.7, -0.6, 0.6, 1.7])
        b.stroke(`25.2,${y} 26.2,${y * 1.02} 27.3,${y}`, P.bone[1], 0.24);
      b.stroke('14.8,-3 16.4,-1.8 16.2,0 17.4,1.2', P.bone[1], 0.22);
      if (rank >= 2) b.stroke('15,3.2 16.8,2.6 17.8,3.4', m.glow![3], 0.3);
      // An iron band, driven on crooked.
      b.form('!11.8,-5 14,-5.6 !14.9,5.2 12.7,5.8', m.fit, { shade: 0.6 });
      for (const y of [-3.6, 3.6]) b.gem(13.4, y, 0.36, m.fit);
      b.gem(13.3, 0, 0.7, m.glow ?? P.crimson, m.fit);
    },
  },
  /** Three hooked blades strapped over the knuckles. */
  claws: {
    box: [-3.6, -5.4, 14.6, 6.6],
    paint(b, m, rank) {
      for (const [y, l] of [
        [2.2, 11],
        [-2.2, 11.4],
        [0, 13.2],
      ]) {
        const [mx, my] = [l * 0.55, y * 1.4 - 1.5];
        b.form(
          `!.6,${y - 0.9} ${mx},${my} !${l},${y * 1.6 + 1.4} ${mx},${my + 2} !.6,${y + 0.9}`,
          m.body,
          { shade: 0.5, glint: 0 },
        );
        b.stroke(`1.4,${y - 0.75} ${mx},${my + 0.14} ${l - 0.4},${y * 1.6 + 1}`, P.linen[4], 0.36);
        if (m.glow) b.stroke(`2,${y} ${mx},${my + 1.1} ${l - 2},${y * 1.6 + 0.6}`, m.glow[3], 0.3);
      }
      b.form('!-2.4,-2.6 0,-3.4 !3.4,-2.6 4,0 !3.4,2.6 0,3.2 !-2.4,2.4 -2.9,0', m.fit, {
        shade: 0.8,
      });
      for (const y of [-2, 0, 2])
        b.form(`!1.4,${y - 0.8} !4.4,${y - 0.2} !1.4,${y + 0.7}`, m.fit, { shade: 0.3 });
      b.engrave('-1.8,-1.8 -.4,-2.2 1,-2', m.fit);
      b.engrave('-1.8,1.7 -.4,2.1 1,1.9', m.fit);
      b.gem(-0.6, -0.1, rank >= 3 ? 0.9 : 0.65, m.glow ?? P.ember, m.fit);
    },
  },
  /** A knight's sword: a long leaf of white steel between two folded wings. */
  blade: {
    box: [-8.4, -6.4, 28.4, 6.4],
    paint(b, m, rank) {
      b.form('!-5.6,-.7 -2,-.9 !1.6,-.7 !1.6,.7 -2,.9 !-5.6,.7', P.azure, {
        shade: 0.35,
        lift: -0.8,
      });
      wrap(b, -5, 0.6, 0.7, m.fit);
      b.form('!-5.2,-1 -6.6,-1.5 !-8,0 -6.6,1.5 !-5.2,1', m.fit, { shade: 0.4 });
      b.gem(-6.5, 0, 0.5, m.glow ?? P.azure);
      b.form('!3,-1.5 9,-1.3 16,-1.6 22,-1.8 !27.6,0 22,1.8 16,1.6 9,1.3 !3,1.5', m.body, {
        shade: 0,
        glint: 0,
      });
      // One side of the ridge holds the light, the other the sky.
      b.flat('!3.1,0 27.2,0 22,1.68 16,1.48 9,1.18 !3.1,1.38', m.body[2]);
      b.flat('!3.1,.9 9,.75 16,.95 22,1 !26,.4 22,1.68 16,1.48 9,1.18 !3.1,1.38', m.body[1], 0.6);
      b.stroke('3.4,-1.2 9,-1.05 16,-1.32 22,-1.5 27,-.06', 0xffffff, 0.34, 0.95);
      b.stroke('4,0 14,0 26.6,0', m.body[0], 0.2, 0.8);
      if (m.glow) {
        b.glow(12, 0, 8, m.glow[2], 0.4);
        vein(b, '4.6,0 12,0 20.6,0', m, 0.6);
        if (rank >= 2)
          for (const x of [7, 10, 13, 16])
            b.stroke(`${x},-.8 ${x + 0.7},0 ${x},.8`, m.glow[3], 0.26);
      } else b.stroke('4.6,-.1 9,-.1 13,0', m.fit[3], 0.3);
      // Wings of the guard.
      for (const s of [1, -1]) {
        b.form(`!1.6,${0.8 * s} 2,${3 * s} !.6,${5.8 * s} 3.4,${4.6 * s} !4.6,${1.2 * s}`, m.fit, {
          shade: 0.5,
        });
        b.form(`!2.6,${0.8 * s} 3.6,${2.8 * s} !3.8,${5.2 * s} 5.4,${3.4 * s} !5,${1 * s}`, m.fit, {
          shade: 0.45,
        });
        b.engrave(`2.4,${1.4 * s} 2.5,${3 * s} 1.8,${4.6 * s}`, m.fit);
      }
      b.form('!1.4,-1.5 3.4,-1.8 !5.4,0 3.4,1.8 !1.4,1.5', m.fit, { shade: 0.4 });
      b.gem(3, 0, 0.62, m.glow ?? P.azure, m.fit);
    },
  },
  /** A long spear with a rag of an old banner below its head. */
  lance: {
    box: [-20.4, -6.6, 40.4, 8.4],
    paint(b, m, rank) {
      b.form('!-17,-.6 0,-.7 !26,-.7 !26,.7 0,.7 !-17,.6', P.leather, { shade: 0.4, lift: 0.9 });
      wrap(b, -9.6, -7.2, 0.7, P.azure, 0.8);
      wrap(b, -1, 1.6, 0.8, P.azure, 0.8);
      b.form('!-20,0 -17.4,-1.2 !-16,0 -17.4,1.2', m.fit, { shade: 0.3 });
      b.form('!18.6,.4 22.4,.4 22.2,3.4 !21.6,7.8 !20.4,5.2 !18.8,7 !19.2,3.2', P.azure, {
        shade: 0.6,
      });
      b.stroke('19.4,1.6 20.8,1.9 22,1.5', P.gold[3], 0.28);
      for (const x of [18.4, 22])
        b.form(`!${x},-1.1 !${x + 1.1},-1.1 !${x + 1.1},1.1 !${x},1.1`, m.fit, { shade: 0.3 });
      for (const s of [1, -1]) {
        b.form(
          `!24.4,${0.6 * s} 24.2,${3 * s} !22.4,${6 * s} 26.2,${4.6 * s} !27.8,${1 * s}`,
          m.fit,
          { shade: 0.5 },
        );
        b.engrave(`25,${1.4 * s} 25,${3 * s} 24.2,${4.8 * s}`, m.fit);
      }
      b.form('!25.6,-1.2 28.4,-2.9 32,-2.4 !39.8,0 32,2.4 28.4,2.9 !25.6,1.2', m.body, {
        shade: 0,
        glint: 0,
      });
      b.flat('!26,0 39.4,0 32,2.26 28.4,2.7 !25.8,1.1', m.body[2]);
      b.stroke('26.4,-1.4 28.6,-2.6 32,-2.1 39.2,-.06', 0xffffff, 0.34, 0.95);
      if (m.glow) b.glow(31, 0, 6, m.glow[2], 0.45);
      vein(b, rank > 0 ? '28,0 32,0 37,0' : '28,0 31,0 34.6,0', m, 0.5);
      b.gem(25.4, 0, 0.75, m.glow ?? P.azure, m.fit);
    },
  },
  /** A pierced bowl on a chain, still burning. */
  censer: {
    box: [-7.6, -7, 30.4, 7],
    paint(b, m, rank) {
      b.form('!-5,-.8 0,-.9 !4,-.8 !4,.8 0,.9 !-5,.8', P.leather, { shade: 0.4, lift: 0.5 });
      wrap(b, -4.4, 2.6, 0.8, P.azure);
      b.form('!-4.6,-1.1 -5.8,-1.4 !-7.2,0 -5.8,1.4 !-4.6,1.1', m.fit, { shade: 0.4 });
      b.form('!3.4,-1.3 5.6,-1.1 !6,0 5.6,1.1 !3.4,1.3', m.fit, { shade: 0.3 });
      for (let x = 6.6; x < 15.4; x += 1.9) {
        b.stroke(`${x - 1},0 ${x},-.75 ${x + 1.1},0`, m.fit[0], 0.62, 1, 0.8);
        b.stroke(`${x - 1},0 ${x},.75 ${x + 1.1},0`, m.fit[0], 0.62, 1, 0.8);
        b.stroke(`${x - 1},0 ${x},-.75 ${x + 1.1},0`, m.fit[4], 0.32, 1, 0.8);
        b.stroke(`${x - 1},0 ${x},.75 ${x + 1.1},0`, m.fit[3], 0.32, 1, 0.8);
      }
      const hot = m.glow ?? P.grace;
      b.form('!15,-.9 17,-2 !18.6,-4.6 !18.6,4.6 17,2 !15,.9', m.fit, { shade: 0.6 });
      b.form('!18.2,-5 21,-6.2 24.6,-5 26.8,-2 26.8,2 24.6,5 21,6.2 !18.2,5', m.body, {
        shade: 1.6,
        glint: 0.45,
      });
      // Pointed windows in the bowl let the light out.
      for (const y of [-3.5, -1.2, 1.2, 3.5]) {
        const w = Math.abs(y) > 2 ? 0.55 : 0.75;
        const o = `!21.4,${y - w} 23.4,${y - w * 0.9} !25,${y * 0.86} 23.4,${y + w * 0.9} !21.4,${y + w}`;
        b.flat(o, hot[1]);
        b.at(22.8, y, 0, () => b.at(-22.8, -y, 0, () => b.flat(o, hot[3])), 0.76);
        b.stroke(`21.8,${y} 22.8,${y} 24,${y * 0.92}`, hot[5], 0.4);
      }
      b.trim('19.8,-5.8 20.2,0 19.8,5.8', m.fit, 0.42);
      if (rank >= 2) b.gem(19.9, 0, 0.62, hot, m.fit);
      b.form('!26.4,-1.2 28,-.8 !29.8,0 28,.8 !26.4,1.2', m.fit, { shade: 0.3 });
    },
  },
  /** A tall bow of horn and brass. Whoever holds it draws the string. */
  bow: {
    box: [-5.6, -16, 5, 16],
    paint(b, m, rank) {
      for (const s of [1, -1]) {
        b.form(
          `!-.4,${1.4 * s} 2.4,${1.4 * s} 4,${5 * s} 2.4,${9.4 * s} -1.6,${12.8 * s} !-4.2,${15.4 * s} -3.4,${12 * s} -.2,${8.8 * s} 1.2,${5 * s}`,
          m.body,
          { shade: 0.6 },
        );
        b.stroke(`2,${2.4 * s} 3,${5 * s} 1.4,${8.8 * s} -2,${12 * s}`, m.fit[3], 0.26);
        // A leaf of gold grows out of the grip.
        b.form(`!.2,${2 * s} 3.4,${2.4 * s} 4.4,${5 * s} !3.8,${7.6 * s} 2.2,${5.4 * s}`, m.fit, {
          shade: 0.4,
        });
        b.form(`!-2.6,${11.6 * s} -1.4,${12.6 * s} !-4.6,${15.8 * s} -4,${13.4 * s}`, m.fit, {
          shade: 0.3,
        });
        if (m.glow) b.gem(1.6, 8.4 * s, rank >= 3 ? 0.5 : 0.36, m.glow, m.fit);
      }
      b.form('!-.7,-2.2 1.9,-1.9 2.3,0 1.9,1.9 !-.7,2.2 -.4,0', P.azure, {
        shade: 0.5,
        lift: -0.8,
      });
      for (const y of [-1.4, -0.5, 0.4, 1.3])
        b.stroke(`-.6,${y} .8,${y + 0.24} 2.1,${y}`, m.fit[3], 0.22);
      b.gem(1, 0, 0.5, m.glow ?? P.azure, m.fit);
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
