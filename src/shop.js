import * as T from 'three';
import { stride } from './human.js';
import { load, save } from './save.js';

export function createShop({ sc, keeper, home, bx, M, ctex }) {
  const slats = ctex(256, 256, (g) => {
    g.fillStyle = '#597377';
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 8) {
      g.fillStyle = '#263538';
      g.fillRect(0, y, 256, 2);
      g.fillStyle = '#a3aeab';
      g.fillRect(0, y + 2, 256, 1);
    }
  });
  const shutter = bx(6.66, 1, 0.055, M(0xffffff, { map: slats }), 0, 2.85, 2.34);
  const canvas = ctex(256, 64, (g) => {
    for (let x = 0; x < 256; x += 16) {
      g.fillStyle = x % 32 ? '#226961' : '#f4dda8';
      g.fillRect(x, 0, 16, 64);
    }
  });
  const shade = M(0xffffff, { map: canvas });
  const awning = bx(6.9, 0.055, 1, shade, 0, 2.85, 2.4);
  awning.rotation.x = 0.07;
  const grillCover = bx(6, 0.06, 4, shade, -11, 2.85, 5);
  grillCover.rotation.x = 0.07;
  for (const x of [-14, -8]) for (const z of [3, 7])
    bx(0.065, 2.85, 0.065, M(0x724429), x, 1.425 - (z - 5) * 0.07, z);
  // The side exit bypasses the counter. A single distance makes a mid-trip reversal continuous.
  const path = new T.CurvePath();
  let previous = new T.Vector3(0.6, 0.3, 0.8);
  for (const [x, y, z] of [
    [-2.95, 0.3, 0.76], [-3.25, 0.3, 1.44], [-3.8, 0.3, 1.44], [-4.12, 0, 1.44],
    [-4.08, 0, 5.2], [-2.9, 0, 6.9], [4, 0, 7.46], [home.origin, 0, 7.46],
    [home.origin, 0, 5.9], [home.origin, .608, 4.3], [home.origin, .608, .46], [home.origin + 1.9, .608, .46],
  ]) {
    const end = new T.Vector3(x, y, z);
    path.add(new T.LineCurve3(previous, end));
    previous = end;
  }
  const length = path.getLength();
  const pos = keeper.g.position;
  pos.copy(path.curves[0].v1);
  const sideDoor = bx(0.08,2.25,1.14,M(0xffffff,{map:slats}),-3.54,1.425,1.46);
  let distance = 0, usingDoor = false, serving = 0, visits = load('babaVisits', 0);
  function talk() {
    serving = 3;
    save('babaVisits', ++visits);
    if (distance === length) return 'Baba: Sit with me, Subrat. Tell me about your day.';
    if (distance > 0) return 'Baba: Walk with me, Subrat.';
    return visits === 1 ? 'Baba: Subrat! Seeds on the right, produce on the left.'
      : 'Baba: Back again? How are your rice beds coming along?';
  }
  function update(t, dt, sim) {
    const { hour, rain } = sim;
    const goingHome = hour < 6.4 || hour >= 20;
    if (sim.jumped && (hour >= 7 || hour < 6.4)) {
      distance = goingHome ? length : 0;
      pos.copy(goingHome ? previous : path.curves[0].v1);
    }
    const doorZone = pos.x === home.origin && pos.z > .15 && pos.z < 3.35;
    const wait = doorZone && !home.admit();
    if (usingDoor && !doorZone) home.release();
    usingDoor = doorZone;
    const old = distance;
    if (!wait) distance = T.MathUtils.clamp(old + (goingHome ? 1 : -1) * dt * (rain ? 1.65 : 1.28), 0, length);
    const dx = pos.x, dz = pos.z;
    if (distance !== old) pos.copy(path.getPoint(distance / length));
    sideDoor.position.z += ((distance > 2.7 && distance < 6.4 ? 0.26 : 1.46) - sideDoor.position.z) * Math.min(1, dt * 8);
    sim.shopOpen = distance === 0 && hour >= 7 && hour < 20;
    const sleeping = distance === length && (hour >= 22.5 || hour < 5);
    keeper.g.visible = !sleeping;
    const dinner = distance === length && hour >= 20 && hour < 21.3;
    keeper.goal = sleeping ? 'Asleep' : dinner ? 'Family dinner' : distance === length ? 'At home' : distance > 0
      ? goingHome ? 'Walking home' : 'Walking to the shop' : sim.shopOpen ? 'Serving customers' : 'Opening up';
    const travelled = Math.abs(distance - old);
    const swing = stride(keeper, travelled, travelled ? travelled / dt : 0);
    const turn = (travelled ? Math.atan2(pos.x - dx, pos.z - dz) : distance === 0 ? 0 : -Math.PI / 2) - keeper.g.rotation.y;
    keeper.g.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 9);
    serving = Math.max(0, serving - dt);
    const working = distance === 0;
    keeper.arm.rotation.x = serving ? -1.3 : working ? -0.82 + 0.22 * Math.sin(t * 2) : swing - 0.14;
    keeper.other.rotation.x = working ? -0.64 : -swing - 0.14;
    keeper.el.rotation.x = dinner ? -1.65 + Math.sin(t * 2) * 0.58 : working ? -0.63 + 0.3 * Math.sin(t * 3) : -0.27;
    if (dinner) keeper.arm.rotation.x = -0.92;
    keeper.faceState.talking = serving > 0;
    keeper.head.rotation.y = 0.24 * Math.sin(t * 0.9);
    keeper.head.rotation.x = serving ? 0.13 * Math.sin(t * 5) : working ? 0.23 : 0;
    const shadeNeeded = rain > 0 || sim.weather === 'summer';
    const blend = 1 - Math.exp(-dt * 3);
    shutter.scale.y += ((sim.shopOpen ? 0.08 : 2.63) - shutter.scale.y) * blend;
    shutter.position.y = 2.92 - shutter.scale.y / 2;
    awning.scale.z += ((shadeNeeded ? 4.28 : 0.25) - awning.scale.z) * blend;
    awning.position.set(0, 2.85 - awning.scale.z * 0.035, 2.4 + awning.scale.z / 2);
    grillCover.visible = shadeNeeded;
  }
  return { update, talk, moving: [shutter, sideDoor, awning, grillCover] };
}
