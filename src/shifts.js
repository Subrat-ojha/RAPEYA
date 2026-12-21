import { createCommunity } from './social.js';
import { gesture } from './gestures.js';
import { sit } from './human.js';

export function shifts(people, street, clothes) {
  const staff = people.filter(p => !['family','social','keeper'].includes(p.act));
  const names = ['Hari','Basant','Gagan','Mohan','Akash','Sita','Jagannath','Uma','Radha','Manoj','Bijay','Kalu','Suraj','Dina','Malati'];
  const stop = (goal,x,z,action,face) => ({goal,place:{x,z,face},action});
  const line = clothes.map(m => stop('Laundry',m.position.x,5.6,'work',m.position));
  for (const [i,p] of staff.entries()) {
    p.g.name = p.act === 'laundry' ? 'Malati' : p.act === 'rest' ? 'Dina' : names[i];
    const {x,z} = p.g.position, yaw = p.g.rotation.y;
    const tea = i < 5, laundry = p.act === 'laundry';
    p.job = tea ? 'regular' : p.cook ? 'cook' : p.act;
    const home = stop('At home',x > 16 ? 41.4 : -22 + i % 5, x > 16 ? 13 + i % 4 : 5.1,'sleep');
    const work = stop(tea ? 'Tea at the shop' : p.cook ? 'Cooking' : p.act,x,z,
      tea ? 'eat' : p.act === 'pray' || p.act === 'rest' ? p.act : 'work',
      {x:x+Math.sin(yaw),z:z+Math.cos(yaw)});
    const walk = stop('Village walk',x > 16 ? 34 - (i - 5) * 1.2 : -15 + i, x > 16 ? 11.9 : 9,'watch');
    p.routine = sim => {
      const h = sim.hour - i % 5 * 0.1;
      if (laundry) {
        const hang = !sim.rain && h >= 6 && h < 18;
        const next = clothes.findIndex(m => m.visible !== hang);
        return next < 0 ? home : line[next];
      }
      if (p.act === 'pray' && (sim.hour >= 5 && sim.hour < 6 || sim.hour >= 18 && sim.hour < 19)) return work;
      if (h < 5.4 || h >= 21.4) return home;
      if (h >= 12 && h < 14 && !p.cook) return home;
      if (tea) return sim.shopOpen && (h < 9.2 || h >= 17 || sim.rain) ? work : h >= 20 || h >= 12 && h < 15 ? home : walk;
      if (sim.rain && !p.cook) return home;
      if (p.cook) return h >= 14 && h < 16 ? home : work;
      return Math.floor(h + i) % 2 ? work : walk;
    };
    p.station = work;
  }
  // Only the regulars' approach to the bench is inside the public collision mask.
  const group = createCommunity(staff,(x,z) => street(x,z) || (Math.abs(x)<3.8 && z>=3.42 && z<4.8));
  function update(dt,sim,cam,t) {
    group.update(dt,sim,cam);
    for (const a of group.locals) {
      const p = a.p;
      p.g.visible = a.action !== 'sleep' && cam.y < 120;
      if (p.act === 'laundry' && a.action === 'work') {
        p.delay = (p.delay || 0) + dt;
        if (p.delay > 0.55) {
          const m = clothes[line.indexOf(a.stop)];
          m.visible = !m.visible;
          p.delay = 0;
        }
      }
      if (!p.g.visible) continue;
      gesture(a,t,dt,a.pos.distanceToSquared(cam));
      const stationed = a.stop === p.station && a.action !== 'walk';
      if (p.cup) p.cup.visible = stationed;
      if (stationed && p.sitting) sit(p,1,t+p.ph);
      if (p.act === 'pot') p.arm.rotation.x = -2.7;
      if (p.act === 'laundry' && a.action === 'work') p.arm.rotation.x = -2.6;
    }
  }
  return {update,locals:group.locals};
}
