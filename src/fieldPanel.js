import { preference } from './save.js';

const byId = id => document.getElementById(id);
const panel = byId('fieldPanel');
const calendar = preference('season', () => {});
const weather = byId('weather');
const guide = byId('guide');
for (const row of [byId('guideTabs'), byId('fieldTabs')]) {
  const tabs = row.querySelectorAll('[data-pane]');
  for (const tab of tabs) tab.onclick = () => {
    for (const button of tabs) {
      button.setAttribute('aria-pressed', String(tab === button));
      byId(button.dataset.pane).hidden = tab !== button;
    }
  };
}

// Both sections use the guide's saved season and weather.
function mirror(source, id) {
  const select = byId(id);
  for (const option of source.options) select.add(option.cloneNode(true));
  const sync = () => { select.value = source.value; };
  guide.addEventListener('beforetoggle', sync);
  sync();
  source.addEventListener('change', sync);
  select.onchange = () => {
    source.value = select.value;
    source.dispatchEvent(new Event('change'));
  };
}
mirror(calendar,'fieldSeason');
mirror(weather,'fieldWeather');

export const settings = { scatter:0, crops:0, strip:false, regrowing:false };
const sliders = [
  ['world','sunTime','Time of day',0,23.75,.25,7.25,'h'],
  ['growth','stage','Meadow growth',0,100,1,100],
  ['growth','cut','Cut height',0,7,.5,4.5,' cm'],
  ['growth','height','Mature height',45,150,5,100],
  ['scatter','density','Grass density',35,140,5,100],
  ['scatter','clumping','Clumping',0,100,5,66],
  ['scatter','patch','Patch spacing',1,5,.05,2.65,' m'],
  ['scatter','clump','Clump spacing',20,90,1,46,' cm'],
  ['scatter','variation','Height variation',0,90,1,46],
  ['scatter','spacing','Crop row spacing',70,180,5,100],
  ['scatter','jitter','Crop jitter',0,100,5,60],
  ['wind','breeze','Wind speed',0,200,5,100],
  ['wind','bearing','Direction',0,360,1,21,'°'],
  ['wind','gusts','Gust strength',0,100,5,100],
  ['surface','wetness','Wetness',-1,100,1,-1],
  ['surface','drought','Drought stress',-1,100,1,-1],
  ['surface','maturity','Maturity',-1,100,1,-1],
];
function display(input, value) {
  const minutes = Math.floor(value * 60);
  input.nextElementSibling.value = value < 0 ? 'Auto' : input.id === 'sunTime'
    ? `${Math.floor(minutes/60)}:${String(minutes%60).padStart(2,'0')}` : value + input.dataset.unit;
}
for (const [pane,id,name,min,max,step,value,unit='%'] of sliders) {
  const label = document.createElement('label'), input = document.createElement('input');
  Object.assign(input,{type:'range',id,min,max,step,value});
  input.dataset.unit = unit;
  input.setAttribute('aria-label',name);
  label.append(name,input,document.createElement('output'));
  const target = byId(pane);
  target.insertBefore(label,target.querySelector('.row,p,small'));
  input.oninput = () => {
    settings[id] = input.valueAsNumber;
    display(input,settings[id]);
    if (id === 'stage') settings.regrowing = settings.strip = false;
    if (id === 'sunTime') settings.jump = settings.sunTime;
  };
  settings[id] = value;
  display(input,value);
}
for (const id of ['grassStyle','rows','inspect','clockRate','graphics','shelter']) {
  const input = byId(id);
  input.onchange = () => { settings[id] = input.type === 'checkbox' ? input.checked : input.value; };
  input.onchange();
}
panel.addEventListener('change', ({target}) => {
  if (['rows','spacing','jitter'].includes(target.id)) settings.crops++;
  else if (target.closest('#scatter') || target.id === 'shelter') settings.scatter++;
});
const stage = byId('stage'), sun = byId('sunTime');
function setStage(amount) {
  stage.value = amount;
  settings.stage = amount;
  display(stage,Math.round(amount));
}
byId('cutAll').onclick = () => {
  settings.strip = settings.regrowing = false;
  setStage(0);
};
byId('cutStrip').onclick = () => {
  settings.strip = true;
  settings.regrowing = false;
  setStage(0);
};
byId('regrow').onclick = () => {
  if (settings.stage === 100) setStage(0);
  settings.regrowing = true;
};
byId('resetField').onclick = () => {
  for (const [_,id,,,,value] of sliders) {
    if (id === 'sunTime') continue;
    byId(id).value = value;
    byId(id).oninput();
  }
  for (const select of panel.querySelectorAll('select')) {
    select.selectedIndex = select.id === 'clockRate' ? 1 : 0;
    select.onchange();
  }
  byId('shelter').checked = settings.shelter = false;
  settings.scatter++;
  settings.crops++;
};
const seasons = ['spring','summer','monsoon','autumn','winter'];
export function updateFieldClock(sim,dt) {
  if (settings.jump != null) {
    sim.hour = settings.jump;
    sim.jumped = true;
    settings.jump = null;
  }
  sim.climate = calendar.value === 'auto' ? seasons[(sim.day-1)%seasons.length] : calendar.value;
  // Monsoon uses the library's summer foliage with a separate water and lighting cycle.
  sim.season = sim.climate === 'monsoon' ? 'summer' : sim.climate;
  if (settings.regrowing) {
    setStage(Math.min(100,settings.stage + dt*12.5));
    if (settings.stage === 100) settings.regrowing = settings.strip = false;
  }
  if (guide.open && !panel.hidden && document.activeElement !== sun && settings.sunTime !== Math.floor(sim.hour*60)/60) {
    settings.sunTime = Math.floor(sim.hour*60)/60;
    sun.value = sim.hour;
    display(sun,settings.sunTime);
  }
}
