/** Pixels in two buffers: opaque or translucent colour, and light to add on top. Both are ABGR. */
export interface Frame {
  w: number;
  h: number;
  ox: number;
  oy: number;
  color: Uint32Array;
  light: Uint32Array;
}

export interface FxOptions {
  x?: number;
  y?: number;
  flip?: boolean;
  /** Radians. */
  angle?: number;
  seed?: number;
  /** Strength of the glow, 1 by default. */
  light?: number;
  /** Dark to bright, as '#rrggbb'. */
  palette?: readonly string[];
  [option: string]: unknown;
}

export interface Fx {
  readonly options: FxOptions;
  readonly t: number;
  update(dt: number): void;
  draw(frame: Frame, layer?: 'back' | 'front'): void;
  stop(): void;
  done(): boolean;
}

export interface Effect {
  readonly meta: {
    readonly size: readonly [number, number];
    readonly origin: readonly [number, number];
    readonly duration: number;
    readonly loop?: boolean;
  };
  readonly drawBack?: unknown;
}

export type EffectId =
  | 'manaBurst'
  | 'spellCharge'
  | 'smallExplosion'
  | 'brazier'
  | 'fireball'
  | 'flamePillar'
  | 'divineShield'
  | 'featherBurst'
  | 'healAoe'
  | 'smite'
  | 'bluntHit'
  | 'critHit'
  | 'groundSlam'
  | 'heavyLanding'
  | 'hitSpark'
  | 'parry'
  | 'lightningStrike'
  | 'collectBurst'
  | 'lootBeam'
  | 'plasmaShot'
  | 'darkExplosion'
  | 'poof'
  | 'stunned';

export const EFFECTS: Readonly<Record<EffectId, Effect>>;
export function createFx(effect: Effect, options?: FxOptions): Fx;
export function createFrame(w: number, h: number, ox?: number, oy?: number): Frame;
