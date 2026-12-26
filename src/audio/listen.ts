import { saveSettings, settings } from '../core/settings';
import { PLACES_BY_NAME, type PlaceId } from './ambience';
import { bankState, onMade, takesOf } from './bank';
import { fixHeat, fixLate, music, type TrackId } from './conductor';
import { MATTER, armSound, first, matterOf, type Say } from './cues';
import { VOLUMES, duck, getMixer, setHurt, setVolume, unlockAudio } from './engine';
import { PIECES } from './music/pieces';
import { presence, type Piece } from './music/score';
import { scenery } from './scenery';
import { Drones, sound } from './sfx';
import { SHELVES, SOUNDS } from './sounds';
import { ELEMENTS } from './sounds/magic';
import type { HallId } from './synth/halls';

/**
 * The listening room, at `/?listen`. Every sound, place and piece of music on its own, just as the
 * game plays it, and a way to write down what is wrong with it.
 */

const STYLE = `
.room { position: fixed; inset: 0; overflow: auto; background: #0b0908; color: #cfc4ae;
  font: 15px/1.45 Georgia, 'Times New Roman', serif; }
.room main { max-width: 1060px; margin: 0 auto; padding: 28px 24px 120px; }
.room h1 { font-size: 26px; font-weight: normal; margin: 0 0 4px; color: #eadcb8; }
.room h2 { font-size: 19px; font-weight: normal; margin: 40px 0 10px; padding-top: 14px;
  border-top: 1px solid #3a3024; color: #eadcb8; }
.room p { margin: 4px 0 12px; max-width: 68ch; color: #9c917c; }
.room a { color: #d9a860; }
.room button, .room select, .room input[type='search'], .room textarea { font: inherit;
  color: inherit; background: #17120e; border: 1px solid #40352a; border-radius: 2px; padding: 3px 10px; }
.room button { cursor: pointer; }
.room button:hover { border-color: #8a7248; color: #fff2d0; }
.room button:focus-visible, .room input:focus-visible, .room select:focus-visible {
  outline: 2px solid #d9a860; outline-offset: 1px; }
.room button[aria-pressed='true'] { background: #3b2a16; border-color: #c08a3c; color: #ffe9bd; }
.room .bar { position: sticky; top: 0; z-index: 1; background: #0b0908; display: flex; flex-wrap: wrap;
  gap: 8px 22px; align-items: center; padding: 10px 0; border-bottom: 1px solid #3a3024; }
.room label { display: inline-flex; gap: 8px; align-items: center; }
.room input[type='range'] { accent-color: #c08a3c; width: 130px; }
.room .row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding: 3px 0; }
.room .row > .name { width: 250px; font-family: ui-monospace, Menlo, monospace; font-size: 13px; }
.room .row.missing { opacity: 0.45; }
.room .takes button { padding: 1px 8px; min-width: 28px; }
.room .takes { display: inline-flex; flex-wrap: wrap; gap: 4px; }
.room .note { flex: 1; min-width: 150px; background: none; border: 0; border-bottom: 1px solid #40352a;
  color: #ffd9a0; font: inherit; }
.room details { margin: 6px 0; }
.room summary { cursor: pointer; padding: 4px 0; color: #dccba4; font-size: 17px; }
.room textarea { width: 100%; box-sizing: border-box; min-height: 110px; }
.room .set { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; }
`;

type Child = Node | string;
function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
}
const press = (b: HTMLElement, on: boolean): void => b.setAttribute('aria-pressed', String(on));

/** Buttons of which one is on, or none. */
function choice(
  names: Record<string, string>,
  pick: (id: string | null) => void,
  start: string | null = null,
): HTMLElement {
  const set = el('div', { className: 'set' });
  for (const [id, label] of Object.entries(names)) {
    const b = el('button', { textContent: label });
    press(b, id === start);
    b.onclick = () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      for (const o of set.children) press(o as HTMLElement, false);
      press(b, on);
      pick(on ? id : null);
    };
    set.append(b);
  }
  return set;
}

const slider = (label: string, value: number, change: (v: number) => void): HTMLElement => {
  const input = el('input', { type: 'range', min: '0', max: '1', step: '0.01' });
  input.value = String(value);
  input.oninput = () => change(Number(input.value));
  return el('label', {}, label, input);
};

const tick = (label: string, change: (v: boolean) => void): HTMLElement => {
  const c = el('input', { type: 'checkbox' });
  c.onchange = () => change(c.checked);
  return el('label', {}, c, label);
};

const TRACKS: Record<TrackId, string> = {
  menu: 'Title: the Fall',
  hell: 'Hell hunts',
  heaven: 'Heaven hunts',
  moloch: 'Moloch, a lord of Hell',
  vexa: 'Vexa',
  cerberus: 'Cerberus',
  gargoyle: 'The gargoyle',
  dragon: 'The dragon',
  justicar: 'Justicar, a lord of Heaven',
  seraphine: 'Seraphine',
  wheel: 'The wheel of eyes',
  ram: 'The ram with the halo',
  archangel: 'The archangel',
  arena: 'The duel',
  last: 'The last round',
};

const NOTES = 'hvh-listening-notes';

export function showListeningRoom(canvas: HTMLElement): void {
  canvas.style.display = 'none';
  document.title = 'Listening room';
  let hall: HallId | 'dry' = 'cathedral';
  const hear = (s: Say, more: { take?: number } = {}): void => {
    unlockAudio();
    // On the very first click the sound system still has to wake up.
    window.setTimeout(
      () => sound(s.id, { ...s, ...more, hall: hall === 'dry' ? undefined : hall }),
      getMixer()?.ctx.state === 'running' ? 0 : 150,
    );
  };

  const state = el('span', { textContent: 'Making sounds' });
  const main = el('main');
  const root = el('div', { className: 'room' }, el('style', { textContent: STYLE }), main);
  main.append(
    el('h1', { textContent: 'Listening room' }),
    el(
      'p',
      {},
      'Everything in the game that can be heard, one thing at a time. ',
      el('a', { href: location.pathname, textContent: 'Back to the game' }),
    ),
  );

  // Volumes, the hall and the filter stay in reach.
  const names = { sfx: 'Effects', music: 'Music', ambience: 'Surroundings' };
  const halls = el('select');
  for (const [id, label] of Object.entries({
    cathedral: 'Cathedral',
    keep: 'Keep',
    cavern: 'Cavern',
    cliff: 'Open cliff',
    dry: 'No echo',
  }))
    halls.append(el('option', { value: id, textContent: label }));
  halls.onchange = () => void (hall = halls.value as HallId | 'dry');
  const search = el('input', { type: 'search', placeholder: 'Find a sound by name' });
  search.setAttribute('aria-label', 'Find a sound by name');
  main.append(
    el(
      'div',
      { className: 'bar' },
      ...VOLUMES.map((kind) =>
        slider(names[kind], settings[kind], (v) => {
          settings[kind] = v;
          setVolume(kind, v);
          saveSettings();
        }),
      ),
      el('label', {}, 'Echo', halls),
      search,
      state,
    ),
  );

  // Music.
  const parts = el('div', { className: 'set' });
  const now = el('span');
  let heat = 0.3;
  const out = new Set<number>();
  let fromScore = false;
  let track: TrackId | null = null;
  const start = (id: TrackId | null): void => {
    unlockAudio();
    // Leaving parts out takes a new start, so the old performance has to end first.
    music.play(null);
    music.leaveOut(fromScore || out.size ? new Set(out) : null);
    fixHeat(heat);
    if (id) window.setTimeout(() => track === id && music.play(id), 220);
    window.setTimeout(() => scenery(place), 240);
  };
  const showParts = (): void => {
    parts.replaceChildren();
    if (!track) return;
    const piece: Piece = PIECES[track];
    piece.parts.forEach((p, i) => {
      const b = el('button', { textContent: `${p.who}${p.role ? `, ${p.kind}` : ` ${p.kind}`}` });
      b.style.opacity = presence(p, heat) > 0.05 ? '1' : '0.45';
      press(b, !out.has(i));
      b.onclick = () => {
        if (!out.delete(i)) out.add(i);
        press(b, !out.has(i));
        start(track);
      };
      parts.append(b);
    });
  };
  main.append(
    el('h2', { textContent: 'Music' }),
    el('p', {
      textContent:
        'Heat is how fierce the fight is. The game sets it from the number of foes, how near they are, and the blows that land. The hunts and the duel have a calm and a heated recording. Played from the score instead, by synthesized instruments, every part can be left out with a click, and those that are faded wait for more heat.',
    }),
    el('p', {
      textContent:
        'The musicians were recorded for Sonatina Symphonic Orchestra by Mattias Westlund and others (CC Sampling Plus 1.0), and for VSCO 2 Community Edition and VCSL by Versilian Studios (CC0).',
    }),
    choice(TRACKS, (id) => {
      track = id as TrackId | null;
      out.clear();
      start(track);
      showParts();
    }),
    el(
      'div',
      { className: 'row' },
      slider('Heat', heat, (v) => {
        heat = v;
        fixHeat(v);
        [...parts.children].forEach((b, i) => {
          const piece: Piece = PIECES[track!];
          (b as HTMLElement).style.opacity = presence(piece.parts[i], v) > 0.05 ? '1' : '0.45';
        });
      }),
      tick('second half of a boss', (v) => {
        fixLate(v);
        start(track);
      }),
      tick('play from the score', (v) => {
        fromScore = v;
        start(track);
      }),
      slider('Wounds', 0, (v) => {
        unlockAudio();
        setHurt(v * 0.8);
      }),
      el('button', {
        textContent: 'Fall silent for a great moment',
        onclick: () => duck(0.02, 2, 2),
      }),
      now,
    ),
    parts,
  );

  // Places.
  let place: PlaceId | null = null;
  const places = Object.fromEntries(
    Object.keys(PLACES_BY_NAME).map((id) => [id, id.replace('.', ', ')]),
  );
  main.append(
    el('h2', { textContent: 'Places' }),
    el('p', {
      textContent:
        'Beds of wind, fire and water, with something out of sight now and then. Give each about half a minute.',
    }),
    choice(places, (id) => {
      place = id as PlaceId | null;
      unlockAudio();
      music.play(track);
      scenery(place);
    }),
  );

  // Blows, put together as the game does it.
  const blow = { arm: 'greatsword', on: 'flesh', heavy: false, crit: false, element: 'none' };
  const arms = Object.keys(SOUNDS)
    .filter((id) => /^blow\.\w+\.heavy$/.test(id))
    .map((id) => id.split('.')[1]);
  blow.arm = arms[0];
  const matters = [...new Set([...Object.values(MATTER), 'stone', 'mail'])];
  const pick = (
    label: string,
    list: readonly string[],
    change: (v: string) => void,
  ): HTMLElement => {
    const s = el('select');
    for (const v of list) s.append(el('option', { value: v, textContent: v }));
    s.onchange = () => change(s.value);
    return el('label', {}, label, s);
  };
  const strike = (): void => {
    hear({ id: armSound('swing', blow.arm, blow.heavy) });
    const land = blow.heavy ? 0.16 : 0.1;
    const layers: Say[] = [
      { id: armSound('blow', blow.arm, blow.heavy) },
      { id: first(`matter.${blow.on}`, 'matter.flesh') },
    ];
    if (blow.heavy) layers.push({ id: 'blow.weight' });
    if (blow.crit) layers.push({ id: 'blow.crit' });
    if (blow.element !== 'none')
      layers.push({ id: `${matterOf(blow.element, 'hell')}.hit`, vol: 0.8 });
    for (const s of layers) hear({ ...s, after: land });
  };
  main.append(
    el('h2', { textContent: 'A blow' }),
    el('p', {
      textContent: 'A swing, what it meets and how hard, put together just as a fight does it.',
    }),
    el(
      'div',
      { className: 'row' },
      pick('Weapon', arms, (v) => (blow.arm = v)),
      pick('on', matters, (v) => (blow.on = v)),
      pick('with', ['none', ...ELEMENTS], (v) => (blow.element = v)),
      tick('heavy', (v) => (blow.heavy = v)),
      tick('critical', (v) => (blow.crit = v)),
      el('button', { textContent: 'Strike', onclick: strike }),
      el('button', {
        textContent: 'Strike six times',
        onclick: () => {
          for (let i = 0; i < 6; i++) window.setTimeout(strike, i * (blow.heavy ? 620 : 340));
        },
      }),
    ),
  );

  // Every sound by name.
  let notes: Record<string, string> = {};
  try {
    notes = JSON.parse(localStorage.getItem(NOTES) ?? '{}') as Record<string, string>;
  } catch {
    // Unreadable notes are no notes.
  }
  const summary = el('textarea', { readOnly: true });
  summary.setAttribute('aria-label', 'Your notes');
  const writeNotes = (): void => {
    summary.value = Object.entries(notes)
      .map(([id, n]) => `${id}: ${n}`)
      .join('\n');
    try {
      localStorage.setItem(NOTES, JSON.stringify(notes));
    } catch {
      // They still stand on the page.
    }
  };
  writeNotes();

  const drones = new Drones();
  const going = new Set<string>();
  window.setInterval(() => {
    for (const id of going) drones.hold(id, id, 1);
    drones.step();
  }, 100);

  const rows: { id: string; row: HTMLElement; shelf: HTMLDetailsElement }[] = [];
  main.append(
    el('h2', { textContent: 'Every sound' }),
    el('p', {
      textContent:
        'Play goes through the takes in the order of the game. A number plays one take. Write what is wrong next to a sound, and it is added to your notes at the bottom of the page.',
    }),
  );
  for (const [name, book] of Object.entries(SHELVES)) {
    const shelf = el(
      'details',
      {},
      el('summary', { textContent: `${name} (${Object.keys(book).length})` }),
    );
    for (const [id, recipe] of Object.entries(book)) {
      const row = el(
        'div',
        { className: 'row' },
        el('span', { className: 'name', textContent: id }),
      );
      if (recipe.loop) {
        const b = el('button', { textContent: 'Play' });
        press(b, false);
        b.onclick = () => {
          unlockAudio();
          takesOf(id);
          if (!going.delete(id)) going.add(id);
          press(b, going.has(id));
        };
        row.append(b);
      } else {
        const takes = el('span', { className: 'takes' });
        for (let i = 0; i < recipe.takes; i++)
          takes.append(
            el('button', { textContent: `${i + 1}`, onclick: () => hear({ id }, { take: i }) }),
          );
        row.append(
          el('button', { textContent: 'Play', onclick: () => hear({ id }) }),
          el('button', {
            textContent: '8 in a row',
            onclick: () => {
              for (let i = 0; i < 8; i++) window.setTimeout(() => hear({ id }), i * 170);
            },
          }),
          takes,
        );
      }
      const note = el('input', { className: 'note', placeholder: 'Note', value: notes[id] ?? '' });
      note.setAttribute('aria-label', `Note about ${id}`);
      note.oninput = () => {
        if (note.value) notes[id] = note.value;
        else delete notes[id];
        writeNotes();
      };
      row.append(note);
      shelf.append(row);
      rows.push({ id, row, shelf });
    }
    main.append(shelf);
  }
  search.oninput = () => {
    const q = search.value.trim().toLowerCase();
    const open = new Set<HTMLDetailsElement>();
    for (const { id, row, shelf } of rows) {
      const fits = id.includes(q);
      row.style.display = fits ? '' : 'none';
      if (fits) open.add(shelf);
    }
    for (const { shelf } of rows) shelf.open = q !== '' && open.has(shelf);
  };
  main.append(
    el('h2', { textContent: 'Your notes' }),
    summary,
    el(
      'div',
      { className: 'set' },
      el('button', {
        textContent: 'Copy notes',
        onclick: () => {
          summary.select();
          void navigator.clipboard?.writeText(summary.value);
        },
      }),
    ),
  );

  for (const kind of VOLUMES) setVolume(kind, settings[kind]);
  const report = (): void => {
    const s = bankState();
    state.textContent = s.busy
      ? `Making sounds: ${s.made} so far`
      : `All ${s.made} takes are ready, ${Math.round(s.bytes / 1e6)} MB`;
    for (const { id, row } of rows)
      row.classList.toggle('missing', !SOUNDS[id].spare && !takesOf(id));
  };
  // Pieces arrive in quick succession. Twice a second is often enough to say so.
  let due = 0;
  onMade(() => {
    if (!due)
      due = window.setTimeout(() => {
        due = 0;
        report();
      }, 500);
  });
  report();
  window.setInterval(() => {
    now.textContent = music.playing
      ? `Playing ${TRACKS[music.playing]}, part ${music.section}`
      : '';
  }, 400);
  // Any click wakes the sound system.
  root.addEventListener('pointerdown', () => void unlockAudio());
  root.addEventListener('keydown', () => void unlockAudio());
  document.body.append(root);
}
