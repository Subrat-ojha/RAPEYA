import * as T from 'three/webgpu';
import { mix, positionWorld, texture, uniform, uv } from 'three/tsl';
import { createGrass, createGrassWind, createPlantContacts, createWildPlant, createTallGrass } from 'weedsjs';
import { settings } from './fieldPanel.js';
import { detail, syncVisibility } from './quality.js';
import wetlands from './wetlands.js';
import woodlands from './woodlands.js';
import gardens from './gardens.js';
import { drivewayX, homeX } from './housePlan.js';
import masonry from './masonry.js';
import paddy from './paddy.js';

// Bake the same map for CPU root placement and the lab's ground-colour shader.
function groundCover({ lanes, ponds, obstacles, parcels, BL }) {
  const span = 768, scale = 2, size = span * scale;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  g.fillStyle = 'white';
  g.fillRect(0,0,size,size);
  g.translate(size/2,size/2);
  g.scale(scale,scale);
  function rect(x,z,w,d) { g.fillRect(x-w/2,z-d/2,w,d); }
  function path(points,width,fill = false) {
    g.beginPath();
    for (const [x,z] of points) g.lineTo(x,z);
    g.lineWidth = width;
    if (fill) { g.closePath(); g.fill(); }
    g.stroke();
  }
  g.lineCap = g.lineJoin = 'round';
  g.fillStyle = '#aaa';
  for (const [x,z,w,d] of BL) rect(x,z,w+5,d+5);
  g.strokeStyle = '#888';
  for (const road of lanes) path(road,6.3);
  g.strokeStyle = g.fillStyle = 'black';
  for (const road of lanes) path(road,4.7);
  for (const pond of ponds) path(pond,.44,true);
  for (const [x,z,w,d] of obstacles) rect(x,z,w+.24,d+.24);
  for (const [x,z,yaw,w,d] of parcels) {
    g.save(); g.translate(x,z); g.rotate(-yaw); rect(0,0,w+.22,d+.22); g.restore();
  }
  rect(drivewayX,.6,5.8,12.3); // driveway, shop and house entrances
  rect(0,1.25,7.6,5.8);
  rect(0,5.5,3.2,5.5);
  rect(homeX,-2.55,15,13.9);
  rect(homeX,5,3.1,5);
  rect(12,-14,8.4,6.4);
  rect(-.5,15,5.96,3.7);
  rect(-6.5,18.4,1.55,12);
  rect(40.2,29,2.6,6.2);
  path([[12,10],[12.4,12],[14,13.8]],1.8);
  path([[38,29],[43,29]],2.1);
  path([[-6.5,10],[-6.5,13]],1.4);
  const pixels = g.getImageData(0,0,size,size).data;
  const mask = new T.CanvasTexture(canvas);
  mask.flipY = false;
  return { mask, span, at(x,z) {
    const col = Math.floor(x*scale+size/2), row = Math.floor(z*scale+size/2);
    return pixels[4*(row*size+col)] / 255;
  }};
}

function contactsFor({ people, bike, scorpio, camera }, contacts) {
  const candidates = people.map(({g},id) => ({g,id,radius:.3,world:true}));
  candidates.push({g:bike,id:'bullet',radius:.42},{g:scorpio,id:'scorpio',radius:.91,height:1.9});
  const avatar = {id:'player',y:0,distance:-1}, pos = new T.Vector3(), nearest = [];
  return (dt,player) => {
    nearest.length = 0;
    if (player) {
      avatar.x = player.x; avatar.z = player.z;
      avatar.radius = player.riding ? .5 : .3;
      nearest.push(avatar);
    }
    for (const actor of candidates) {
      if (!actor.g.visible) continue;
      if (actor.world) pos.copy(actor.g.position);
      else actor.g.getWorldPosition(pos);
      const d = pos.distanceToSquared(camera.position);
      if (d > 225) continue;
      let i = nearest.length;
      while (i && nearest[i-1].distance > d) i--;
      if (i === 4) continue;
      actor.distance = d; actor.x = pos.x; actor.z = pos.z; actor.y = pos.y;
      nearest.splice(i,0,actor);
      if (nearest.length > 4) nearest.pop();
    }
    contacts.advance(dt,nearest);
  };
}

export function createPlanting(ctx) {
  const { scene, camera, ground, bag, record } = ctx;
  const mobile = matchMedia('(pointer:coarse), (max-width: 760px)').matches;
  const wind = createGrassWind(.34,.12), contacts = createPlantContacts({capacity:4});
  const move = contactsFor(ctx,contacts);
  const fields = [];
  function addField(field,x=0,z=0,radius=25) {
    field.group.position.x = x; field.group.position.z = z;
    scene.add(field.group);
    fields.push({field,radiusSq:radius*radius});
    return field;
  }
  const cover = groundCover(ctx);
  const common = { contacts, quality:0, distance:mobile ? 7 : 11 };
  const outfield = (x,z) => x > -10 && x < -3.55 && z > 12 && z < 24.8;
  const strip = uniform(0), cutX = uniform(0);
  let meadow, revision, season, lastHeight, lastStrip;
  const lawn = addField(createGrass({ ...common, style:'lawn', height:.14, seed:102, extent:6.5,
    densityAt:(x,z)=>outfield(x-6.5,z+18.4) ? cover.at(x-6.5,z+18.4) : 0,
  }),-6.5,18.4,25);
  const soil = texture(ground.material.map,uv()).rgb;
  const mask = texture(cover.mask,positionWorld.xz.div(cover.span).add(.5)).r;
  function plantMeadow() {
    const sheltered = settings.shelter;
    meadow?.dispose();
    meadow = createGrass({ ...common, extent:360, seed:441, style:settings.grassStyle,
      density:(mobile ? .52 : .8) * settings.density / 100,
      clumping:settings.clumping/100, patchSize:settings.patch, clumpSize:settings.clump/100,
      heightVariation:settings.variation/100, heightScaleAt:cover.at,
      densityAt:(x,z)=>outfield(x,z) ? 0 : cover.at(x,z),
      windExposureAt:(x,z)=>cover.at(x,z) * (sheltered && x < 0 ? .12 : 1),
      growthNode:(xz,stage)=>xz.x.sub(cutX).abs().greaterThan(1.1).select(stage.max(strip),stage),
    });
    scene.add(meadow.group);
    const turf = meadow.groundColorNode(positionWorld.xz);
    ground.material.dispose();
    ground.material = new T.MeshStandardNodeMaterial({roughness:1});
    ground.material.colorNode = mix(soil,turf.mul(soil.mul(.5).add(.85)),mask);
    revision = settings.scatter;
    season = lastHeight = null;
  }
  plantMeadow();

  const verge = ['whiteClover','plantain','dandelion','daisy'].map((species,i)=>
    addField(createWildPlant({ ...common, species, extent:355, seed:918+i, density:.44,
      distance:mobile ? 5 : 8, standAt:mobile ? 2.4 : 3.2, densityAt(x,z) {
        const a = cover.at(x,z);
        return a && !outfield(x,z) ? (a < .65 ? 1 : .045) : 0;
      },
    }),0,0,520));
  for (const [x,z,species] of [[-11,21,'hay'],[28,37,'dryStems'],[5,32,'hay']]) {
    const stand = species === 'hay' ? createTallGrass : createWildPlant;
    verge.push(addField(stand({ ...common, species, extent:3, densityAt:(u,v)=>
      outfield(x+u,z+v) ? 0 : cover.at(x+u,z+v) }),x,z,21));
  }
  const habitat = { ...ctx, wind, contacts, mobile, addField, groundAt:()=>0 };
  const kitchen = gardens(habitat), farms = paddy(habitat);
  const layers = [kitchen,farms,wetlands(habitat),woodlands(habitat),masonry(habitat)];
  const conditions = {};
  let growth = 1, lastMaturity;
  return {
    consume: kitchen.consume,
    action(p) {
      if (outfield(p.x,p.z) && p.x < -8 && growth >= 1)
        return {label:'Mow the outfield',run() {
          bag.mown = Date.now();
          return record('Outfield cut. The grass will grow back.');
        }};
      return kitchen.action?.(p) ?? farms.action?.(p);
    },
    update(t,dt,sim,player) {
      if (revision !== settings.scatter) plantMeadow();
      const bearing = settings.bearing * Math.PI / 180;
      wind.gusts = settings.gusts / 100;
      wind.advance(dt,sim.wind*Math.cos(bearing),sim.wind*Math.sin(bearing));
      move(dt,player);
      conditions.wetness = sim.wet;
      conditions.drought = sim.drought;
      meadow.setConditions(conditions);
      meadow.group.visible = camera.position.y < 35;
      if (settings.strip && !lastStrip) cutX.value = camera.position.x;
      lastStrip = settings.strip;
      strip.value = Number(settings.strip);
      meadow.setGrowth(settings.stage / 100,settings.cut / 100);
      if (lastHeight !== settings.height || season !== sim.climate) {
        lastHeight = settings.height;
        const height = settings.grassStyle === 'lawn' ? .09 : {spring:.42,summer:.34,monsoon:.53,autumn:.46,winter:.27}[sim.climate];
        meadow.setHeight(height * settings.height / 100);
      }
      for (const {field,radiusSq} of fields) {
        field.group.visible = field.group.position.distanceToSquared(camera.position) < radiusSq && camera.position.y < 50;
        if (field.group.visible) field.setConditions?.(conditions);
      }
      if (season !== sim.climate || lastMaturity !== settings.maturity) {
        season = sim.climate;
        lastMaturity = settings.maturity;
        const colour = {season:sim.season,maturity: lastMaturity < 0 ? {spring:.34,summer:.63,monsoon:.45,autumn:.92,winter:.98}[season] : lastMaturity / 100};
        meadow.setConditions(colour);
        for (const field of verge) field.setConditions(colour);
      }
      if (bag.mown) {
        growth = T.MathUtils.clamp((Date.now()-bag.mown)/90000,0,1);
        lawn.setGrowth(growth,.024);
        if (growth === 1) delete bag.mown;
      }
      for (const layer of layers) layer?.update?.(t,dt,sim,player);
      // Wetlands can hide fields after the distance check.
      syncVisibility(scene, meadow.group);
      if (meadow.group.visible) meadow.update(camera,t,wind,null,settings.inspect,detail.grass);
      for (const {field} of fields) {
        syncVisibility(scene, field.group);
        if (field.group.visible) field.update(camera,t,wind,null,settings.inspect);
      }
    },
  };
}
