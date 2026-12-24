/** The audio graph shared by effects and music. Nothing here loads a file. */
export interface Mixer {
  ctx: AudioContext;
  sfx: GainNode;
  music: GainNode;
  /** Send for echo and room. */
  wet: GainNode;
  noise: AudioBuffer;
}

let mixer: Mixer | null = null;
const volume = { sfx: 0.7, music: 0.5 };

/** Browsers only allow sound after a key press or click, so this is called from one. */
export function unlockAudio(): Mixer | null {
  if (mixer) {
    if (mixer.ctx.state === 'suspended') void mixer.ctx.resume();
    return mixer;
  }
  if (typeof AudioContext === 'undefined') return null;
  const ctx = new AudioContext();
  const out = ctx.createDynamicsCompressor();
  out.threshold.value = -14;
  out.ratio.value = 5;
  out.connect(ctx.destination);

  const sfx = ctx.createGain();
  const music = ctx.createGain();
  sfx.gain.value = volume.sfx;
  music.gain.value = volume.music;
  sfx.connect(out);
  music.connect(out);

  // A room made of decaying noise.
  const length = Math.floor(ctx.sampleRate * 1.8);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3);
  }
  const room = ctx.createConvolver();
  room.buffer = impulse;
  const wet = ctx.createGain();
  wet.gain.value = 0.4;
  wet.connect(room);
  room.connect(music);

  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const n = noise.getChannelData(0);
  for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;

  mixer = { ctx, sfx, music, wet, noise };
  return mixer;
}

export const getMixer = (): Mixer | null => mixer;

export function setVolume(kind: 'sfx' | 'music', v: number): void {
  volume[kind] = v;
  if (mixer) mixer[kind].gain.setTargetAtTime(v, mixer.ctx.currentTime, 0.05);
}
