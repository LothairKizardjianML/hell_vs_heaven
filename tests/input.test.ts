import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hasGlyph } from '../src/art/font';
import { B } from '../src/core/buttons';
import { DEFAULT_PAD, mergeKeys, mergePad, resetKeys, settings } from '../src/core/settings';
import { Input } from '../src/input/input';
import { padButtonName, padKind } from '../src/input/pads';

class FakePad {
  connected = true;
  mapping = 'standard';
  axes = [0, 0, 0, 0];
  buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false }));
  vibrationActuator = { playEffect: vi.fn(() => Promise.resolve('complete')) };
  constructor(
    readonly index = 0,
    readonly id = 'Xbox Wireless Controller',
  ) {}
  press(...on: number[]): void {
    this.buttons.forEach((b, i) => (b.pressed = on.includes(i)));
  }
}

let pads: FakePad[];
let target: EventTarget;
let input: Input;

const key = (type: string, code: string): void => {
  target.dispatchEvent(Object.assign(new Event(type), { code }));
};

beforeEach(() => {
  pads = [new FakePad()];
  target = new EventTarget();
  vi.stubGlobal('navigator', { getGamepads: () => pads });
  resetKeys();
  input = new Input(target as unknown as Window);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('controller', () => {
  it('maps every action, with block and the third spell on the triggers', () => {
    const cases: [number, number][] = [
      [0, B.Jump],
      [1, B.Dash],
      [2, B.Attack],
      [3, B.Heavy],
      [4, B.Skill1],
      [5, B.Skill2],
      [6, B.Block],
      [7, B.Skill3],
      [8, B.Bag],
      [12, B.Up],
      [15, B.Right],
    ];
    for (const [button, bit] of cases) {
      pads[0].press(button);
      input.sample();
      expect(input.held[0], `button ${button}`).toBe(bit);
    }
  });

  it('reads a half-pulled trigger that is not reported as pressed', () => {
    pads[0].buttons[7].value = 0.6;
    input.sample();
    expect(input.held[0]).toBe(B.Skill3);
  });

  it('ignores stick drift and small slants', () => {
    pads[0].axes = [0.2, -0.25, 0, 0];
    input.sample();
    expect(input.held[0]).toBe(0);
    pads[0].axes = [0.95, -0.3, 0, 0];
    input.sample();
    expect(input.held[0]).toBe(B.Right);
    pads[0].axes = [0.7, 0.7, 0, 0];
    input.sample();
    expect(input.held[0]).toBe(B.Right | B.Down);
  });

  it('swings a heavy attack where the right stick points', () => {
    pads[0].axes = [-1, 0, 0, -1];
    input.sample();
    expect(input.held[0]).toBe(B.Up | B.Heavy);
  });

  it('gives two pads to two players, and a single one to player two', () => {
    input.solo = false;
    pads[0].press(0);
    input.sample();
    expect(input.held).toEqual([0, B.Jump]);
    pads.push(new FakePad(1));
    pads[1].press(2);
    input.sample();
    expect(input.held).toEqual([B.Jump, B.Attack]);
  });

  it('drives menus with the same buttons whatever the layout', () => {
    settings.pad.Jump = [1];
    settings.pad.Dash = [0];
    pads[0].press(0);
    input.sample();
    expect([input.nav.ok, input.nav.back]).toEqual([true, false]);
    pads[0].press(1);
    input.sample();
    expect([input.nav.ok, input.nav.back]).toEqual([false, true]);
    pads[0].press(9);
    input.sample();
    expect(input.nav.pause).toBe(true);
    input.sample();
    expect(input.nav.pause).toBe(false);
  });

  it('captures the next new button, and keeps it away from the game', () => {
    const got: number[] = [];
    pads[0].press(0);
    input.sample();
    input.capturePad = (n) => got.push(n);
    input.sample();
    expect(got).toEqual([]);
    pads[0].press(3);
    input.sample();
    input.sample();
    expect(got).toEqual([3]);
    expect(input.held[0]).toBe(0);
    pads[0].press();
    input.sample();
    pads[0].press(3);
    input.sample();
    expect(input.held[0]).toBe(B.Heavy);
  });

  it('names buttons for the device used last', () => {
    expect(input.label(0, 'Block')).toBe('E');
    pads[0].press(6);
    input.sample();
    expect(input.label(0, 'Block')).toBe('LT');
    pads[0].press();
    key('keydown', 'KeyF');
    input.sample();
    expect(input.label(0, 'Block')).toBe('E');
    expect(padButtonName(padKind('DualSense Wireless Controller'), 0)).toBe('Cross');
    expect(padButtonName(padKind('Pro Controller (Vendor: 057e)'), 0)).toBe('B');
  });

  it('asks for a pause once when the controller in use goes away', () => {
    pads[0].press(0);
    input.sample();
    target.dispatchEvent(
      Object.assign(new Event('gamepaddisconnected'), { gamepad: { index: 0 } }),
    );
    pads = [];
    input.sample();
    expect(input.nav.lost).toBe(true);
    input.sample();
    expect(input.nav.lost).toBe(false);
  });

  it('shakes only for a player on a controller, and only when wanted', () => {
    const { playEffect } = pads[0].vibrationActuator;
    input.rumble(0, 1, 100);
    expect(playEffect).not.toHaveBeenCalled();
    pads[0].press(0);
    input.sample();
    input.rumble(0, 1, 100);
    expect(playEffect).toHaveBeenCalledTimes(1);
    settings.rumble = false;
    input.rumble(0, 1, 100);
    settings.rumble = true;
    expect(playEffect).toHaveBeenCalledTimes(1);
  });
});

describe('saved keys', () => {
  it('adds new buttons to old saves without using a key twice', () => {
    expect(mergeKeys([{}, {}])[0].Block).toBe('KeyE');
    const [one] = mergeKeys([{ Attack: 'KeyE' }, {}]);
    expect(one.Attack).toBe('KeyE');
    expect(one.Block).toBe('');
  });

  it('finds room for the third spell in saves from before it', () => {
    // The key of the bag used to be where the third spell of the second player is now.
    const old = [
      { Skill1: 'KeyR', Skill2: 'KeyT', Bag: 'KeyQ' },
      { Skill1: 'KeyI', Skill2: 'KeyO', Bag: 'KeyP' },
    ];
    const keys = mergeKeys(old);
    expect(keys[0].Skill3).toBe('KeyY');
    expect(keys[1].Bag).toBe('KeyP');
    const all = keys.flatMap((k) => Object.values(k));
    expect(all).not.toContain('');
    expect(new Set(all).size).toBe(all.length);
    // On a controller it takes one of the two triggers that both used to block.
    expect(mergePad({ Block: [6, 7] })).toMatchObject({ Block: [6], Skill3: [7] });
    expect(mergePad({ Block: [7] }).Skill3).toEqual([]);
    expect(DEFAULT_PAD.Skill3).toEqual([7]);
  });
});

describe('names of keys', () => {
  it('are the signs printed on the keyboard, French ones included', async () => {
    const azerty = new Map([
      ['KeyQ', 'a'],
      ['Semicolon', 'm'],
      ['Quote', 'ù'],
      ['Backslash', '`'],
      ['Digit2', 'é'],
      ['BracketLeft', '¨'],
    ]);
    vi.stubGlobal('navigator', {
      getGamepads: () => pads,
      keyboard: { getLayoutMap: () => Promise.resolve(azerty) },
    });
    const french = new Input(target as unknown as Window);
    await Promise.resolve();
    const names = [...azerty.keys()].map((k) => french.keyName(k));
    // What the typeface lacks goes by the name of its key.
    expect(names).toEqual(['A', 'M', 'ù', '`', 'é', 'BracketLeft']);
  });

  it('can all be written, for any key of an American keyboard', () => {
    for (let c = 0x21; c < 0x7f; c++)
      expect(hasGlyph(String.fromCharCode(c)), String.fromCharCode(c)).toBe(true);
  });
});
