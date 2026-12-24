import { Pix, dim, mix, shade, type Ramp } from './pixels';
import type { Pose } from './poses';
import type { Faction } from '../content/factions';
import type { WeaponClass } from '../content/weapons';

export type HeadKind =
  | 'demon'
  | 'angel'
  | 'imp'
  | 'zealot'
  | 'cultist'
  | 'archer'
  | 'ogre'
  | 'golem'
  | 'archfiend'
  | 'justicar';
export type ArmKind = WeaponClass | 'bow' | 'staff' | 'club' | 'none';

/** Everything that tells one two-legged character from another. */
export interface Look {
  head: HeadKind;
  skin: Ramp;
  cloth: Ramp;
  trim: Ramp;
  hair: Ramp;
  boots: Ramp;
  wing: Ramp;
  eye: number;
  line: number;
  wings: 'bat' | 'feather' | null;
  wingSize: number;
  tail: boolean;
  halo: boolean;
  skirt: 'tunic' | 'loin' | 'robe' | null;
  pads: boolean;
  /** Upper length, lower length, thickness. */
  leg: readonly [number, number, number];
  arm: readonly [number, number, number];
  /** Length, chest radius, hip radius. */
  torso: readonly [number, number, number];
  headR: number;
  /** Canvas size and where the feet go. */
  frame: readonly [number, number, number, number];
  weapon: ArmKind;
  weaponScale: number;
  faction: Faction;
  rarity: number;
}

const BONE: Ramp = [0x9a8468, 0xd9c8a0, 0xfff4d2];
const STEEL: Ramp = [0x5a5f7a, 0x9aa3c0, 0xe6ecff];
const GOLD: Ramp = [0xa8641c, 0xf0b63a, 0xfff0a0];
const IRON: Ramp = [0x2a2030, 0x4c3c52, 0x7e6a84];
const WOOD: Ramp = [0x3c2018, 0x6a3c26, 0x9a6238];
const GEMS = [0xb8b0c8, 0x4fb0ff, 0xc070ff, 0xffb020];

const RAD = Math.PI / 180;
type Pt = [number, number];
const down = (from: Pt, len: number, deg: number): Pt => [
  from[0] + Math.sin(deg * RAD) * len,
  from[1] + Math.cos(deg * RAD) * len,
];

export function drawRig(look: Look, pose: Pose, planted: boolean): Pix {
  const [w, h, ox, oy] = look.frame;
  const p = new Pix(w, h);
  const [lu, ll, lr] = look.leg;
  const [au, al, ar] = look.arm;
  const [tl, tr, thr] = look.torso;

  // Solve the legs first: planted poses rest on the lower foot.
  let hip: Pt = [ox, oy - (lu + ll) + pose.dy + pose.crouch];
  const leg = (h0: Pt, up: number, knee: number): [Pt, Pt] => {
    const k = down(h0, lu, up);
    return [k, down(k, ll, up - knee)];
  };
  if (planted) {
    const low = Math.max(leg(hip, pose.lf, pose.kf)[1][1], leg(hip, pose.lb, pose.kb)[1][1]);
    hip = [hip[0], hip[1] + (oy - low) + pose.dy - lr * 0.4];
  }
  const [kneeF, footF] = leg(hip, pose.lf, pose.kf);
  const [kneeB, footB] = leg(hip, pose.lb, pose.kb);
  const chest: Pt = [
    hip[0] + Math.sin(pose.lean * RAD) * tl,
    hip[1] - Math.cos(pose.lean * RAD) * tl,
  ];
  const nod = (pose.lean * 0.6 + pose.head) * RAD;
  const neck = look.headR + tr * 0.55;
  const head: Pt = [chest[0] + Math.sin(nod) * neck + 0.5, chest[1] - Math.cos(nod) * neck];
  const shoulder: Pt = [chest[0], chest[1] + 0.8];
  const elbowF = down(shoulder, au, pose.af);
  const handF = down(elbowF, al, pose.af + pose.ef);
  const elbowB = down([shoulder[0] - 0.5, shoulder[1]], au, pose.ab);
  const handB = down(elbowB, al, pose.ab + pose.eb);

  const back: Pt = [chest[0] - tr * 0.7, chest[1] + 1.5];
  if (look.wings) wing(p, look, [back[0] - 1, back[1] - 1], pose.wing, true);
  if (look.tail) tail(p, look, hip, pose);
  if (look.wings) wing(p, look, back, pose.wing, false);

  const far = 0.66;
  if (look.weapon === 'claws') weapon(p, look, handB, pose.wp - 14, 0.9, true);
  limb2(
    p,
    [shoulder[0] - 0.5, shoulder[1]],
    elbowB,
    handB,
    ar,
    dim(look.pads ? look.cloth : look.skin, far),
    dim(look.skin, far),
  );
  legs(p, hip, kneeB, footB, lr, dim(look.cloth, far), dim(look.boots, far));
  if (look.skirt === 'robe') robe(p, look, hip, footF, footB, thr, oy);
  else legs(p, hip, kneeF, footF, lr, look.cloth, look.boots);

  // Torso, belt and skirt.
  p.limb(chest[0], chest[1], hip[0], hip[1], tr, thr, look.cloth);
  if (look.skirt === 'tunic' || look.skirt === 'loin') skirt(p, look, hip, thr, pose);
  const bx = Math.round(hip[0]);
  const by = Math.round(hip[1] - 0.5);
  for (let i = -Math.round(thr); i <= Math.round(thr); i++)
    p.set(bx + i, by, look.trim[i > 0 ? 2 : 1]);
  if (tr > 3) {
    // Chest detail: a strap or an emblem.
    const mx = lerpPt(chest, hip, 0.35);
    p.set(mx[0] + 1, mx[1], look.trim[2]);
    p.set(mx[0] + 2, mx[1], look.trim[1]);
    p.set(mx[0] + 1, mx[1] + 1, look.trim[1]);
    p.set(mx[0] + 1, mx[1] - 1, look.trim[1]);
  }

  drawHead(p, look, Math.round(head[0]), Math.round(head[1]));

  if (look.weapon !== 'none') weapon(p, look, handF, pose.wp, look.weaponScale, false);
  limb2(p, shoulder, elbowF, handF, ar, look.pads ? look.cloth : look.skin, look.skin);
  if (look.pads) {
    p.ellipse(shoulder[0] - 0.3, shoulder[1] - 0.3, ar + 1.4, ar + 1, look.trim);
  }
  p.outline(look.line);
  if (look.halo) {
    const hx = Math.round(head[0]) - 1;
    const hy = Math.round(head[1] - look.headR - 4.5);
    p.ring(hx, hy, look.headR * 0.95, 1.6, 0xffc83c, 0xfff6c0);
  }
  return p;
}

const lerpPt = (a: Pt, b: Pt, t: number): Pt => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];

function limb2(p: Pix, a: Pt, b: Pt, c: Pt, r: number, upper: Ramp, lower: Ramp): void {
  p.limb(a[0], a[1], b[0], b[1], r, r * 0.95, upper);
  p.limb(b[0], b[1], c[0], c[1], r * 0.95, r * 1.05, lower);
}

function legs(p: Pix, hip: Pt, knee: Pt, foot: Pt, r: number, cloth: Ramp, boots: Ramp): void {
  p.limb(hip[0], hip[1], knee[0], knee[1], r * 1.15, r, cloth);
  p.limb(knee[0], knee[1], foot[0], foot[1], r, r * 0.9, boots);
  p.limb(foot[0], foot[1], foot[0] + r * 1.3, foot[1] + 0.2, r * 0.8, r * 0.65, boots);
}

function skirt(p: Pix, look: Look, hip: Pt, r: number, pose: Pose): void {
  const sway = -pose.lean * 0.06 - (pose.lf + pose.lb) * 0.01;
  const len = look.skirt === 'tunic' ? 5.5 : 4.5;
  const flare = look.skirt === 'tunic' ? 2 : 1;
  const [x, y] = hip;
  const main = look.skirt === 'tunic' ? look.cloth : look.trim;
  p.poly(
    [
      [x - r, y],
      [x + r, y],
      [x + r + flare + sway, y + len],
      [x - r - flare + sway * 2, y + len],
    ],
    main,
  );
  if (look.skirt === 'tunic')
    for (let i = -r - flare; i <= r + flare; i++) p.set(x + i + sway * 1.5, y + len, look.trim[1]);
  else {
    // Ragged hem.
    for (let i = -Math.round(r); i <= r; i += 2) p.set(x + i + sway * 2, y + len + 1, main[0]);
  }
}

function robe(p: Pix, look: Look, hip: Pt, a: Pt, b: Pt, r: number, floor: number): void {
  const x0 = Math.min(a[0], b[0]) - 2.4;
  const x1 = Math.max(a[0], b[0]) + 2.8;
  p.poly(
    [
      [hip[0] - r, hip[1] - 1],
      [hip[0] + r, hip[1] - 1],
      [x1, floor],
      [x0, floor],
    ],
    look.cloth,
  );
  for (let x = Math.round(x0); x <= x1; x++) p.set(x, floor, look.trim[1]);
  p.line(hip[0] + 1, hip[1] + 1, (x0 + x1) / 2 + 1, floor - 1, look.cloth[0]);
}

function wing(p: Pix, look: Look, at: Pt, open: number, far: boolean): void {
  const r = far ? dim(look.wing, 0.7) : look.wing;
  const s = look.wingSize;
  const [x, y] = at;
  // Closed wings hang down the back. Open ones sweep up and out.
  const a = (200 + open * 62 + (far ? 10 : 0)) * RAD;
  const tip: Pt = [x + Math.cos(a) * -1 * s * -1, y];
  tip[0] = x - Math.sin((25 + open * 75) * RAD) * s;
  tip[1] = y - Math.cos((160 - open * 118) * RAD) * s * 0.95 - (far ? 2 : 0);
  if (look.wings === 'bat') {
    const mid: Pt = [x - s * (0.22 + open * 0.1), y - s * (0.22 + open * 0.42)];
    const low: Pt = [x - s * (0.32 + open * 0.42), y + s * (0.62 - open * 0.28)];
    const low2: Pt = [x - s * 0.1, y + s * (0.62 - open * 0.14)];
    const dip = lerpPt(tip, low, 0.5);
    p.poly(
      [
        [x, y],
        mid,
        tip,
        [dip[0] + s * 0.12, dip[1] - s * 0.06],
        low,
        [x - s * 0.16, y + s * 0.4],
        low2,
      ],
      [r[0], mix(r[0], r[1], 0.6), r[1]],
    );
    p.limb(x, y, mid[0], mid[1], 1, 0.8, r);
    p.limb(mid[0], mid[1], tip[0], tip[1], 0.9, 0.5, r);
    p.line(mid[0], mid[1], low[0], low[1], r[2]);
    p.line(mid[0], mid[1], low2[0], low2[1], r[1]);
    p.set(mid[0], mid[1] - 1, BONE[2]);
  } else {
    const n = 6;
    const elbow: Pt = [x - s * (0.2 + open * 0.08), y - s * (0.16 + open * 0.36)];
    for (let i = n - 1; i >= 0; i--) {
      const k = i / (n - 1);
      const root = lerpPt(
        lerpPt([x, y], elbow, Math.min(1, k * 2)),
        tip,
        Math.max(0, k * 2 - 1) * 0.55,
      );
      const hang = (12 + open * 34) * (0.3 + k);
      const len = s * (0.5 + 0.3 * k);
      const end: Pt = [
        root[0] - Math.sin(hang * RAD) * len,
        root[1] + Math.cos(hang * RAD) * len * (1 - open * 0.2),
      ];
      const c: Ramp = i % 2 ? r : [r[0], mix(r[0], r[1], 0.55), r[1]];
      p.limb(root[0], root[1], end[0], end[1], 1.5, 0.8, c);
    }
    p.limb(x, y, elbow[0], elbow[1], 1.7, 1.7, [r[1], r[2], r[2]]);
    const out = lerpPt(elbow, tip, 0.6);
    p.limb(elbow[0], elbow[1], out[0], out[1], 1.7, 1.1, [r[1], r[2], r[2]]);
  }
}

function tail(p: Pix, look: Look, hip: Pt, pose: Pose): void {
  const s = look.headR / 5;
  const wave = Math.sin((pose.lf + pose.wing * 200) * RAD) * 2;
  const a: Pt = [hip[0] - 6 * s, hip[1] + (4 + wave * 0.3) * s];
  const b: Pt = [hip[0] - 11 * s, hip[1] + (1 - wave) * s];
  const c: Pt = [hip[0] - 13 * s, hip[1] - (4 + wave) * s];
  const r = dim(look.skin, 0.85);
  p.limb(hip[0] - 1, hip[1], a[0], a[1], 1.2 * s, 0.9 * s, r);
  p.limb(a[0], a[1], b[0], b[1], 0.9 * s, 0.7 * s, r);
  p.limb(b[0], b[1], c[0], c[1], 0.7 * s, 0.6 * s, r);
  p.poly(
    [
      [c[0] - 2 * s, c[1]],
      [c[0] + 2 * s, c[1]],
      [c[0] - 0.4, c[1] - 4 * s],
    ],
    look.trim[1],
  );
}

function drawHead(p: Pix, look: Look, x: number, y: number): void {
  const { skin, hair, trim, eye } = look;
  const r = look.headR;
  const horn = (
    dx: number,
    dy: number,
    bx: number,
    by: number,
    cx: number,
    cy: number,
    t: number,
    c: Ramp = BONE,
  ): void => {
    p.limb(x + dx, y + dy, x + bx, y + by, t, t * 0.75, c);
    p.limb(x + bx, y + by, x + cx, y + cy, t * 0.75, 0.4, c);
  };
  switch (look.head) {
    case 'demon':
      horn(-2, -3, -5, -7, -3, -11, 1.5, dim(BONE, 0.75));
      p.poly(
        [
          [x - 3, y - 5],
          [x - 9, y - 3],
          [x - 5, y - 1],
          [x - 9, y + 3],
          [x - 4, y + 3],
          [x, y],
        ],
        hair,
      );
      p.ellipse(x, y, r, r * 0.95, skin);
      p.ellipse(x + 1.5, y + 2.6, 3.4, 2.4, skin);
      p.poly(
        [
          [x - 5, y - 1],
          [x - 4, y - 5],
          [x, y - 6],
          [x + 5, y - 4],
          [x + 2, y - 3],
          [x, y - 2],
          [x - 2, y + 1],
        ],
        hair,
      );
      p.poly(
        [
          [x - 2, y],
          [x - 7, y - 2],
          [x - 3, y + 2],
        ],
        skin,
      );
      horn(2, -4, 4, -8, 8, -10, 1.6);
      p.set(x + 2, y, eye);
      p.set(x + 3, y, eye);
      p.set(x + 3, y + 1, mix(eye, 0xff5010, 0.5));
      p.line(x + 1, y - 1, x + 4, y - 2, look.line);
      p.set(x + 4, y + 3, 0xfff4d2);
      p.line(x + 1, y + 3, x + 3, y + 3, skin[0]);
      break;
    case 'angel':
      p.ellipse(x - 2.4, y + 1, 4.4, 5.4, dim(hair, 0.85));
      p.ellipse(x + 0.4, y + 0.6, r - 0.5, r - 0.3, skin);
      p.ellipse(x - 1.2, y - 3, r, 2.9, hair);
      p.poly(
        [
          [x - 5, y - 3],
          [x + 4, y - 4],
          [x + 5, y - 1],
          [x + 3, y - 2],
          [x + 1, y - 1],
          [x - 1, y - 2],
          [x - 3, y + 4],
          [x - 6, y + 6],
        ],
        hair,
      );
      p.line(x - 5, y + 5, x - 7, y + 8, hair[1]);
      p.set(x + 2, y, 0xffffff);
      p.set(x + 3, y, eye);
      p.set(x + 3, y + 1, eye);
      p.set(x + 2, y + 1, shade(eye, 0.7));
      p.line(x + 2, y + 3, x + 3, y + 3, skin[0]);
      p.line(x - 4, y - 3, x + 4, y - 3, trim[1]);
      p.set(x + 4, y - 3, trim[2]);
      break;
    case 'imp':
      p.poly(
        [
          [x - 2, y - 1],
          [x - 10, y - 5],
          [x - 4, y + 3],
        ],
        dim(skin, 0.8),
      );
      p.ellipse(x, y, r, r * 0.88, skin);
      p.ellipse(x + 2, y + 2, 3.2, 2.2, skin);
      horn(-1, -4, -2, -6, -1, -8, 1, BONE);
      horn(2, -4, 4, -6, 5, -8, 1, BONE);
      p.rect(x + 1, y - 1, 3, 2, eye);
      p.set(x + 3, y, 0x200808);
      p.line(x, y + 3, x + 5, y + 3, look.line);
      p.set(x + 1, y + 3, 0xffffff);
      p.set(x + 4, y + 3, 0xffffff);
      break;
    case 'zealot':
      p.ellipse(x, y, r, r, trim);
      p.poly(
        [
          [x - 1, y - r - 4],
          [x - 7, y - r + 1],
          [x - 5, y + 1],
          [x - 1, y - r + 1],
        ],
        hair,
      );
      p.rect(x + 1, y - 1, 5, 1, look.line);
      p.rect(x + 3, y - 1, 1, 5, look.line);
      p.set(x + 2, y - 1, eye);
      p.set(x + 4, y - 1, eye);
      break;
    case 'cultist':
      p.poly(
        [
          [x - 6, y + 5],
          [x - 6, y - 2],
          [x - 5, y - 6],
          [x - 8, y - 9],
          [x + 1, y - 7],
          [x + 5, y - 3],
          [x + 5, y + 4],
        ],
        look.cloth,
      );
      p.ellipse(x + 2, y + 0.5, 3.2, 3.6, 0x140810);
      p.set(x + 2, y, eye);
      p.set(x + 4, y, eye);
      p.line(x - 5, y + 5, x + 5, y + 4, trim[1]);
      break;
    case 'archer':
      p.ellipse(x - 1, y, r, r, hair);
      p.ellipse(x + 1, y + 0.8, r - 1.2, r - 1, skin);
      p.poly(
        [
          [x - 5, y - 2],
          [x + 4, y - 4],
          [x + 3, y - 1],
          [x - 1, y - 1],
          [x - 4, y + 5],
        ],
        hair,
      );
      p.set(x + 2, y + 1, eye);
      p.set(x + 4, y + 1, eye);
      p.line(x - 4, y - 2, x + 4, y - 3, trim[2]);
      break;
    case 'ogre':
      horn(-3, -4, -7, -7, -6, -12, 2);
      p.ellipse(x, y, r, r * 0.9, skin);
      p.ellipse(x + 2, y + 3, r * 0.8, r * 0.55, skin);
      horn(3, -4, 7, -6, 9, -11, 2);
      p.rect(x + 1, y - 2, 2, 2, eye);
      p.rect(x + 5, y - 2, 2, 2, eye);
      p.line(x, y - 3, x + 7, y - 3, skin[0]);
      p.line(x - 1, y + 4, x + 7, y + 4, look.line);
      p.limb(x + 1, y + 4, x + 1, y + 1, 0.8, 0.4, BONE);
      p.limb(x + 6, y + 4, x + 6, y + 1, 0.8, 0.4, BONE);
      break;
    case 'golem':
      p.poly(
        [
          [x - 6, y + 5],
          [x - 6, y - 5],
          [x + 6, y - 5],
          [x + 6, y + 5],
        ],
        skin,
      );
      p.rect(x - 7, y - 7, 14, 2, trim[1]);
      p.rect(x - 7, y - 7, 14, 1, trim[2]);
      p.rect(x + 1, y - 1, 5, 2, eye);
      p.rect(x + 2, y - 1, 1, 1, 0xffffff);
      p.line(x - 5, y + 2, x - 1, y + 4, skin[0]);
      p.line(x + 1, y + 3, x + 5, y + 3, skin[0]);
      break;
    case 'archfiend':
      horn(-4, -6, -13, -10, -12, -20, 2.8, dim(BONE, 0.7));
      p.ellipse(x, y, r, r * 0.92, skin);
      p.ellipse(x + 3, y + 5, r * 0.72, r * 0.5, skin);
      p.poly(
        [
          [x - 8, y - 3],
          [x - 6, y - 9],
          [x + 1, y - 10],
          [x + 7, y - 6],
          [x + 2, y - 5],
          [x - 3, y - 2],
        ],
        hair,
      );
      horn(5, -6, 12, -10, 15, -19, 2.8);
      p.poly(
        [
          [x + 1, y - 2],
          [x + 5, y],
          [x + 1, y],
        ],
        eye,
      );
      p.poly(
        [
          [x + 6, y],
          [x + 10, y - 2],
          [x + 9, y],
        ],
        eye,
      );
      p.line(x - 1, y + 5, x + 9, y + 5, look.line);
      for (const i of [0, 3, 6, 9])
        p.limb(x + i, y + 5, x + i, y + (i % 2 ? 7 : 3), 0.8, 0.4, BONE);
      p.poly(
        [
          [x, y + 9],
          [x + 7, y + 9],
          [x + 4, y + 16],
        ],
        hair,
      );
      break;
    case 'justicar':
      p.poly(
        [
          [x - 5, y - 4],
          [x - 15, y - 14],
          [x - 13, y - 4],
          [x - 5, y + 2],
        ],
        look.wing,
      );
      p.ellipse(x, y, r, r, trim);
      p.poly(
        [
          [x - 6, y - 5],
          [x + 7, y - 5],
          [x + 9, y + 1],
          [x + 4, y + 9],
          [x - 2, y + 8],
          [x - 7, y + 2],
        ],
        [trim[0], trim[1], trim[2]],
      );
      p.rect(x + 1, y - 1, 8, 2, look.line);
      p.rect(x + 5, y - 1, 1, 9, look.line);
      p.set(x + 3, y - 1, eye);
      p.set(x + 4, y - 1, eye);
      p.set(x + 7, y - 1, eye);
      p.poly(
        [
          [x + 2, y - 7],
          [x + 5, y - 17],
          [x + 7, y - 6],
        ],
        look.wing,
      );
      break;
  }
}

/** Draws the held weapon along its direction. */
function weapon(p: Pix, look: Look, hand: Pt, deg: number, scale: number, far: boolean): void {
  const c = Math.cos(deg * RAD) * scale;
  const s = -Math.sin(deg * RAD) * scale;
  // `d` runs along the weapon and `n` across it.
  const at = (d: number, n = 0): Pt => [hand[0] + c * d - s * n, hand[1] + s * d + c * n];
  const limb = (
    d0: number,
    n0: number,
    d1: number,
    n1: number,
    r0: number,
    r1: number,
    m: Ramp | number,
  ): void => {
    const [x0, y0] = at(d0, n0);
    const [x1, y1] = at(d1, n1);
    p.limb(x0, y0, x1, y1, r0 * scale, r1 * scale, m);
  };
  const line = (d0: number, n0: number, d1: number, n1: number, m: number): void =>
    p.line(...at(d0, n0), ...at(d1, n1), m);
  const dot = (d: number, n: number, m: number): void => p.set(...at(d, n), m);
  const hell = look.faction === 'hell';
  const gem = GEMS[look.rarity];
  const metal: Ramp = hell
    ? look.rarity >= 2
      ? [0x5a1020, 0xc03020, 0xff9040]
      : [0x3a2430, 0x7a4450, 0xe08870]
    : look.rarity >= 2
      ? [0xb88a30, 0xfff0b0, 0xffffff]
      : [0x7a88b0, 0xc8d4f0, 0xffffff];
  const edge = hell ? 0xffb050 : 0xffffff;
  const k = far ? 0.75 : 1;
  const m = k === 1 ? metal : dim(metal, k);

  switch (look.weapon) {
    case 'blade':
      limb(-4, 0, 1, 0, 1, 1, hell ? IRON : GOLD);
      limb(2.5, -3.4, 2.5, 3.4, 1.1, 1.1, hell ? BONE : GOLD);
      if (hell) {
        limb(4, 0, 15, 0.6, 2.1, 2.2, m);
        limb(15, 0.6, 25, -1.6, 2.2, 0.6, m);
        line(5, -1.4, 23, -2.4, edge);
        limb(12, 2, 14, 4, 0.8, 0.3, m);
        limb(18, 1.4, 20, 3.4, 0.7, 0.3, m);
      } else {
        limb(4, 0, 22, 0, 2, 1.7, m);
        limb(22, 0, 26.5, 0, 1.6, 0.3, m);
        line(5, 0, 23, 0, 0xffe9a0);
        line(5, -1.4, 24, -1, edge);
      }
      dot(2.5, 0, gem);
      break;
    case 'spear':
      limb(-15, 0, 24, 0, 1, 1, hell ? IRON : GOLD);
      if (hell) {
        limb(24, -4.5, 24, 4.5, 1, 1, m);
        limb(24, 0, 35, 0, 1.3, 0.4, m);
        limb(24, -4.5, 32, -4, 1, 0.4, m);
        limb(24, 4.5, 32, 4, 1, 0.4, m);
      } else {
        limb(23, -3, 23, 3, 1, 1, GOLD);
        limb(25, 0, 30, 0, 2.6, 2, m);
        limb(30, 0, 37, 0, 2, 0.3, m);
        line(25, 0, 35, 0, edge);
      }
      dot(21, 0, gem);
      break;
    case 'hammer':
      limb(-6, 0, 17, 0, 1.1, 1.1, hell ? IRON : WOOD);
      if (hell) {
        limb(20, -4.5, 20, 4.5, 4.4, 4.4, BONE);
        limb(20, -8, 20, -12, 1.6, 0.4, BONE);
        limb(20, 8, 20, 12, 1.6, 0.4, BONE);
        limb(21, 2.5, 21, 3, 1.3, 1.3, 0x200810);
        limb(21, -2.5, 21, -3, 1.3, 1.3, 0x200810);
        dot(21, 3, gem === GEMS[0] ? 0xff5020 : gem);
        dot(21, -3, gem === GEMS[0] ? 0xff5020 : gem);
      } else {
        limb(20, -7, 20, 7, 4.6, 4.6, m);
        limb(20, -8, 20, -6, 5, 5, GOLD);
        limb(20, 6, 20, 8, 5, 5, GOLD);
        limb(20, -0.5, 20, 0.5, 1.6, 1.6, gem);
      }
      break;
    case 'claws':
      limb(-2, 0, 2, 0, 2, 2.2, hell ? IRON : GOLD);
      for (const n of [-2.6, 0, 2.6]) limb(2, n, hell ? 12 : 11, n * 1.5, 0.9, 0.3, m);
      line(3, -2.6, 11, -4, edge);
      dot(0, 0, gem);
      break;
    case 'bow': {
      const pts: Pt[] = [];
      for (let i = -4; i <= 4; i++) pts.push(at(6 - (i * i) / 3.2, i * 2.4));
      for (let i = 0; i < pts.length - 1; i++) p.limb(...pts[i], ...pts[i + 1], 0.9, 0.9, GOLD);
      p.line(...pts[0], ...at(-3, 0), 0xffffff);
      p.line(...pts[pts.length - 1], ...at(-3, 0), 0xffffff);
      line(-3, 0, 10, 0, 0xfff6c0);
      break;
    }
    case 'staff':
      limb(-12, 0, 12, 0, 0.9, 1, WOOD);
      limb(12, -2.4, 16, -3, 0.8, 0.4, BONE);
      limb(12, 2.4, 16, 3, 0.8, 0.4, BONE);
      limb(14, 0, 14.2, 0, 2, 2, [0xd03010, 0xff8020, 0xffe070]);
      break;
    case 'club':
      if (hell) {
        limb(-4, 0, 10, 0, 1.6, 2.4, WOOD);
        limb(10, 0, 24, 0, 3, 4.6, WOOD);
        for (const [d, n] of [
          [14, -4],
          [20, -5],
          [16, 4],
          [23, 4],
          [26, 0],
        ] as const)
          limb(d - 1, n * 0.7, d, n * 1.4, 1.1, 0.4, STEEL);
      } else limb(0, 0, 4, 0, 5, 5.6, look.skin);
      break;
    case 'none':
      break;
  }
}

/** A weapon on its own, held diagonally, for cards and the HUD. */
export function weaponIcon(cls: WeaponClass, faction: Faction, rarity: number): Pix {
  const p = new Pix(28, 28);
  const scale = { blade: 0.88, spear: 0.6, hammer: 0.78, claws: 1.3 }[cls];
  const grip: Pt = cls === 'spear' ? [9.5, 18.5] : cls === 'claws' ? [7, 20] : [6, 22];
  const bare = { weapon: cls, faction, rarity } as Look;
  weapon(p, bare, grip, 45, scale, false);
  p.outline(faction === 'hell' ? 0x16060e : 0x2a2448);
  return p;
}
