import { MOVES } from '../content/weapons';
import { clamp } from '../core/math';
import type { Enemy, Fighter, GameEvent } from '../sim/entities';
import { TILE } from '../sim/tilemap';
import type { World } from '../sim/world';
import { PLACES_BY_NAME, placeOf, type PlaceId } from './ambience';
import {
  DUCKS,
  FLIGHTS,
  HUMS,
  armSound,
  cues,
  first,
  humOf,
  nameOf,
  speakerOf,
  voiceOf,
  type Say,
  type Speaker,
} from './cues';
import { hurry } from './bank';
import { heat } from './conductor';
import { bossTrack, type TrackId } from './music/pieces';
import { duck, setHurt } from './engine';
import { scenery } from './scenery';
import { Drones, sound } from './sfx';
import { THINGS } from './spells';

/** The part of the world that is in the picture, and where the picture is on the screen. */
interface Camera {
  x: number;
  y: number;
  zoom: number;
}
interface Frame {
  x: number;
  w: number;
  h: number;
}

/** What a foe says. While its own voice is still being made, one of its side stands in. */
const voice = (who: Speaker, what: Parameters<typeof voiceOf>[1], pattern?: string): Say => ({
  id: voiceOf(who, what, pattern),
  or: `any.${who.side}.${what === 'rage' || what === 'wake' ? 'warn' : what}`,
});

const SCREEN = 640;
/** Pixels walked from one footfall to the next, as the running figure is drawn. */
const PACE = 23;

/** What is remembered of a fighter from one step to the next. */
interface Trace {
  walked: number;
  moving: boolean;
  facing: number;
  /** Move whose swing was already heard. */
  swung: boolean;
  ouch: number;
  beat: number;
  rustled: number;
}

interface Beast {
  who: Speaker;
  state: string;
  phase: number;
  ouch: number;
  seen: boolean;
}

/**
 * Listens to one world, for one picture. It turns events into sounds and puts them where they
 * happen, and it hears what no event tells: steps, swings, breath, warnings, and the state of a heart.
 */
export class Ears {
  private readonly drones = new Drones();
  private readonly traces = new Map<number, Trace>();
  private readonly beasts = new Map<number, Beast>();
  private readonly falling = new Set<number>();
  private place: PlaceId;
  private cam: Camera = { x: 0, y: 0, zoom: 1 };
  private frame: Frame = { x: 0, w: SCREEN, h: 360 };
  private t = 0;
  private tension = 0;

  constructor(
    private readonly world: World,
    private readonly side: string,
    /** Share of the sound this picture may make. Less in split screen. */
    private readonly loud = 1,
    /** Whose land this is. */
    private readonly realm = side,
  ) {
    this.place = placeOf('fight', realm);
  }

  /** Says where this is: the kind of a room, or the name of a stage. */
  enter(name: string): void {
    this.place = placeOf(name, this.realm);
    const { hall, beds, far } = PLACES_BY_NAME[this.place];
    hurry('sound', [...Object.keys(beds), ...Object.keys(far)]);
    hurry('hall', [hall]);
  }

  private get split(): boolean {
    return this.frame.w < SCREEN;
  }

  private where(x: number, y: number): { pan: number; far: number } {
    const { cam, frame } = this;
    const sx = ((x - cam.x) * cam.zoom) / frame.w;
    const sy = ((y - cam.y) * cam.zoom) / frame.h;
    // In split screen each half keeps to its own side.
    const middle = (frame.x + clamp(sx, 0, 1) * frame.w) / SCREEN;
    const off = Math.hypot(Math.max(0, -sx, sx - 1) * (frame.w / 360), Math.max(0, -sy, sy - 1));
    return { pan: (middle - 0.5) * (this.split ? 1.5 : 1.3), far: clamp(off * 1.4, 0, 1) };
  }

  private say(s: Say, x: number, y: number, vol = 1): void {
    const { hall, wet } = PLACES_BY_NAME[this.place];
    const { pan, far } = this.where(x, y);
    if (far >= 1) return;
    sound(s.id, {
      pan,
      far,
      hall,
      wet: wet * (s.wet ?? 1),
      vol: (s.vol ?? 1) * vol * this.loud,
      rate: s.rate,
      after: s.after,
      or: s.or,
    });
  }

  private hum(key: string, id: string, vol: number, x: number, y: number, rate = 1): void {
    const { pan, far } = this.where(x, y);
    this.drones.hold(key, id, vol * this.loud * (1 - far), pan, rate);
  }

  /** Call once a step with what happened in it. */
  step(events: readonly GameEvent[], cam: Camera, frame: Frame): void {
    this.cam = cam;
    this.frame = frame;
    this.t++;
    for (const e of events) this.hear(e);
    for (const f of this.world.fighters) this.follow(f);
    for (const e of this.world.enemies) this.watch(e);
    this.lasting();
    this.drones.step();
    this.mood();
  }

  private hear(e: GameEvent): void {
    // Digging is told many times a second.
    if (e.type === 'dig' && e.n === 0 && this.world.frame % 14 >= 7) return;
    for (const s of cues(e, this.world, e.type === 'lava' ? this.realm : this.side))
      this.say(s, e.x, e.y);
    const dip = DUCKS[e.type === 'explode' ? e.tag : e.type];
    if (dip) duck(this.split ? Math.max(0.35, dip[0]) : dip[0], dip[1], dip[2]);
    if (e.type === 'hit' && e.tag !== 'burn' && e.tag !== 'fizzle') this.wound(e);
    else if (e.type === 'warn') this.warning(e);
    else if (e.type === 'kill' || e.type === 'bosskill') this.death(e);
    else if (e.type === 'shatter') this.dazed(e);
  }

  private warning(e: GameEvent): void {
    const foe = this.world.enemies.find((o) => o.id === e.id);
    const who = foe
      ? speakerOf(foe)
      : { kind: e.tag, side: this.realm as Speaker['side'], variant: 0 };
    // A prayer for the dead is an event of its own.
    if (foe?.kind === 'mourner' && foe.pattern === 'raise') return;
    this.say({ ...voice(who, 'warn', foe?.pattern) }, e.x, e.y);
  }

  private wound(e: GameEvent): void {
    const f = this.world.fighters.find((o) => o.id === e.id);
    if (f) {
      const trace = this.trace(f);
      this.tension = Math.min(1, this.tension + 0.08 + e.n * 0.006);
      if (this.t < trace.ouch || (e.n < 4 && Math.random() < 0.5)) return;
      trace.ouch = this.t + 26;
      this.say(
        { id: `hurt.${f.faction}`, vol: Math.min(1.15, 0.6 + e.n * 0.03), after: 0.03 },
        e.x,
        e.y,
      );
      return;
    }
    const beast = this.beasts.get(e.id);
    this.tension = Math.min(1, this.tension + 0.03);
    if (!beast || this.t < beast.ouch) return;
    beast.ouch = this.t + (beast.who.kind === 'boss' ? 80 : 18);
    if (beast.who.kind === 'boss' ? e.heavy || e.crit : Math.random() < 0.7)
      this.say({ ...voice(beast.who, 'hurt'), after: 0.02 }, e.x, e.y);
  }

  private death(e: GameEvent): void {
    const beast = this.beasts.get(e.id);
    const who = beast?.who ?? {
      kind: e.type === 'bosskill' ? 'boss' : 'any',
      side: (e.tag === 'heaven' ? 'heaven' : 'hell') as Speaker['side'],
      variant: 0,
    };
    this.say({ ...voice(who, 'death') }, e.x, e.y);
    if (e.type === 'kill') this.say({ id: first(`kill.${who.side}`), after: 0.05 }, e.x, e.y);
    this.beasts.delete(e.id);
  }

  private dazed(e: GameEvent): void {
    if (this.world.fighters.some((f) => f.id === e.id))
      this.say({ id: 'dazed', after: 0.5 }, e.x, e.y);
  }

  private trace(f: Fighter): Trace {
    let t = this.traces.get(f.id);
    if (!t) {
      t = {
        walked: 0,
        moving: false,
        facing: f.facing,
        swung: true,
        ouch: 0,
        beat: 0,
        rustled: 0,
      };
      this.traces.set(f.id, t);
    }
    return t;
  }

  /** Steps, swings, breath and heart of a champion. */
  private follow(f: Fighter): void {
    if (f.state === 'dead') return;
    const m = this.trace(f);
    const [x, y] = [f.x, f.y - f.h / 2];
    const pace = Math.abs(f.vx);
    if (f.hitstop === 0 && f.grounded && f.state === 'free' && pace > 0.4) {
      m.walked += pace;
      if (m.walked >= PACE) {
        m.walked -= PACE;
        const plank = this.world.planks.some(
          (p) =>
            p.state !== 'gone' &&
            Math.abs(f.y - p.ty * TILE) < 4 &&
            f.x > p.tx * TILE - 4 &&
            f.x < (p.tx + p.n) * TILE + 4,
        );
        const id = plank ? 'step.wood' : `step.${f.faction}`;
        this.say({ id, vol: 0.7 + Math.min(0.5, pace * 0.14) }, x, f.y);
      }
    }
    const moving = pace > 0.8 && f.grounded;
    const turned = moving !== m.moving || (moving && f.facing !== m.facing);
    if (turned && f.state === 'free' && f.grounded && this.t >= m.rustled) {
      m.rustled = this.t + 24;
      this.say({ id: 'rustle' }, x, y);
    }
    m.moving = moving;
    m.facing = f.facing;
    if (!moving) m.walked = PACE * 0.6;
    this.swing(f, m, x, y);
    // Wings held open, a charge held back, fire on the skin, light around the body.
    if (f.glide > 2 && !f.grounded && f.vy > 0) this.hum(`glide${f.id}`, 'bed.sky', 2.4, x, y, 1.2);
    if (f.state === 'attack' && f.charge > 6)
      this.hum(
        `charge${f.id}`,
        f.faction === 'hell' ? 'fire.hum' : 'aegis.hum',
        Math.min(1.2, f.charge / 30),
        x,
        y,
        0.8 + f.charge / 60,
      );
    if (f.burn) this.hum(`burn${f.id}`, 'fire.hum', 0.35 + f.burn.stacks * 0.1, x, y, 1.2);
    if (f.aegis > 0) this.hum(`aegis${f.id}`, 'aegis.hum', 1, x, y);
    if (f.dive > 0) this.hum(`dive${f.id}`, 'bed.draft', 3, x, y, 1.4);
    if (f.stats.maxHp > 0) this.heart(f, m);
  }

  /** The swing is heard when the weapon moves, and not when the button is pressed. */
  private swing(f: Fighter, m: Trace, x: number, y: number): void {
    if (f.state !== 'attack') {
      m.swung = true;
      return;
    }
    if (f.moveT <= 1 && f.charge === 0) m.swung = false;
    const move = MOVES[f.moveCls]?.[f.move];
    if (m.swung) {
      // Every further stroke cuts the air as well, a little higher each time.
      const n = f.hitstop ? 0 : (move?.windows.findIndex((w) => w.from - 3 === f.moveT) ?? 0);
      if (n > 0)
        this.say({ id: armSound('swing', f.moveCls, false), vol: 0.75, rate: 1 + n * 0.05 }, x, y);
      return;
    }
    // The swing of a sound peaks some 80 ms in, which is five frames.
    if (!move || f.moveT < Math.max(1, move.startup - 5)) return;
    m.swung = true;
    this.say(
      { id: armSound('swing', f.moveCls, move.heavy), vol: move.heavy ? 1 + f.charge * 0.006 : 1 },
      x,
      y,
    );
    if (move.heavy ? Math.random() < 0.75 : Math.random() < 0.28)
      this.say({ id: `${move.heavy ? 'strain' : 'effort'}.${f.faction}` }, x, y);
    if (f.move === 'low' && f.grounded) this.say({ id: 'graze', after: 0.05 }, x, f.y);
  }

  /** How near a champion is to the end, from 0 to 1. */
  private danger(f: Fighter): number {
    if (this.world.mode === 'run') return clamp(1 - f.hp / (f.stats.maxHp * 0.35), 0, 1);
    return clamp((f.percent - 70) / 80, 0, 1) * (f.stocks <= 1 ? 1 : 0.45);
  }

  private heart(f: Fighter, m: Trace): void {
    const k = this.danger(f);
    // The computer's heart is nobody's business, and with two at one screen each hears both.
    if (k <= 0.05 && f.pact <= 0) return;
    if (this.world.mode === 'arena' && f.slot !== 0 && k <= 0.3) return;
    if (this.t < m.beat) return;
    m.beat = this.t + Math.round(66 - 30 * Math.max(k, f.pact > 0 ? 0.7 : 0));
    this.say({ id: 'heart', vol: 0.45 + 0.65 * Math.max(k, f.pact > 0 ? 0.4 : 0) }, f.x, f.y);
  }

  /** What a foe does without saying so in an event. */
  private watch(e: Enemy): void {
    let b = this.beasts.get(e.id);
    if (!b) {
      b = { who: speakerOf(e), state: e.state, phase: e.phase, ouch: 0, seen: false };
      this.beasts.set(e.id, b);
      hurry('sound', [`${nameOf(b.who)}.`]);
    }
    const y = e.y - e.h / 2;
    if (!b.seen && e.kind === 'boss' && e.state !== 'spawn') {
      // It is met in silence, and it speaks first.
      if (this.where(e.x, y).far === 0) {
        b.seen = true;
        this.say({ ...voice(b.who, 'wake') }, e.x, y);
      }
    }
    if (e.state !== b.state) {
      if (e.state === 'windup' && e.kind === 'hopper')
        this.say({ ...voice(b.who, 'warn') }, e.x, y);
      // Some strike, others let go of what they have gathered and rest at once.
      const strikes =
        e.state === 'strike' ||
        (b.state === 'windup' && (e.state === 'recover' || e.state === 'roam'));
      // The Grave Maw breaks out with an event of its own, and so does whoever a prayer raises.
      if (strikes && e.kind !== 'digger' && e.pattern !== 'raise')
        this.say({ ...voice(b.who, 'attack', e.pattern) }, e.x, y);
      b.state = e.state;
    }
    if (e.kind === 'boss' && e.phase === 2 && b.phase !== 2)
      this.say({ ...voice(b.who, 'rage') }, e.x, y);
    b.phase = e.phase;
  }

  /** Everything that sounds for as long as it is there. */
  private lasting(): void {
    const { world } = this;
    for (const z of world.zones) {
      if (z.kind === 'meteor' && z.age <= z.delay && !this.falling.has(z.id)) {
        // One second of falling, stretched to the time that is left.
        this.falling.add(z.id);
        this.say(
          { id: 'meteor.fall', rate: clamp(60 / Math.max(12, z.delay - z.age), 0.6, 2.4) },
          z.x,
          z.y - 40,
        );
      }
      if (z.age < z.delay) continue;
      const h = humOf(HUMS, z.kind, z.hit.element, this.side);
      if (h) this.hum(`zone${z.id}`, h.id, h.vol, z.x, z.y - 8, h.rate);
    }
    // Of many alike, two are enough.
    const count = new Map<string, number>();
    for (const s of world.shots) {
      if (s.wait > 0) continue;
      const h = humOf(FLIGHTS, s.kind, s.hit.element, this.side);
      if (!h) continue;
      const n = (count.get(h.id) ?? 0) + 1;
      count.set(h.id, n);
      if (n < 3) this.hum(`shot${s.id}`, h.id, h.vol, s.x, s.y, h.rate);
    }
    for (const t of world.things) {
      const h = THINGS[t.kind]?.hum;
      if (h) this.hum(`thing${t.id}`, h.id, h.vol, t.x, t.y - t.h / 2, h.rate);
    }
  }

  /** Tells the orchestra how things stand, and how dull the world has to sound. */
  private mood(): void {
    const { world } = this;
    this.tension *= 0.9965;
    const me = world.fighters[0];
    if (!me) return;
    let k: number;
    let late: TrackId | null = null;
    if (world.mode === 'run') {
      let near = 0;
      for (const e of world.enemies) {
        if (e.thief > 0) continue;
        const d = Math.hypot(e.x - me.x, e.y - me.y);
        const weight =
          e.kind === 'boss'
            ? 5
            : e.elite || e.kind === 'invader'
              ? 2.4
              : e.kind === 'brute'
                ? 1.6
                : 1;
        near += weight * clamp(1.25 - d / 320, 0, 1);
      }
      k = clamp(near / 5, 0, 0.7) + this.tension * 0.35;
      const enraged = world.enemies.find((e) => e.kind === 'boss' && e.phase === 2);
      if (enraged) {
        k = Math.max(k, 0.85);
        late = bossTrack(enraged);
      }
    } else {
      const worst = Math.max(
        ...world.fighters.map((f) => f.percent / 150 + (3 - Math.min(3, f.stocks)) * 0.16),
      );
      k = clamp(worst, 0, 0.75) + this.tension * 0.35;
    }
    heat(this, clamp(k, 0, 1), late);
    scenery(this.place, this.split ? (this.frame.x > 0 ? 1 : -1) : 0);
    // With two at one screen, one player's wounds must not dull the other's world.
    if (!this.split) setHurt(me.state === 'dead' ? 0 : clamp(this.danger(me) * 0.85, 0, 0.8));
  }

  /** Call when this world is left. */
  stop(): void {
    this.drones.stop();
  }
}
