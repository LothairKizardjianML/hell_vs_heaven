import { mkdirSync, writeFileSync } from 'node:fs';
import { SOUNDS } from '../src/audio/sounds';
import { average, brightness, colours, length30, loudness } from '../src/audio/synth/measure';
import { bake } from '../src/audio/synth/recipe';
import { RATE, peak } from '../src/audio/synth/wave';
import { wav } from './wav';

/**
 * Makes sounds without a browser, and measures them:
 *
 *   npx vite-node tools/sounds.ts blow.        everything whose name starts with "blow."
 *   npx vite-node tools/sounds.ts . out/       all of them, written to a folder as WAV files
 */
const [, , start = '.', out] = process.argv;
if (out) mkdirSync(out, { recursive: true });
let [total, spent, count] = [0, 0, 0];
console.log('sound'.padEnd(30), 'takes  loud  avg  peak  Hz     -30dB  ms   differ');
for (const [id, r] of Object.entries(SOUNDS)) {
  if (start !== '.' && !id.startsWith(start)) continue;
  const t0 = performance.now();
  const takes = Array.from({ length: r.takes }, (_, i) => bake(id, r, i));
  const ms = performance.now() - t0;
  spent += ms;
  count += takes.length;
  for (const x of takes) total += x.length / RATE;
  // How far apart the takes are, in shares of energy that sit in another octave.
  const c = takes.map(colours);
  let differ = 1;
  for (let i = 0; i < c.length; i++)
    for (let j = i + 1; j < c.length; j++)
      differ = Math.min(differ, c[i].reduce((a, v, k) => a + Math.abs(v - c[j][k]), 0) / 2);
  const x = takes[0];
  console.log(
    id.padEnd(30),
    `${r.takes}`.padStart(3),
    loudness(x).toFixed(1).padStart(7),
    average(x).toFixed(0).padStart(4),
    Math.max(...takes.map(peak))
      .toFixed(2)
      .padStart(5),
    brightness(x).toFixed(0).padStart(6),
    length30(x).toFixed(2).padStart(6),
    ms.toFixed(0).padStart(5),
    takes.length > 1 ? differ.toFixed(2).padStart(6) : '',
  );
  if (out) takes.forEach((w, i) => writeFileSync(`${out}/${id}-${i + 1}.wav`, wav(w)));
}
console.log(
  `${count} takes, ${total.toFixed(0)} s, ${((total * RATE * 4) / 1e6).toFixed(0)} MB, made in ${(spent / 1000).toFixed(1)} s`,
);
