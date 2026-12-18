import * as T from 'three';
let ac,
  on = false;
const btn = document.getElementById('snd');
function chirp(f) {
  if (!on) return;
  for (let k = 0; k < 3; k++) tone(S.outside, f, ac.currentTime + k * 0.075, 0.065, 0.012);
  schedule(() => chirp(f), 500 + Math.random() * 900);
}
// positional sound: each place has its own 3D audio source, the listener sits where you look
let S = {};
const timers = new Set();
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
    fn();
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
  S = { nodes: [], mix: ac.createGain(), outside: ac.createGain(), step: 0, refresh: 0 };
  S.mix.connect(ac.destination);
  S.outside.connect(S.mix);
  S.wind = noise(S.mix, 'lowpass', 380, 0.7, 0.03);
  S.rain = noise(S.mix, 'highpass', 900, 0.6, 0);
  S.roof = noise(S.mix, 'bandpass', 560, 0.65, 0);
  const mkP = (x, y, z, r) => {
    const p = ac.createPanner();
    p.panningModel = 'HRTF';
    p.distanceModel = 'inverse';
    p.refDistance = r;
    p.rolloffFactor = 1.7;
    p.maxDistance = 100;
    if (p.positionX) {
      p.positionX.value = x;
      p.positionY.value = y;
      p.positionZ.value = z;
    } else p.setPosition(x, y, z);
    p.connect(S.mix);
    return p;
  };
  const shp = mkP(0, 2, 1.5, 4),
    chat = mkP(-1.5, 1, 3.7, 3),
    grl = mkP(-10.5, 1, 5.2, 3),
    wat = mkP(21, 0.3, 23, 7),
    tpl = mkP(47, 4, 29, 5),
    dg = mkP(-4.7, 0.5, 3.9, 3),
    cw = mkP(46, 1, -6, 3),
    ow = mkP(-24, 7, -20, 8),
    kitchen = mkP(15.4, 1, -1.3, 2.5);
  S.feet = mkP(0, 0, 0, 2);
  S.engine = ac.createOscillator();
  S.engine.type = 'triangle';
  S.motor = ac.createGain();
  S.motor.gain.value = 0;
  S.engine.connect(S.motor).connect(S.feet);
  S.engine.start();
  S.nodes.push(S.engine);
  S.tyres = noise(S.feet, 'bandpass', 360, 0.8, 0);
  // Steel utensils and the soft simmer of a pot inside Susama Niwas.
  noise(kitchen, 'bandpass', 2100, 0.8, 0.012);
  every(
    () => {
      const t = ac.currentTime;
      tone(kitchen, 840, t, 0.38, 0.04);
      tone(kitchen, 1850, t, 0.24, 0.027);
      tone(kitchen, 1170, t + 0.19, 0.5, 0.03);
    },
    4300,
    9800,
  );
  every(() => tone(wat, 150, ac.currentTime, 0.32, 0.06, 'triangle', 75), 2400, 6200);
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
  const m1 = noise(chat, 'bandpass', 700, 1.2, 0),
    m2 = noise(chat, 'bandpass', 1800, 1.5, 0);
  every(
    () => {
      const t = ac.currentTime;
      m1.gain.setTargetAtTime(Math.random() * 0.1, t, 0.04);
      m2.gain.setTargetAtTime(Math.random() * 0.06, t, 0.04);
    },
    120,
    320,
  );
  every(() => tone(chat, 2400 + Math.random() * 600, ac.currentTime, 0.25, 0.03), 6000, 12000);
  noise(grl, 'highpass', 3500, 0.7, 0.05);
  noise(grl, 'lowpass', 400, 0.7, 0.03);
  every(() => noise(grl, 'bandpass', 1500 + Math.random() * 3000, 1, 0.2, 0.04), 70, 350);
  const w = noise(wat, 'lowpass', 500, 0.7, 0.02);
  every(() => w.gain.setTargetAtTime(0.01 + Math.random() * 0.03, ac.currentTime, 0.8), 1200, 2500);
  drone(tpl, [136.1, 204.2, 272.2], 0.015);
  every(
    () => {
      [0, 0.7].forEach((o) => {
        const t = ac.currentTime + o;
        [
          [520, 0.12],
          [1170, 0.07],
          [1740, 0.05],
          [2480, 0.03],
        ].forEach((p) => tone(tpl, p[0], t, 3.5, p[1]));
      });
    },
    7000,
    14000,
  );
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
      tone(cw, 620, t, 0.9, 0.07);
      tone(cw, 930, t, 0.6, 0.04);
    },
    4500,
    9000,
  );
  every(
    () => {
      const t = ac.currentTime;
      tone(ow, 380, t, 0.35, 0.08, 'sine', 320);
      tone(ow, 380, t + 0.5, 0.5, 0.08, 'sine', 300);
    },
    18000,
    35000,
  );
  const ck = mkP(-19, 2, 2.8, 2),
    bl = mkP(-5.9, 1, 2.3, 3);
  every(() => tone(ck, 1900, ac.currentTime, 0.03, 0.12, 'square'), 1000, 1000);
  every(
    () => {
      [0, 0.18].forEach((o) => tone(bl, 2100, ac.currentTime + o, 0.5, 0.07));
    },
    20000,
    40000,
  );
}
export function thunder() {
  if (!on) return;
  const delay = 0.7 + Math.random() * 1.8;
  noise(S.mix, 'lowpass', 480, 0.7, 0.58, 0.7, delay);
  noise(S.mix, 'lowpass', 140, 1.2, 0.95, 4.8, delay + 0.1);
  noise(S.mix, 'lowpass', 90, 1, 0.74, 3.5, delay + 0.86);
}

const idle = { bike: 48, scooter: 66, auto: 40, tractor: 31 };
export function updateSound(dt, player, inside, rain, power, nearRoad) {
  if (!on) return;
  const t = ac.currentTime;
  if (t >= S.refresh) {
    S.refresh = t + 0.055;
    S.outside.gain.setTargetAtTime((1 - rain * 0.75) * (inside ? 0.28 : 1), t, 0.35);
    const breeze = 0.034 + Math.sin(t * 0.72) * 0.015 + rain * 0.12;
    S.wind.gain.setTargetAtTime(inside ? breeze * 0.16 : breeze, t, 0.2);
    S.rain.gain.setTargetAtTime(rain * (inside ? 0.007 : 0.049), t, 0.12);
    S.roof.gain.setTargetAtTime(rain * (inside ? 0.16 : 0.08), t, 0.12);
    S.radio.gain.setTargetAtTime(power, t, 0.035);
    const riding = player?.riding;
    const speed = riding ? Math.min(1, player.speed / 12) : 0;
    const hz = riding && player.vehicle !== 'cycle' ? idle[player.vehicle] || idle.bike : 0;
    if (hz) S.engine.frequency.setTargetAtTime(hz * (1 + speed * 1.8) + Math.sin(t * 21), t, 0.08);
    S.motor.gain.setTargetAtTime(hz ? 0.041 + 0.044 * speed : 0, t, 0.06);
    S.tyres.gain.setTargetAtTime(speed * (0.095 + rain * 0.08), t, 0.09);
    if (player) S.feet.setPosition(player.x, 0.28, player.z);
  }
  if (!player || player.riding || player.speed < 0.1) {
    S.step = 0;
    return;
  }
  S.step -= player.speed * dt;
  if (S.step > 0) return;
  S.step += 0.62 + Math.min(player.speed * 0.065, 0.37);
  const road = !inside && nearRoad(player.x, player.z, 2.15);
  tone(S.feet, inside ? 265 : 144, t, 0.13, inside ? 0.06 : 0.035, 'triangle', 62);
  noise(
    S.feet,
    'bandpass',
    (inside ? 1520 : road ? 630 : 3400) + Math.random() * 160,
    0.8,
    road ? 0.22 : 0.088,
    inside ? 0.068 : 0.17,
  );
  if (!inside && rain > 0.2) noise(S.feet, 'highpass', 1750, 0.65, rain * 0.085, 0.22, 0.032);
}
btn.onclick = () => {
  try {
    if (!on) {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      ac.resume();
      on = true;
      spatial();
      [3900, 4200, 4500].forEach((f, i) => schedule(() => chirp(f), i * 300));
      btn.textContent = 'Turn off village sounds';
    } else {
      on = false;
      timers.forEach(clearTimeout);
      timers.clear();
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
export function updateListener(cam, tgt) {
  if (on && ac) {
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
