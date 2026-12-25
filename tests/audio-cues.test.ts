import { describe, expect, it } from 'vitest';
import { PLACES_BY_NAME, placeOf } from '../src/audio/ambience';
import {
  BURSTS,
  DUCKS,
  EVENTS,
  FLIGHTS,
  HUMS,
  MATTER,
  MENU,
  armSound,
  cues,
  has,
  humOf,
  kindOf,
  matterOf,
  voiceOf,
} from '../src/audio/cues';
import { SPELLS, THINGS } from '../src/audio/spells';
import { SOUNDS } from '../src/audio/sounds';
import { ELEMENTS } from '../src/audio/sounds/magic';
import { HALLS } from '../src/audio/synth/halls';
import { BOSSES } from '../src/content/bosses';
import { SKILLS } from '../src/content/skills';
import { MOVES } from '../src/content/weapons';
import type { GameEvent } from '../src/sim/entities';
import { LORE } from '../src/sim/bosses';
import type { World } from '../src/sim/world';

const event = (type: string, more: Partial<GameEvent> = {}): GameEvent =>
  ({
    type,
    x: 0,
    y: 0,
    n: 5,
    dir: 1,
    tag: '',
    id: 0,
    heavy: false,
    crit: false,
    ...more,
  }) as GameEvent;

describe('cues', () => {
  it('names only sounds that exist', () => {
    const ids = [
      ...Object.values(BURSTS).flatMap((l) => l.map((s) => s.id)),
      ...Object.values(HUMS).flatMap((h) => (h ? [h.id] : [])),
      ...Object.values(FLIGHTS).flatMap((h) => (h ? [h.id] : [])),
      ...Object.values(SPELLS).flatMap((s) => (s.cast ?? []).map((c) => c.id)),
      ...Object.values(THINGS).flatMap((t) => [
        t.place.id,
        t.break.id,
        ...(t.hum ? [t.hum.id] : []),
      ]),
      ...Object.values(MATTER).map((m) => `matter.${m}`),
      ...Object.values(MENU).map((m) => m.id),
    ];
    expect(ids.filter((id) => !has(id))).toEqual([]);
  });

  it('gives every element all six of its sounds', () => {
    for (const e of ELEMENTS)
      for (const what of ['cast', 'loose', 'hit', 'burst', 'hum', 'mark'])
        expect(has(`${e}.${what}`), `${e}.${what}`).toBe(true);
  });

  it('gives every weapon a swing and a blow of its own, light and heavy', () => {
    const seen = new Set<string>();
    for (const cls of Object.keys(MOVES))
      for (const what of ['swing', 'blow'] as const)
        for (const heavy of [false, true]) {
          const id = armSound(what, cls, heavy);
          expect(has(id), id).toBe(true);
          seen.add(id);
        }
    expect(seen.size).toBe(Object.keys(MOVES).length * 4);
  });

  it('gives every spell a cast that no other has', () => {
    for (const id of Object.keys(SKILLS)) expect(SPELLS[id], id).toBeDefined();
    const casts = Object.keys(SPELLS).map((id) =>
      cues(event('cast', { tag: id }), world, 'hell')
        .map((s) => `${s.id}@${s.rate ?? 1}`)
        .join(),
    );
    expect(new Set(casts).size).toBe(casts.length);
  });

  it('never leaves something new silent', () => {
    expect(armSound('swing', 'whip', true)).toBe('swing.any.heavy');
    expect(matterOf('frostNova', 'hell')).toBe('frost');
    expect(matterOf('thunderstep', 'heaven')).toBe('storm');
    expect(matterOf('mystery', 'heaven')).toBe('holy');
    expect(matterOf('mystery', 'hell')).toBe('fire');
    expect(cuesOf(event('cast', { tag: 'bloodrain' }))).toEqual(['blood.cast']);
    expect(cuesOf(event('explode', { tag: 'icefield' }))).toEqual(['frost.burst']);
    expect(humOf(HUMS, 'plague', 'none', 'hell')?.id).toBe('venom.hum');
    for (const type of ['fusion', 'steal', 'rune'])
      for (const id of cuesOf(event(type, { tag: 'soulstorm' }))) expect(has(id), id).toBe(true);
    for (const what of ['warn', 'attack', 'hurt', 'death'] as const)
      expect(has(voiceOf({ kind: 'gargoyle', side: 'heaven', variant: 0 }, what)), what).toBe(true);
  });

  it('has an answer for every event, on both sides', () => {
    for (const type of Object.keys(EVENTS))
      for (const tag of ['', 'hell', 'heaven', 'gone', 'coin', 'heart', 'pick', 'fire', 'holy'])
        for (const n of [0, 1, 2, 6, 40])
          for (const id of cuesOf(event(type, { tag, n })))
            expect(has(id), `${type} ${id}`).toBe(true);
  });

  it('ducks by sane amounts', () => {
    for (const [depth, hold, back] of Object.values(DUCKS)) {
      expect(depth).toBeGreaterThanOrEqual(0);
      expect(depth).toBeLessThan(1);
      expect(hold + back).toBeLessThan(6);
    }
  });
});

describe('voices', () => {
  const kinds = ['grunt', 'hopper', 'flyer', 'caster', 'charger', 'brute'];
  it('gives every monster four sounds of its own on each side', () => {
    for (const kind of kinds)
      for (const side of ['hell', 'heaven'] as const)
        for (const what of ['warn', 'attack', 'hurt', 'death'] as const)
          expect(voiceOf({ kind, side, variant: 0 }, what)).toBe(`${kind}.${side}.${what}`);
  });

  it('gives each move of each boss a warning in its own voice', () => {
    for (const side of ['hell', 'heaven'] as const)
      BOSSES[side].forEach(({ id }, variant) => {
        for (const move of Object.keys(LORE[id].moves)) {
          const voice = voiceOf({ kind: 'boss', side, variant }, 'warn', move);
          expect(voice, move).toMatch(new RegExp(`^boss\\.${side}\\.${variant}\\.warn\\.`));
          expect(has(voice), move).toBe(true);
          if (move !== 'answer') expect(voice.endsWith(kindOf(move)), `${id} ${move}`).toBe(true);
        }
      });
  });

  it('gives each boss a warning for each kind of attack', () => {
    for (const side of ['hell', 'heaven'] as const)
      for (const variant of [0, 1, 2, 3, 4])
        for (const what of ['attack', 'hurt', 'death', 'rage', 'wake'] as const)
          expect(voiceOf({ kind: 'boss', side, variant }, what)).toBe(
            `boss.${side}.${variant}.${what}`,
          );
    expect(voiceOf({ kind: 'boss', side: 'hell', variant: 0 }, 'warn', 'slam')).toBe(
      'boss.hell.0.warn.smash',
    );
  });
});

describe('places', () => {
  it('are made of beds, sounds and halls that exist', () => {
    for (const [name, p] of Object.entries(PLACES_BY_NAME)) {
      expect(p.hall in HALLS, name).toBe(true);
      for (const id of [...Object.keys(p.beds), ...Object.keys(p.far)])
        expect(has(id), id).toBe(true);
      for (const id of Object.keys(p.beds)) expect(SOUNDS[id].loop, id).toBeGreaterThan(0);
    }
  });

  it('finds something fitting for a room or a stage it does not know', () => {
    expect(placeOf('shop', 'heaven')).toBe('heaven.shop');
    expect(placeOf('skill', 'hell')).toBe('hell.fight');
    expect(placeOf('forge', 'heaven')).toBe('heaven.fight');
  });
});

function cuesOf(e: GameEvent): string[] {
  return cues(e, world, 'hell').map((s) => s.id);
}
const world = {
  enemies: [],
  fighters: [],
  zones: [],
  shots: [],
  planks: [],
  mode: 'run',
} as unknown as World;
