import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCommunity } from '../src/social.js';
import { makeRoutine } from '../src/routines.js';
import { world, shiv, radha, gramadebati, basudeb, padmabati, northAngle } from '../src/geography.js';
import { homeX, upperFloor, roofHeight } from '../src/housePlan.js';

test('the two stair flights meet on the landing and lead back down from the terrace', () => {
  const path = [];
  for (let i = 0; i < 8; i++) path.push([3.34 + .2*i, .79]);
  path.push([5,.79], [5,1.26], [5,1.73]);
  for (let i = 7; i >= 0; i--) path.push([3.34 + .2*i, 1.73]);
  path.push([3,1.73], [0,1.73]);
  let level = .6;
  for (const [x,z] of path) {
    const next = upperFloor(x,z,level,true);
    assert.ok(next >= level && next - level < .21);
    level = next;
  }
  assert.ok(level >= roofHeight);
  assert.equal(upperFloor(0,-1,level), 3.75);
  assert.equal(upperFloor(3,1.73,level,false), null);
  assert.equal(upperFloor(3,1.73,level,true), roofHeight);
  assert.equal(upperFloor(3,.79,level,true), null);
  assert.equal(upperFloor(4.3,.2,level,true), null);
  assert.equal(upperFloor(4.6,-2,level), null);
  assert.equal(upperFloor(7.6,1,level), null);
  assert.equal(upperFloor(4,1.26,level), null);
  for (const [x,z] of path.reverse()) {
    const next = upperFloor(x,z,level,true);
    assert.ok(next <= level && level - next < .21);
    level = next;
  }
  assert.equal(upperFloor(3,.79,level), undefined);
  assert.ok(level - .6 < .21);
});

const spectator = { x: 15, y: 10, z: 15 };
const person = (x) => ({ g: { position: { x, z: 7 }, rotation: { y: 0 } } });

test('a shift routes around a blocked street and two walkers can pass each other', () => {
  const people = [person(-5), person(5)];
  for (const p of people) {
    const stop = { goal: 'Work', action: 'work', place: { x: -p.g.position.x, z: 7 } };
    p.routine = () => stop;
  }
  const street = (x,z) => Math.abs(x) > 1.5 || Math.abs(z - 7) > 3;
  const group = createCommunity(people, street, () => 0.5);
  for (let i = 0; i < 500; i++) {
    group.update(0.05, {hour: 9, rain: 0}, spectator);
    for (const a of group.locals) assert.ok(street(a.pos.x,a.pos.z));
  }
  assert.deepEqual(group.locals.map(a => a.action), ['work','work']);
  assert.ok(people[0].g.position.x > 4.8 && people[1].g.position.x < -4.8);
});

test('an inaccessible goal leads to a break instead of endless walking in place', () => {
  const p = person(0);
  const stop = {goal:'Shop', action:'work', place:{x:5,z:7}};
  p.routine = () => stop;
  const group = createCommunity([p], x => x < 1, () => 0.5);
  group.update(12, {hour:9, rain:0}, spectator);
  assert.equal(group.locals[0].action,'rest');
  assert.ok(p.g.position.x < 1);
});

test('school, cricket, rain shelter and sleep follow the clock and rain interrupts play', () => {
  const p = person(-18.7);
  p.job = 'student';
  const group = createCommunity([p], () => true, () => 0.5);
  const [a] = group.locals;
  const advance = (hour,rain,seconds) => group.update(seconds,{hour,day:1,rain,shopOpen:true},spectator);
  advance(9.5,0,45);
  assert.equal(a.action,'study');
  advance(17.5,0,40);
  assert.equal(a.action,'play');
  advance(17.5,1,0.1);
  assert.equal(a.umbrella,true);
  advance(17.5,1,15);
  assert.equal(a.action,'rest');
  assert.equal(a.umbrella,false);
  advance(23.5,0,35);
  assert.equal(a.action,'sleep');
});

test('daily departures and returns follow the village clock even for staggered routines', () => {
  const task = (job,id) => {
    const routine = makeRoutine({job,id,p:{},energy:.5},()=>true);
    return hour => routine({day:1, hour, shopOpen:hour>=7 && hour<20}).goal;
  };
  const student = task('student',5), farmer = task('farmer',4);
  assert.equal(farmer(5),'Temple');
  assert.equal(student(7.4),'Groceries');
  assert.equal(student(8.99),'Homework');
  assert.equal(student(9),'School');
  assert.equal(student(12),'Lunch');
  assert.equal(farmer(12),'Rice field');
  assert.equal(student(15.99),'School');
  assert.equal(student(16),'Cricket');
  assert.equal(student(18),'Homework');
  assert.equal(task('tailor',2)(18),'Temple');
  assert.equal(student(20),'Dinner at home');
  assert.equal(farmer(23),'Asleep');
});

test('reference coordinates align home and temple with their 3D footprints', () => {
  assert.deepEqual(world(401, 535), [12, 0]);
  const [x, z] = world(343, 434);
  assert.ok(Math.hypot(x - 47, z - 29) < 0.1);
});

test('Radhakrishna is just right of straight ahead when looking out the front gate', () => {
  const right = homeX - radha[0], forward = radha[1] - 6.4;
  assert.ok(right > 0 && forward > 0 && Math.atan2(right, forward) < Math.PI / 12);
});

test('the north-up home map preserves the western temples and northern landmarks', () => {
  const east = ([x,z]) => (x-homeX)*Math.cos(northAngle) - z*Math.sin(northAngle);
  const north = ([x,z]) => -(x-homeX)*Math.sin(northAngle) - z*Math.cos(northAngle);
  assert.ok(east(shiv) < 0 && Math.abs(east(gramadebati)-east(shiv)) < 1);
  assert.ok(north(shiv) > north(gramadebati) && north(gramadebati) > 0);
  assert.ok(north(basudeb) > north(padmabati) && east(padmabati) > east(basudeb));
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
  group.update(4.9, 0, spectator);
  assert.ok(a.seated > 0 && a.seated < 1);
  assert.equal(a.pos.x, 0);
  group.update(2, 0, spectator);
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
