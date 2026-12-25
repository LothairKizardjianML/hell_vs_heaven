import { ask, helped, type Job } from './background';
import { DENSITY, css } from './pixels';
import { PLACES, paintSheet, type PlaceId } from './places';
import type { Sheet } from './sheet';
import type { Faction } from '../content/factions';
import type { StageSpec } from '../content/stages';

export type { PlaceId };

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
  const inside = type === 'boss' || type === 'elite' || type === 'shop' || room % 4 === 3;
  if (side === 'hell') return inside ? 'foundry' : 'march';
  return inside ? 'cloister' : 'terraces';
}

/** What one sees of a place before it is painted: its air. */
const AIR: Record<PlaceId, number> = {
  gate: 0x8a7c84,
  styx: 0x2c3834,
  throne: 0xb4b4bc,
  causeway: 0x7a868a,
  minos: 0x4c1e1a,
  belfry: 0x8a6478,
  march: 0x6a4438,
  foundry: 0x3a221e,
  terraces: 0xc8bc9c,
  cloister: 0xa8aeb8,
};

interface Painted {
  img: CanvasImageSource & { width: number; height: number };
  /** When it was finished, so that it can come out of the haze. */
  born: number;
}

/** Painted places, the last used at the end. Big pictures: only a few are kept. */
const painted = new Map<PlaceId, Painted[]>();
const KEEP = 5;

/** Whether every sheet of a place is there. */
export const placeReady = (id: PlaceId): boolean =>
  PLACES[id].every((_, i) => painted.get(id)?.[i] !== undefined);

const sheetsOf = (id: PlaceId): Painted[] => {
  let list = painted.get(id);
  if (!list) painted.set(id, (list = []));
  return list;
};

/** Marks a place as used, and lets go of the one that was not for the longest time. */
function touch(id: PlaceId): void {
  const list = sheetsOf(id);
  painted.delete(id);
  painted.set(id, list);
  for (const old of painted.keys()) {
    if (painted.size <= KEEP) break;
    painted.delete(old);
  }
}

/** Has places painted in the background, the first one first, ahead of all asked for earlier. */
export function paintAhead(...ids: PlaceId[]): void {
  const jobs = ids.flatMap((id) => {
    if (placeReady(id)) return [];
    touch(id);
    return PLACES[id].flatMap((_, i): Job[] =>
      sheetsOf(id)[i]
        ? []
        : [
            {
              key: `${id}${i}`,
              order: ['sheet', id, i],
              done: ({ img }) => (sheetsOf(id)[i] = { img: img!, born: performance.now() }),
            },
          ],
    );
  });
  ask(jobs, true);
}

/** Paints all that is missing of a place at once. Takes a second or two. */
export function paintNow(id: PlaceId): void {
  const list = sheetsOf(id);
  PLACES[id].forEach((_, i) => (list[i] ??= { img: paintSheet(id, i).canvas(), born: -Infinity }));
}

const snap = (v: number): number => Math.round(v * DENSITY) / DENSITY;

/** Milliseconds a sheet takes to come out of the haze. */
const REVEAL = 500;

/**
 * Draws a place behind a view `w` by `h` units. What is not painted yet stays hidden in the haze. (dx, dy) is how far the camera has gone from where
 * the picture was composed for.
 */
export function drawPlace(
  g: CanvasRenderingContext2D,
  id: PlaceId,
  dx: number,
  dy: number,
  w: number,
  h: number,
  time: number,
): void {
  if (!placeReady(id)) {
    if (helped()) paintAhead(id);
    else paintNow(id);
  }
  touch(id);
  const list = sheetsOf(id);
  const now = performance.now();
  if (!list[0] || now - list[0].born < REVEAL) {
    g.fillStyle = css(AIR[id]);
    g.fillRect(0, 0, w, h);
  }
  const alpha = g.globalAlpha;
  PLACES[id].forEach((p, i) => {
    const { img, born } = list[i] ?? {};
    if (!img) return;
    g.globalAlpha = alpha * Math.min(1, (now - born!) / REVEAL);
    drawSheet(g, p, img, dx, dy, w, h, time);
  });
  g.globalAlpha = alpha;
}

function drawSheet(
  g: CanvasRenderingContext2D,
  p: Sheet,
  img: Painted['img'],
  dx: number,
  dy: number,
  w: number,
  h: number,
  time: number,
): void {
  const pw = img.width / DENSITY;
  const ph = img.height / DENSITY;
  let x = snap(w / 2 - p.ox - dx * p.depth - (p.drift ?? 0) * time);
  const y = snap(h / 2 - p.oy - dy * p.depth);
  if (p.tile || p.drift) {
    x = ((x % pw) + pw) % pw;
    if (x > 0) x -= pw;
    x = snap(x);
  }
  for (; x < w; x += pw) {
    // Only the part in view, one pixel of art for one of the picture.
    const x0 = Math.max(0, x);
    const y0 = Math.max(0, y);
    const cw = Math.min(w, x + pw) - x0;
    const ch = Math.min(h, y + ph) - y0;
    if (cw > 0 && ch > 0)
      g.drawImage(
        img,
        (x0 - x) * DENSITY,
        (y0 - y) * DENSITY,
        cw * DENSITY,
        ch * DENSITY,
        x0,
        y0,
        cw,
        ch,
      );
    if (p.live) {
      g.save();
      g.translate(x + p.ox, y + p.oy);
      p.live(g, time);
      g.restore();
    }
    if (!p.tile && !p.drift) break;
  }
}
