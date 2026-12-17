import * as T from 'three';
import { world, roofs } from './geography.js';

// Bank outlines in the satellite reference, including ponds cut by the image edges.
const banks = [
  [[697,515],[708,493],[728,487],[745,496],[759,493],[778,505],[785,536],[778,562],[750,573],[721,580],[702,567],[695,544]],
  [[639,185],[649,162],[672,143],[698,145],[718,157],[727,178],[723,207],[710,225],[687,231],[667,224],[649,209]],
  [[751,215],[764,183],[804,186],[837,182],[848,207],[845,270],[838,319],[807,322],[777,309],[756,283],[748,248]],
  [[715,111],[725,62],[745,7],[791,14],[843,6],[845,54],[838,103],[842,157],[811,162],[778,155],[746,131]],
  [[774,685],[790,655],[831,666],[866,670],[852,717],[820,745],[786,730]],
  [[601,-18],[613,-43],[661,-37],[674,-14],[661,23],[635,20],[615,8]],
  [[31,735],[46,707],[67,700],[94,715],[105,750],[87,774],[47,770]],
];

// Upper-left corner, heading, extent and parcel counts of each rice-growing strip.
const fields = [
  [865,186,.17,318,366,5,5], [870,37,.07,285,112,3,1],
  [960,585,.25,189,76,2,1], [882,663,.25,278,225,4,3],
  [-42,-103,.30,370,148,5,2], [-70,50,.30,240,106,3,2],
  [-165,216,.18,145,398,2,5], [104,790,.05,357,300,5,4], [546,802,.09,211,246,3,3],
];

export function addLandscape({ sc, ctex, createWater, nearRoad, BL }) {
  let seed = 239;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const transform = new T.Object3D(), tint = new T.Color();
  function batch(geometry, count, material) {
    const mesh = new T.InstancedMesh(geometry, new T.MeshLambertMaterial(material), count);
    sc.add(mesh);
    let index = 0;
    return (x, y, z, angle, w, h, d, color) => {
      transform.position.set(x, y, z);
      transform.rotation.y = angle;
      transform.scale.set(w, h, d);
      transform.updateMatrix();
      if (color !== undefined) mesh.setColorAt(index, tint.setHex(color));
      mesh.setMatrixAt(index++, transform.matrix);
    };
  }

  const addRim = batch(new T.BoxGeometry(), banks.reduce((n, b) => n + b.length, 0), { color: 0x493b21 });
  const waters = banks.map((bank) => {
    const points = bank.map(([u,v]) => {
      const [x,z] = world(u,v);
      return new T.Vector2(x,-z);
    });
    points.forEach((a,i) => {
      const b = points[(i + 1) % points.length];
      addRim((a.x+b.x)/2, .055, -(a.y+b.y)/2, Math.atan2(b.y-a.y, b.x-a.x), a.distanceTo(b)+.36, .11, .62);
    });
    const water = createWater(new T.ShapeGeometry(new T.Shape(points)));
    sc.add(water.pond);
    return water;
  });
  function containsWater(x,z) {
    for (const { pond } of waters) {
      const { boundingBox: { min, max }, attributes: { position: p } } = pond.geometry;
      if (x < min.x || x > max.x || -z < min.y || -z > max.y) continue;
      let inside = false;
      for (let i = 0, j = p.count-1; i < p.count; j = i++) {
        const ax = p.getX(j), az = -p.getY(j), bz = -p.getY(i);
        if (az > z !== bz > z && x < ax + (z-az) * (p.getX(i)-ax) / (bz-az)) inside = !inside;
      }
      if (inside) return true;
    }
    return false;
  }

  // Bake the earthen bund and planting rows into one reusable opaque tile.
  const rice = ctex(256, 256, (g) => {
    g.fillStyle = '#998867';
    g.fillRect(0,0,256,256);
    g.fillStyle = '#677356';
    g.fillRect(4,4,248,248);
    for (let x = 6; x < 250; x += 6) {
      g.fillStyle = '#9ca780';
      g.fillRect(x,5,4,246);
      g.fillStyle = '#ced790';
      for (let y = 6; y < 248; y += 4) g.fillRect(x+rand()*2,y,2,1+rand()*2);
    }
  });
  const addPlot = batch(new T.PlaneGeometry().rotateX(-Math.PI/2), fields.reduce((n,b) => n+b[5]*b[6],0), {
    map: rice, polygonOffset: true, polygonOffsetUnits: -1,
  });
  const crops = [0x759a48,0x517d41,0x94a948,0xc5ae5b,0x508366,0x658d41];
  const strips = fields.map(([u,v,angle,w,h,cols,rows]) => {
    const c = Math.cos(angle), s = Math.sin(angle);
    const [x,z] = world(u,v), [endX,endZ] = world(u+c,v+s);
    const dx = endX-x, dz = endZ-z, scale = Math.hypot(dx,dz), yaw = -Math.atan2(dz,dx);
    for (let j = 0; j < rows; j++) {
      let left = 0;
      for (let i = 1; i <= cols; i++) {
        const right = i === cols ? w : (i+rand()*.46-.23)*w/cols;
        const a = (left+right)/2, b = (j+.5)*h/rows;
        addPlot(x+dx*a-dz*b, .01, z+dz*a+dx*b, yaw, (right-left)*scale-.26, 1, h/rows*scale-.26,
          crops[Math.floor(rand()*crops.length)]);
        left = right;
      }
    }
    return { u,v,c,s,w,h };
  });

  // A jittered lattice keeps trunks apart; leave the original central scene alone.
  const trees = [];
  for (let row = -80; row < 930; row += 16) {
    for (let col = -95; col < 1110; col += 16) {
      const u = col + rand()*12, v = row + rand()*12;
      const grove = (u < 367 && v < 369) || (u > 650 && u < 835) || (u < 565 && v > 545);
      if (rand() > (grove ? .91 : .36)) continue;
      const [x,z] = world(u,v);
      if (x > -68 && x < 68 && z > -38 && z < 63) continue;
      if (strips.some((f) => {
        const a = (u-f.u)*f.c + (v-f.v)*f.s, b = (v-f.v)*f.c - (u-f.u)*f.s;
        return a > -2 && a < f.w+2 && b > -2 && b < f.h+2;
      })) continue;
      if (containsWater(x,z) || nearRoad(x,z,3.7)) continue;
      if (BL.some(([a,b,w,d]) => Math.abs(x-a) < w/2+3 && Math.abs(z-b) < d/2+3)) continue;
      if (roofs.some(([a,b]) => (u-a)**2 + (v-b)**2 < 21**2)) continue;
      trees.push([x,z]);
    }
  }
  const leaves = ctex(128,128,(g) => {
    const shade = g.createLinearGradient(0,0,0,128);
    shade.addColorStop(0,'#b2b998');
    shade.addColorStop(1,'#475349');
    g.fillStyle = shade;
    g.fillRect(0,0,128,128);
    for (let i = 0; i < 1300; i++) {
      g.fillStyle = i%2 ? '#d3dd9755' : '#122e2155';
      g.fillRect(rand()*128,rand()*128,2+rand()*4,2);
    }
  });
  const addTrunk = batch(new T.CylinderGeometry(.13,.32,1,5,1,true), trees.length, { color: 0x3c2b1c });
  const addCrown = batch(new T.IcosahedronGeometry(1,0), trees.length*2, { map: leaves });
  const greens = [0x235b2d,0x39732c,0x2d663b,0x49752e,0x315020];
  for (const [x,z] of trees) {
    const s = .86 + rand()*.94, a = rand()*Math.PI*2, r = (1.9+rand()*.7)*s;
    const green = greens[Math.floor(rand()*greens.length)];
    addTrunk(x,1.6*s,z,a,s,3.2*s,s);
    addCrown(x,3.8*s,z,a,r,1.94*s,r*.91,green);
    addCrown(x+Math.cos(a)*s,4.65*s,z+Math.sin(a)*s,-a,r*.73,1.63*s,r*.78,green);
  }
  return { waters, containsWater };
}
