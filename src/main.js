import { R, cam, sc, adapt } from './rendering.js';
import { loading, ready } from './loading.js';
import { animate, pickable, canWalk, home, homeVehicles, activities, lanes } from './village.js';
import { createControls } from './camera.js';
import { bank, breathSeconds, waterLevel } from './swim.js';
import { sim } from './clock.js';
import { updateListener } from './audio.js';
import { connectRooms } from './rooms.js';
import { shiv, radha, gramadebati, basudeb, padmabati } from './geography.js';
import weedsLicense from '../vendor/weedsjs/LICENSE?raw';
import fireLicense from '../node_modules/fireyjs/LICENSE?raw';
import animalLicense from '../node_modules/animajs/LICENSE?raw';

loading(7, 'Preparing the first view…');
const byId = (id) => document.getElementById(id);
byId('weedsLicense').textContent = weedsLicense;
byId('fireLicense').textContent = fireLicense;
byId('animalLicense').textContent = animalLicense;
const guide = byId('guide'),
  chat = byId('chat'),
  interact = byId('interact'),
  ask = byId('ask');
let timer;
function notify(text) {
  clearTimeout(timer);
  byId('notice').textContent = text;
  timer = setTimeout(() => (byId('notice').textContent = ''), 3800);
}
const controls = createControls(R, cam, pickable, canWalk, home, sc, notify, homeVehicles);
const peers = connectRooms(sc, controls, home);
byId('menu').onclick = () => guide.showModal();
const fullscreen = byId('fullscreen');
fullscreen.hidden = !document.fullscreenEnabled;
document.addEventListener('fullscreenchange', () => {
  fullscreen.textContent = document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen';
});
fullscreen.onclick = async () => {
  guide.close();
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  } catch {
    notify('Your browser blocked the fullscreen change.');
  }
};
guide.addEventListener('click', (e) => {
  if (e.target.matches('[data-v],#walk,#returnHome,#swim,#fly,#perspective,#ride')) guide.close();
});
function action() {
  const p = controls.player;
  if (!p || p.swimming || p.wadeY !== undefined) return null;
  if (p.level) return home.action(p.x, p.z, p.level);
  const vehicle = controls.rideAction();
  if (vehicle) return vehicle;
  return activities.baba(p) ?? home.action(p.x, p.z) ??
    (home.inside(p.x, p.z) ? null : activities.planting.action(p) ?? activities.action(p));
}
interact.onclick = () => {
  const current = action();
  if (current) notify(current.run());
};
window.addEventListener('keydown', (e) => {
  if (
    chat.open ||
    e.repeat ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    e.target.matches?.('input,select,#fieldPanel *')
  )
    return;
  if (e.code === 'KeyM') guide.open ? guide.close() : guide.showModal();
  if (e.code === 'KeyE' && !guide.open) interact.click();
});
const form = byId('message'),
  reply = byId('reply');
const errors = {
  401: 'The AI provider rejected the key. Check .env.local.',
  402: 'AI allowance unavailable. Local decisions remain active.',
  403: 'Use the local server on this computer and check model access.',
  429: 'Please wait a few seconds before sending another message.',
  503: 'Set OPENCODE_API_KEY in .env.local and restart the local server.',
};
async function requestAI(body) {
  const res = await fetch('/__rapeya/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const error = new Error(errors[res.status] || 'Could not get a reply. Try again later.');
    error.status = res.status;
    throw error;
  }
  return res.json();
}
const plan = byId('plan'),
  status = byId('planStatus');
let planning = location.protocol !== 'file:',
  nextRound = 0,
  pending = false,
  rounds = 0;
if (!planning) {
  plan.hidden = true;
  status.textContent = 'Local decisions only. Open the game through the local server to use Go.';
}
plan.onclick = () => {
  planning = !planning;
  plan.textContent = planning ? 'Pause AI planning' : 'Resume AI planning';
  status.textContent = planning ? 'Automatic planning active.' : 'AI paused. Local decisions continue.';
};
async function planVillage() {
  pending = true;
  nextRound = performance.now() + 30000;
  status.textContent = 'Choosing activities…';
  try {
    const { choices } = await requestAI({
      automatic: true,
      villagers: activities.snapshot(),
      raining: activities.raining,
    });
    if (!planning) return;
    if (document.hidden) {
      status.textContent = 'Waiting for the next visible round.';
      return;
    }
    const changed = activities.applyPlans(choices);
    status.textContent = `Round ${++rounds} · ${changed} villagers changed plans.`;
  } catch (error) {
    if (!planning) return;
    if ([401, 402, 403, 503].includes(error.status)) {
      planning = false;
      plan.textContent = 'Resume AI planning';
    } else {
      nextRound = performance.now() + 60000;
    }
    status.textContent = error.message;
  } finally {
    pending = false;
  }
}
let speaker;
ask.onclick = () => {
  const a = action();
  if (!a?.role) return;
  speaker = a;
  byId('speaker').textContent = a.label;
  reply.textContent = '';
  form.reset();
  chat.showModal();
};
form.onsubmit = async (e) => {
  e.preventDefault();
  const submit = form.querySelector('button');
  submit.disabled = true;
  reply.textContent = 'Listening…';
  const recipient = speaker;
  try {
    const { answer, choice } = await requestAI({
      role: recipient.role,
      message: form.querySelector('input').value,
    });
    recipient.respond(choice);
    if (speaker === recipient) reply.textContent = answer;
  } catch (error) {
    if (speaker === recipient) reply.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
};
const radar = byId('radar'),
  ctx = radar.getContext('2d'),
  paths = new Path2D();
for (const lane of lanes) lane.forEach(([x, z], i) => (i ? paths.lineTo(x, z) : paths.moveTo(x, z)));
const pins = [
  [home.origin, 1, '#ffcf77'], [0, 2, '#71e6b4'], [...shiv, '#ff8763'],
  [...radha, '#ff8763'], [...gramadebati, '#ff8763'], [...basudeb, '#ff8763'], [...padmabati, '#ffcf77'],
];
let radarX, radarZ, radarYaw;
function hud() {
  const a = action(),
    p = controls.player;
  if (p?.swimming) {
    const depth = Math.max(0, waterLevel(sim.wet) - p.swimY);
    byId('depth').textContent = `${depth.toFixed(1)} m · ${p.recovering ? 'Catching breath' : `Air ${Math.ceil(100 * p.air / breathSeconds)}%`}`;
  }
  interact.hidden = !a;
  ask.hidden = !a?.role || location.protocol === 'file:';
  const label = interact.querySelector('span');
  if (a && label.textContent !== a.label) label.textContent = a.label;
  radar.hidden = !p || !!home.floor(p.x, p.z);
  if (radar.hidden || (radarX === p.x && radarZ === p.z && radarYaw === p.yaw)) return;
  radarX = p.x;
  radarZ = p.z;
  radarYaw = p.yaw;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#101f2b';
  ctx.fillRect(0, 0, 320, 320);
  ctx.translate(160, 160);
  ctx.rotate(p.yaw);
  ctx.scale(3, 3);
  ctx.translate(-p.x, -p.z);
  ctx.fillStyle = '#295775';
  ctx.beginPath();
  for (const [x,z] of bank) ctx.lineTo(x,z);
  ctx.fill();
  ctx.strokeStyle = '#928674';
  ctx.lineWidth = 2;
  ctx.stroke(paths);
  for (const [x, z, color] of pins) {
    ctx.fillStyle = color;
    ctx.fillRect(x - 2, z - 2, 4, 4);
  }
  ctx.setTransform(1, 0, 0, 1, 160, 160);
  ctx.fillStyle = 'white';
  ctx.beginPath();
  ctx.moveTo(0, -15);
  ctx.lineTo(10, 10);
  ctx.lineTo(0, 5);
  ctx.lineTo(-10, 10);
  ctx.fill();
}
let last = 0,
  next = 0;
function updateScene(ms) {
  const elapsed = (ms - last) / 1000;
  const dt = Math.min(elapsed, 0.05);
  last = ms;
  controls.update(ms, dt);
  const near = cam.position.y > 100 ? 10 : cam.position.y > 20 ? 1 : 0.1;
  if (near !== cam.near) {
    cam.near = near;
    cam.updateProjectionMatrix();
  }
  animate(ms, Math.min(elapsed, 0.15), controls.player);
  peers(dt);
  updateListener(cam, controls.target, home);
  if (ms >= next) {
    hud();
    if (planning && !pending && !document.hidden && navigator.onLine && ms >= nextRound) planVillage();
    next = ms + 85;
  }
}
function frame(ms) {
  adapt(ms);
  updateScene(ms);
  R.render(sc, cam);
  requestAnimationFrame(frame);
}

{
  // Initialise hand-placed tree and masonry matrices before the first culling pass.
  sc.updateMatrixWorld(true);
  last = performance.now();
  updateScene(last);
  loading(8, 'Compiling shaders…');
  // Also warm the interior materials when starting from a distant saved viewpoint.
  const detached = !home.interior.parent;
  if (detached) {
    home.interior.visible = true;
    sc.add(home.interior);
  }
  // Plant batches are created on sight. Warm both directions of the road before the first ride.
  const startPosition = cam.position.clone(), startRotation = cam.quaternion.clone();
  const views = [
    [home.origin - 4, 2.65, 9.5, -Math.PI / 2],
    [home.origin + 1, 1.65, 9.5, Math.PI / 2],
  ];
  for (let i = 0; i <= views.length; i++) {
    if (i < views.length) {
      const [x, y, z, yaw] = views[i];
      cam.position.set(x, y, z);
      cam.rotation.set(-.2, yaw, 0, 'YXZ');
    } else {
      cam.position.copy(startPosition);
      cam.quaternion.copy(startRotation);
    }
    cam.updateMatrixWorld();
    activities.planting.update(last / 1000, 0, sim, null);
    await R.compileAsync(sc, cam, null, ({loaded, total}) => {
      if (total) loading(8, `Shaders · ${i + 1}/${views.length + 1}`, (i + loaded / total) / (views.length + 1));
    });
  }
  if (detached) {
    sc.remove(home.interior);
    home.interior.visible = false;
  }
  loading(9, 'Drawing the first view…');
  R.render(sc, cam);
  await R.backend.device?.queue.onSubmittedWorkDone();
  requestAnimationFrame(ms => {
    last = ms;
    frame(ms);
    ready();
  });
}
