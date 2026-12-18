export const sim = {
  hour: 7.25, day: 1, daylight: 1, weather: 'clear', rain: 0, wet: 0, wind: 1,
  shopOpen: true, festival: 'off',
};

const jump = document.querySelector('#jumpTime');
const readout = document.querySelector('#villageTime');
const forecast = document.querySelector('#forecast');
const weather = document.querySelector('#weather');
const roster = document.querySelector('#roster');
const list = document.querySelector('#residents');
const names = new Map(Array.from(weather.options, (opt) => [opt.value, opt.text]));
let lastMinute = -1, lastWeather, nextList = 0;

jump.onchange = () => {
  sim.hour = Number(jump.value);
  sim.jumped = true;
  jump.selectedIndex = 0;
};

export function tick(dt) {
  sim.hour += dt / 45;
  if (sim.hour >= 24) {
    sim.hour -= 24;
    sim.day++;
  }
}

export function displayDay(t, locals, crowd, keeper, staff, family) {
  const minute = Math.floor(sim.hour * 60);
  if (minute !== lastMinute || sim.weather !== lastWeather) {
    lastMinute = minute;
    lastWeather = sim.weather;
    const hour = Math.floor(minute / 60);
    const time = `${hour % 12 || 12}:${String(minute % 60).padStart(2, '0')} ${hour < 12 ? 'am' : 'pm'}`;
    readout.textContent = `${time} · ${names.get(sim.weather)}`;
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
