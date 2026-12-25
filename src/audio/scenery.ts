import { PLACES_BY_NAME, type Place, type PlaceId } from './ambience';
import { takeOf, takesOf } from './bank';
import { getMixer, type Mixer } from './engine';
import { sound } from './sfx';

/**
 * Lets a place be heard: beds that never stop, and now and then something out of sight. With two
 * at one screen, each place keeps to its own half.
 */
interface Bed {
  src: AudioBufferSourceNode;
  level: GainNode;
  want: number;
}

class Scene {
  private readonly beds = new Map<string, Bed>();
  private readonly due = new Map<string, number>();

  constructor(
    readonly id: PlaceId,
    readonly side: number,
    private readonly m: Mixer,
  ) {}

  private get place(): Place {
    return PLACES_BY_NAME[this.id];
  }

  tick(now: number): void {
    const { m, place } = this;
    for (const [id, want] of Object.entries(place.beds)) {
      if (this.beds.has(id)) continue;
      if (!takesOf(id)) continue;
      const take = takeOf(id, 0);
      const src = m.ctx.createBufferSource();
      src.buffer = take;
      src.loop = true;
      // Never quite the same bed, and never from its start.
      src.playbackRate.value = 0.94 + Math.random() * 0.12;
      const level = m.ctx.createGain();
      level.gain.value = 0;
      level.gain.setTargetAtTime(want * (this.side ? 0.72 : 1), now, 1.1);
      const pan = m.ctx.createStereoPanner();
      pan.pan.value = this.side ? this.side * 0.6 : (Math.random() - 0.5) * 0.5;
      src.connect(level).connect(pan).connect(m.world);
      src.start(now, Math.random() * take.duration);
      this.beds.set(id, { src, level, want });
    }
    for (const [id, [least, most]] of Object.entries(place.far)) {
      const next = this.due.get(id);
      if (next !== undefined && now < next) continue;
      // The first one comes early, so that a new place says its name.
      const wait = next === undefined ? least * 0.4 : least;
      this.due.set(id, now + wait + Math.random() * (most - least));
      if (next === undefined) continue;
      sound(id, {
        to: 'world',
        pan: this.side ? this.side * (0.3 + Math.random() * 0.5) : Math.random() * 1.6 - 0.8,
        vol: 0.6 + Math.random() * 0.5,
        far: Math.random() * 0.35,
        hall: place.hall,
        wet: 1.4,
      });
    }
  }

  end(now: number): void {
    for (const b of this.beds.values()) {
      b.level.gain.cancelScheduledValues(now);
      b.level.gain.setTargetAtTime(0, now, 0.7);
      b.src.stop(now + 5);
    }
  }
}

const wanted = new Map<number, PlaceId>();
const scenes = new Map<number, Scene>();

/** Says what is around: `side` is 0, or -1 and 1 for the halves of a split screen. */
export function scenery(place: PlaceId | null, side = 0): void {
  if (side === 0) wanted.clear();
  else wanted.delete(0);
  if (place) wanted.set(side, place);
}

export function tendScenery(now: number): void {
  const m = getMixer();
  if (!m) return;
  for (const [side, s] of scenes)
    if (wanted.get(side) !== s.id) {
      s.end(now);
      scenes.delete(side);
    }
  for (const [side, id] of wanted) if (!scenes.has(side)) scenes.set(side, new Scene(id, side, m));
  for (const s of scenes.values()) s.tick(now);
}
