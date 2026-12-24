import { Pix, dim, five, mix, shade, type Ramp } from './pixels';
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
  /** Canvas size and where the feet go. */
  frame: readonly [number, number, number, number];
  weapon: ArmKind;
  weaponScale: number;
  faction: Faction;
  rarity: number;
}

const BONE: Ramp = [0x7a6a58, 0xbcac8c, 0xeee2c4];
const STEEL: Ramp = [0x5a5f7a, 0x9aa3c0, 0xe6ecff];
const GOLD: Ramp = [0x7a5220, 0xc89a44, 0xf8e09c];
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
  let p = new Pix(w, h);
  const whole = p;
  /** Starts a new layer, whose edge will cast a shadow on the ones before. */
  const layer = (): void => {
    if (p !== whole) whole.stack(p);
    p = new Pix(w, h);
  };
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
  );
  legs(p, hip, kneeB, footB, lr, dim(look.cloth, far), dim(look.boots, far));
  layer();
  if (look.skirt === 'robe') robe(p, look, hip, footF, footB, thr, oy);
  else {
    legs(p, hip, kneeF, footF, lr, look.cloth, look.boots);
    if (look.chest) {
      p.ellipse(kneeF[0] + 0.6, kneeF[1], lr * 0.85, lr * 0.95, look.trim);
      const cuff = lerpPt(kneeF, footF, 0.4);
      p.line(cuff[0] - lr, cuff[1], cuff[0] + lr, cuff[1], look.trim[0]);
    }
  }

  // Torso, belt and skirt.
  layer();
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
  const bx = Math.round(hip[0]);
  const by = Math.round(hip[1] - 0.5);
  for (let i = -Math.round(thr); i <= Math.round(thr); i++) {
    p.set(bx + i, by, look.trim[i > 0 ? 2 : 1]);
    if (tr > 3) p.set(bx + i, by + 1, look.trim[0]);
  }
  if (tr > 3) p.rect(bx + 1, by - 1, 2, 3, look.chest === 'plate' ? 0x90d4ff : look.trim[2]);

  layer();
  drawHead(p, look, Math.round(head[0]), Math.round(head[1]));
  layer();
  if (look.weapon !== 'none') weapon(p, look, handF, pose.wp, look.weaponScale, false);
  limb2(p, shoulder, elbowF, handF, ar, look.pads ? look.cloth : look.skin, look.skin);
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
    p.ellipse(x, y, ar + 1.5, ar + 1.1, look.trim);
    if (look.chest === 'plate') {
      p.line(x - ar - 1, y + ar * 0.5, x + ar + 1, y + ar * 0.5, look.trim[0]);
      p.line(x - ar, y + ar * 0.5 + 1, x + ar, y + ar * 0.5 + 1, look.trim[2]);
    }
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
  if (look.chest)
    for (const k of [-0.55, 0.05, 0.6])
      p.line(x + r * k, y + 1, x + (r + flare) * k + sway * 1.4, y + len - 1, main[0]);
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

/** Chest detail over the torso: a breastplate, or straps over bare skin with a hot core. */
function armour(p: Pix, look: Look, chest: Pt, hip: Pt, r: number): void {
  const at = (k: number, side: number): Pt => {
    const [x, y] = lerpPt(chest, hip, k);
    return [x + side * r, y];
  };
  const { trim, cloth } = look;
  if (look.chest === 'plate') {
    // Collar, centre ridge and a line under the ribs.
    p.line(...at(-0.45, -0.5), ...at(-0.1, 0.35), trim[1]);
    p.line(...at(-0.1, 0.35), ...at(-0.4, 0.9), trim[2]);
    p.line(...at(0, 0.35), ...at(0.7, 0.3), cloth[0]);
    p.line(...at(0.55, -0.8), ...at(0.7, 0.3), trim[0]);
    p.line(...at(0.7, 0.3), ...at(0.5, 0.95), trim[1]);
    return;
  }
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
  p.limb(...from, ...mid, r * 0.42, r * 0.5, c);
  p.limb(...mid, ...end, r * 0.5, r * 0.3, c);
}

/** Heavy cloth from the shoulders to the ankles, torn at the hem. */
function cloak(p: Pix, c: Ramp, at: Pt, floor: number, pose: Pose): void {
  const fly = Math.max(0, Math.min(1, (pose.lean + Math.abs(pose.lf - pose.lb) * 0.2) / 34));
  const long = Math.max(8, Math.min(22, floor - at[1] - 3));
  const wave = Math.sin((pose.lf * 2 + pose.wing * 160) * RAD) * 1.6;
  const n = 6;
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1);
    const len = long * (0.76 + 0.24 * k) * (i % 2 ? 0.86 : 1);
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
      i % 2 ? [c[0], mix(c[0], c[1], 0.45), c[1]] : [c[0], c[1], mix(c[1], c[2], 0.6)];
    p.limb(...from, ...mid, 1.6, 1.9, t);
    p.limb(...mid, ...end, 1.9, 0.5, t);
  }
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
      p.limb(...root, ...end, width, width * 0.6, tone(i));
      p.set(...lerpPt(root, end, 0.98), r[0]);
    }
  };
  const w = big ? 2.6 : 1.4;
  const cool: Ramp = [r[0], mix(r[0], r[1], 0.45), r[1]];
  const warm: Ramp = [mix(r[0], r[1], 0.6), r[1], r[2]];
  row(big ? 9 : 7, 0.72, w, (i) => (i % 2 ? cool : warm));
  row(big ? 7 : 5, 0.36, w, (i) => (i % 2 ? warm : [r[1], r[2], r[2]]));
  const arm: Ramp = [r[1], r[2], r[2]];
  p.limb(x, y, ...elbow, w, w * 1.1, arm);
  p.limb(...elbow, ...lerpPt(elbow, tip, 0.6), w * 1.1, w * 0.7, arm);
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

/** Faces are placed pixel by pixel: at this size every one of them matters. */
const DEMON = [
  '....23344....',
  '..2233334....',
  '.2233334dde..',
  '.2232ccddde..',
  '.223kkcddkk..',
  '122bcokkdko..',
  '12bbcooccoo..',
  '.1bbcccbcdde.',
  '..abbcckkkkc.',
  '...abbcwccw..',
  '....aabbbc...',
];
const ANGEL = [
  '....33444....',
  '..233344454..',
  '.2233334444..',
  '.223333344u..',
  '.sttuuuuvvu..',
  '12233bcdddd..',
  '1223bcwodwo..',
  '1223bcwOdwO..',
  '12233bccdde..',
  '.1223bcckkc..',
  '.122.abcccb..',
  '......abbb...',
];

const GREAT_HELM = [
  '....2334...',
  '..12233444.',
  '.1122334445',
  '.1122333344',
  '.11kkkkkkkk',
  '.11koOkkoOk',
  '.1122233k34',
  '.112k2k3k3.',
  '..1122233k.',
  '..11k2k3k..',
  '...rstuu...',
];
const VISOR = [
  '.....tu....',
  '...233tu...',
  '..22334tv..',
  '.1223344tv.',
  '.12233444u.',
  '.1223344455',
  '.12kkkkOokk',
  '.1223344kv.',
  '.112233k5v.',
  '..112234v..',
  '...12233...',
  '...rstuv...',
];

/** Names the five tones of a material by letter, dark to bright. */
function tones(r: Ramp, letters: string): Record<string, number> {
  return Object.fromEntries(five(r).map((c, i) => [letters[i], c]));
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
    case 'horned': {
      // A closed helm with a burning slit. The horns are iron, one of them broken.
      const iron = hair;
      horn(2, -4, 6, -6, 7, -10, 1.3, dim(iron, 0.7));
      p.stamp(x - 5, y - 5, GREAT_HELM, {
        ...tones(iron, '12345'),
        ...tones(trim, 'rstuv'),
        k: 0x0a0608,
        o: eye,
        O: mix(eye, 0xffffff, 0.5),
      });
      horn(-2, -3, -6, -5, -8, -10, 1.7, iron);
      p.limb(x - 8, y - 10, x - 6, y - 13, 0.8, 0.3, iron);
      break;
    }
    case 'winged': {
      p.stamp(x - 5, y - 6, VISOR, {
        ...tones(hair, '12345'),
        ...tones(trim, 'rstuv'),
        k: 0x14121c,
        o: eye,
        O: mix(eye, 0xffffff, 0.5),
      });
      // Swept metal wings on the temple.
      p.limb(x - 2, y - 1, x - 9, y - 6, 1.3, 0.3, trim);
      p.limb(x - 2, y, x - 8, y - 3, 1.1, 0.3, trim);
      p.limb(x - 2, y + 1, x - 7, y, 0.9, 0.3, trim);
      break;
    }
    case 'demon': {
      // Far horn, mane, face, then the near horn sweeping back.
      horn(3, -4, 6, -7, 7, -12, 1.4, dim(BONE, 0.72));
      for (const [bx, by, r0] of [
        [-8, -4, 2.2],
        [-9, 0, 2.2],
        [-7, 4, 1.8],
      ])
        p.limb(x - 2, y - 1, x + bx, y + by, r0, 0.3, hair);
      p.stamp(x - 6, y - 5, DEMON, {
        ...tones(skin, 'abcde'),
        ...tones(hair, '12345'),
        k: look.line,
        o: eye,
        O: 0xffffff,
        w: BONE[2],
      });
      p.limb(x - 3, y + 1, x - 8, y - 2, 1.5, 0.3, skin);
      horn(-1, -4, -5, -7, -6, -11, 1.9);
      p.limb(x - 6, y - 11, x - 3, y - 14, 0.8, 0.3, BONE);
      break;
    }
    case 'angel': {
      const sway = (x % 2) * 0.6;
      p.limb(x - 3, y, x - 6, y + 5, 3.2, 2.2, dim(hair, 0.86));
      p.limb(x - 6, y + 5, x - 9 - sway, y + 9, 2, 0.4, dim(hair, 0.86));
      p.limb(x - 4, y + 2, x - 7, y + 7, 1.6, 0.4, hair);
      p.stamp(x - 6, y - 6, ANGEL, {
        ...tones(skin, 'abcde'),
        ...tones(hair, '12345'),
        ...tones(trim, 'rstuv'),
        o: eye,
        O: shade(eye, 0.55),
        w: 0xffffff,
        k: shade(skin[0], 0.7),
      });
      // A small wing on the circlet.
      p.limb(x - 3, y - 3, x - 8, y - 7, 1.2, 0.3, look.wing);
      p.limb(x - 3, y - 2, x - 8, y - 4, 1, 0.3, look.wing);
      break;
    }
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
      // Loose hair, a laurel, and a hood pushed back on the neck.
      p.limb(x - 3, y + 1, x - 7, y + 5, 2.8, 1.4, dim(hair, 0.82));
      p.limb(x - 6, y + 4, x - 10, y + 5, 1.4, 0.4, dim(hair, 0.82));
      p.limb(x - 4, y + 5, x + 2, y + 5, 1.6, 1.2, look.cloth);
      p.stamp(x - 6, y - 6, ANGEL, {
        ...tones(skin, 'abcde'),
        ...tones(hair, '12345'),
        ...tones(trim, 'rstuv'),
        o: eye,
        O: shade(eye, 0.6),
        w: 0xffffff,
        k: shade(skin[0], 0.7),
      });
      for (const i of [0, 1, 2]) p.limb(x - 5 + i * 3, y - 3, x - 6 + i * 3, y - 6, 0.8, 0.3, trim);
      break;
    case 'ogre':
      horn(-3, -4, -8, -7, -7, -13, 2.2, dim(BONE, 0.8));
      p.ellipse(x - 1, y - 1, r, r * 0.9, skin);
      // A heavy jaw pushed forward, under a brow that hides the eyes.
      p.ellipse(x + 2, y + 3.4, r * 0.95, r * 0.62, skin);
      p.limb(x - 1, y - 3, x + 7, y - 3.4, 1.7, 1.4, skin);
      p.rect(x, y - 2, 8, 1, shade(skin[0], 0.6));
      p.rect(x + 1, y - 1, 2, 1, eye);
      p.rect(x + 5, y - 1, 2, 1, eye);
      p.set(x + 2, y - 1, 0xfff0a0);
      p.set(x + 6, y - 1, 0xfff0a0);
      p.limb(x + 4, y + 0.5, x + 4.6, y + 1.4, 1.2, 1.1, skin);
      p.line(x - 1, y + 4, x + 8, y + 4, look.line);
      p.limb(x + 1, y + 5, x + 0.6, y, 1.1, 0.3, BONE);
      p.limb(x + 7, y + 5, x + 7.6, y, 1.1, 0.3, BONE);
      p.line(x - 4, y - 4, x - 2, y + 1, skin[0]);
      p.set(x + 4, y + 2, trim[1]);
      horn(3, -5, 8, -7, 10, -13, 2.2);
      break;
    case 'golem': {
      // A keystone for a head, with a lit slit and runes.
      p.poly(
        [
          [x - 5, y + 6],
          [x - 7, y - 5],
          [x + 7, y - 5],
          [x + 6, y + 6],
        ],
        skin,
      );
      p.rect(x - 7, y - 5, 2, 9, skin[0]);
      p.rect(x + 5, y - 4, 2, 7, skin[2]);
      p.rect(x - 8, y - 8, 16, 3, trim[1]);
      p.rect(x - 8, y - 8, 16, 1, trim[2]);
      p.rect(x - 8, y - 5, 16, 1, trim[0]);
      p.poly(
        [
          [x - 2, y - 8],
          [x + 1, y - 13],
          [x + 4, y - 8],
        ],
        trim,
      );
      p.rect(x - 1, y - 3, 8, 4, 0x24305c);
      p.rect(x + 1, y - 2, 5, 2, eye);
      p.rect(x + 3, y - 2, 2, 1, 0xffffff);
      p.line(x + 2, y + 2, x + 2, y + 5, skin[0]);
      p.line(x - 5, y, x - 3, y + 3, skin[0]);
      p.set(x - 4, y - 2, eye);
      p.set(x - 4, y - 1, mix(eye, skin[0], 0.4));
      break;
    }
    case 'archfiend': {
      const mane: Ramp = [0x7a1c10, 0xe05a18, 0xffc850];
      horn(5, -7, 11, -10, 13, -20, 2.4, dim(BONE, 0.7));
      // A burning mane, longest at the neck.
      for (const [bx, by, t] of [
        [-9, -9, 3],
        [-13, -5, 3.2],
        [-14, 1, 3.4],
        [-12, 7, 3],
      ])
        p.limb(x - 3, y - 1, x + bx + (y % 2) * 0.7, y + by, t, 0.4, mane);
      p.ellipse(x, y, r, r * 0.95, skin);
      p.ellipse(x + 4, y + 4.6, r * 0.68, r * 0.52, skin);
      p.limb(x - 1, y - 3.4, x + 9, y - 2.6, 1.9, 1.6, skin);
      p.poly(
        [
          [x + 1, y - 2],
          [x + 5, y],
          [x + 2, y + 1],
        ],
        eye,
      );
      p.poly(
        [
          [x + 7, y],
          [x + 11, y - 2],
          [x + 9, y + 1],
        ],
        eye,
      );
      p.set(x + 3, y, 0xffffff);
      p.set(x + 9, y, 0xffffff);
      p.line(x, y - 2, x + 5, y - 1, skin[0]);
      p.set(x + 6, y + 2, skin[0]);
      p.set(x + 8, y + 2, skin[0]);
      p.rect(x, y + 5, 11, 2, 0x2a0608);
      for (const i of [0, 3, 6, 9]) p.limb(x + i + 0.5, y + 4, x + i + 0.5, y + 6, 0.9, 0.3, BONE);
      p.limb(x + 2, y + 8, x + 2, y + 4, 1.1, 0.3, BONE);
      p.limb(x + 9, y + 8, x + 9, y + 4, 1.1, 0.3, BONE);
      p.poly(
        [
          [x + 1, y + 9],
          [x + 8, y + 9],
          [x + 5, y + 17],
        ],
        mane,
      );
      horn(-2, -6, -10, -11, -9, -22, 3.2);
      p.line(x - 5, y - 9, x - 3, y - 7, BONE[0]);
      p.line(x - 9, y - 13, x - 7, y - 12, BONE[0]);
      break;
    }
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
      for (const n of [-2.6, 0, 2.6]) limb(2, n, hell ? 12 : 11, n * 1.5, 1, 0.35, hell ? BONE : m);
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
