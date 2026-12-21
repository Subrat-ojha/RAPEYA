import * as T from 'three/webgpu';
import { attribute, cameraPosition, mix, normalWorld, positionGeometry, positionLocal, positionWorld, sin, smoothstep, uniform, vec3 } from 'three/tsl';
import { random } from 'weedsjs';
import { bedAt, waterLevel } from './swim.js';
import { detail } from './quality.js';

const { sin: S, cos: C, PI } = Math, tau = 2 * PI;
const channel = z => 19 + .46 * (z - 14) - 1.35 * S((z - 14) * .48);

// Original forms inspired by the WeedsJS lagoon and coral garden. Each specimen
// is one indexed mesh; bend is the local reach of the current, zero on hard coral.
function specimen(kind, rand) {
  const xyz = [], rgb = [], bend = [], indices = [], color = new T.Color();
  function point(x,y,z,tint,flex = 0) {
    xyz.push(x,y,z);
    color.setHex(tint).toArray(rgb, rgb.length);
    return bend.push(flex) - 1;
  }
  function join(a,b,n,closed = true) {
    for (let i = 0; i < (closed ? n : n-1); i++) {
      const j = (i+1) % n;
      indices.push(a+i,b+i,a+j, a+j,b+i,b+j);
    }
  }
  function tube(angle, n, rows) {
    let prev;
    for (const [r,y,w,tint,flex] of rows) {
      const start = bend.length;
      for (let j=0; j<n; j++) {
        const a = tau*j/n;
        point(r*C(angle)+w*C(a), y, r*S(angle)+w*S(a), tint, flex);
      }
      if (prev !== undefined) join(prev,start,n);
      prev = start;
    }
  }
  if (kind === 'grass' || kind === 'fan') {
    const fan = kind === 'fan';
    for (let i=0; i<8; i++) {
      const a = fan ? (i/7-.5)*1.9 : i*2.4, h = .56+rand()*.5;
      const start = bend.length;
      for (let j=0; j<=4; j++) {
        const u = j/4, r = u*(.06+u*.36), y = h*u;
        const w = fan ? .008+.09*u : .012+.029*S(u*2.9);
        const tint = (fan ? [0x632136,0xbb4523,0xee742a,0xffb436,0xffeb95] : [0x083e41,0x0a7459,0x21ab71,0x68d768,0xc5fb84])[j];
        for (const side of [-w,w]) {
          if (fan) point(y*S(a)+side*C(a),y*C(a)-side*S(a),.06*S(a*9+u*3),tint,.1*u*u);
          else point(r*C(a)+side*S(a+u),y,r*S(a)-side*C(a+u),tint,.18*u*u);
        }
        if (j) join(start+2*j-2,start+2*j,2,false);
      }
    }
  } else if (kind === 'rose') {
    for (let k=0; k<4; k++) {
      for (let j=0; j<4; j++) {
        const start = bend.length, r = (.55-.098*k)*[.05,.65,.94,1][j];
        for (let i=0; i<18; i++) {
          const a = tau*i/18, scallop = S(5*a+k);
          const w = r*(1+.12*scallop);
          point(w*C(a),k*.088+[0,.09,.17,.2][j]+r*(.11*scallop+.13*C(a+k)),w*S(a),[0x491339,0xa91d53,0xf35b75,0xffc19d][j]);
        }
        if (j) join(start-18,start,18);
      }
    }
  } else if (kind === 'sponge' || kind === 'anemone') {
    const soft = kind === 'anemone';
    for (let i=0; i<(soft ? 15 : 5); i++) {
      const r = .08+.23*rand(), h = .3+.32*rand();
      tube(i*2.4, soft ? 4 : 8, soft ? [
        [r*.4,0,.062,0x852559],[r*.72,h*.7,.022,0xf34b68,.028],
        [r,h,.054,0xffae86,.085],[r,h+.046,.012,0xfff1a8,.093],
      ] : [
        [r*.55,0,.11,0x663341],[r,h*.84,.16,0xe46b35],[r,h,.135,0xffb343],
        [r,h,.087,0xffdf75],[r,h*.57,.05,0x501c3a],[r,h*.55,0,0x351629],
      ]);
    }
  } else if (kind === 'star') {
    const center = point(0,.085,0,0xffc46c);
    for (let j=0; j<2; j++) for (let i=0; i<10; i++) {
      const a = tau*i/10, r = (i%2 ? .09 : .26)*(j ? 1 : .68);
      point(r*C(a),j ? 0 : .048,r*S(a),j ? 0xc83a14 : 0xff9224);
      if (!j) indices.push(center,1+(i+1)%10,1+i);
    }
    join(1,11,10);
  } else if (kind === 'fish') {
    // Longitudinal rings form a striped flank, narrowing into a forked tail.
    for (const [x,h,tint] of [[-.19,.017,0xf69c39],[-.11,.064,0xff9b28],[-.08,.08,0xffffdd],[-.052,.09,0x25384a],[.028,.094,0xffb037],[.06,.086,0xffffdd],[.08,.078,0x28374a],[.15,.06,0xffb338],[.2,.01,0xffda74]]) {
      const start = bend.length;
      for (let i=0; i<8; i++) point(x,h*C(i*PI/4),h*.51*S(i*PI/4),tint);
      if (start) join(start-8,start,8);
    }
    for (const side of [-1,1]) {
      indices.push(point(-.15,0,0,0xe96919),point(-.28,.092*side,0,0xffc12b),point(-.248,0,0,0xffdc89));
      indices.push(point(-.08,.06*side,0,0x96461f),point(-.117,.132*side,0,0xff8e22),point(.05,.072*side,0,0xffda61));
      const eye = point(.138,.018,.037*side,0x091525);
      for (let i=0; i<7; i++) {
        point(.138+.015*C(i*tau/7),.018+.015*S(i*tau/7),.036*side,0x081521);
        indices.push(eye,eye+1+i,eye+1+(i+1)%7);
      }
    }
  } else {
    const rigid = kind === 'coral', flex = rigid ? 0 : .13;
    const [base,mid,tip] = rigid ? [0x40295f,0x9252dd,0xffdbff] : kind === 'red' ? [0x611c42,0xed3952,0xffb363] : [0x142c66,0x3274e3,0x65faff];
    for (let i=0; i<5; i++) {
      const a = i*2.4, r = .18+rand()*.22, h = .43+rand()*.46, w = rigid ? .08 : .047;
      const root = [r*.55,h*.44,w*.73,mid,flex*.2];
      tube(a,4,[[0,0,w,base],root,[r,h*.85,w*.58,mid,flex*.72],[r,h,w*.17,tip,flex]]);
      tube(a,4,[root,[r+.11,h*.62,w*.48,mid,flex*.45],[r+.14,h*.83,w*.14,tip,flex*.7]]);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setAttribute('bend',new T.Float32BufferAttribute(bend,1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createReef(sc) {
  const rand = random(623), pose = new T.Object3D(), color = new T.Color();
  function add(mesh) {
    mesh.layers.set(2);
    sc.add(mesh);
    return mesh;
  }
  const time = uniform(0), light = uniform(1), flow = uniform(1);
  const p = positionWorld.xz, u = p.x.mul(4.2).add(time.mul(.43)), v = p.y.mul(5.7).sub(time.mul(.34));
  const wave = sin(u.add(sin(v.mul(.71)))).add(sin(v.add(sin(u.mul(1.21)))));
  const caustic = smoothstep(0,.18,wave.abs()).oneMinus();
  const sun = normalWorld.dot(vec3(.4,.83,.38)).clamp().mul(.51).add(.48);
  const illumination = sun.mul(light).mul(caustic.mul(.57).add(1));
  const garden = new T.MeshBasicNodeMaterial({ vertexColors:true, side:T.DoubleSide });
  garden.colorNode = vec3(illumination);
  const bend = attribute('bend','float');
  const phase = positionLocal.x.mul(.94).add(positionLocal.z.mul(.73)).sub(time.mul(1.52)).sub(bend.mul(7));
  garden.positionNode = positionLocal.add(vec3(sin(phase).add(.45),0,sin(phase.mul(1.37)).mul(.45)).mul(bend).mul(flow));

  const sky = new T.MeshBasicNodeMaterial({ side:T.BackSide });
  const view = positionWorld.sub(cameraPosition).normalize();
  const window = smoothstep(.6,.74,view.y.add(wave.mul(.067)));
  const ripple = sin(v.mul(3.2).add(wave.mul(3)).add(sin(u.mul(1.7))));
  sky.colorNode = mix(vec3(.019,.23,.26),vec3(.56,.93,1),window)
    .mul(ripple.mul(.105).add(wave.mul(.17)).add(1)).add(caustic.mul(.19)).mul(light);
  const surface = add(new T.Mesh(new T.PlaneGeometry(42,32).rotateX(-PI/2),sky));
  surface.position.set(22,waterLevel(),24);

  // Bake contact shade into the same quarter-metre grid the swimmer follows.
  const bed = new T.PlaneGeometry(36,26,144,104).rotateX(-PI/2).translate(22,0,25);
  const pos = bed.attributes.position, colors = new Float32Array(pos.count*3);
  const sand = new T.Color(0xfee7aa), silt = new T.Color(0x70917a);
  for (let i=0; i<pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i,bedAt(x,z));
    color.copy(sand).lerp(silt,T.MathUtils.smoothstep(Math.abs(x-channel(z)),.55,2.7))
      .multiplyScalar(.83+rand()*.17+.06*S(z*7+x)).toArray(colors,3*i);
  }
  bed.setAttribute('color',new T.BufferAttribute(colors,3));
  bed.computeVertexNormals();
  const bottom = new T.MeshBasicNodeMaterial({ vertexColors:true });
  bottom.colorNode = vec3(illumination.mul(sin(v.mul(3).add(sin(u))).mul(.045).add(1)));
  add(new T.Mesh(bed,bottom));

  const sites = new Map();
  for (let i=0; i<2500+2600*detail.grass; i++) {
    const x = 6+rand()*32, z = 12+rand()*24, y = bedAt(x,z);
    if (y > -.48) continue;
    const d = Math.abs(x-channel(z)), patch = S(x*1.84+S(z*2))+C(z*1.53-x*.63);
    let kind;
    if (d < .76+rand()*.55) {
      if (rand()>.068) continue;
      kind = 'star';
    } else if (rand()<.43 || patch<-.83) kind = 'grass';
    else if (patch<.1) kind = x<channel(z) ? 'red' : 'blue';
    else if (patch<.55) kind = 'fan';
    else if (patch<1) kind = 'coral';
    else kind = rand()<.58 ? 'rose' : rand()<.5 ? 'sponge' : 'anemone';
    const size = Math.min(-y*.78,.48+rand()*.88);
    if (!sites.has(kind)) sites.set(kind,[]);
    sites.get(kind).push({ x,y,z,size });
    const col = Math.round((x-4)*4), row = Math.round((z-12)*4);
    for (let j=Math.max(0,row-2); j<=row+2; j++) for (let k=col-2; k<=col+2; k++) {
      const shade = 1-.44*Math.max(0,1-((4*x-16-k)**2+(4*z-48-j)**2)/(size*3));
      const id = (j*145+k)*3;
      colors[id] *= shade; colors[id+1] *= shade; colors[id+2] *= shade;
    }
  }
  for (const [kind, roots] of sites) {
    const stand = add(new T.InstancedMesh(specimen(kind,rand),garden,roots.length));
    roots.forEach(({x,y,z,size},i) => {
      pose.position.set(x,y-(kind==='star' ? 0 : .035),z);
      pose.scale.setScalar(size);
      pose.rotation.set(0,rand()*tau,0);
      if (kind==='star') {
        pose.rotation.order = 'ZXY';
        pose.rotation.z = Math.atan((bedAt(x+.1,z)-bedAt(x-.1,z))*5);
        pose.rotation.x = Math.atan((bedAt(x,z-.1)-bedAt(x,z+.1))*5);
      }
      pose.updateMatrix();
      stand.setMatrixAt(i,pose.matrix);
      stand.setColorAt(i,color.setScalar(.72+rand()*.55));
    });
  }

  const schools = [[18,19,3.6,2.1],[25,21,4.4,3.3],[27,28,3,2.2],[13,19,2.4,1.6]];
  const fishMat = new T.MeshBasicNodeMaterial({ vertexColors:true, side:T.DoubleSide });
  fishMat.colorNode = vec3(illumination);
  const tail = smoothstep(.035,.28,positionGeometry.x.negate()).mul(sin(time.mul(12).add(positionLocal.x.mul(2)))).mul(.074);
  const lateral = attribute('lateral','vec2').mul(tail);
  fishMat.positionNode = positionLocal.add(vec3(lateral.x,0,lateral.y));
  const fish = add(new T.InstancedMesh(specimen('fish',rand),fishMat,schools.length*9));
  const axes = new T.InstancedBufferAttribute(new Float32Array(fish.count*2),2).setUsage(T.DynamicDrawUsage);
  fish.geometry.setAttribute('lateral',axes);
  const bubbleMat = new T.MeshBasicNodeMaterial({ transparent:true,depthWrite:false });
  bubbleMat.colorNode = vec3(.63,.96,1).mul(light);
  bubbleMat.opacityNode = normalWorld.dot(view).abs().oneMinus().pow(2).mul(.79).add(.05);
  const bubbles = add(new T.InstancedMesh(new T.SphereGeometry(1,8,6),bubbleMat,72));
  const vents = [[17,18],[22,20],[24,26],[29,24],[14,21],[27,30]].map(([x,z]) => [x,z,bedAt(x,z)]);
  for (const movers of [fish,bubbles]) {
    movers.frustumCulled = false;
    movers.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  return function update(t,dt,sim,current = 1) {
    time.value = t;
    light.value = .14+.96*sim.daylight*(1-.32*sim.rain);
    flow.value = current;
    surface.position.y = waterLevel(sim.wet);
    for (let i=0; i<fish.count; i++) {
      const group = Math.floor(i/9), [cx,cz,w,h] = schools[group];
      const a = t*(.26+group*.032)+group*2+(i%9)*.16+.08*S(i+t*1.5);
      const x = cx+w*C(a)+.48*S(i*12), z = cz+h*S(a)+.52*C(i*8);
      const angle = Math.atan2(h*C(a),-w*S(a));
      const floor = bedAt(x,z);
      pose.position.set(x,Math.max(floor + Math.min(.78,-floor*.55),-1.32-.42*group+.44*S(i*9+t)),z);
      pose.rotation.set(0,-angle,.065*C(t+i));
      pose.scale.setScalar(.69+.34*C(i*13));
      pose.updateMatrix();
      fish.setMatrixAt(i,pose.matrix);
      axes.setXY(i,-S(angle),C(angle));
    }
    axes.needsUpdate = fish.instanceMatrix.needsUpdate = true;
    for (let i=0; i<bubbles.count; i++) {
      const [x,z,y] = vents[i%vents.length], f = (i*.618+t*(.12+.024*C(i)))%1;
      pose.position.set(x+.13*S(i+4*t)+current*f*.46,y+(surface.position.y-y)*f,z+.17*C(2*t+i));
      pose.scale.setScalar((.014+.012*C(i))*(1+f));
      pose.updateMatrix();
      bubbles.setMatrixAt(i,pose.matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;
  };
}
