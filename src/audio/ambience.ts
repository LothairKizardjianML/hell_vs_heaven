import type { HallId } from './synth/halls';

/** What fills a place: beds that never stop, and single sounds from out of sight. */
export interface Place {
  hall: HallId;
  /** Share of every sound that the place gives back. */
  wet: number;
  /** Beds by name, with their level. */
  beds: Record<string, number>;
  /** Sounds from afar: how many seconds lie between two of them, at least and at most. */
  far: Record<string, readonly [number, number]>;
}

const KEEP: Place = {
  hall: 'keep',
  wet: 1,
  beds: { 'bed.wind': 0.7, 'bed.embers': 1, 'bed.damned': 0.8 },
  far: {
    'far.chain': [9, 24],
    'far.stone': [14, 34],
    'far.moan': [18, 44],
    'far.rumble': [16, 40],
  },
};
const NAVE: Place = {
  hall: 'cathedral',
  wet: 0.8,
  beds: { 'bed.sky': 0.7, 'bed.draft': 0.8, 'bed.choir': 0.8 },
  far: {
    'far.bell': [16, 40],
    'far.wings': [14, 36],
    'far.voice': [18, 44],
    'far.stone': [24, 60],
  },
};

/** Rooms of the hunt by side and kind, and the stages of the duel by name. */
export const PLACES_BY_NAME = {
  // Hell's hunt.
  'hell.fight': KEEP,
  'hell.elite': {
    ...KEEP,
    beds: { 'bed.lava': 0.9, 'bed.damned': 1, 'bed.embers': 0.8 },
    far: { ...KEEP.far, 'far.rumble': [8, 20] },
  },
  // Before a boss there is only the cave, breathing.
  'hell.boss': {
    hall: 'cavern',
    wet: 0.9,
    beds: { 'bed.cave': 1.2, 'bed.lava': 0.7 },
    far: { 'far.rumble': [7, 16], 'far.chain': [12, 30] },
  },
  'hell.shop': {
    hall: 'keep',
    wet: 0.8,
    beds: { 'bed.fire': 0.8, 'bed.wind': 0.35 },
    far: { 'far.creak': [8, 20], 'far.chain': [14, 34] },
  },
  'hell.rest': {
    hall: 'keep',
    wet: 0.8,
    beds: { 'bed.fire': 1, 'bed.wind': 0.4 },
    far: { 'far.pluck': [7, 18], 'far.gust': [12, 28] },
  },
  // Heaven's hunt.
  'heaven.fight': NAVE,
  'heaven.elite': {
    ...NAVE,
    beds: { 'bed.sky': 1, 'bed.draft': 1, 'bed.bronze': 1 },
    far: { ...NAVE.far, 'far.gust': [8, 20] },
  },
  'heaven.boss': {
    hall: 'cathedral',
    wet: 0.9,
    beds: { 'bed.bronze': 1.2, 'bed.draft': 0.6 },
    far: { 'far.bell': [9, 22], 'far.voice': [12, 30] },
  },
  'heaven.shop': {
    hall: 'cathedral',
    wet: 0.6,
    beds: { 'bed.fire': 0.6, 'bed.sky': 0.4 },
    far: { 'far.creak': [10, 24], 'far.wings': [14, 34] },
  },
  'heaven.rest': {
    hall: 'cathedral',
    wet: 0.7,
    beds: { 'bed.fire': 0.7, 'bed.choir': 1 },
    far: { 'far.pluck': [7, 18], 'far.bell': [18, 40] },
  },
  // Stages.
  purgatory: {
    hall: 'keep',
    wet: 0.8,
    beds: { 'bed.wind': 1, 'bed.embers': 0.6, 'bed.choir': 0.6 },
    far: { 'far.bell': [18, 44], 'far.gust': [10, 24], 'far.moan': [22, 50] },
  },
  styx: {
    hall: 'cavern',
    wet: 1,
    beds: { 'bed.water': 1.2, 'bed.cave': 1, 'bed.damned': 0.9 },
    far: { 'far.drip': [1.6, 6], 'far.moan': [14, 34], 'far.chain': [16, 40] },
  },
  throne: {
    hall: 'cliff',
    wet: 0.9,
    beds: { 'bed.sky': 1.2, 'bed.wind': 0.6, 'bed.choir': 0.8 },
    far: { 'far.gust': [6, 16], 'far.wings': [12, 30], 'far.bell': [24, 60] },
  },
  causeway: {
    hall: 'cliff',
    wet: 1,
    beds: { 'bed.wind': 1.2, 'bed.draft': 0.9 },
    far: { 'far.creak': [5, 14], 'far.gust': [6, 16], 'far.stone': [12, 30] },
  },
  scales: {
    hall: 'cavern',
    wet: 0.9,
    beds: { 'bed.lava': 1, 'bed.cave': 0.9, 'bed.embers': 0.6 },
    far: { 'far.chain': [5, 14], 'far.creak': [8, 20], 'far.rumble': [12, 30] },
  },
  belfry: {
    hall: 'cathedral',
    wet: 0.9,
    beds: { 'bed.bronze': 1.1, 'bed.sky': 1 },
    far: { 'far.wings': [8, 22], 'far.creak': [8, 20], 'far.gust': [9, 22] },
  },
  // Menus: an empty nave at night.
  title: {
    hall: 'cathedral',
    wet: 0.5,
    beds: { 'bed.wind': 0.7, 'bed.draft': 0.4 },
    far: { 'far.stone': [20, 50], 'far.gust': [12, 30] },
  },
} satisfies Record<string, Place>;

export type PlaceId = keyof typeof PLACES_BY_NAME;

/**
 * The place for a name, and something fitting for a name nobody has described yet. `side` tells
 * Hell from Heaven.
 */
export function placeOf(name: string, side: string): PlaceId {
  if (name in PLACES_BY_NAME) return name as PlaceId;
  // Whoever bears a weapon or a relic waits where the elites do.
  const room = `${side}.${name === 'arms' || name === 'relic' ? 'elite' : name}`;
  if (room in PLACES_BY_NAME) return room as PlaceId;
  return side === 'heaven' ? 'heaven.fight' : side === 'hell' ? 'hell.fight' : 'purgatory';
}
