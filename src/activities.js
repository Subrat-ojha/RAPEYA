import * as T from 'three';
import { load, save } from './save.js';

export function createActivities({ sc, bx, cy, M, mesh, keeper, community, cow, sim, shop }) {
  const bag = load('inventory', {
    cash: 25,
    seeds: 2,
    rice: 0,
    fish: 0,
    plots: [0, 0],
    runs: 0,
    visits: {},
  });
  function record(text) {
    document.querySelector('#inventory').textContent =
      `₹${bag.cash} · ${bag.seeds} seeds · ${bag.rice} rice · ${bag.fish} fish · ${bag.runs} cricket runs`;
    save('inventory', bag);
    return text;
  }
  record();
  const names = ['Manas', 'Priya', 'Biju', 'Anita', 'Gopal', 'Lata', 'Kiran', 'Raju', 'Anil', 'Mina'];
  const jobs = ['farmer', 'teacher', 'student', 'tailor', 'farmer', 'student', 'vendor', 'tailor'];
  const locals = community.locals;
  const bonds = load('bonds', []);
  for (const a of locals) {
    a.name = names[a.id] || `Neighbour ${a.id + 1}`;
    a.job = a.p.bank ? 'fisher' : jobs[a.id % jobs.length];
    a.p.g.name = a.name;
    a.meal = { x: -9 + (a.id % 4) * 0.95, z: 6.5 + Math.floor(a.id / 4) };
    a.shelter = { x: -2.6 + (a.id % 5) * 1.25, z: 5 + Math.floor(a.id / 5) };
    if (a.p.bank) a.market = { x: a.id % 2 ? 2.8 : -2.8, z: 5.6, face: { x: 0, z: 1 } };
    for (const [id, value] of bonds[a.id] || []) if (locals[id]) a.affinity.set(locals[id], value);
  }
  let revision = 0,
    lastFestival,
    next = 0;
  const beds = [-2, 1].map((x) => {
    bx(2.6, 0.1, 3.4, M(0x503720), x, 0.04, 15, sc);
    const grain = new T.InstancedMesh(
      new T.ConeGeometry(0.08, 1, 4).translate(0, 0.5, 0),
      new T.MeshLambertMaterial(),
      80,
    );
    const mat = new T.Matrix4();
    for (let i = 0; i < 80; i++)
      grain.setMatrixAt(
        i,
        mat.makeTranslation(((i % 8) - 3.5) * 0.3, 0, (Math.floor(i / 8) - 4.5) * 0.31),
      );
    grain.position.set(x, 0.1, 15);
    sc.add(grain);
    return grain;
  });
  const bat = M(0xffcb81);
  for (const x of [-6.64, -6.5, -6.36]) cy(0.03, 0.03, 0.8, bat, x, 0.4, 13, sc, 6);
  const ball = mesh(
    new T.SphereGeometry(0.1, 10, 8),
    new T.MeshBasicMaterial({ color: 0xff7055 }),
    -6.5,
    0.12,
    14,
    sc,
  );
  const bob = mesh(
    new T.SphereGeometry(0.085, 8, 6),
    new T.MeshBasicMaterial({ color: 0xffff88 }),
    15,
    0.15,
    16,
    sc,
  );
  let bowl = 0,
    bite = 0;
  function update(t, dt) {
    const now = Date.now();
    if (sim.rain) bowl = bite = 0;
    ball.visible = !sim.rain;
    if (!bowl && locals.some(a => a.action === 'play')) {
      const u = (t * 0.64) % 1;
      ball.position.set(-6.5, 0.12 + Math.abs(Math.sin(u * 6.28)) * 0.9, 18 - 5 * u);
    }
    bob.visible = !!bite;
    if (bite) bob.position.y = now < bite ? 0.17 : 0.07 + 0.09 * Math.sin(t * 15);
    if (bowl) {
      const u = (now - bowl) / 1800;
      ball.position.z = 24 - 10 * Math.min(1, u);
      ball.position.y = 0.12 + Math.abs(Math.sin(u * 5)) * 1.1;
      if (u > 1.3) bowl = 0;
    }
    if (t < next) return;
    next = t + 0.4;
    beds.forEach((bed, i) => {
      const progress = Math.min(1, (now - bag.plots[i]) / 45000);
      bed.visible = !!bag.plots[i];
      bed.scale.y = 0.13 + 0.65 * progress;
      bed.material.color.setHex(progress === 1 ? 0xffca55 : 0x78ab31);
    });
    if (lastFestival !== community.celebration) {
      lastFestival = community.celebration;
      for (const a of locals)
        a.plan =
          lastFestival === 'off' || a.id % 3 === 2
            ? null
            : { x: -14 + a.id * 0.85, z: 10, action: lastFestival === 'durga' ? 'watch' : 'dance' };
    }
    if (revision !== community.revision) {
      revision = community.revision;
      save(
        'bonds',
        locals.map((a) => Array.from(a.affinity, ([b, v]) => [b.id, v])),
      );
    }
  }
  function action(p) {
    const { x, z } = p,
      now = Date.now();
    if (z < 7 && z > 4.4 && Math.abs(x) < 3.6) {
      if (!sim.shopOpen) return { label: 'Shop closed', run: () => 'Baba opens at 7 am and closes at 9 pm.' };
      if (x > 1.25)
        return {
          label: 'Buy seeds · ₹5',
          run() {
            if (bag.cash < 5) return 'Sell fish or rice to earn more.';
            bag.cash -= 5;
            bag.seeds += 2;
            return record('Bought two packets of seeds.');
          },
        };
      if (x < -1.25)
        return {
          label: 'Sell catch and rice',
          run() {
            const amount = 8 * bag.fish + 6 * bag.rice;
            if (!amount) return 'Bring fish or harvested rice.';
            bag.cash += amount;
            bag.fish = bag.rice = 0;
            return record(`Sold for ₹${amount}.`);
          },
        };
      return {
        label: `Talk to Baba · ${keeper.g.name}`,
        run: shop.talk,
      };
    }
    if (z > 12 && z < 18 && x > -4 && x < 3) {
      const i = x < -0.5 ? 0 : 1,
        remaining = Math.ceil((bag.plots[i] + 45000 - now) / 1000);
      return {
        label: !bag.plots[i] ? 'Plant rice' : remaining > 0 ? `Rice · ${remaining}s` : 'Harvest rice',
        run() {
          if (!bag.plots[i]) {
            if (!bag.seeds) return 'Buy seeds at the shop.';
            bag.seeds--;
            bag.plots[i] = Date.now();
            return record('Planted. Come back in 45 seconds.');
          }
          if (remaining > 0) return 'The rice is still growing.';
          bag.plots[i] = 0;
          bag.rice += 3;
          return record('Harvested three bundles of rice.');
        },
      };
    }
    if (sim.rain && (Math.hypot(x + 6.5, z - 14) < 2.5 || Math.hypot(x - 12.5, z - 12.6) < 3.4))
      return { label: 'Rain break', run: () => 'Cricket and fishing resume when the rain stops.' };
    if (Math.hypot(x + 6.5, z - 14) < 2.5)
      return {
        label: !bowl ? 'Play cricket' : now - bowl > 1400 ? 'Swing now!' : 'Swing bat',
        run() {
          if (!bowl) {
            bowl = Date.now();
            return 'Swing when the ball reaches you.';
          }
          const miss = Math.abs(Date.now() - bowl - 1730);
          bowl = 0;
          const runs = miss < 120 ? 6 : miss < 340 ? 4 : 0;
          bag.runs += runs;
          return record(runs ? `${runs} runs!` : 'Bowled! Try again.');
        },
      };
    if (Math.hypot(x - 12.5, z - 12.6) < 3.4 && (bite || x < 13.15))
      return {
        label: !bite ? 'Cast line' : now >= bite ? 'Reel in!' : 'Wait for a bite',
        run() {
          if (!bite) {
            bite = Date.now() + 2000 + Math.random() * 3000;
            return 'Watch the float.';
          }
          const delay = Date.now() - bite;
          bite = 0;
          if (delay < 0 || delay > 2000) return 'It got away.';
          bag.fish++;
          return record('Caught a fish!');
        },
      };
    const animal =
      Math.hypot(x + 4.7, z - 4) < 2
        ? 'dog'
        : Math.hypot(x - cow.position.x, z - cow.position.z) < 2
          ? 'cow'
          : null;
    if (animal)
      return {
        label: `Feed the ${animal}`,
        run() {
          if (!bag.rice) return 'Harvest some rice first.';
          bag.rice--;
          return record(`The ${animal} eats from your hand.`);
        },
      };
    let friend,
      dist = 2.4;
    for (const a of locals) {
      if (a.action === 'sleep') continue;
      const d = Math.hypot(x - a.pos.x, z - a.pos.z);
      if (d < dist) {
        friend = a;
        dist = d;
      }
    }
    if (!friend) return null;
    const { name, job } = friend;
    return {
      label: `Greet ${name}`,
      role: job,
      respond: (choice) => community.suggest(friend, choice, p),
      run() {
        const count = (bag.visits[name] = (bag.visits[name] || 0) + 1);
        const mood = friend.action;
        if (friend.p.bank) {
          const line = friend.catch
            ? 'I’ve got a catch to sell at the shop.'
            : community.rain > 0.5
              ? 'Too wet to fish. I’m going to find shelter.'
              : mood === 'fish'
                ? 'I’ll pack up my rod. Have you seen the others?'
                : friend.sales
                  ? `I’ve sold ${friend.sales} fish. Time for tea.`
                  : 'No luck yet. I’ll try again later.';
          community.suggest(friend, friend.sales && !friend.catch ? 'tea' : 'chat', p);
          return record(`${name}: ${line}`);
        }
        community.react(friend, count % 4 === 0 ? 'dance' : 'chat', 4, p);
        friend.stress *= 0.7;
        return record(
          `${name}: ${mood === 'fight' ? 'Thanks for stepping in. I needed a break.' : count === 1 ? `Namaskar! I’m a ${job}.` : community.rain > 0.5 ? 'Back again? Let’s get out of the rain.' : count % 4 === 0 ? 'Come dance with me, Subrat!' : 'Good to see you again, Subrat.'}`,
        );
      },
    };
  }
  function snapshot() {
    return locals.map((a) => [
      a.job,
      a.action,
      Math.round(a.energy * 10),
      Math.round(a.hunger * 10),
      Math.round(a.stress * 10),
      a.catch,
    ]);
  }
  function applyPlans(choices) {
    let changed = 0;
    locals.forEach((a, i) => {
      if (
        !choices[i] ||
        choices[i] === 'continue' ||
        a.intent ||
        a.catch ||
        sim.rain || ['sleep', 'walk', 'work', 'study', 'fight', 'chat', 'wave', 'sell', 'eat', 'fish'].includes(a.action)
      )
        return;
      community.suggest(a, choices[i], null);
      changed++;
    });
    return changed;
  }
  return {
    update,
    action,
    baba({ x, z }) {
      const pos = keeper.g.position;
      if (keeper.g.visible && Math.hypot(pos.x - x, pos.z - z) < 1.2)
        return { label: 'Talk to Baba', run: shop.talk };
    },
    snapshot,
    applyPlans,
    get raining() {
      return community.rain > 0.5;
    },
  };
}
