import { settings, updateFieldClock } from './fieldPanel.js';

export const sim = {
  hour: 7.25, day: 1, daylight: 1, weather: 'clear', rain: 0, wet: 0, wind: 1,
  shopOpen: true, festival: 'off', mist: 0,
  get grilling() {
    return this.hour >= 6 && this.hour < 21 && !(this.hour >= 14 && this.hour < 16);
  },
};

const jump = document.querySelector('#jumpTime');
const readout = document.querySelector('#villageTime');
const forecast = document.querySelector('#forecast');
const weather = document.querySelector('#weather');
const roster = document.querySelector('#roster');
const list = document.querySelector('#residents');
const names = new Map(Array.from(weather.options, (opt) => [opt.value, opt.text]));
let lastMinute = -1, lastWeather, lastClimate, nextList = 0;

jump.onchange = () => {
  sim.hour = Number(jump.value);
  sim.jumped = true;
  jump.selectedIndex = 0;
};

export function tick(dt) {
  sim.hour += dt * settings.clockRate / 45;
  if (sim.hour >= 24) {
    sim.hour -= 24;
    sim.day++;
  }
  updateFieldClock(sim,dt);
}

export function displayDay(t, locals, crowd, keeper, staff, family) {
  const minute = Math.floor(sim.hour * 60);
  if (minute !== lastMinute || sim.weather !== lastWeather || sim.climate !== lastClimate) {
    lastClimate = sim.climate;
    lastMinute = minute;
    lastWeather = sim.weather;
    const hour = Math.floor(minute / 60);
    const time = `${hour % 12 || 12}:${String(minute % 60).padStart(2, '0')} ${hour < 12 ? 'am' : 'pm'}`;
    const sky = sim.mist > .25 && sim.weather === 'clear' ? 'Morning mist' : names.get(sim.weather);
    readout.textContent = `${time} · ${sim.climate} · ${sky}`;
    forecast.textContent = `Day ${sim.day} · ${readout.textContent}`;
  }
  if (!roster.open || !roster.closest('dialog').open || t < nextList) return;
  nextList = t + 0.6;
  const rows = [`Baba · ${keeper.goal}`];
  for (const m of family) rows.push(`${m.name} · ${m.task || 'Walking'}`);
  for (const group of [locals, staff, crowd]) {
    for (const a of group) {
      const task = a.action === 'walk' ? `Walking · ${a.goal === 'Asleep' ? 'Home' : a.goal}` : a.goal || a.action;
      rows.push(`${a.name} · ${a.job} — ${task}`);
    }
  }
  list.textContent = rows.join('\n');
}
