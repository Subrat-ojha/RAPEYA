import { R, cam, sc, adapt, updateVegetation } from './rendering.js';
import { animate, pickable, canWalk, home, activities, lanes } from './village.js';
import { createControls } from './camera.js';
import { updateListener } from './audio.js';
import { connectRooms } from './rooms.js';

const byId = (id) => document.getElementById(id);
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
const controls = createControls(R, cam, pickable, canWalk, home, sc, notify);
const peers = connectRooms(sc, controls, home);
byId('menu').onclick = () => guide.showModal();
guide.addEventListener('click', (e) => {
  if (e.target.matches('[data-v],#walk,#returnHome,#fly')) guide.close();
});
function action() {
  const p = controls.player;
  if (!p || p.riding) return null;
  return activities.baba(p) ?? home.action(p.x, p.z) ?? (home.inside(p.x, p.z) ? null : activities.action(p));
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
    e.target instanceof HTMLInputElement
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
function hud() {
  const a = action(),
    p = controls.player;
  interact.hidden = !a;
  ask.hidden = !a?.role || location.protocol === 'file:';
  const label = interact.querySelector('span');
  if (a && label.textContent !== a.label) label.textContent = a.label;
  radar.hidden = !p || !!home.floor(p.x, p.z);
  if (radar.hidden) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#101f2b';
  ctx.fillRect(0, 0, 320, 320);
  ctx.translate(160, 160);
  ctx.rotate(p.yaw);
  ctx.scale(3, 3);
  ctx.translate(-p.x, -p.z);
  ctx.fillStyle = '#295775';
  ctx.beginPath();
  ctx.ellipse(21, 23, 9, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#928674';
  ctx.lineWidth = 2;
  ctx.stroke(paths);
  for (const [x, z, color] of [
    [12, 1, '#ffcf77'],
    [0, 2, '#71e6b4'],
    [47, 29, '#ff8763'],
  ]) {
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
function frame(ms) {
  const elapsed = (ms - last) / 1000;
  const dt = Math.min(elapsed, 0.05);
  last = ms;
  adapt(ms);
  controls.update(ms, dt);
  const near = cam.position.y > 100 ? 10 : cam.position.y > 20 ? 1 : 0.1;
  if (near !== cam.near) {
    cam.near = near;
    cam.updateProjectionMatrix();
  }
  animate(ms, Math.min(elapsed, 0.15), controls.player);
  peers(dt);
  updateVegetation();
  updateListener(cam, controls.target);
  if (ms >= next) {
    hud();
    if (planning && !pending && !document.hidden && navigator.onLine && ms >= nextRound) planVillage();
    next = ms + 85;
  }
  R.render(sc, cam);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
