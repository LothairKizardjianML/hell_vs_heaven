/** The audio graph shared by effects and music. Nothing here loads a file. */
export interface Mixer {
  ctx: AudioContext | OfflineAudioContext;
  sfx: GainNode;
  music: GainNode;
  /** Send for echo and room. */
  wet: GainNode;
  /** The much larger hall the music plays in. */
  hall: GainNode;
  noise: AudioBuffer;
}

let mixer: Mixer | null = null;
const volume = { sfx: 0.7, music: 0.5 };

/** Browsers only allow sound after a key press or click, so this is called from one. */
export function unlockAudio(): Mixer | null {
  if (mixer) {
    const { ctx } = mixer;
    if (ctx.state === 'suspended' && ctx instanceof AudioContext) void ctx.resume();
    return mixer;
  }
  if (typeof AudioContext === 'undefined') return null;
  return (mixer = createMixer(new AudioContext()));
}

/** Noise that dies away, as sound does in a room. Late echoes lose their brightness. */
function space(ctx: BaseAudioContext, seconds: number, power: number, dark: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = impulse.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const k = i / length;
      last += (Math.random() * 2 - 1 - last) * (1 - dark * Math.sqrt(k));
      d[i] = last * Math.pow(1 - k, power);
    }
  }
  return impulse;
}

export function createMixer(ctx: AudioContext | OfflineAudioContext): Mixer {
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

  const room = ctx.createConvolver();
  room.buffer = space(ctx, 1.8, 3, 0);
  const wet = ctx.createGain();
  wet.gain.value = 0.4;
  wet.connect(room);
  room.connect(sfx);

  const nave = ctx.createConvolver();
  nave.buffer = space(ctx, 3.4, 2.2, 0.9);
  const hall = ctx.createGain();
  hall.gain.value = 0.85;
  hall.connect(nave);
  nave.connect(music);

  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const n = noise.getChannelData(0);
  for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;

  return { ctx, sfx, music, wet, hall, noise };
}

export const getMixer = (): Mixer | null => mixer;

export function setVolume(kind: 'sfx' | 'music', v: number): void {
  volume[kind] = v;
  if (mixer) mixer[kind].gain.setTargetAtTime(v, mixer.ctx.currentTime, 0.05);
}
