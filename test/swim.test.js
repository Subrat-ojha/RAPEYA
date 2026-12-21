import test from 'node:test';
import assert from 'node:assert/strict';
import { bedAt, breathSeconds, inPond, leaveWater, swim, waterLevel } from '../src/swim.js';
import { movement } from '../src/multiplayer-protocol.js';

function swimmer() {
  const p = { x: 19, z: 21, yaw: Math.PI, riding: false, speed: 0 };
  leaveWater(p);
  return p;
}

test('the home bank slopes from dry ground through wading to swimming depth', () => {
  const p = swimmer();
  assert.equal(inPond(19, 12.8), false);
  assert.equal(inPond(19, 14), true);
  swim(p, bedAt(19, 14), waterLevel(), .05, -1, 0, 0);
  assert.ok(p.wadeY < 0 && !p.swimming);
  swim(p, bedAt(19, 17.2), waterLevel(), .05, 0, 0, 0);
  assert.ok(p.swimming && p.swimY > waterLevel());
  assert.equal(p.wadeY, undefined);
  swim(p, bedAt(19, 14), waterLevel(), .05, 0, 0, 0);
  assert.equal(p.swimming, false);
  leaveWater(p);
  assert.equal(movement(p).wadeY, undefined);
});

test('dive accelerates, clears the bed, floats up and recovers air at either water level', () => {
  for (const wet of [0, 1]) {
    const p = swimmer(), bed = bedAt(p.x, p.z), top = waterLevel(wet);
    const step = vertical => swim(p, bed, top, .05, vertical, 0, 0);
    step(-1);
    const first = p.rise;
    step(-1);
    assert.ok(p.rise < first && first < 0);
    for (let i = 0; i < 100; i++) step(-1);
    assert.ok(p.swimY > bed && p.swimY < bed + 1);
    assert.ok(p.air < breathSeconds);
    const low = p.swimY;
    for (let i = 0; i < 20; i++) step(0);
    assert.ok(p.swimY > low);
    for (let i = 0; i < 120; i++) step(1);
    assert.ok(p.swimY > top && p.swimY < top + .2);
    assert.equal(p.air, breathSeconds);
  }
});

test('looking down while swimming dives; depleted air overrides a held dive', () => {
  const p = swimmer(), top = waterLevel();
  for (let i = 0; i < 60; i++) swim(p, -5, top, 1/60, 0, 1, -.85);
  assert.ok(p.swimY < top);
  p.air = .01;
  for (let i = 0; i < 40; i++) {
    swim(p, -5, top, .05, -1, 1, -.85);
    assert.ok(movement(p)?.swimming);
  }
  assert.ok(p.swimY > top && p.air > 0);
});
