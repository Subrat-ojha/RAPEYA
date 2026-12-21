import { movement, roomPath } from './multiplayer-protocol.js';
import { createRide } from './ride.js';
import { Group } from 'three';

export function connectRooms(sc, controls, home) {
  const status = document.querySelector('#roomStatus'),
    leave = document.querySelector('#leave'),
    host = document.querySelector('#host'),
    join = document.querySelector('#join'),
    code = document.querySelector('#code');
  const actors = new Map();
  let room = null;
  async function post(body) {
    const response = await fetch(roomPath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      keepalive: body.action === 'leave',
    });
    if (!response.ok) throw Error('Room unavailable');
    return response.json();
  }
  function exit() {
    if (room) post({ ...room, action: 'leave' }).catch(() => {});
    room = null;
    host.disabled = join.disabled = false;
    leave.hidden = true;
    status.textContent = '';
    for (const a of actors.values()) a.root.visible = false;
  }
  async function sync(session) {
    try {
      const data = await post({ ...session, action: 'sync', player: movement(controls.player) });
      if (room !== session) return;
      status.textContent = `Room ${room.code} · ${data.count} connected`;
      for (const a of actors.values()) a.root.visible = false;
      for (const peer of data.peers) {
        let a = actors.get(peer.id);
        if (!a) {
          const root = new Group();
          sc.add(root);
          const ride = createRide(root);
          ride.select('bike');
          ride.dress(peer.id % 2 ? 'rust' : 'green');
          a = { root, ride, p: { ...peer, vehicle: 'bike' } };
          actors.set(peer.id, a);
        }
        a.goal = peer;
        a.root.visible = true;
      }
      setTimeout(() => {
        if (room === session) sync(session);
      }, 135);
    } catch {
      if (room === session) {
        exit();
        status.textContent = 'Disconnected. Rejoin to continue.';
      }
    }
  }
  async function enter(action) {
    host.disabled = join.disabled = true;
    try {
      room = await post({ action, code: code.value.trim().toUpperCase() });
      code.value = room.code;
      leave.hidden = false;
      sync(room);
    } catch {
      exit();
      status.textContent = 'Check the room code and use the same local server.';
    }
  }
  host.onclick = () => enter('create');
  join.onclick = () => enter('join');
  leave.onclick = exit;
  window.addEventListener('pagehide', exit);
  return (dt) => {
    if (!room) return;
    for (const { root, p, goal, ride } of actors.values()) {
      if (!root.visible) continue;
      const f = 1 - Math.exp(-15 * dt);
      p.x += (goal.x - p.x) * f;
      p.z += (goal.z - p.z) * f;
      p.yaw = goal.yaw;
      p.speed = goal.speed;
      p.riding = goal.riding;
      if (goal.swimming) {
        p.swimY = p.swimming ? p.swimY + (goal.swimY - p.swimY) * f : goal.swimY;
        p.swimPitch = p.swimming ? p.swimPitch + (goal.swimPitch - p.swimPitch) * f : goal.swimPitch;
      }
      p.swimming = goal.swimming;
      ride.vehicle.visible = p.riding;
      const floor = p.swimming ? 0 : goal.wadeY ?? (goal.level || home.floor(p.x, p.z));
      ride.update(p, floor, p.speed * dt, 0, false, false, true);
    }
  };
}
