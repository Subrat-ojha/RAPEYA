import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { human, sit, stride, updateFaces } from '../src/human.js';
import { createFamily } from '../src/family.js';
import { beds, homeX } from '../src/housePlan.js';

test('jumping from sleep to dinner puts the family upright in their seats', () => {
  const family = createFamily((x,z,yaw,o) => human(o),homeX);
  for (const hour of [23,20]) family.update(0,.05,{hour,rain:0,jumped:true});
  for (const member of family.members) {
    assert.equal(member.task,'eat');
    assert.equal(member.p.hips.rotation.x,0);
  }
});

test('family members change rooms, share tea, and sleep at night', () => {
  const family = createFamily((x,z,yaw,o) => human(o),homeX);
  function advance(hour) {
    for(let i=0;i<300;i++) family.update(i/20,0.05,{hour,rain:0});
  }
  advance(7.25);
  assert.equal(family.maa.task,'cook');
  assert.equal(family.niece.task,'draw');
  assert.equal(family.satya.task,'work');
  const { satya, desk } = family;
  assert.equal(satya.p.g.position.x, homeX + desk.sx);
  assert.equal(satya.p.g.position.z, desk.sz);
  assert.ok(Math.abs(satya.p.hips.position.y - .1 - desk.seat) < .001);
  assert.equal(family.action(2.95, -7.1), null);
  const tea = family.action(3.54, -7.93);
  assert.match(tea.label,/tea/);
  tea.run();
  advance(7.5);
  assert.equal(family.satya.task,'tea');
  advance(7.75);
  advance(7.9);
  assert.equal(satya.task, 'work');
  assert.equal(satya.p.g.position.x, homeX + desk.sx);
  assert.equal(satya.p.g.position.z, desk.sz);
  advance(21);
  assert.ok(family.members.every(m=>m.task==='eat'));
  advance(23);
  assert.ok(family.members.every(m=>m.task==='sleep' && m.p.faceState.sleeping));
  for (const member of family.members) {
    const bed = member === satya ? beds.satya : member === family.maa ? beds.maa : beds.family;
    const { x, z } = member.p.g.position;
    assert.ok(Math.abs(x - homeX - bed.x) < bed.width / 2);
    assert.equal(z, bed.z);
  }
});

test('distant villagers keep their outfit and recover full detail on approach', () => {
  const actor = human({ sh: 0x2984e2, lg: 0x243149, sk: 0x995633 });
  new Scene().add(actor.g);
  const body = actor.g.children.find(o => o.isSkinnedMesh);
  const near = body.geometry;
  updateFaces(0, new Vector3(20, 1, 0));
  const far = body.geometry;
  assert.ok(far.index.count < near.index.count / 2);
  actor.dress(0xff0000);
  updateFaces(1, new Vector3(2, 1, 0));
  assert.equal(body.geometry, near);
  for (const geo of [near, far]) {
    const colors = geo.attributes.color;
    assert.ok(colors.array.some((v, i) => i % 3 === 0 && v === 1 && colors.array[i+1] === 0 && colors.array[i+2] === 0));
  }
  actor.g.removeFromParent();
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
