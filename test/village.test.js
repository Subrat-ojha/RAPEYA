import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCommunity } from '../src/social.js';
import { world } from '../src/geography.js';

const spectator = { x: 15, y: 10, z: 15 };
const person = (x) => ({ g: { position: { x, z: 7 }, rotation: { y: 0 } } });

test('reference coordinates align home and temple with their 3D footprints', () => {
  assert.deepEqual(world(401, 535), [12, 0]);
  const [x, z] = world(343, 434);
  assert.ok(Math.hypot(x - 47, z - 29) < 0.1);
});

test('a dispute involves a pair, influences witnesses and enforces a cooling-off period', () => {
  const {
    locals: [a, b, c],
    update,
  } = createCommunity(
    [person(0), person(1), person(4)],
    () => true,
    () => 0.01,
  );
  a.temper = a.stress = b.stress = 1;
  update(0.05, 0, spectator);
  assert.equal(a.action, 'fight');
  assert.equal(b.partner, a);
  assert.equal(c.action, 'retreat');
  assert.ok(a.affinity.get(b) < 0);
  for (let i = 0; i < 200; i++) {
    update(0.05, 0, spectator);
    if (i > 50) assert.notEqual(a.action, 'fight');
  }
});

test('a nearby visitor gets a greeting; absent visitors leave room for dancing', () => {
  const {
    locals: [a],
    update,
  } = createCommunity(
    [person(0)],
    () => true,
    () => 0.02,
  );
  update(0.05, 0, { x: 0, y: 1.65, z: 8 });
  assert.equal(a.action, 'wave');
  for (let i = 0; i < 45; i++) update(0.05, 0, spectator);
  assert.equal(a.action, 'dance');
});

function fishingTrip(random) {
  const p = person(0);
  p.bank = { x: 0, z: 7, face: { x: 0, z: 10 } };
  const group = createCommunity(
    [p],
    () => true,
    () => random,
  );
  const [a] = group.locals;
  a.market = { x: 4, z: 7 };
  a.shelter = { x: -4, z: 7 };
  a.meal = { x: 2, z: 7 };
  return { group, a };
}

test('an angler leaves the bank, sells a catch and returns to cast again', () => {
  const { group, a } = fishingTrip(0.2);
  group.update(6, 0, spectator);
  assert.equal(a.catch, 1);
  assert.ok(a.pos.x > 1);
  group.update(7, 0, spectator);
  assert.equal(a.sales, 1);
  assert.equal(a.catch, 0);
  for (let i = 0; i < 120 && a.action !== 'fish'; i++) group.update(0.5, 0, spectator);
  assert.equal(a.action, 'fish');
  assert.ok(Math.hypot(a.pos.x, a.pos.z - 7) < 0.24);
});

test('rain interrupts fishing without granting a catch', () => {
  const { group, a } = fishingTrip(0.8);
  group.rain = 1;
  group.update(2, 0, spectator);
  assert.equal(a.action, 'walk');
  assert.ok(a.pos.x < -2);
  assert.equal(a.catch, 0);
});

test('an empty net leads to a break and a tea suggestion leads to an actual trip', () => {
  const { group, a } = fishingTrip(0.9);
  group.update(8, 0, spectator);
  assert.equal(a.catch, 0);
  assert.ok(a.pos.z > 7.5);
  group.suggest(a, 'tea', null);
  group.update(5, 0, spectator);
  assert.equal(a.action, 'eat');
  assert.ok(Math.hypot(a.pos.x - 2, a.pos.z - 7) < 0.55);
});
