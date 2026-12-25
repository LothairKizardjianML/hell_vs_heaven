import type { Rng } from '../../core/rng';
import { filter, noise } from './filter';
import { RATE, secs, type Wave } from './wave';

/**
 * A plucked string. A short noise runs round a loop as long as one swing of the string, and loses
 * its brightness first, then its strength.
 */
export function pluck(
  rng: Rng,
  f: number,
  sec: number,
  o: {
    t60: number;
    /** How fast brightness goes, from 0 to 0.5. */
    soft?: number;
    /** Where along the string it is plucked. */
    at?: number;
    /** Brightness of the finger or the hammer. */
    bright?: number;
  },
): Wave {
  const { t60, soft = 0.4, at = 0.2, bright = 5000 } = o;
  const period = RATE / f - soft;
  const n = Math.floor(period);
  const part = period - n;
  const size = n + 2;
  const loop = new Float32Array(size);
  const seed = filter(noise(rng, (n + 2) / RATE), 'low', bright, 0.6);
  const skip = Math.max(1, Math.round(n * at));
  for (let i = 0; i < n; i++) loop[i] = seed[i] - (i >= skip ? seed[i - skip] : 0) * 0.9;
  const loss = Math.pow(10, -3 / (f * t60));
  const out = secs(sec);
  let w = n;
  let last = 0;
  for (let i = 0; i < out.length; i++) {
    const a = loop[(w - n + size) % size];
    const b = loop[(w - n - 1 + size) % size];
    const v = a + (b - a) * part;
    const y = loss * ((1 - soft) * v + soft * last);
    last = v;
    loop[w] = y;
    out[i] = v;
    w = (w + 1) % size;
  }
  return out;
}
