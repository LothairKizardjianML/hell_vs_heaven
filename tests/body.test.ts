import { describe, expect, it } from 'vitest';
import { makeBody, moveBody, onPlatformOnly, touchesHazard } from '../src/sim/body';
import { TileMap } from '../src/sim/tilemap';

const map = TileMap.parse(
  ['..........', '..........', '....--....', '..........', '#........#', '##########'],
  true,
);

describe('moveBody', () => {
  it('lands on solid ground', () => {
    const b = makeBody(40, 60, 12, 24);
    for (let i = 0; i < 60; i++) {
      b.vy += 0.4;
      moveBody(map, b);
    }
    expect(b.y).toBe(80);
    expect(b.grounded).toBe(true);
  });

  it('stops at walls, even at very high speed', () => {
    const b = makeBody(80, 80, 12, 10);
    b.vx = 500;
    moveBody(map, b);
    expect(b.x).toBe(9 * 16 - 6);
    expect(b.wall).toBe(1);
  });

  it('jumps up through a platform and then lands on it', () => {
    const b = makeBody(80, 70, 12, 10);
    b.vy = -9;
    for (let i = 0; i < 80; i++) {
      b.vy += 0.4;
      moveBody(map, b);
    }
    expect(b.y).toBe(32);
    expect(onPlatformOnly(map, b)).toBe(true);
  });

  it('falls through a platform while dropping', () => {
    const b = makeBody(80, 32, 12, 10);
    b.drop = 8;
    for (let i = 0; i < 60; i++) {
      b.vy += 0.4;
      moveBody(map, b);
    }
    expect(b.y).toBe(80);
  });

  it('stays grounded at rest without gravity', () => {
    const b = makeBody(40, 80, 12, 24);
    moveBody(map, b);
    expect(b.grounded).toBe(true);
  });

  it('feels hazards only below their surface', () => {
    const lava = TileMap.parse(['...', '^^^'], true);
    expect(touchesHazard(lava, makeBody(24, 18, 12, 10))).toBe(false);
    expect(touchesHazard(lava, makeBody(24, 26, 12, 10))).toBe(true);
  });
});
