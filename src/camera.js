import * as T from 'three';
import { mapCenter, basudeb, radha, gramadebati, padmabati, neighbourhood, northAngle, shiv, north, south } from './geography.js';
import { createRide, vehicles } from './ride.js';
import { drivewayX, roofHeight, upperFloor } from './housePlan.js';
import { load, save, preference } from './save.js';
import { sim } from './clock.js';
import { bedAt, inPond, leaveWater, swim, waterLevel } from './swim.js';
export function createControls(R, cam, pickable, canWalk, home, sc, notify, homeVehicles) {
  // camera: simple orbit with idle drift
  let az = 0.12,
    pol = 1.15,
    rad = 64,
    az0 = az,
    lastIn = 0;
  const tgt = new T.Vector3(17, 1, 14);
  function place() {
    cam.position.set(
      tgt.x + rad * Math.sin(pol) * Math.sin(az),
      Math.max(tgt.y + rad * Math.cos(pol), 0.8),
      tgt.z + rad * Math.sin(pol) * Math.cos(az),
    );
    cam.lookAt(tgt);
  }
  const ptr = new Map();
  function turn(dx, dy) {
    if (player.riding) look -= dx * 0.005;
    else yaw -= dx * 0.005;
    pitch = cl(pitch - dy * 0.004, -1.45, 1.45);
  }
  let pd = 0;
  const cl = (v, a, b) => Math.min(b, Math.max(a, v));
  R.domElement.addEventListener('pointerdown', (e) => {
    if (walking && ptr.size) return;
    tw = null;
    if (!walking) dn = { t: performance.now(), x: e.clientX, y: e.clientY };
    R.domElement.setPointerCapture(e.pointerId);
    ptr.set(e.pointerId, [e.clientX, e.clientY]);
  });
  R.domElement.addEventListener('pointermove', (e) => {
    const o = ptr.get(e.pointerId);
    if (!o) return;
    const dx = e.clientX - o[0],
      dy = e.clientY - o[1];
    o[0] = e.clientX;
    o[1] = e.clientY;
    if (walking) {
      turn(dx, dy);
      return;
    }
    lastIn = performance.now();
    if (ptr.size === 1 && (e.buttons & 2 || e.shiftKey)) {
      pan(dx, dy);
    } else if (ptr.size === 1) {
      az -= dx * 0.005;
      pol = cl(pol - dy * 0.004, 0.001, 1.52);
      az0 = az;
    }
    if (ptr.size === 2) {
      const v = [...ptr.values()],
        d = Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1]);
      if (pd) {
        zoomAt(cl(pd / d, 0.9, 1.1), (v[0][0] + v[1][0]) / 2, (v[0][1] + v[1][1]) / 2);
        pan(dx / 2, dy / 2);
      }
      pd = d;
    }
  });
  const up = (e) => {
    if (!ptr.delete(e.pointerId)) return;
    pd = 0;
    if (e.type !== 'pointerup') dn = null;
    if (dn && Math.hypot(e.clientX - dn.x, e.clientY - dn.y) < 8 && performance.now() - dn.t < 350) {
      const n = performance.now();
      if (lt && n - lt.t < 450 && Math.hypot(e.clientX - lt.x, e.clientY - lt.y) < 40) {
        recenter(e.clientX, e.clientY);
        lt = null;
      } else lt = { t: n, x: e.clientX, y: e.clientY };
    }
    dn = null;
  };
  R.domElement.addEventListener('pointerup', up);
  R.domElement.addEventListener('pointercancel', up);
  R.domElement.addEventListener('lostpointercapture', up);
  R.domElement.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (!walking) zoomAt(cl(1 + e.deltaY * 0.001, 0.8, 1.25), e.clientX, e.clientY);
    },
    { passive: false },
  );
  const VIEWS = {
    house: [-19.5, 1.6, 3, 0.15, 1.42, 10],
    farm: [0, 1, 15, Math.PI, 1.15, 10],
    cricket: [-6.5, 1, 15, Math.PI, 1.15, 10],
    fish: [15, 0.9, 14, 2.5, 1.28, 9],
    wide: [17, 1, 14, 0.12, 1.15, 46],
    map: [mapCenter[0], 0, mapCenter[1], Math.PI + 0.358, 0.001, 310],
    street: [0, 1.3, 6.8, -0.18, 1.32, 9],
    basudeb: [basudeb[0], 3, basudeb[1], 3.34, 1.22, 22],
    radha: [radha[0], 5, radha[1], 3.26, 1.52, 16],
    gramadebati: [gramadebati[0], 2.8, gramadebati[1] - 1, 2.96, 1.38, 12],
    padmabati: [padmabati[0], 2, padmabati[1], 3.45, 1.35, 14],
    neighbourhood: [neighbourhood[0], 0, neighbourhood[1], northAngle, .001, 135],
    north: [north[0], 3, north[1], 3.34, 1.12, 27],
    south: [south[0], 3, south[1], 0.15, 1.12, 24],
    shop: [0, 1.9, 1.5, 0.08, 1.45, 7.5],
    grill: [-10.5, 1, 5.2, 0.55, 1.38, 6.5],
    home: [home.origin, 1.9, 2, -.25, 1.42, 16],
    driveway: [drivewayX, .95, 1.4, .12, 1.37, 5.85],
    hall: [home.origin + .25, 1.68, -3.36, .04, 1.42, 4.95],
    school: [-18.7, 1.72, 45, 2.2, 1.38, 6.4],
    family: [home.origin + .58, 1.5, -7.18, -.93, 1.31, 3.26],
    satya: [home.origin + 5.15, 1.46, -6.87, -.33, 1.32, 4.06],
    maa: [home.origin - 5.75, 1.35, .36, 2.11, 1.29, 3.03],
    cooking: [home.origin - 4.2, 1.64, -8.74, -.52, 1.4, 3.76],
    bath: [home.origin + 5.14, 1.62, -.63, -1.64, 1.44, 3.36],
    entry: [home.origin + 3.85, 1.94, 1.46, -2.12, 1.53, 3.56],
    roof: [home.origin, 4.15, 1.5, .54, .86, 10],
    temple: [shiv[0], 4.5, shiv[1], -1.3, 1.45, 19],
    pond: [21, 0, 23, 0.1, 0.8, 34],
    shore: [10, 1.4, 5.5, .24, 1.54, 10.6],
    lotus: [21,.22,14.45,-1.156,1.215,3.44],
    kitchen: [11.7,.62,-14,1.13,1.12,5.5],
    crops: [54,1.24,-6,-2.415,1.46,6],
    paddy: [-95,.56,-90,.42,1.29,6.5],
    lawn: [-6.5,.33,17,-1.4,1.37,3],
    arch: [40.75,1.4,29,-Math.PI/2,1.52,3.75],
    trail: [2,1.05,25,2.897,1.49,6.2],
    banyan: [52,1.4,37,-2.147,1.53,4.78],
    creeper: [-20,1.7,2,0,1.5,4],
  };
  let tw = null;
  function go(k) {
    const v = VIEWS[k];
    if (k === 'map')
      v[5] = Math.min(850, Math.max(153, 204 / cam.aspect) / Math.tan((cam.fov * Math.PI) / 360));
    if (k === 'neighbourhood')
      v[5] = Math.max(70, 92 / cam.aspect) / Math.tan((cam.fov * Math.PI) / 360);
    lastIn = performance.now();
    tw = { s: performance.now(), f: [tgt.x, tgt.y, tgt.z, az, pol, rad], v };
  }
  function stepTw(ms) {
    if (!tw) return;
    const u = Math.min(1, (performance.now() - tw.s) / 1600),
      e = u * u * (3 - 2 * u),
      f = tw.f,
      v = tw.v,
      L = (i) => f[i] + (v[i] - f[i]) * e;
    tgt.set(L(0), L(1), L(2));
    az = L(3);
    pol = L(4);
    rad = L(5);
    lastIn = performance.now();
    if (u >= 1) {
      tw = null;
      az0 = az;
    }
  }
  document.querySelectorAll('button[data-v]').forEach((b) => {
    b.onclick = () => {
      if (walking) setWalking(false);
      if (b.id === 'visitEvent') {
        const kind = document.getElementById('festival').value;
        VIEWS.event = kind === 'harvest' ? [46,1,-6,.45,1.1,9] :
          kind === 'diwali' ? VIEWS.home : [-13,kind === 'rath' ? 2.35 : 1.5,15.5,3.28,1.32,10];
      }
      go(b.dataset.v);
    };
  });
  let dn = null,
    lt = null;
  R.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
  const pv = new T.Vector3();
  function pan(dx, dy) {
    const k = rad * 0.0017;
    cam.updateMatrix();
    pv.setFromMatrixColumn(cam.matrix, 0);
    tgt.addScaledVector(pv, -dx * k);
    pv.setFromMatrixColumn(cam.matrix, 1);
    tgt.addScaledVector(pv, dy * k);
    tgt.y = Math.max(0.2, tgt.y);
    tw = null;
  }
  const rc = new T.Raycaster(),
    mv2 = new T.Vector2();
  function pickAt(cx, cy) {
    mv2.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
    rc.setFromCamera(mv2, cam);
    const h = rc.intersectObjects(pickable, false).find(({ object }) => {
      for (let o = object; o; o = o.parent) if (!o.visible) return false;
      return true;
    });
    return h ? h.point : null;
  }
  function zoomAt(f, cx, cy) {
    tw = null;
    lastIn = performance.now();
    if (f < 1) {
      const p = pickAt(cx, cy);
      if (p) {
        tgt.lerp(p, Math.min(0.5, (1 - f) * 1.6));
        tgt.y = Math.max(0.2, tgt.y);
      }
    }
    rad = cl(rad * f, 1.5, 850);
  }
  function recenter(cx, cy) {
    const p = pickAt(cx, cy);
    if (!p) return;
    const dx = cam.position.x - p.x,
      dy = cam.position.y - p.y,
      dz = cam.position.z - p.z,
      d = Math.hypot(dx, dy, dz),
      a0 = Math.atan2(dx, dz),
      da = ((((a0 - az + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
    tw = {
      s: performance.now(),
      f: [tgt.x, tgt.y, tgt.z, az, pol, rad],
      v: [p.x, p.y, p.z, az + da, cl(Math.acos(cl(dy / d, -1, 1)), 0.001, 1.52), cl(d * 0.6, 2, 850)],
    };
    lastIn = performance.now();
  }
  const walkButton = document.querySelector('#walk'),
    joystick = document.querySelector('#joystick'),
    thumb = joystick.querySelector('span'),
    walkLabel = walkButton.textContent,
    orbitTarget = new T.Vector3(),
    keys = new Set(),
    stick = new T.Vector2(),
    input = new T.Vector2(),
    velocity = new T.Vector2();
  let walking = false,
    yaw = 0,
    pitch = 0,
    drag = null;

  function releaseStick() {
    drag = null;
    stick.set(0, 0);
    thumb.style.translate = '';
  }
  function resetInput() {
    diveHeld = riseHeld = false;
    ptr.clear();
    pd = 0;
    dn = lt = null;
    keys.clear();
    velocity.set(0, 0);
    releaseStick();
  }
  window.addEventListener('blur', resetInput);
  document.addEventListener('visibilitychange', resetInput);

  const ride = createRide(sc),
    rideBtn = document.querySelector('#ride'),
    cameraBtn = document.querySelector('#perspective'),
    speedometer = document.querySelector('#speed');
  const player = { x: home.origin, z: 3.8, yaw: 0, speed: 0, riding: false, vehicle: 'bike' };
  const swimPanel = document.querySelector('#swimPanel');
  const current = document.querySelector('#current');
  let diveHeld = false, riseHeld = false;
  leaveWater(player);
  for (const button of swimPanel.querySelectorAll('button')) {
    function hold(active) {
      if (button.id === 'dive') diveHeld = active;
      else riseHeld = active;
    }
    button.onpointerdown = e => {
      button.setPointerCapture(e.pointerId);
      hold(true);
    };
    button.onlostpointercapture = () => hold(false);
  }
  let third = false,
    look = 0,
    throttle = 0,
    height = 0,
    jumpSpeed = 0;
  let parking = load('park', [home.origin, 9.5, -Math.PI / 2]);
  if (
    !Array.isArray(parking) ||
    !parking.every(Number.isFinite) ||
    parking.length !== 3 ||
    !canWalk(parking[0], parking[1]) ||
    home.floor(parking[0], parking[1])
  )
    parking = [home.origin, 9.5, -Math.PI / 2];
  ride.vehicle.position.set(parking[0], 0, parking[1]);
  ride.vehicle.rotation.y = parking[2];
  preference('outfit', ride.dress);
  const bullet = homeVehicles.find(v => v.kind === 'bike');
  const savedBike = load('bulletPark', null);
  if (Array.isArray(savedBike) && savedBike.length === 3 && savedBike.every(Number.isFinite)) {
    const [x, z, angle] = savedBike;
    if (canWalk(x, z) && !home.floor(x, z)) {
      bullet.root.position.set(x, 0, z);
      bullet.root.rotation.y = angle;
    }
  }
  let mounted;
  const garage = preference('vehicle', (kind) => {
    if (player.riding) park();
    player.vehicle = kind;
    ride.select(kind === 'bike' ? null : kind);
  });
  function park() {
    const { x, z } = tgt;
    const root = mounted?.root ?? ride.vehicle;
    root.rotation.set(0, yaw, 0);
    root.position.set(x, mounted ? root.position.y : 0, z);
    if (mounted) {
      mounted.driving = false;
      if (mounted === bullet) save('bulletPark', [x, z, yaw]);
      mounted.tail.material.color.setHex(0x75130a);
      for (const {hub} of mounted.wheels) hub.rotation.y = 0;
    } else save('park', [x, z, yaw]);
    const gap = mounted ? mounted.width + .5 : vehicles[player.vehicle].side + .85;
    const end = mounted ? mounted.length + .5 : vehicles[player.vehicle].axle + .85;
    for (const [side, along] of [[gap, 0], [-gap, 0], [0, end], [0, -end]]) {
      const u = x + Math.cos(yaw) * side + Math.sin(yaw) * along,
        v = z - Math.sin(yaw) * side + Math.cos(yaw) * along;
      if (canWalk(u, v)) {
        tgt.set(u, 0.65, v);
        break;
      }
    }
    mounted = null;
    player.vehicle = garage.value;
    player.riding = false;
    throttle = look = 0;
    third = false;
    rideBtn.setAttribute('aria-pressed', 'false');
    rideBtn.textContent = 'Ride (B)';
    speedometer.hidden = true;
    resetInput();
  }
  function nearbyVehicle() {
    let nearest, distance = 1.9;
    for (const car of homeVehicles) {
      const d = car.distance(tgt.x, tgt.z);
      if (d < distance) {
        nearest = car;
        distance = d;
      }
    }
    return nearest;
  }
  function rideAction() {
    if (player.riding) return { label: 'Park & get out', run() { park(); return 'Parked'; } };
    if (home.inside(tgt.x, tgt.z)) return null;
    const car = nearbyVehicle();
    if (car) return { label: car.label, run: mount };
    if (garage.value !== 'bike' && Math.hypot(tgt.x - ride.vehicle.position.x, tgt.z - ride.vehicle.position.z) < 2)
      return { label: `Ride ${garage.selectedOptions[0].text}`, run: mount };
  }
  function mount() {
    if (flying) toggleFlight();
    if (player.riding) {
      park();
      return;
    }
    if (!walking) setWalking(true);
    if (inPond(tgt.x, tgt.z)) return 'Swim back to shore before riding.';
    if (player.level || home.inside(tgt.x, tgt.z)) return 'Step outside to ride.';
    const nearby = nearbyVehicle();
    const selected = nearby ?? (garage.value === 'bike' ? bullet : null);
    const root = selected?.root ?? ride.vehicle;
    let x = root.position.x,
      z = root.position.z,
      angle = root.rotation.y;
    if (!nearby && home.floor(tgt.x, tgt.z)) {
      x = home.origin;
      z = 9.5;
      angle = -Math.PI / 2;
    } else if (Math.hypot(tgt.x - x, tgt.z - z) > 9) {
      x = tgt.x;
      z = tgt.z;
      angle = yaw;
      if (!driveable(x, z, angle)) return 'Move onto a clear stretch of road.';
    }
    mounted = selected;
    if (mounted) {
      mounted.driving = true;
      player.vehicle = mounted.kind;
    }
    resetInput();
    tgt.set(x, 0.65, z);
    yaw = angle;
    pitch = look = height = jumpSpeed = 0;
    player.riding = third = true;
    rideBtn.setAttribute('aria-pressed', 'true');
    rideBtn.textContent = 'Park (B)';
    speedometer.hidden = false;
    return 'W accelerate · A / D steer · S reverse · Space brake · B park';
  }
  function setWalking(enabled) {
    if (flying) toggleFlight();
    if (enabled && tw) {
      const [x, y, z, angle, polar, radius] = tw.v;
      tgt.set(x, y, z);
      az = angle;
      pol = polar;
      rad = radius;
    }
    if (player.riding) park();
    resetInput();
    walking = enabled;
    leaveWater(player);
    swimPanel.hidden = true;
    tw = null;
    lastIn = performance.now();
    az0 = az;
    walkButton.textContent = walking ? 'Orbit view' : walkLabel;
    document.body.classList.toggle('walking',walking);
    third = false;
    jumpSpeed = height = look = 0;
    player.level = 0;
    if (walking) {
      orbitTarget.copy(tgt);
      if (tgt.y >= roofHeight && upperFloor(tgt.x - home.origin, tgt.z, roofHeight) === 3.75) {
        player.level = 3.75;
        tgt.y = player.level + .65;
        yaw = Math.PI;
        pitch = -.08;
        cam.rotation.set(pitch, yaw, 0, 'YXZ');
        return;
      }
      tgt.set(0, 0.65, 9.5);
      yaw = pitch = 0;
      if (rad < 40)
        for (let d = Math.min(6, rad); d <= 24; d += 0.5) {
          const x = orbitTarget.x + d * Math.sin(az),
            z = orbitTarget.z + d * Math.cos(az);
          if (canWalk(x, z)) {
            tgt.set(x, 0.65, z);
            yaw = az;
            break;
          }
        }
      cam.rotation.set(0, yaw, 0, 'YXZ');
    } else {
      tgt.copy(orbitTarget);
      ride.update(player, 0, 0, 0, false, false, false);
    }
  }
  const flyButton = document.querySelector('#fly');
  const takeoff = new T.Vector3();
  let flying = false;
  function toggleFlight() {
    if (!walking) setWalking(true);
    if (player.riding) park();
    resetInput();
    flying = !flying;
    third = false;
    jumpSpeed = height = 0;
    if (flying) {
      leaveWater(player);
      swimPanel.hidden = true;
      takeoff.copy(tgt);
      tgt.y = Math.max(.65, tgt.y);
      ride.update(player, 0, 0, 0, false, false, false);
      notify('Free flight · Look and move · Space up · Q down · F land');
    } else {
      const landing = upperFloor(tgt.x - home.origin, tgt.z, tgt.y - .65, home.terraceOpen());
      if (landing == null && !canWalk(tgt.x, tgt.z) && !inPond(tgt.x, tgt.z)) {
        tgt.copy(takeoff);
        notify('Landing blocked · Back at takeoff');
      } else {
        player.level = landing ?? 0;
      }
      tgt.y = (player.level || home.floor(tgt.x, tgt.z)) + .65;
      pitch = 0;
    }
    flyButton.textContent = flying ? 'Land here (F)' : 'Free flight (F)';
  }
  flyButton.onclick = toggleFlight;
  function returnHome() {
    if (flying) toggleFlight();
    if (!walking) setWalking(true);
    if (player.riding) park();
    resetInput();
    leaveWater(player);
    swimPanel.hidden = true;
    tgt.set(home.origin, 1.25, 3.8);
    player.level = 0;
    third = false;
    yaw = look = height = jumpSpeed = 0;
    pitch = -0.12;
    cam.rotation.set(pitch, 0, 0, 'YXZ');
  }
  function perspective() {
    if (flying) return toggleFlight();
    if (!walking) return setWalking(true);
    if (home.inside(tgt.x, tgt.z)) return notify('First person inside the house.');
    third = !third;
  }
  function jump() {
    if (walking && !player.riding && !height && !inPond(tgt.x, tgt.z) && !home.inside(tgt.x, tgt.z)) jumpSpeed = 3.5;
  }
  document.querySelector('#returnHome').onclick = returnHome;
  document.querySelector('#swim').onclick = () => {
    returnHome();
    tgt.set(19, -.75, 17.2);
    yaw = Math.PI;
    pitch = -.16;
  };
  walkButton.onclick = () => setWalking(!walking);
  cameraBtn.onclick = perspective;
  rideBtn.onclick = () => {
    const message = mount();
    if (message) notify(message);
  };
  R.domElement.addEventListener('dblclick', jump);
  document.addEventListener('focusin', () => {
    if (document.querySelector('dialog[open]') || document.activeElement.closest('#fieldPanel')) resetInput();
  });
  window.addEventListener('keydown', (e) => {
    if (e.target.matches?.('select,input')) return;
    if (e.altKey || e.metaKey || document.querySelector('dialog[open]')) return;
    if (e.ctrlKey) return;
    if (walking && e.code === 'KeyQ') keys.add(e.code);
    if (e.code === 'KeyF' && !e.repeat) return toggleFlight();
    if (e.code === 'KeyB' && !e.repeat) return rideBtn.click();
    if (e.code === 'KeyV' && !e.repeat) return perspective();
    if (!walking && /^(Key[WASD]|Arrow)/.test(e.code)) setWalking(true);
    if (!walking || !/^(Key[WASD]|Arrow(Up|Down|Left|Right)|Space|ShiftLeft|ShiftRight)$/.test(e.code))
      return;
    e.preventDefault();
    if (!flying && e.code === 'Space' && !e.repeat) jump();
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  function moveStick(e) {
    if (e.pointerId !== drag?.id) return;
    stick
      .set(e.clientX - drag.x, e.clientY - drag.y)
      .divideScalar(drag.radius)
      .clampLength(0, 1);
    thumb.style.translate = `${stick.x * drag.radius}px ${stick.y * drag.radius}px`;
  }
  joystick.addEventListener('pointerdown', (e) => {
    if (drag) return;
    if (!walking) setWalking(true);
    const r = joystick.getBoundingClientRect();
    drag = {
      id: e.pointerId,
      x: r.left + r.width / 2,
      y: r.top + r.height / 2,
      radius: (r.width - thumb.offsetWidth) / 2,
    };
    joystick.setPointerCapture(e.pointerId);
    moveStick(e);
  });
  joystick.addEventListener('pointermove', moveStick);
  const endStick = (e) => {
    if (e.pointerId === drag?.id) releaseStick();
  };
  joystick.addEventListener('pointerup', endStick);
  joystick.addEventListener('pointercancel', endStick);
  joystick.addEventListener('lostpointercapture', endStick);

  function driveable(x, z, a) {
    const { axle, side } = vehicles[player.vehicle],
      s = Math.sin(a),
      c = Math.cos(a);
    for (let i = -1; i <= 1; i++) {
      const u = x + i * s * axle,
        v = z + i * c * axle;
      if (!canWalk(u, v) || home.floor(u, v)) return false;
      if (side && (!canWalk(u + c * side, v - s * side) || !canWalk(u - c * side, v + s * side)))
        return false;
    }
    return true;
  }
  function walkTo(x, z) {
    const next = upperFloor(x - home.origin, z, player.level, home.terraceOpen());
    if (next === null || (next === undefined && !canWalk(x, z) && !inPond(x, z))) return;
    const level = next ?? 0;
    if (Math.abs((level || .6) - (player.level || .6)) > .21) return;
    tgt.x = x;
    tgt.z = z;
    player.level = level;
  }
  function stepWalk(dt) {
    const k = 1 - Math.exp(-16 * dt);
    const x0 = tgt.x,
      z0 = tgt.z;
    input.copy(stick);
    if (keys.has('KeyW') || keys.has('ArrowUp')) input.y--;
    if (keys.has('KeyS') || keys.has('ArrowDown')) input.y++;
    if (keys.has('KeyA')) input.x--;
    if (keys.has('KeyD')) input.x++;
    const steer = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'));
    if (player.riding) input.x = cl(input.x + steer, -1, 1);
    else yaw -= steer * dt * 2.2;
    const brake = keys.has('Space');
    if (flying) {
      const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 26 : 8;
      velocity.lerp(input.clampLength(0, 1).multiplyScalar(speed), k);
      cam.rotation.set(pitch, yaw, 0, 'YXZ');
      cam.position.copy(tgt);
      cam.translateX(velocity.x * dt);
      cam.translateZ(velocity.y * dt);
      cam.position.y += (Number(brake) - Number(keys.has('KeyQ'))) * dt * speed;
      cam.position.y = cl(cam.position.y, -0.65, 85);
      tgt.copy(cam.position);
      cam.position.y += 1;
      return;
    }
    if (player.riding) {
      const spec = vehicles[player.vehicle];
      const target = brake ? 0 : -input.y * (input.y > 0 ? 3 : spec.max);
      const accel = brake || target * throttle < 0 ? 14 : target === 0 ? 4 : spec.accel;
      throttle += cl(target - throttle, -accel * dt, accel * dt);
      const turn = yaw - input.x * dt * 1.85 * cl(throttle / 2, -1, 1);
      if (driveable(tgt.x, tgt.z, turn)) yaw = turn;
      const n = Math.max(1, Math.ceil((Math.abs(throttle) * dt) / 0.14));
      for (let i = 0; i < n; i++) {
        const x = tgt.x - (Math.sin(yaw) * throttle * dt) / n,
          z = tgt.z - (Math.cos(yaw) * throttle * dt) / n;
        if (!driveable(x, z, yaw)) {
          throttle = 0;
          break;
        }
        tgt.x = x;
        tgt.z = z;
      }
      if (!ptr.size) look *= 1 - k * 0.35;
      const speed = `${Math.round(Math.abs(throttle) * 3.6)} km/h`;
      if (speedometer.textContent !== speed) speedometer.textContent = speed;
    } else {
      const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || stick.length() > 0.88;
      const wet = player.swimming || player.wadeY !== undefined;
      const speed = player.swimming ? (run ? 2.05 : 1.35) : wet ? 1.7 : run ? 5 : 2.6;
      input.clampLength(0, 1);
      const forward = -input.y;
      if (player.swimming) input.y *= Math.cos(pitch);
      velocity.lerp(input.multiplyScalar(speed), wet ? 1 - Math.exp(-4 * dt) : k);
      const s = Math.sin(yaw),
        c = Math.cos(yaw);
      const drift = player.swimming ? .055 * current.valueAsNumber : 0;
      const dx = (velocity.x * c + velocity.y * s + drift) * dt,
        dz = (velocity.y * c - velocity.x * s) * dt;
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / .14));
      for (let i = 0; i < steps; i++) {
        if (dx) walkTo(tgt.x + dx / steps, tgt.z);
        if (dz) walkTo(tgt.x, tgt.z + dz / steps);
      }
      jumpSpeed -= 9.81 * dt;
      height = Math.max(0, height + jumpSpeed * dt);
      if (!height) jumpSpeed = 0;
      if (inPond(tgt.x, tgt.z)) {
        height = jumpSpeed = 0;
        const wasSwimming = player.swimming;
        const vertical = Number(brake || riseHeld) - Number(keys.has('KeyQ') || diveHeld);
        swim(player, bedAt(tgt.x, tgt.z), waterLevel(sim.wet), dt, vertical, forward, pitch);
        if (!wasSwimming && player.swimming) notify('Swim · Q to dive · Space to rise · V for camera');
        if (wasSwimming !== player.swimming) swimPanel.hidden = !player.swimming;
      } else if (wet) {
        leaveWater(player);
        swimPanel.hidden = true;
      }
    }
    const floor = player.wadeY ?? ((player.level || home.floor(tgt.x, tgt.z)) + height);
    if (player.swimming) tgt.y = player.swimY - 1;
    else tgt.y += (floor + 0.65 - tgt.y) * k;
    const distance = Math.hypot(tgt.x - x0, tgt.z - z0);
    const chase = third && !home.inside(tgt.x, tgt.z) && !home.floor(tgt.x, tgt.z);
    player.x = tgt.x;
    player.z = tgt.z;
    player.yaw = yaw;
    player.speed = dt ? distance / dt : 0;
    player.groundTravel = height > 0 || player.riding || player.swimming || player.wadeY !== undefined ? 0 : distance;
    const heading = yaw + look;
    cam.rotation.set(pitch - (chase ? 0.28 : 0), heading, 0, 'YXZ');
    cam.position.copy(tgt);
    cam.position.y += 1;
    const drivingCar = player.riding && player.vehicle === 'scorpio';
    if (drivingCar) cam.position.y += .55;
    if (chase) {
      const range = drivingCar ? 6.5 : player.riding ? 4.2 : 2.9;
      for (let d = 0.2; d <= range; d += 0.2) {
        const x = tgt.x + Math.sin(heading) * d,
          z = tgt.z + Math.cos(heading) * d;
        if (player.swimming) {
          const surface = waterLevel(sim.wet);
          const y = Math.min(player.swimY + d * .25, player.swimY < surface ? surface - .12 : Infinity);
          if (!inPond(x,z) || y < bedAt(x,z) + .3) break;
          cam.position.set(x, y, z);
        } else {
          if (!canWalk(x, z) && !inPond(x, z)) break;
          cam.position.set(x, tgt.y + (drivingCar ? 1.55 : 1) + d * 0.25, z);
        }
      }
    }
    ride.update(
      player,
      mounted && Math.abs(tgt.x - drivewayX) < 2.8 && Math.abs(tgt.z - .6) < 6 ? .03 : floor,
      distance * (throttle < 0 ? -1 : 1),
      input.x,
      brake,
      height > 0,
      chase && cam.position.distanceToSquared(tgt) > (player.swimming ? 4 : 1.36),
      mounted,
    );
  }
  function update(ms, dt) {
    if (walking) {
      if (document.querySelector('dialog[open]')) throttle = 0;
      return stepWalk(dt);
    }
    // Close views can swing through the gate or a wall.
    if (ms - lastIn > 4000 && !ptr.size && pol > 0.1 && rad > 4 && !home.inside(cam.position.x, cam.position.z))
      az = az0 + Math.sin((ms - lastIn - 4000) * 0.00012) * 0.3;
    else az0 = az;
    stepTw(ms);
    if (lastIn === 0 && rad > 46.05) rad += (46 - rad) * Math.min(1, dt * 1.1);
    place();
  }
  const [x,y,z,angle,polar,distance] = VIEWS.shore;
  tgt.set(x,y,z);
  az = az0 = angle;
  pol = polar;
  rad = distance;
  lastIn = performance.now();
  place();
  return {
    target: tgt,
    rideAction,
    update,
    get player() {
      return walking && !flying ? player : null;
    },
  };
}
