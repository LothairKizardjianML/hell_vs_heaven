export const TILE = 16;

export const T = { Empty: 0, Solid: 1, Platform: 2, Hazard: 3, Plank: 4 } as const;

/** Whether a tile holds up whatever falls on it from above, but nothing else. */
export const oneWay = (t: number): boolean => t === T.Platform || t === T.Plank;

/** A level surface that may move. It holds up whatever falls on it, like a platform. */
export interface Shelf {
  /** Left end, height of the top, and width. */
  x: number;
  y: number;
  w: number;
}

/**
 * Grid of tiles. A `closed` map (phase 1 rooms) is solid past its left and right
 * edges; an open one (the arena) is empty everywhere outside.
 */
export class TileMap {
  readonly data: Uint8Array;
  /** Surfaces that are not part of the grid. */
  readonly shelves: Shelf[] = [];

  constructor(
    readonly w: number,
    readonly h: number,
    readonly closed: boolean,
  ) {
    this.data = new Uint8Array(w * h);
  }

  get pxW(): number {
    return this.w * TILE;
  }

  get pxH(): number {
    return this.h * TILE;
  }

  get(tx: number, ty: number): number {
    if (tx < 0 || tx >= this.w) return this.closed ? T.Solid : T.Empty;
    if (ty < 0 || ty >= this.h) return T.Empty;
    return this.data[ty * this.w + tx];
  }

  set(tx: number, ty: number, v: number): void {
    if (tx >= 0 && tx < this.w && ty >= 0 && ty < this.h) this.data[ty * this.w + tx] = v;
  }

  solid(tx: number, ty: number): boolean {
    return this.get(tx, ty) === T.Solid;
  }

  solidAt(x: number, y: number): boolean {
    return this.solid(Math.floor(x / TILE), Math.floor(y / TILE));
  }

  /** Y of the first surface at or below `y` in the column holding `x`, or null. */
  floorBelow(x: number, y: number, maxTiles = 40): number | null {
    const tile = this.tileBelow(x, y, maxTiles);
    let best = tile ?? Infinity;
    for (const s of this.shelves)
      if (x > s.x && x < s.x + s.w && s.y >= y - 2 && s.y < y + maxTiles * TILE)
        best = Math.min(best, s.y);
    return best === Infinity ? null : best;
  }

  private tileBelow(x: number, y: number, maxTiles: number): number | null {
    const tx = Math.floor(x / TILE);
    let ty = Math.floor((y - 1) / TILE);
    for (let i = 0; i < maxTiles; i++, ty++) {
      const t = this.get(tx, ty);
      const above = this.get(tx, ty - 1);
      if ((t === T.Solid && above !== T.Solid) || oneWay(t)) {
        if (ty * TILE >= y - 2) return ty * TILE;
      }
    }
    return null;
  }

  static parse(rows: readonly string[], closed: boolean): TileMap {
    const map = new TileMap(rows[0].length, rows.length, closed);
    const kinds: Record<string, number> = {
      '#': T.Solid,
      '-': T.Platform,
      '^': T.Hazard,
      '=': T.Plank,
    };
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) map.set(x, y, kinds[row[x]] ?? T.Empty);
    });
    return map;
  }
}
