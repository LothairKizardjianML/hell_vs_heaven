import {
  LINK,
  archArt,
  archHeight,
  beamArt,
  bellArt,
  judgeArt,
  linkArt,
  panArt,
} from '../art/fixtures';
import { DENSITY, css, mix, paste, silhouette } from '../art/pixels';
import { glow } from '../art/terrain';
import { FACTIONS } from '../content/factions';
import { STAGE_FLOOR, type StageSpec } from '../content/stages';
import { clamp } from '../core/math';
import { BELL, bellReady, type Bell } from '../sim/bell';
import type { Scales } from '../sim/scales';
import { TILE } from '../sim/tilemap';
import type { World } from '../sim/world';
import { rect } from './ui';

type G = CanvasRenderingContext2D;

const snap = (v: number): number => Math.round(v * DENSITY) / DENSITY;

/** Height of the beam above the pans at rest, and of the knot where each chain parts. */
const CHAIN = 150;
const KNOT = 58;
/** Width of the upright slices the beam is drawn in, so that it leans without blurring. */
const SLICE = 2;

function chain(g: G, x0: number, y0: number, x1: number, y1: number): void {
  const n = Math.floor(Math.hypot(x1 - x0, y1 - y0) / LINK);
  const art = linkArt();
  for (let i = 0; i <= n; i++)
    paste(g, art, snap(x0 + ((x1 - x0) * i) / n), snap(y0 + ((y1 - y0) * i) / n));
}

/** The arm and its chains, behind everything else. */
function drawBeam(g: G, s: Scales): void {
  const [left, right] = s.pans.map((p) => p.x + p.w / 2);
  const mid = (left + right) / 2;
  const half = (right - left) / 2;
  const y = s.rest - CHAIN;
  chain(g, mid, y - 150, mid, y - 20);
  const { img, ox, oy } = beamArt(half);
  for (let x = 0; x < img.width / DENSITY; x += SLICE) {
    const lean = -((x - ox) / half) * s.tilt;
    const cut = SLICE * DENSITY;
    g.drawImage(
      img,
      x * DENSITY,
      0,
      cut,
      img.height,
      mid + x - ox,
      snap(y + lean) - oy,
      SLICE,
      img.height / DENSITY,
    );
  }
  paste(g, judgeArt(), mid, y);
  s.pans.forEach((p, i) => {
    const x = p.x + p.w / 2;
    const end = y + (i ? -s.tilt : s.tilt);
    chain(g, x, end + 4, x, p.y - KNOT);
    for (const side of [-1, 1]) chain(g, x, p.y - KNOT, x + side * (p.w / 2 - 3), p.y - 4);
  });
}

function drawBell(g: G, b: Bell, time: number): void {
  const ready = bellReady(b);
  const color = b.by ? FACTIONS[b.by.faction].color : 0xffe9a0;
  // A blow sends it swinging, less and less.
  const swing = b.t < 260 ? b.dir * -0.62 * Math.exp(-b.t / 70) * Math.sin(b.t * 0.16) : 0;
  if (ready) {
    const r = 44 + Math.sin(time * 3) * 3;
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.5;
    g.drawImage(glow(0xffe9a0), b.x - r, b.y - r, r * 2, r * 2);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  g.save();
  g.translate(b.x, b.y - 24);
  g.rotate(swing);
  const art = bellArt(!ready && b.due === 0);
  paste(g, b.t < 4 ? { ...art, img: silhouette(art.img) } : art);
  g.restore();
  if (b.due > 0) {
    // Shows how far it will reach, and closes in on the moment it tolls.
    const k = b.due / BELL.delay;
    g.lineWidth = 1.5;
    g.strokeStyle = css(color);
    g.globalAlpha = 0.75;
    ring(g, b.x, b.y, BELL.reach);
    g.globalAlpha = 0.9 * (1 - k);
    ring(g, b.x, b.y, 22 + (BELL.reach - 22) * k);
    g.globalAlpha = 1;
  }
}

function ring(g: G, x: number, y: number, r: number): void {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.stroke();
}

/** What stands behind the ground. */
export function drawBehind(g: G, w: World): void {
  if (w.scales) drawBeam(g, w.scales);
  if (w.bell)
    paste(g, archArt(58, archHeight(STAGE_FLOOR, w.bell.y)), w.bell.x, STAGE_FLOOR * TILE);
}

/** What fighters stand on or strike. */
export function drawFixtures(g: G, w: World, time: number): void {
  for (const p of w.scales?.pans ?? []) paste(g, panArt(p.w), p.x, snap(p.y));
  if (w.bell) drawBell(g, w.bell, time);
}

/** The voice of a bell on its way out. `age` counts frames. */
export const WAVE = 16;
export function drawWave(g: G, wave: { x: number; y: number; age: number; color: number }): void {
  const t = clamp(wave.age / WAVE, 0, 1);
  const r = BELL.reach * (1 - (1 - t) ** 2.4);
  g.globalCompositeOperation = 'lighter';
  for (const [width, c, a] of [
    [14, wave.color, 0.35],
    [5, mix(wave.color, 0xffffff, 0.6), 0.8],
  ] as const) {
    g.lineWidth = width * (1 - t * 0.6);
    g.strokeStyle = css(c);
    g.globalAlpha = a * (1 - t);
    ring(g, wave.x, wave.y, r);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

/** Rows of a stage that are worth showing in small. */
const FROM = 6;
const ROWS = 18;
export const MAP_W = 44 * 2;
export const MAP_H = ROWS * 2;

/** A small map of a stage, with its left top corner at a point. */
export function drawMap(g: G, s: StageSpec, x: number, y: number): void {
  rect(g, x - 4, y - 3, MAP_W + 8, MAP_H + 5, 0x080606, 0.6);
  const solid = { hell: 0xa86a50, heaven: 0xd8c498, purgatory: 0xa89880 }[s.theme];
  s.rows.slice(FROM, FROM + ROWS).forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const at = [x + i * 2, y + j * 2] as const;
      if (row[i] === '#') rect(g, ...at, 2, 2, solid, j + FROM === STAGE_FLOOR ? 1 : 0.62);
      else if (row[i] === '-') rect(g, ...at, 2, 1, 0xe8dcc0);
      else if (row[i] === '=') rect(g, ...at, i % 2 ? 1 : 2, 1, 0xc89058);
    }
  });
  const { scales, bell } = s;
  if (scales)
    for (const left of [scales.left, scales.right]) {
      const top = y + (scales.row - FROM) * 2;
      rect(g, x + left * 2, top, scales.w * 2, 2, 0xf0b050);
      rect(g, x + (left + scales.w / 2) * 2, y, 1, top - y, 0xf0b050, 0.5);
    }
  if (bell) rect(g, x + 43, y + (bell - FROM) * 2 - 2, 3, 4, 0xf0b050);
}
