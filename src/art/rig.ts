import { DENSITY, Pix, dim, five, mix, type Grain, type Ramp } from './pixels';
import { drawHead } from './heads';
import type { Pose } from './poses';
import type { Faction } from '../content/factions';
import type { WeaponClass } from '../content/weapons';

export type HeadKind =
  | 'horned'
  | 'winged'
  | 'demon'
  | 'angel'
  | 'imp'
  | 'zealot'
  | 'cultist'
  | 'veiled'
  | 'archer'
  | 'ogre'
  | 'golem'
  | 'archfiend'
  | 'justicar';
export type ArmKind =
  'blade' | 'spear' | 'hammer' | 'claws' | 'scythe' | 'censer' | 'bow' | 'staff' | 'club' | 'none';

/** How each weapon is drawn. Foes carry plainer arms of the same kinds. */
export const ARM_OF: Record<WeaponClass, ArmKind> = {
  hellfang: 'blade',
  scythe: 'scythe',
  maul: 'hammer',
  claws: 'claws',
  blade: 'blade',
  lance: 'spear',
  censer: 'censer',
  bow: 'bow',
};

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
  /** What covers the chest, for those who stand out. */
  chest?: 'bare' | 'plate';
  /** A strip of cloth that trails from the belt. */
  sash?: Ramp;
  /** Folded wings hang as a ragged cloak. */
  cape?: boolean;
  /** Upper length, lower length, thickness. */
  leg: readonly [number, number, number];
  arm: readonly [number, number, number];
  /** Length, chest radius, hip radius. */
  torso: readonly [number, number, number];
  headR: number;
  /** What the skin and the clothes are made of, if not skin and cloth. */
  hide?: Grain;
  weave?: Grain;
  /** Canvas size and where the feet go. */
  frame: readonly [number, number, number, number];
  weapon: ArmKind;
  weaponScale: number;
  faction: Faction;
  rarity: number;
}

export const BONE: Ramp = [0x7a6a58, 0xbcac8c, 0xeee2c4];
const STEEL: Ramp = [0x5a5f7a, 0x9aa3c0, 0xe6ecff];
const GOLD: Ramp = [0x7a5220, 0xc89a44, 0xf8e09c];
const IRON: Ramp = [0x2a2030, 0x4c3c52, 0x7e6a84];
const WOOD: Ramp = [0x3c2018, 0x6a3c26, 0x9a6238];
const GEMS = [0xb8b0c8, 0x4fb0ff, 0xc070ff, 0xffb020, 0xff3a28];

const RAD = Math.PI / 180;
type Pt = [number, number];
const down = (from: Pt, len: number, deg: number): Pt => [
  from[0] + Math.sin(deg * RAD) * len,
  from[1] + Math.cos(deg * RAD) * len,
];

export function drawRig(look: Look, pose: Pose, planted: boolean): Pix {
  const [w, h, ox, oy] = look.frame;
  let p = new Pix(w, h, DENSITY);
  const whole = p;
  /** Starts a new layer, whose edge will cast a shadow on the ones before. */
  const layer = (): void => {
    if (p !== whole) whole.stack(p);
    p = new Pix(w, h, DENSITY);
  };
  const armoured = look.chest === 'plate';
  const hide: Grain = look.hide ?? (armoured ? 'plate' : 'skin');
  const weave: Grain = look.weave ?? (armoured ? 'mail' : 'cloth');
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
  const cloaked = look.cape && pose.wing < 0.3;
  if (look.wings && !cloaked) wing(p, look, [back[0] - 1, back[1] - 1], pose.wing, true);
  if (look.tail) tail(p, look, hip, pose);
  if (look.sash) sash(p, look.sash, hip, thr, pose);
  if (cloaked) cloak(p, look.wing, back, oy, pose);
  else if (look.wings) wing(p, look, back, pose.wing, false);

  const far = 0.66;
  layer();
  if (look.weapon === 'claws') weapon(p, look, handB, pose.wp - 14, 0.9, true);
  limb2(
    p,
    [shoulder[0] - 0.5, shoulder[1]],
    elbowB,
    handB,
    ar,
    dim(look.pads ? look.cloth : look.skin, far),
    dim(look.skin, far),
    look.pads ? weave : hide,
    hide,
  );
  legs(p, hip, kneeB, footB, lr, dim(look.cloth, far), dim(look.boots, far), weave, hide);
  layer();
  if (look.skirt === 'robe') robe(p, look, hip, footF, footB, thr, oy);
  else {
    legs(p, hip, kneeF, footF, lr, look.cloth, look.boots, weave, hide);
    if (look.chest) {
      p.grain = 'steel';
      p.ellipse(kneeF[0] + 0.6, kneeF[1], lr * 0.8, lr * 0.95, look.trim);
      p.line(kneeF[0] + 0.2, kneeF[1] - lr, kneeF[0] + 1.4, kneeF[1] + lr, look.trim[0]);
      const cuff = lerpPt(kneeF, footF, 0.45);
      p.line(cuff[0] - lr, cuff[1], cuff[0] + lr, cuff[1], look.trim[1]);
      p.line(cuff[0] - lr, cuff[1] + 0.5, cuff[0] + lr, cuff[1] + 0.5, look.trim[0]);
    }
  }

  // Torso, belt and skirt.
  layer();
  p.grain = look.chest === 'bare' ? hide : armoured ? 'steel' : weave;
  p.limb(
    chest[0],
    chest[1],
    hip[0],
    hip[1],
    tr,
    thr,
    look.chest === 'bare' ? look.skin : look.cloth,
  );
  if (look.chest) armour(p, look, chest, hip, tr);
  if (look.skirt === 'tunic' || look.skirt === 'loin') skirt(p, look, hip, thr, pose);
  // A belt with a buckle.
  const [bx, by] = [hip[0], hip[1] - 0.4];
  const belt = Math.max(0.35, tr * 0.13);
  p.grain = 'smooth';
  p.limb(bx - thr, by - 0.2, bx + thr, by + 0.2, belt, belt, dim(look.trim, 0.72));
  for (let i = -thr; i <= thr; i += 1.5) p.dot(bx + i, by, look.trim[2]);
  p.ellipse(bx + thr * 0.35, by, belt * 1.5, belt * 1.7, look.trim);
  p.dot(bx + thr * 0.35, by, armoured ? 0x90d4ff : look.trim[0]);

  layer();
  // Heads move by single pixels, or they would shiver.
  const snap = (v: number): number => Math.round(v * DENSITY) / DENSITY;
  drawHead(p, look, snap(head[0]), snap(head[1]));
  layer();
  if (look.weapon !== 'none') weapon(p, look, handF, pose.wp, look.weaponScale, false);
  limb2(
    p,
    shoulder,
    elbowF,
    handF,
    ar,
    look.pads ? look.cloth : look.skin,
    look.skin,
    look.pads ? weave : hide,
    hide,
  );
  if (armoured) {
    // Elbow cop, and the flared cuff of a gauntlet.
    p.grain = 'steel';
    p.ellipse(elbowF[0], elbowF[1], ar * 0.95, ar * 0.95, look.trim);
    const cuff = lerpPt(elbowF, handF, 0.55);
    p.limb(...cuff, ...lerpPt(elbowF, handF, 0.72), ar * 1.2, ar * 0.9, look.skin);
    p.dot(...cuff, look.trim[2]);
  }
  if (look.pads) {
    const [x, y] = [shoulder[0] - 0.3, shoulder[1] - 0.3];
    if (look.chest === 'bare')
      for (const [dx, dy, len] of [
        [-1.5, -1, 1.3],
        [1, -1.6, 1],
      ])
        p.limb(
          x + dx * ar * 0.6,
          y + dy,
          x + dx * ar * 1.3,
          y - ar * 1.7 * len,
          ar * 0.5,
          0.3,
          BONE,
        );
    p.grain = 'steel';
    if (armoured) {
      // Three lames, each one tucked under the one above, edged with trim.
      for (const i of [2, 1, 0]) {
        const [rx, ry] = [ar + 1.5 - i * 0.35, ar * 0.7 + 0.5];
        p.ellipse(x - i * 0.25, y + i * ar * 0.62, rx, ry, look.skin);
        p.line(
          x - rx * 0.85 - i * 0.25,
          y + i * ar * 0.62 + ry * 0.6,
          x + rx * 0.85 - i * 0.25,
          y + i * ar * 0.62 + ry * 0.6,
          look.trim[i ? 1 : 2],
        );
      }
      p.dot(x + 0.4, y - ar * 0.3, look.trim[2]);
    } else p.ellipse(x, y, ar + 1.5, ar + 1.1, look.trim);
  }
  whole.stack(p);
  p = whole;
  p.rim(look.faction === 'hell' ? 0xff7a30 : 0xffe4a8, look.faction === 'hell' ? 0.42 : 0.5);
  p.outline(look.line);
  if (look.halo) {
    const hx = Math.round(head[0]) - 1;
    const hy = Math.round(head[1] - look.headR - 4.5);
    p.ring(hx, hy, look.headR * 0.95, 1.6, 0xc89440, 0xffeeb4);
  }
  return p;
}

const lerpPt = (a: Pt, b: Pt, t: number): Pt => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];

/** An arm: it swells below the shoulder and the elbow, and ends in a fist. */
function limb2(
  p: Pix,
  a: Pt,
  b: Pt,
  c: Pt,
  r: number,
  upper: Ramp,
  lower: Ramp,
  over: Grain,
  under: Grain,
): void {
  p.grain = over;
  p.limb(...a, ...b, r * 1.05, r * 0.82, upper);
  p.grain = under;
  const wrist = lerpPt(b, c, 0.86);
  p.limb(...b, ...wrist, r * 0.98, r * 0.74, lower);
  p.ellipse(c[0], c[1], r * 0.95, r * 0.9, lower);
}

/** A leg with a calf, a heel and a toe. */
function legs(
  p: Pix,
  hip: Pt,
  knee: Pt,
  foot: Pt,
  r: number,
  cloth: Ramp,
  boots: Ramp,
  over: Grain,
  under: Grain,
): void {
  p.grain = over;
  p.limb(...hip, ...knee, r * 1.2, r * 0.9, cloth);
  p.grain = under;
  const calf = lerpPt(knee, foot, 0.35);
  p.limb(...knee, ...calf, r * 0.86, r * 1.02, boots);
  p.limb(...calf, ...foot, r * 1.02, r * 0.68, boots);
  p.grain = 'steel';
  p.limb(
    foot[0] - r * 0.3,
    foot[1] + 0.1,
    foot[0] + r * 1.5,
    foot[1] + 0.4,
    r * 0.75,
    r * 0.4,
    boots,
  );
}

/** Panels of cloth or leather from the belt, each with its own fold, torn at the hem. */
function skirt(p: Pix, look: Look, hip: Pt, r: number, pose: Pose): void {
  const sway = -pose.lean * 0.06 - (pose.lf + pose.lb) * 0.01;
  const tunic = look.skirt === 'tunic';
  const len = (tunic ? 5.8 : 4.8) * Math.max(1, r / 3.4);
  const flare = tunic ? 2 : 1;
  const [x, y] = hip;
  const main = tunic ? look.cloth : look.trim;
  p.grain = 'cloth';
  const n = 5;
  for (const i of [0, 4, 1, 3, 2]) {
    const k = (i / (n - 1)) * 2 - 1;
    const wide = (r + flare) / n;
    const drop = len * [0.86, 1.02, 0.94, 1.06, 0.9][i];
    const c: Ramp =
      i % 2 ? main : [main[0], mix(main[0], main[1], 0.7), mix(main[1], main[2], 0.6)];
    const end: Pt = [x + (r + flare) * k + sway * (1.4 - k * 0.6), y + drop];
    p.limb(x + r * k * 0.9, y, ...end, wide * 0.9, wide * 0.8, c);
    if (tunic)
      p.line(
        end[0] - wide * 0.8,
        end[1] + wide * 0.5,
        end[0] + wide * 0.8,
        end[1] + wide * 0.5,
        look.trim[1],
      );
    else p.limb(...end, end[0] - 0.3, end[1] + wide * 1.5, wide * 0.5, 0.1, c);
  }
}

function robe(p: Pix, look: Look, hip: Pt, a: Pt, b: Pt, r: number, floor: number): void {
  const x0 = Math.min(a[0], b[0]) - 2.4;
  const x1 = Math.max(a[0], b[0]) + 2.8;
  const { cloth, trim } = look;
  p.grain = 'cloth';
  const n = 7;
  for (const i of [0, 6, 1, 5, 2, 4, 3]) {
    const k = i / (n - 1);
    const end: Pt = [x0 + (x1 - x0) * k, floor - [1.2, 0, 1.6, 0.4, 0.8, 0.1, 1.4][i]];
    const c: Ramp = i % 2 ? cloth : [cloth[0], mix(cloth[0], cloth[1], 0.6), cloth[1]];
    p.limb(hip[0] - r + 2 * r * k, hip[1] - 1, ...end, r * 0.36, (x1 - x0) / n, c);
    p.line(end[0] - 0.9, end[1] - 0.8, end[0] + 0.9, end[1] - 0.8, trim[1]);
    if (i % 2 === 0) p.limb(...end, end[0] - 0.4, Math.min(floor + 0.6, end[1] + 1.6), 0.6, 0.1, c);
  }
}

/** Chest detail over the torso: a breastplate, or straps over bare skin with a hot core. */
function armour(p: Pix, look: Look, chest: Pt, hip: Pt, r: number): void {
  const at = (k: number, side: number): Pt => {
    const [x, y] = lerpPt(chest, hip, k);
    return [x + side * r, y];
  };
  const { trim, cloth } = look;
  if (look.chest === 'plate') {
    // Breastplate with a ridge, gilded edges, an engraved sun, and lames over the belly.
    p.grain = 'steel';
    const plate = look.skin;
    p.limb(...at(-0.05, 0.12), ...at(0.45, 0.1), r * 0.86, r * 0.6, plate);
    for (const k of [0.62, 0.8, 0.98]) {
      p.line(...at(k, -0.8), ...at(k + 0.05, 0.75), five(plate)[0]);
      p.line(...at(k + 0.07, -0.78), ...at(k + 0.12, 0.73), plate[2]);
    }
    p.line(...at(-0.35, 0.3), ...at(0.5, 0.42), plate[2]);
    p.line(...at(-0.45, -0.6), ...at(-0.18, 0.25), trim[1]);
    p.line(...at(-0.18, 0.25), ...at(-0.45, 0.85), trim[2]);
    p.line(...at(0.5, -0.75), ...at(0.6, 0.35), trim[1]);
    p.line(...at(0.6, 0.35), ...at(0.48, 0.85), trim[2]);
    const [x, y] = at(0.14, 0.42);
    for (const [dx, dy] of [
      [0, -0.5],
      [0, 0.5],
      [-0.5, 0],
      [0.5, 0],
    ])
      p.dot(x + dx, y + dy, trim[2]);
    p.dot(x, y, cloth[0]);
    return;
  }
  p.grain = 'skin';
  // The far strap, then the near one.
  p.limb(...at(-0.3, 0.7), ...at(0.8, -0.6), r * 0.2, r * 0.2, cloth);
  p.limb(...at(-0.4, -0.6), ...at(0.7, 0.75), r * 0.24, r * 0.24, cloth);
  const [x, y] = at(0.2, 0.22);
  const s = r > 6 ? 2.4 : 1;
  p.ellipse(x, y, s + 0.6, s + 0.6, trim[1]);
  p.ellipse(x + 0.3, y - 0.2, s * 0.6, s * 0.6, 0xfff4c8);
}

/** Lags behind the body: it streams back when leaning into a run and hangs when still. */
function sash(p: Pix, c: Ramp, hip: Pt, r: number, pose: Pose): void {
  const fly = Math.max(0, Math.min(1, (pose.lean + Math.abs(pose.lf - pose.lb) * 0.3) / 34));
  const wave = Math.sin((pose.lf * 2 + pose.wing * 160) * RAD) * r * 0.5;
  const from: Pt = [hip[0] - r * 0.7, hip[1]];
  const mid: Pt = [from[0] - r * (0.5 + fly * 1.3), from[1] + r * (1.9 - fly * 1.1)];
  const end: Pt = [mid[0] - r * (0.3 + fly * 1.7), mid[1] + r * (1.7 - fly * 1.5) + wave];
  p.grain = 'cloth';
  p.limb(...from, ...mid, r * 0.42, r * 0.5, c);
  for (const [d, k] of [
    [-0.3, 0.8],
    [0, 1],
    [0.3, 0.7],
  ])
    p.limb(
      ...lerpPt(mid, from, 0.1),
      ...lerpPt([mid[0] + d * r, mid[1]], [end[0] + d * r, end[1] + d], k),
      r * 0.36,
      0.1,
      c,
    );
}

/** Heavy cloth from the shoulders to the ankles, torn at the hem. */
function cloak(p: Pix, c: Ramp, at: Pt, floor: number, pose: Pose): void {
  const fly = Math.max(0, Math.min(1, (pose.lean + Math.abs(pose.lf - pose.lb) * 0.2) / 34));
  const long = Math.max(8, Math.min(22, floor - at[1] - 3));
  const wave = Math.sin((pose.lf * 2 + pose.wing * 160) * RAD) * 1.6;
  p.grain = 'cloth';
  const n = 9;
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1);
    const len = long * (0.74 + 0.26 * k) * [0.84, 1, 0.9, 1.04, 0.8, 0.98, 0.88, 1.02, 0.94][i];
    const ang = (6 + 16 * (1 - k) + fly * (62 - 14 * k)) * RAD;
    const from: Pt = [at[0] + 2.4 * k + 0.4, at[1] - 1 + k];
    const mid: Pt = [
      from[0] - Math.sin(ang * 0.8) * len * 0.55,
      from[1] + Math.cos(ang * 0.8) * len * 0.55,
    ];
    const end: Pt = [
      mid[0] - Math.sin(ang * 1.2) * len * 0.5,
      mid[1] + Math.cos(ang * 1.2) * len * 0.5 + wave * fly,
    ];
    const t: Ramp =
      i % 2
        ? [c[0], mix(c[0], c[1], 0.35), mix(c[0], c[1], 0.9)]
        : [c[0], c[1], mix(c[1], c[2], 0.5)];
    p.limb(...from, ...mid, 1.2, 1.35, t);
    p.limb(...mid, ...end, 1.35, 0.5, t);
    // Threads hang from the torn hem.
    p.limb(...end, end[0] - Math.sin(ang * 1.2) * 2, end[1] + Math.cos(ang * 1.2) * 2, 0.45, 0, t);
  }
  // A collar of fur over the shoulders.
  p.grain = 'hair';
  p.limb(at[0] - 0.6, at[1] - 1.2, at[0] + 3.2, at[1] - 1.6, 1.3, 1.1, [
    c[0],
    mix(c[0], c[1], 0.5),
    c[1],
  ]);
}

function wing(p: Pix, look: Look, at: Pt, open: number, far: boolean): void {
  const r = far ? dim(look.wing, 0.66) : look.wing;
  const s = look.wingSize;
  const [x, y] = at;
  // Closed wings hang down the back. Open ones sweep up and out.
  const tip: Pt = [
    x - Math.sin((25 + open * 75) * RAD) * s,
    y - Math.cos((160 - open * 118) * RAD) * s * 0.95 - (far ? 2 : 0),
  ];
  const big = s > 24;
  p.grain = 'skin';
  if (look.wings === 'bat') {
    const wrist: Pt = [x - s * (0.24 + open * 0.1), y - s * (0.28 + open * 0.42)];
    // Three fingers run from the wrist. Skin hangs between them in scallops.
    const ends: Pt[] = [
      tip,
      [x - s * (0.62 + open * 0.32), y + s * (0.42 - open * 0.42)],
      [x - s * (0.36 + open * 0.24), y + s * (0.66 - open * 0.3)],
      [x - s * 0.08, y + s * (0.6 - open * 0.14)],
    ];
    const edge: Pt[] = [];
    ends.forEach((e, i) => {
      edge.push(e);
      const next = ends[i + 1];
      if (next) edge.push(lerpPt(lerpPt(e, next, 0.5), wrist, 0.3));
    });
    p.poly([[x, y], wrist, ...edge], [r[0], mix(r[0], r[1], 0.55), mix(r[0], r[1], 0.9)]);
    // Veins run through it.
    ends.forEach((e, i) => {
      const next = ends[i + 1];
      if (!next) return;
      for (const k of [0.3, 0.6]) {
        const a = lerpPt(wrist, e, k + 0.15);
        p.line(...a, ...lerpPt(a, lerpPt(wrist, next, k + 0.3), 0.55), mix(r[0], r[1], 0.25));
      }
    });
    p.grain = 'bone';
    // The skin glows toward its torn hem.
    for (let i = 0; i + 1 < edge.length; i++)
      p.line(...edge[i], ...edge[i + 1], mix(r[1], r[2], far ? 0.1 : 0.45));
    for (const e of ends.slice(1)) {
      p.limb(...wrist, ...e, big ? 1.3 : 0.7, 0.4, [r[0], r[1], r[2]]);
      p.set(e[0], e[1] + 1, BONE[far ? 0 : 1]);
    }
    p.limb(x, y, ...wrist, big ? 2.2 : 1.3, big ? 1.7 : 1, r);
    p.limb(...wrist, ...tip, big ? 1.7 : 1, 0.5, r);
    p.limb(wrist[0], wrist[1], wrist[0] + 1, wrist[1] - s * 0.17, big ? 1.4 : 0.8, 0.3, BONE);
    return;
  }
  const elbow: Pt = [x - s * (0.2 + open * 0.08), y - s * (0.18 + open * 0.38)];
  const along = (k: number): Pt =>
    lerpPt(lerpPt([x, y], elbow, Math.min(1, k * 2)), tip, Math.max(0, k * 2 - 1) * 0.55);
  // Two rows: long flight feathers with cool tips, then short ones that cover their roots.
  const row = (n: number, long: number, width: number, tone: (i: number) => Ramp): void => {
    for (let i = n - 1; i >= 0; i--) {
      const k = i / (n - 1);
      const root = along(k);
      const hang = (10 + open * 36) * (0.3 + k);
      const len = s * long * (0.72 + 0.42 * k);
      const end: Pt = [
        root[0] - Math.sin(hang * RAD) * len,
        root[1] + Math.cos(hang * RAD) * len * (1 - open * 0.2),
      ];
      const c = tone(i);
      p.limb(...root, ...lerpPt(root, end, 0.7), width * 0.8, width, c);
      p.limb(...lerpPt(root, end, 0.7), ...end, width, width * 0.25, c);
      // The quill, and a split in the vane.
      p.line(...root, ...lerpPt(root, end, 0.9), mix(c[1], c[2], 0.7));
      const nick = lerpPt(root, end, 0.6 + (i % 3) * 0.12);
      p.line(...nick, nick[0] - width * 0.7, nick[1] + width * 0.5, c[0]);
    }
  };
  p.grain = 'smooth';
  const w = big ? 2.2 : 1.2;
  const cool: Ramp = [r[0], mix(r[0], r[1], 0.45), r[1]];
  const warm: Ramp = [mix(r[0], r[1], 0.6), r[1], r[2]];
  row(big ? 12 : 9, 0.72, w, (i) => (i % 2 ? cool : warm));
  row(big ? 9 : 7, 0.36, w, (i) => (i % 2 ? warm : [r[1], r[2], r[2]]));
  const arm: Ramp = [r[1], r[2], r[2]];
  p.limb(x, y, ...elbow, w, w * 1.1, arm);
  p.limb(...elbow, ...lerpPt(elbow, tip, 0.6), w * 1.1, w * 0.7, arm);
}

function tail(p: Pix, look: Look, hip: Pt, pose: Pose): void {
  p.grain = 'skin';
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
  // Forged weapons are of another make: black iron with a molten edge, or star metal.
  const metal: Ramp = hell
    ? look.rarity >= 4
      ? [0x120a10, 0x34181e, 0x7a3428]
      : look.rarity >= 2
        ? [0x5a1020, 0xc03020, 0xff9040]
        : [0x3a2430, 0x7a4450, 0xe08870]
    : look.rarity >= 4
      ? [0x2c5c94, 0x88ccf0, 0xf0fcff]
      : look.rarity >= 2
        ? [0xb88a30, 0xfff0b0, 0xffffff]
        : [0x7a88b0, 0xc8d4f0, 0xffffff];
  const edge = hell ? (look.rarity >= 4 ? 0xff5a20 : 0xffb050) : 0xffffff;
  const k = far ? 0.75 : 1;
  const m = k === 1 ? metal : dim(metal, k);
  p.grain = 'steel';

  switch (look.weapon) {
    case 'blade':
      limb(-4, 0, 1, 0, 1, 1, hell ? IRON : GOLD);
      for (const d of [-3, -1.8, -0.6]) line(d, -0.8, d + 0.6, 0.8, hell ? 0x140c12 : 0x5a3c14);
      limb(-5, 0, -5, 0, 1.3, 1.3, hell ? BONE : GOLD);
      limb(2.5, -3.4, 2.5, 3.4, 1.1, 1.1, hell ? BONE : GOLD);
      if (hell) {
        limb(4, 0, 15, 0.6, 2.1, 2.2, m);
        limb(15, 0.6, 25, -1.6, 2.2, 0.6, m);
        line(5, -1.8, 23, -2.8, edge);
        line(5, 0.2, 18, 0.6, five(m)[0]);
        for (const d of [7, 10, 13, 16])
          line(d, 0.3, d + 1, -0.9, look.rarity >= 2 ? 0xffb050 : m[0]);
        for (const d of [8.5, 15.5]) line(d, 2.6, d + 0.8, 1.6, five(m)[0]);
        limb(12, 2, 14, 4, 0.8, 0.3, m);
        limb(18, 1.4, 20, 3.4, 0.7, 0.3, m);
      } else {
        limb(4, 0, 22, 0, 2, 1.7, m);
        limb(22, 0, 26.5, 0, 1.6, 0.3, m);
        line(5, 0.2, 21, 0.1, five(m)[0]);
        line(5, -0.2, 21, -0.2, 0xffe9a0);
        line(5, -1.8, 24, -1.2, edge);
        for (const d of [7, 11, 15]) line(d, -0.8, d, 0.8, look.rarity >= 2 ? 0xe0a840 : m[0]);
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
      for (const n of [-2.6, 0, 2.6]) limb(2, n, hell ? 12 : 11, n * 1.5, 1, 0.35, hell ? BONE : m);
      line(3, -2.6, 11, -4, edge);
      dot(0, 0, gem);
      break;
    case 'scythe': {
      // A long crooked haft, and a blade that hangs forward like a beak.
      limb(-15, 0.6, 4, 0, 1, 1.1, WOOD);
      limb(4, 0, 24, -1, 1.1, 1, WOOD);
      for (const d of [-9, -3, 5, 11]) line(d, -1, d + 0.8, 1, BONE[0]);
      limb(-1, 0, -1, 2.6, 0.8, 0.8, IRON);
      limb(23, -3, 25, 1, 1.5, 1.7, BONE);
      const curve: Pt[] = [
        [25, 0],
        [26.5, 5],
        [25.5, 10],
        [22.5, 14.5],
        [18, 17.5],
      ];
      for (let i = 0; i < 4; i++)
        limb(...curve[i], ...curve[i + 1], 2.6 - i * 0.5, 2.1 - i * 0.55, m);
      for (let i = 0; i < 4; i++)
        line(
          curve[i][0] - 1.8 + i * 0.3,
          curve[i][1],
          curve[i + 1][0] - 1.4 + i * 0.35,
          curve[i + 1][1],
          edge,
        );
      line(27, 1.5, 27.6, 7, five(m)[0]);
      dot(24, -1, gem);
      break;
    }
    case 'censer': {
      // A pierced bowl of gold on a chain, with light burning inside.
      limb(-3, 0, 4, 0, 1.2, 1.2, WOOD);
      limb(4, 0, 5, 0, 1.4, 1.4, GOLD);
      for (let d = 6; d < 15; d += 1.5)
        dot(d, Math.floor(d) % 2 ? 0.4 : -0.4, GOLD[d % 3 < 1.5 ? 2 : 1]);
      limb(15, 0, 16.5, 0, 1.6, 3, GOLD);
      limb(20, 0, 21, 0, 4.6, 4.2, look.rarity >= 2 ? m : GOLD);
      limb(25, 0, 27.5, 0, 1.6, 0.4, GOLD);
      line(20.5, -4.4, 20.5, 4.4, five(GOLD)[0]);
      for (const [d, n] of [
        [18.6, -2],
        [18.6, 1.6],
        [22.4, -2.2],
        [22.4, 1.8],
      ] as const)
        limb(d, n, d + 0.4, n, 0.7, 0.7, 0xfff0a0);
      dot(16, 0, gem);
      break;
    }
    case 'bow': {
      const wood = look.rarity >= 2 ? m : GOLD;
      const pts: Pt[] = [];
      for (let i = -5; i <= 5; i++) pts.push(at((6 - (i * i) / 4) * scale, i * 2.4 * scale));
      for (let i = 0; i < pts.length - 1; i++) {
        const thin = Math.abs(i - 4.5) / 8;
        p.limb(...pts[i], ...pts[i + 1], (1.3 - thin) * scale, (1.3 - thin) * scale, wood);
      }
      p.line(...pts[0], ...at(-3, 0), 0xf4ecd8);
      p.line(...pts[pts.length - 1], ...at(-3, 0), 0xf4ecd8);
      line(-3, 0, 11, 0, 0xfff6c0);
      line(9.5, -1, 11, 0, 0xffffff);
      line(9.5, 1, 11, 0, 0xffffff);
      dot(5, 0, gem);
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
/** A weapon on its own, 28 units wide. Finer when it has to match the world around it. */
export function weaponIcon(cls: WeaponClass, faction: Faction, rarity: number, density = 1): Pix {
  const p = new Pix(28, 28, density);
  const [scale, ...grip]: [number, number, number] = {
    hellfang: [0.88, 6, 22],
    scythe: [0.68, 6.5, 17.5],
    maul: [0.78, 6, 22],
    claws: [1.3, 7, 20],
    blade: [0.88, 6, 22],
    lance: [0.6, 9.5, 18.5],
    censer: [0.8, 5, 23],
    bow: [1, 12, 16],
  }[cls] as [number, number, number];
  const bare = { weapon: ARM_OF[cls], faction, rarity } as Look;
  weapon(p, bare, grip, 45, scale, false);
  p.outline(faction === 'hell' ? 0x16060e : 0x2a2448);
  return p;
}
