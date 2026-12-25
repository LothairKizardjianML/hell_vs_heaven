import { RATE, type Wave } from '../src/audio/synth/wave';

/** A sound as a WAV file of 16 bits, with one channel or two. */
export function wav(x: Wave, rate = RATE, right?: Wave): Buffer {
  const ch = right ? [x, right] : [x];
  const size = x.length * 2 * ch.length;
  const b = Buffer.alloc(44 + size);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + size, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(ch.length, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2 * ch.length, 28);
  b.writeUInt16LE(2 * ch.length, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(size, 40);
  let at = 44;
  for (let i = 0; i < x.length; i++)
    for (const c of ch) {
      b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, c[i])) * 32767), at);
      at += 2;
    }
  return b;
}
