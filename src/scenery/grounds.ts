import type { Tones } from '../art/carve';
import { T } from '../art/tones';

/** What the ground of a place is made of. */
export interface Ground {
  /** Walls, and the paving on top of them. */
  stone: Tones;
  cap: Tones;
  /** What lies out of reach of any light. */
  deep: number;
  /** What has settled or grown on top. */
  cover: 'ash' | 'grass' | 'snow' | 'moss' | 'dust' | 'petals';
  /** Its colours, from shadow to tip. */
  over: readonly [number, number, number, number];
  /** What the thin platforms are made of. */
  ledge: 'iron' | 'cornice' | 'slab' | 'timber';
  /** What hangs from undersides. */
  under: 'roots' | 'drips' | 'chains' | 'vines';
  /** Tones that its walls gain, where the sky is bright. */
  lit?: number;
}

export const GROUNDS = {
  gate: {
    stone: T.dusk,
    cap: T.limestone,
    deep: 0x17131a,
    cover: 'dust',
    over: [0x5c544a, 0x857a68, 0xb4a88c, 0xe2d8b8],
    ledge: 'slab',
    under: 'chains',
  },
  styx: {
    stone: T.basalt,
    cap: T.slate,
    deep: 0x0c0e10,
    cover: 'moss',
    over: [0x26301f, 0x424e2e, 0x6b7444, 0x9a9c64],
    ledge: 'timber',
    under: 'drips',
  },
  throne: {
    stone: T.marble,
    cap: T.marble,
    deep: 0x302c34,
    cover: 'petals',
    over: [0x8a621c, 0xc4943a, 0xeccb70, 0xfff4c4],
    ledge: 'cornice',
    under: 'vines',
    lit: 1,
  },
  causeway: {
    stone: T.slate,
    cap: T.slate,
    deep: 0x101319,
    cover: 'moss',
    over: [0x26302a, 0x40503e, 0x64765a, 0x94a482],
    ledge: 'timber',
    under: 'drips',
  },
  minos: {
    stone: T.rust,
    cap: T.basalt,
    deep: 0x130a0b,
    cover: 'ash',
    over: [0x38343a, 0x575256, 0x827c7a, 0xc4b4a4],
    ledge: 'iron',
    under: 'chains',
  },
  belfry: {
    stone: T.limestone,
    cap: T.limestone,
    deep: 0x241e22,
    cover: 'moss',
    over: [0x3c3a24, 0x625c34, 0x918650, 0xc8b878],
    ledge: 'cornice',
    under: 'vines',
    lit: 1,
  },
  march: {
    stone: T.basalt,
    cap: T.ash,
    deep: 0x0e0b0f,
    cover: 'ash',
    over: [0x38343a, 0x575256, 0x827c7a, 0xc4b4a4],
    ledge: 'iron',
    under: 'roots',
  },
  foundry: {
    stone: T.iron,
    cap: T.basalt,
    deep: 0x0c090c,
    cover: 'dust',
    over: [0x2c1814, 0x4c2a1e, 0x74432c, 0xb47a4c],
    ledge: 'iron',
    under: 'chains',
  },
  terraces: {
    stone: T.limestone,
    cap: T.marble,
    deep: 0x2a2526,
    cover: 'grass',
    over: [0x5c4a22, 0x8c7434, 0xc4a450, 0xf0d888],
    ledge: 'cornice',
    under: 'vines',
    lit: 1,
  },
  cloister: {
    stone: T.marble,
    cap: T.limestone,
    deep: 0x262430,
    cover: 'moss',
    over: [0x34402c, 0x566238, 0x828654, 0xbcbc7c],
    ledge: 'cornice',
    under: 'vines',
    lit: 1,
  },
} satisfies Record<string, Ground>;
export type GroundId = keyof typeof GROUNDS;
