import { describe, expect, it } from 'vitest';
import { WEAPON_CLASSES } from '../src/content/weapons';
import { armSound } from '../src/audio/cues';
import { SOUNDS } from '../src/audio/sounds';
import { contact } from '../src/audio/synth/measure';
import { bake } from '../src/audio/synth/recipe';
import { lay, secs } from '../src/audio/synth/wave';

/** A blow as it is heard: the weapon, what it meets, and the weight under it. */
function heard(cls: string, heavy: boolean, on = 'flesh', take = 0): Float32Array {
  const x = secs(1);
  const ids = [armSound('blow', cls, heavy), `matter.${on}`, ...(heavy ? ['blow.weight'] : [])];
  for (const id of ids) lay(x, bake(id, SOUNDS[id], take % SOUNDS[id].takes));
  return x;
}

describe('blows', () => {
  it('are dry', () => {
    for (const [id, r] of Object.entries(SOUNDS))
      if (/^(blow|matter)\./.test(id)) expect(r.wet, id).toBe(0);
  });

  for (const cls of WEAPON_CLASSES)
    it(`of a ${cls} hit hard, once, and stop`, () => {
      for (const heavy of [false, true]) {
        const takes = [0, 1, 2].map((t) => contact(heard(cls, heavy, 'flesh', t)));
        const mean = (k: 'peak' | 'spread' | 'tone' | 'gone' | 'weight'): number =>
          takes.reduce((n, c) => n + c[k], 0) / takes.length;
        // A ball scores 0.79 here, and dark noise 0.5.
        expect(mean('tone')).toBeLessThan(0.7);
        expect(mean('spread')).toBeLessThan(12);
        expect(mean('peak')).toBeLessThan(12);
        expect(mean('gone')).toBeLessThan(heavy ? 200 : 125);
        expect(mean('weight')).toBeGreaterThan(-13);
      }
    });
});
