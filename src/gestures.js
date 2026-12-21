import { sit, stride as walk } from './human.js';
import * as T from 'three';
import { detail } from './quality.js';

const props = new Map();
function carry(a, kind) {
  const p = a.p;
  if (p.itemKind === kind) return;
  if (p.item) p.item.parent.remove(p.item);
  p.itemKind = kind;
  p.item = null;
  if (!kind) return;
  const key = kind === 'umbrella' ? kind + a.id % 4 : kind;
  if (!props.has(key)) {
    const item = new T.Group();
    function part(geo, color, x, y, z) {
      const m = new T.Mesh(geo, new T.MeshLambertMaterial({color,side:T.DoubleSide}));
      m.position.set(x,y,z);
      item.add(m);
      return m;
    }
    if (kind === 'umbrella') {
      part(new T.SphereGeometry(0.78,12,5,0,Math.PI*2,0,Math.PI/2),[0x173459,0x872331,0x176360,0xb5892e][a.id%4],0,1.97,0).scale.y=0.38;
      part(new T.CylinderGeometry(0.014,0.014,1.36),0x332624,-0.21,1.57,0.2);
    } else if (kind === 'hoe') {
      part(new T.CylinderGeometry(0.023,0.023,1.28),0x805225,0,0,0);
      part(new T.BoxGeometry(0.18,0.04,0.27),0x47433b,0,-0.59,0.115);
    } else if (kind === 'groceries') {
      part(new T.TorusGeometry(0.105,0.015,6,12),0x916936,0,-0.09,0);
      part(new T.BoxGeometry(0.33,0.34,0.24),0xc39656,0,-0.34,0);
      for (const x of [-0.09,0.09]) part(new T.SphereGeometry(0.085,8,6),0x72992d,x,-0.17,0);
    } else if (kind === 'phone') {
      part(new T.BoxGeometry(0.09,0.17,0.02),0x121822,0,0,0);
      part(new T.BoxGeometry(0.076,0.14,0.022),0x72b6cc,0,0,0);
    } else if (kind === 'book') {
      part(new T.BoxGeometry(0.26,0.04,0.33),0x234581,0,0,0);
      part(new T.BoxGeometry(0.24,0.025,0.32),0xefe9df,0,0.025,0);
    }
    props.set(key,item);
  }
  p.item = props.get(key).clone();
  (kind === 'umbrella' ? p.g : p.el.wrist).add(p.item);
}
// Blend joint targets instead of snapping between poses when someone changes their mind.
export function gesture(a, t, dt, distanceSq) {
  // Keep pathfinding continuous and integrate the entire stride between poses.
  a.poseTime = (a.poseTime || 0) + dt;
  a.poseTravel = (a.poseTravel || 0) + a.travel;
  const interval = distanceSq > detail.poses ** 2 ? .4 :
    distanceSq > (detail.poses * .68) ** 2 ? .2 : distanceSq > (detail.poses * .37) ** 2 ? .09 : 0;
  if (a.poseTime < interval && a.poseAction === a.action) return;
  a.poseAction = a.action;
  dt = a.poseTime;
  const travel = a.poseTravel;
  a.poseTravel = a.poseTime = 0;
  const { p, action, speed, partner } = a;
  carry(a, a.umbrella ? 'umbrella' : a.carry);
  if (p.faceState) {
    p.faceState.talking = action === 'chat' || action === 'sell';
    p.faceState.mood = action === 'fight' ? -1 : action === 'wave' || action === 'dance' ? 1 : 0;
  }
  const beat = Math.sin(t * 6.8);
  const stride = walk(p, travel, speed);
  const sway = Math.sin(t * 2 + p.ph),
    k = 1 - Math.exp(-dt * 12);
  const root = p.g,
    turn = a.heading - root.rotation.y;
  let left = -0.12 + stride,
    right = -0.12 - stride;
  let spread = 0.1,
    elbow = -0.22,
    leg = 0,
    lean = 0.015 * sway;
  let bounce = 0,
    nod = 0;
  if (p.bank) {
    const fishing = action === 'fish';
    p.gear.visible = fishing && root.visible && a.seated === 1;
    if (a.seated) sit(p, a.seated * a.seated * (3 - 2 * a.seated), t);
  }
  switch (action) {
    case 'work':
      left = -0.8 + 0.42 * sway;
      right = -0.72 - 0.2 * sway;
      lean = sway * 0.075;
      nod = 0.26;
      break;
    case 'study':
    case 'pray':
      left = right = -0.56;
      elbow = -1.24;
      spread = -0.31;
      nod = 0.26 + sway * 0.1;
      break;
    case 'play':
      left = -1.2 + beat;
      right = -0.66 - beat;
      bounce = Math.abs(beat) * 0.08;
      leg = 0.25 * beat;
      break;
    case 'fish':
      left = -1.15 + sway * 0.06;
      right = -1;
      nod = 0.17;
      break;
    case 'eat':
      left = -0.9;
      elbow = -1.55 + 0.45 * sway;
      nod = 0.17 + 0.1 * sway;
      break;
    case 'sell':
      left = -0.8 + 0.25 * sway;
      right = -0.65;
      elbow = -0.75;
      break;
    case 'dance':
      left = -1.8 + beat * 0.85;
      right = -1.8 - beat * 0.85;
      spread = 0.6 + 0.4 * sway;
      elbow = -0.7;
      lean = Math.sin(t * 3.4 + p.ph) * 0.14;
      leg = beat * 0.34;
      bounce = Math.abs(beat) * 0.105;
      break;
    case 'fight': {
      // Partners trade turns. Keep the movement guarded until they are close.
      const pulse = Math.sin(t * 7) * (p.ph > partner.p.ph ? 1 : -1);
      const reach = root.position.distanceToSquared(partner.pos) < 1.25 ? Math.max(0, pulse) : 0;
      left = -0.72 - reach * 0.84;
      right = -0.86;
      elbow = -1.68 + reach * 1.64;
      spread = 0.25;
      lean = pulse * 0.105;
      nod = -0.16 * Math.max(0, -pulse);
      leg = 0.28;
      bounce += 0.045 * Math.abs(pulse);
      break;
    }
    case 'wave':
      left = -2.65;
      spread = 0.36 + 0.27 * beat;
      break;
    case 'chat':
      left = -0.55 + 0.32 * sway;
      elbow = -0.95;
      nod = 0.12 * Math.sin(t * 4 + p.ph);
      break;
    case 'watch':
      left = right = -0.95;
      elbow = -1.45;
      spread = 0.28;
      break;
    case 'rest':
      nod = 0.43;
      spread = 0.4;
      elbow = -1.2;
      break;
  }
  if (a.umbrella || a.carry === 'phone') {
    left = -0.51;
    elbow = -1.44;
  }
  root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
  root.rotation.z += (lean - root.rotation.z) * k;
  root.position.y += (bounce - root.position.y) * k;
  p.head.rotation.x += (nod - p.head.rotation.x) * k;
  p.head.rotation.y = 0.12 * sway;
  p.arm.rotation.x += (left - p.arm.rotation.x) * k;
  p.other.rotation.x += (right - p.other.rotation.x) * k;
  p.arm.rotation.z += (spread - p.arm.rotation.z) * k;
  p.other.rotation.z += (-spread - p.other.rotation.z) * k;
  p.el.rotation.x += (elbow - p.el.rotation.x) * k;
  p.otherElbow.rotation.x += ((action === 'fight' ? -1.65 : elbow) - p.otherElbow.rotation.x) * k;
  p.legs[0].rotation.x += leg;
  p.legs[1].rotation.x -= leg;
  if (p.gear?.visible) {
    const grip=p.el.wrist.localToWorld(p.grip.set(0,-.07,0));
    p.gear.position.set(grip.x-p.bank.x-.2,grip.y-.95,grip.z-p.bank.z-.55);
  }
}
