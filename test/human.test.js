import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { human, sit, stride } from '../src/human.js';
import { createFamily } from '../src/family.js';

test('family members change rooms, share tea, and sleep at night', () => {
  const family = createFamily((x,z,yaw,o) => human(o),12);
  function advance(hour) {
    for(let i=0;i<300;i++) family.update(i/20,0.05,{hour,rain:0});
  }
  advance(7.25);
  assert.equal(family.maa.task,'cook');
  assert.equal(family.niece.task,'draw');
  assert.equal(family.satya.task,'work');
  const tea = family.action(-3.58,0.88);
  assert.match(tea.label,/tea/);
  tea.run();
  advance(7.5);
  assert.equal(family.satya.task,'tea');
  advance(21);
  assert.ok(family.members.every(m=>m.task==='eat'));
  advance(23);
  assert.ok(family.members.every(m=>m.task==='sleep' && m.p.faceState.sleeping));
});

const foot = (leg) => leg.knee.foot.getWorldPosition(new Vector3());

test('walking alternates the planted foot and lifts the other knee', () => {
  const actor = human({ sh: 0x2984e2, lg: 0x243149, sk: 0x995633 });
  for (let i = 0; i < 2; i++) {
    stride(actor, i ? 0.58 : 0.29, 1.1);
    assert.ok(Math.abs(foot(actor.legs[i]).y - 0.074) < 0.002);
    assert.ok(foot(actor.legs[1 - i]).y > 0.15);
  }
});

test('sitting keeps shoes grounded through the transition on different seat heights', () => {
  for (const seat of [0.4, 0.46, 0.53]) {
    const actor = human({ sh: 0x287c81, lg: 0x3d3341, sk: 0x995633, seat, sit: 1 });
    for (const blend of [0, 0.25, 0.5, 0.75, 1]) {
      sit(actor, blend, 1);
      for (const leg of actor.legs) assert.ok(Math.abs(foot(leg).y - 0.074) < 0.002);
    }
    assert.ok(Math.abs(actor.hips.position.y - seat - 0.1) < 0.001);
  }
});
