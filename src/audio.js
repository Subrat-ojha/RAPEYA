import * as T from 'three';
import { homeX } from './housePlan.js';
import { waterLevel } from './pond.js';
import { shiv, radha, gramadebati, basudeb } from './geography.js';
import { load, save } from './save.js';
import stepsUrl from './assets/steps.mp3';
let ac,
  on = false;
const btn = document.getElementById('snd');
const volume = document.getElementById('volume');
volume.value = load('volume', 65);
volume.oninput = () => {
  if (on) S.mix.gain.setTargetAtTime(volume.valueAsNumber / 100, ac.currentTime, .025);
};
volume.onchange = () => save('volume', volume.valueAsNumber);
// positional sound: each place has its own 3D audio source, the listener sits where you look
let S = {};
const timers = new Set();
const clips = import.meta.glob('./assets/odia/*.mp3', { eager: true, import: 'default', query: '?url&inline' });
const decoded = new Map();
// Kenney Impact Sounds and RPG Audio (CC0): four .65 s slots per surface.
let steps;
async function loadSteps() {
  const response = await fetch(stepsUrl);
  if (!response.ok) throw new Error(`Footsteps: ${response.status}`);
  steps = await ac.decodeAudioData(await response.arrayBuffer());
}

async function speak(scene, place) {
  const name = place.lines[place.index];
  scene.speaking = place;
  try {
    if (!decoded.has(name)) {
      const response = await fetch(clips[`./assets/odia/${name}.mp3`]);
      if (!response.ok) throw new Error(`Odia audio: ${response.status}`);
      decoded.set(name, await ac.decodeAudioData(await response.arrayBuffer()));
    }
    if (S !== scene || scene.nearby !== place) return;
    const voice = ac.createBufferSource();
    voice.buffer = decoded.get(name);
    voice.connect(place.source);
    voice.onended = () => {
      if (scene.voice === voice) {
        scene.voice = scene.speaking = null;
        scene.radio.gain.setTargetAtTime(scene.radioLevel, ac.currentTime, .18);
      }
    };
    scene.voice = voice;
    voice.start();
    place.index = (place.index + 1) % place.lines.length;
    place.next = ac.currentTime + voice.buffer.duration + 24 + Math.random()*18;
  } catch (error) {
    place.next = ac.currentTime + 60;
    console.warn('Could not play Odia dialogue', error);
  } finally {
    if (!scene.voice) scene.speaking = null;
  }
}

function conversations(t, sim) {
  let closest = null, best = Infinity;
  for (const place of S.places) {
    const { x, y, z } = S.ear;
    const d = (place.x-x)**2 + (place.y-y)**2 + (place.z-z)**2;
    if (d < best && d < place.radius**2 && place.active(sim)) {
      best = d;
      closest = place;
    }
  }
  if (S.nearby !== closest) {
    S.nearby = closest;
    S.arrived = t;
    if (S.voice) S.voice.stop(t + .08);
  }
  // Don't trigger a whole conversation while the camera is passing through.
  if (closest && !S.speaking && t > S.arrived + .65 && t >= closest.next &&
      !document.hidden && volume.valueAsNumber) speak(S, closest);
}
function schedule(fn, delay) {
  const id = setTimeout(() => {
    timers.delete(id);
    fn();
  }, delay);
  timers.add(id);
}
const nb = () => {
  if (S.nb) return S.nb;
  const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate),
    d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return (S.nb = b);
};
function noise(dst, type, f, q, gain, duration = 0, delay = 0) {
  const s = ac.createBufferSource();
  s.buffer = nb();
  s.loop = true;
  const fl = ac.createBiquadFilter();
  fl.type = type;
  fl.frequency.value = f;
  fl.Q.value = q;
  const g = ac.createGain();
  g.gain.value = gain;
  s.connect(fl).connect(g).connect(dst);
  const t = ac.currentTime + delay;
  s.start(t, Math.random());
  if (duration) {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + Math.min(0.09, duration * 0.09));
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    s.stop(t + duration);
  } else S.nodes.push(s);
  return g;
}
function every(fn, a, b) {
  const run = () => {
    if (!on) return;
    if (S.sim && !document.hidden) fn(S.sim);
    schedule(run, a + Math.random() * (b - a));
  };
  schedule(run, a * Math.random() + 200);
}
function tone(dst, f, t0, dur, vol, type, f2) {
  const o = ac.createOscillator(),
    g = ac.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(f, t0);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(dst);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}
function drone(dst, fs, v) {
  fs.forEach((f) => {
    const o = ac.createOscillator(),
      g = ac.createGain();
    o.frequency.value = f;
    g.gain.value = v;
    o.connect(g).connect(dst);
    o.start();
    S.nodes.push(o);
  });
}
function spatial() {
  S = { nodes: [], mix: ac.createGain(), outside: ac.createGain(), step: 0, refresh: 0, ear: new T.Vector3() };
  S.mix.gain.value = volume.valueAsNumber / 100;
  S.mix.connect(ac.destination);
  S.muffle = ac.createBiquadFilter();
  S.muffle.type = 'lowpass';
  S.outside.connect(S.muffle).connect(S.mix);
  S.wind = noise(S.mix, 'lowpass', 380, 0.7, 0.03);
  S.rain = noise(S.mix, 'highpass', 900, 0.6, 0);
  S.roof = noise(S.mix, 'bandpass', 560, 0.65, 0);
  const mkP = (x, y, z, r, destination = S.outside, limit = r * 2.5) => {
    const p = ac.createPanner();
    p.panningModel = 'equalpower';
    // Linear attenuation reaches silence at the edge, unlike inverse distance.
    p.distanceModel = 'linear';
    p.refDistance = r;
    p.rolloffFactor = 1;
    p.maxDistance = limit;
    if (p.positionX) {
      p.positionX.value = x;
      p.positionY.value = y;
      p.positionZ.value = z;
    } else p.setPosition(x, y, z);
    p.connect(destination);
    return p;
  };
  const shp = mkP(0, 2, 1.5, 4),
    chat = mkP(-1.5, 1, 3.7, 3),
    grl = mkP(-10.5, 1, 5.2, 3),
    wat = mkP(21, 0.3, 23, 7),
    dg = mkP(-4.7, 0.5, 3.9, 3),
    cw = mkP(46, 1, -6, 3),
    ow = mkP(-24, 7, -20, 8),
    kitchen = mkP(homeX - 4.2, 1, -8.84, 2.5, S.mix);
  S.front = mkP(homeX, 1.7, 1.96, 1.5, S.mix);
  S.terrace = mkP(homeX + 3.05, 4.7, 1.73, 1.5, S.mix);
  S.feet = mkP(0, 0, 0, 2, S.mix);
  const place = (x,z,radius,active,...lines) => ({
    x, y:1.6, z, radius, active, lines, index:0, next:0,
    source:mkP(x,1.6,z,1.8,S.mix,radius),
  });
  const prayer = ({hour}) => hour >= 5 && hour < 8 || hour >= 17 && hour < 19.5;
  const match = ({hour,rain}) => !rain && hour >= 16 && hour < 18;
  const harvest = ({hour,rain}) => !rain && hour >= 6 && hour < 17;
  S.places = [
    place(-.6,3.4,6, s => s.shopOpen && !S.inside, 'shop','shop2'),
    place(homeX,-3.2,6, s => S.inside && s.hour >= 6 && s.hour < 21.5, 'home','home2'),
    place(14,12.6,5, s => !s.rain && s.hour >= 7 && (s.hour < 11.9 || s.hour >= 16 && s.hour < 18.5), 'pond','pond2'),
    place(-10.5,5.2,5, () => S.grilling, 'stall'),
    place(-18.7,45,7, s => s.hour >= 9 && s.hour < 16, 'school'),
    place(-6.5,15,6, match, 'cricket'),
    place(50,-6,8, harvest, 'field'),
    place(-95,-90,8, harvest, 'field'),
    place(radha[0],radha[1]-3,6, prayer, 'shrine'),
    place(shiv[0]-6,shiv[1],6, prayer, 'mandir'),
    place(gramadebati[0],gramadebati[1]-4,6, prayer, 'mandir'),
    place(basudeb[0],basudeb[1]-5,6, prayer, 'shrine'),
  ];
  const school = mkP(-18.7,3,45,4), pitch = mkP(-6.5,1,15,4);
  every(s => {
    if (s.hour < 9 || s.hour >= 16) return;
    for (const f of [760,1185,2015]) tone(school,f,ac.currentTime,2,.047);
  }, 32000, 56000);
  every(s => {
    if (!match(s)) return;
    noise(pitch,'bandpass',1150,1,.28,.08);
    tone(pitch,310,ac.currentTime,.09,.09,'triangle',180);
  }, 4300, 9000);
  for (const [x,z] of [[50,-6],[-95,-90]]) {
    const rows = mkP(x,.65,z,6);
    every(s => {
      if (s.wind > .12) noise(rows,'bandpass',2350,.55,Math.min(.11,s.wind*.12),1.9);
    }, 1400, 3500);
  }
  for (const [x,z,hz] of [[-9,-1,2350],[2,28,3100],[21,35,1950]]) {
    const tree = mkP(x, 4, z, 7);
    every(({hour,rain}) => {
      if (rain > .5) return;
      const t = ac.currentTime;
      if (hour < 5 || hour > 18.6) {
        for (let i=0;i<5;i++) tone(tree, hz*1.5, t+i*.052, .04, .008, 'sine', hz*1.55);
      } else if (hour < 8 || hour > 16 || Math.random() < .35) {
        const f = hz * (.87 + Math.random() * .25);
        tone(tree, f, t, .16, .035, 'sine', f*1.32);
        tone(tree, f*1.26, t+.19, .22, .026, 'sine', f*.82);
      }
    }, 1250, 4400);
  }
  const coop = mkP(24, 1, 3, 9);
  every(({hour}) => {
    if (hour < 5 || hour >= 6.5) return;
    for (const [delay,from,to,duration] of [[0,410,610,.18],[.18,560,760,.24],[.42,640,540,.19],[.61,710,510,1.14]]) {
      tone(coop,from,ac.currentTime+delay,duration,.071,'triangle',to);
      tone(coop,from*2,ac.currentTime+delay,duration,.024,'sine',to*2);
    }
  }, 7100, 14600);
  S.engine = ac.createOscillator();
  S.engine.type = 'triangle';
  S.motor = ac.createGain();
  S.motor.gain.value = 0;
  S.engine.connect(S.motor).connect(S.feet);
  S.engine.start();
  S.nodes.push(S.engine);
  S.tyres = noise(S.feet, 'bandpass', 360, 0.8, 0);
  // Steel utensils and the soft simmer of a pot inside Susama Niwas.
  S.simmer = noise(kitchen, 'bandpass', 2100, 0.8, 0);
  every(
    () => {
      if (!S.cooking) return;
      const t = ac.currentTime;
      tone(kitchen, 840, t, 0.38, 0.04);
      tone(kitchen, 1850, t, 0.24, 0.027);
      tone(kitchen, 1170, t + 0.19, 0.5, 0.03);
    },
    4300,
    9800,
  );
  const bank = mkP(14,.25,13.3,3);
  every(() => {
    noise(bank,'bandpass',1700,.7,.09,.32);
    tone(bank,420,ac.currentTime,.12,.034,'sine',890);
  }, 2400, 6200);
  S.radio = ac.createGain();
  S.radio.connect(shp);
  drone(S.radio, [100], 0.02);
  const rf = ac.createBiquadFilter();
  rf.type = 'bandpass';
  rf.frequency.value = 1400;
  rf.Q.value = 0.7;
  rf.connect(S.radio);
  every(
    () => {
      if (!S.sim.shopOpen) return;
      const t = ac.currentTime,
        sc = [0, 2, 4, 7, 9, 12];
      for (let k = 0; k < 6; k++)
        tone(
          rf,
          220 * Math.pow(2, sc[(Math.random() * 6) | 0] / 12),
          t + k * 0.32,
          0.5,
          0.09,
          'triangle',
        );
    },
    2500,
    5000,
  );
  every(({shopOpen}) => {
    if (!shopOpen) return;
    const t = ac.currentTime;
    noise(chat, 'bandpass', 550 + Math.random()*300, 1.4, .058, .48);
    tone(chat, 1550, t, .19, .017);
    tone(chat, 2310, t, .13, .009);
  }, 2600, 7900);
  S.grill = noise(grl, 'highpass', 3500, .7, 0);
  every(() => {
    if (S.grilling) noise(grl, 'bandpass', 1500 + Math.random()*3000, 1, .13, .04);
  }, 160, 530);
  const w = noise(wat, 'lowpass', 500, 0.7, 0.02);
  every(() => w.gain.setTargetAtTime(0.01 + Math.random() * 0.03, ac.currentTime, 0.8), 1200, 2500);
  for (const [x,z] of [shiv,radha,gramadebati,basudeb]) {
    const bell = mkP(x,3,z,4);
    every(sim => {
      if (!prayer(sim) || (S.ear.x-x)**2 + (S.ear.z-z)**2 > 100) return;
      [0, 0.7].forEach((o) => {
        const t = ac.currentTime + o;
        [
          [520, 0.12],
          [1170, 0.07],
          [1740, 0.05],
          [2480, 0.03],
        ].forEach((p) => tone(bell, p[0], t, 3.5, p[1]));
      });
    }, 9000, 18000);
  }
  every(
    () => {
      const t = ac.currentTime;
      tone(dg, 420, t, 0.12, 0.15, 'sawtooth', 250);
      tone(dg, 430, t + 0.25, 0.12, 0.15, 'sawtooth', 260);
    },
    25000,
    50000,
  );
  every(
    () => {
      const t = ac.currentTime;
      if (S.sim.daylight < .5) return;
      tone(cw, 138, t, 1.2, .065, 'triangle', 96);
      tone(cw, 276, t, .95, .027, 'sine', 192);
    },
    4500,
    9000,
  );
  every(
    () => {
      const t = ac.currentTime;
      if (S.sim.daylight > .2) return;
      tone(ow, 380, t, 0.35, 0.08, 'sine', 320);
      tone(ow, 380, t + 0.5, 0.5, 0.08, 'sine', 300);
    },
    18000,
    35000,
  );
}
export function doorSound(terrace, closing) {
  if (!on) return;
  const dst = terrace ? S.terrace : S.front;
  noise(dst, 'bandpass', terrace ? 680 : 430, 1.5, .12, .45);
  const delay = closing ? .44 : 0;
  noise(dst, 'bandpass', 1850, 1, .18, .075, delay);
  if (closing) tone(dst, 116, ac.currentTime + delay, .17, .12, 'triangle', 57);
}
export function thunder() {
  if (!on) return;
  const delay = 0.7 + Math.random() * 1.8;
  noise(S.mix, 'lowpass', 480, 0.7, 0.58, 0.7, delay);
  noise(S.mix, 'lowpass', 140, 1.2, 0.95, 4.8, delay + 0.1);
  noise(S.mix, 'lowpass', 90, 1, 0.74, 3.5, delay + 0.86);
}

const idle = { bike: 48, scooter: 66, auto: 40, tractor: 31 };
export function updateSound(player, sim, power, nearRoad) {
  if (!on) return;
  S.sim = sim;
  const { rain, hour } = sim, inside = S.inside;
  const t = ac.currentTime;
  if (t >= S.refresh) {
    S.refresh = t + 0.055;
    S.outside.gain.setTargetAtTime((1 - rain * .6) * (inside ? .32 : 1), t, .25);
    const diving = player?.swimming && player.swimY < waterLevel(sim.wet);
    S.muffle.frequency.setTargetAtTime(diving ? 380 : inside ? 950 : 18000, t, .16);
    const breeze = Math.min(.18, sim.wind * .085);
    S.wind.gain.setTargetAtTime(diving ? .12 + .04 * player.speed : inside ? breeze * 0.16 : breeze, t, 0.2);
    S.rain.gain.setTargetAtTime(rain * (inside ? 0.007 : 0.049), t, 0.12);
    S.roof.gain.setTargetAtTime(rain * (inside ? 0.16 : 0.08), t, 0.12);
    S.cooking = hour >= 6 && hour < 9 || hour >= 11 && hour < 13 || hour >= 18 && hour < 21;
    S.grilling = hour >= 6 && hour < 21 && !(hour >= 14 && hour < 16);
    S.simmer.gain.setTargetAtTime(S.cooking ? .012 : 0, t, .35);
    S.grill.gain.setTargetAtTime(S.grilling ? .032 : 0, t, .35);
    conversations(t, sim);
    S.radioLevel = sim.shopOpen ? power : 0;
    S.radio.gain.setTargetAtTime(S.voice ? .08 * S.radioLevel : S.radioLevel, t, .08);
    const riding = player?.riding;
    const speed = riding ? Math.min(1, player.speed / 12) : 0;
    const hz = riding && player.vehicle !== 'cycle' ? idle[player.vehicle] || idle.bike : 0;
    if (hz) S.engine.frequency.setTargetAtTime(hz * (1 + speed * 1.8) + Math.sin(t * 21), t, 0.08);
    S.motor.gain.setTargetAtTime(hz ? 0.041 + 0.044 * speed : 0, t, 0.06);
    S.tyres.gain.setTargetAtTime(speed * (0.095 + rain * 0.08), t, 0.09);
    if (player) S.feet.setPosition(player.x, (player.level || 0) + .28, player.z);
  }
  if (!player?.groundTravel || player.speed < .15) {
    S.step = .45;
    return;
  }
  // Only count real ground contact, not elapsed render time or blocked movement.
  const run = T.MathUtils.clamp((player.speed - 2.6) / 2.4, 0, 1);
  S.step += player.groundTravel / (1.01 + .31 * run);
  if (S.step < 1) return;
  S.step -= 1;
  if (!steps) return;
  const surface = inside || player.level ? 0 : nearRoad(player.x, player.z, 2.15) ? 8 : 4;
  S.foot = ((S.foot || 0) + 1 + 2 * Math.floor(Math.random()*2)) % 4;
  const source = ac.createBufferSource();
  source.buffer = steps;
  source.playbackRate.value = .93 + Math.random()*.08 + run*.09;
  const volume = ac.createGain();
  volume.gain.value = (surface === 4 ? .29 : .18) * (1 + .28 * run);
  volume.gain.setTargetAtTime(0, t + .18, .037);
  source.connect(volume).connect(S.mix);
  source.start(t, (surface + S.foot) * .65, .48);
}
btn.onclick = () => {
  try {
    if (!on) {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      ac.resume();
      on = true;
      spatial();
      if (!steps) loadSteps().catch(error => console.warn('Could not load footsteps', error));
      btn.textContent = 'Turn off village sounds';
    } else {
      on = false;
      timers.forEach(clearTimeout);
      timers.clear();
      S.voice?.stop();
      S.mix.disconnect();
      S.nodes.forEach((n) => n.stop());
      S = {};
      btn.textContent = 'Turn on village sounds';
    }
    btn.setAttribute('aria-pressed', String(on));
  } catch (e) {
    btn.textContent = 'Sound unavailable';
  }
};
const v3 = new T.Vector3();
export function updateListener(cam, tgt, home) {
  if (on && ac) {
    S.inside = tgt.y < 3.4 && home.inside(tgt.x, tgt.z);
    S.ear.copy(tgt).y += 1;
    const L = ac.listener;
    cam.getWorldDirection(v3);
    if (L.positionX) {
      L.positionX.value = tgt.x;
      L.positionY.value = tgt.y + 1;
      L.positionZ.value = tgt.z;
      L.forwardX.value = v3.x;
      L.forwardY.value = v3.y;
      L.forwardZ.value = v3.z;
      L.upX.value = 0;
      L.upY.value = 1;
      L.upZ.value = 0;
    } else {
      L.setPosition(tgt.x, tgt.y + 1, tgt.z);
      L.setOrientation(v3.x, v3.y, v3.z, 0, 1, 0);
    }
  }
}
