import type { Faction } from '../content/factions';
import type { StageSpec } from '../content/stages';
import { AIR } from '../scenery/air';
import { FOG, fog } from '../scenery/fog';
import type { GroundId } from '../scenery/grounds';
import { css, makeCanvas, mix } from './pixels';
import { later } from './sprites';

/** Every place has a sky and a ground of its own. */
export type PlaceId = GroundId;

const STAGES: Record<string, PlaceId> = {
  purgatory: 'gate',
  styx: 'styx',
  throne: 'throne',
  causeway: 'causeway',
  scales: 'minos',
  belfry: 'belfry',
};
/** The place a stage of the arena is set in. One without its own borrows from its side. */
export const placeOf = (stage: StageSpec): PlaceId =>
  STAGES[stage.id] ?? { hell: 'styx', heaven: 'throne', purgatory: 'gate' }[stage.theme];

/** Where a room of the hunt lies. Most are out in the open, the great ones under a roof. */
export function huntPlace(side: Faction, type: string, room: number): PlaceId {
  const inside = ['boss', 'arms', 'relic', 'shop'].includes(type) || room % 4 === 3;
  if (side === 'hell') return inside ? 'foundry' : 'march';
  return inside ? 'cloister' : 'terraces';
}

const PAINTINGS = import.meta.glob<string>('../scenery/paintings/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});

interface Painted {
  img: HTMLImageElement;
  /** When it arrived, so that it can come out of the haze. */
  born: number;
}
const painted = new Map<PlaceId, Painted | null>();

/** Has places fetched before they are seen. */
export function paintAhead(...ids: PlaceId[]): void {
  for (const id of ids) {
    if (painted.has(id)) continue;
    painted.set(id, null);
    const img = new Image();
    img.src = PAINTINGS[`../scenery/paintings/${id}.webp`];
    img.decode().then(
      () => painted.set(id, { img, born: performance.now() }),
      // Asked for again the next time it is seen.
      () => painted.delete(id),
    );
    later([() => void fog(mistOf(id))]);
  }
}

const mistOf = (id: PlaceId): number => mix(AIR[id], 0xffffff, 0.12);

/** Rays that fall across a place: their colour and strength, and where they come from, in shares. */
const RAYS: Partial<Record<PlaceId, readonly [number, number, number]>> = {
  gate: [0xffe0a0, 0.3, 0.72],
  throne: [0xfff0c8, 0.34, 0.3],
  causeway: [0xffeccc, 0.16, 0.5],
  belfry: [0xffe8d0, 0.26, 0.85],
  march: [0xff8a50, 0.18, 0.44],
  minos: [0xff6a38, 0.12, 0.6],
  foundry: [0xffa050, 0.2, 0.62],
  terraces: [0xfff0b8, 0.36, 0.7],
  cloister: [0xfff4dc, 0.34, 0.5],
};

let beam: HTMLCanvasElement | null = null;
/** One ray, white, soft at both sides and fading downward. */
function ray(): HTMLCanvasElement {
  if (beam) return beam;
  beam = makeCanvas(64, 128);
  const g = beam.getContext('2d')!;
  const across = g.createLinearGradient(0, 0, 64, 0);
  across.addColorStop(0, '#ffffff00');
  across.addColorStop(0.5, '#ffffff');
  across.addColorStop(1, '#ffffff00');
  g.fillStyle = across;
  g.fillRect(0, 0, 64, 128);
  g.globalCompositeOperation = 'destination-in';
  const down = g.createLinearGradient(0, 0, 0, 128);
  down.addColorStop(0, '#ffffff');
  down.addColorStop(1, '#ffffff00');
  g.fillStyle = down;
  g.fillRect(0, 0, 64, 128);
  return beam;
}
const beams = new Map<number, HTMLCanvasElement>();
function rayOf(color: number): HTMLCanvasElement {
  let c = beams.get(color);
  if (!c) {
    c = makeCanvas(64, 128);
    const g = c.getContext('2d')!;
    g.drawImage(ray(), 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = css(color);
    g.fillRect(0, 0, 64, 128);
    beams.set(color, c);
  }
  return c;
}

type G = CanvasRenderingContext2D;

/** Repeats a picture sideways across a view. */
function along(
  g: G,
  img: HTMLCanvasElement,
  from: number,
  y: number,
  iw: number,
  ih: number,
  w: number,
): void {
  let x = ((from % iw) + iw) % iw;
  if (x > 0) x -= iw;
  for (; x < w; x += iw) g.drawImage(img, x, y, iw, ih);
}

/** Milliseconds a painting takes to come out of the haze. */
const REVEAL = 600;

/**
 * Draws a place behind a view `w` by `h` units. (dx, dy) is how far the camera has gone from where
 * the picture was composed for.
 */
export function drawPlace(
  g: G,
  id: PlaceId,
  dx: number,
  dy: number,
  w: number,
  h: number,
  time: number,
): void {
  paintAhead(id);
  g.save();
  g.beginPath();
  g.rect(0, 0, w, h);
  g.clip();
  g.imageSmoothingEnabled = true;
  const alpha = g.globalAlpha;
  const pic = painted.get(id);
  const seen = pic ? Math.min(1, (performance.now() - pic.born) / REVEAL) : 0;
  if (seen < 1) {
    g.fillStyle = css(AIR[id]);
    g.fillRect(0, 0, w, h);
  }
  if (pic) {
    // Far things shrink less than near ones when the view grows wider.
    const ph = h * 0.5 + 270;
    const pw = (ph * pic.img.width) / pic.img.height;
    const x = Math.max(w - pw, Math.min(0, (w - pw) / 2 - dx * 0.07));
    const y = Math.max(h - ph, Math.min(0, (h - ph) * 0.55 - dy * 0.05));
    g.globalAlpha = alpha * seen;
    g.drawImage(pic.img, x, y, pw, ph);
  }
  const mist = fog(mistOf(id));
  const bank = (speed: number, depth: number, y: number, tall: number, a: number): void => {
    g.globalAlpha = alpha * a;
    along(g, mist, -time * speed - dx * depth, y - dy * depth, FOG.w, tall, w);
  };
  bank(5, 0.16, h * 0.42, FOG.h, 0.5);
  bank(-8, 0.32, h * 0.6, FOG.h * 1.1, 0.55);
  const light = RAYS[id];
  if (light) {
    const [color, strength, from] = light;
    g.globalCompositeOperation = 'screen';
    // They fan out from one place in the sky, above the picture.
    for (let i = 0; i < 7; i++) {
      const wide = 60 + ((i * 53) % 90);
      g.save();
      g.translate(w * from - dx * 0.05, -h * 0.5);
      g.rotate((i - 3) * 0.17 + Math.sin(time * 0.11 + i * 1.9) * 0.025 + (0.5 - from) * -0.5);
      g.globalAlpha = alpha * strength * (0.5 + 0.35 * Math.sin(time * 0.23 + i * 2.7));
      g.drawImage(rayOf(color), -wide / 2, h * 0.3, wide, h * 1.5);
      g.restore();
    }
  }
  g.restore();
}

/** Mist that drifts in front of everything, low in the view. */
export function drawMist(g: G, id: PlaceId, dx: number, w: number, h: number, time: number): void {
  g.save();
  g.imageSmoothingEnabled = true;
  g.globalAlpha = 0.34;
  along(g, fog(mistOf(id)), -time * 14 - dx * 1.25, h * 0.7, FOG.w * 1.2, h * 0.42, w);
  g.restore();
}
