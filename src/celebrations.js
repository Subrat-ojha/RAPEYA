import * as T from 'three';
import { human, stride } from './human.js';
import { shiv, gramadebati, radha, basudeb } from './geography.js';

const red = 0xc42a23, cream = 0xffefd1, gold = 0xffb332, green = 0x197753, rose = 0xd42b70, wood = 0x733924;
const colors = [gold,red,cream,green,rose];
const events = {market:'Weekly haat',diwali:'Diwali',kumar:'Kumar Purnima',durga:'Durga Puja',rath:'Rath Yatra',raja:'Raja Parba',wedding:'Wedding'};
const box = new T.BoxGeometry(), pearl = new T.SphereGeometry(.5,8,6), column = new T.CylinderGeometry(.5,.5,1,12);
const spire = new T.CylinderGeometry(.09,.5,1,12), rim = new T.TorusGeometry(.45,.05,6,24);
const paint = new Map();
function part(parent,shape,color,x,y,z,w,h=w,d=w) {
  if (!paint.has(color)) paint.set(color,new T.MeshStandardMaterial({color,roughness:.8}));
  const o = new T.Mesh(shape,paint.get(color));
  o.position.set(x,y,z);
  o.scale.set(w,h,d);
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
  return o;
}
function flowers(parent,x,y,z,width) {
  for (let i=0;i<=24;i++) {
    const u=i/24;
    part(parent,pearl,i%4 ? gold : rose,x+width*(u-.5),y-.34*Math.abs(Math.sin(2*Math.PI*u)),z,.135);
  }
}
function pavilion(root,kind) {
  const moving=[];
  const put=(...args)=>part(root,...args);
  if (kind==='raja') {
    put(box,green,0,3.94,0,6.4,.18,.24);
    flowers(root,0,3.95,.18,6);
    for (const side of [-1,1]) {
      for (const tilt of [-1,1]) put(column,wood,side*2.95,1.98,tilt*.55,.16,4.12,.16).rotation.x=-tilt*.27;
      const swing=new T.Group();
      swing.position.set(side*1.42,3.88,0);
      root.add(swing);
      for (const s of [-1,1]) {
        part(swing,column,cream,s*.61,-1.54,0,.045,3.08,.045);
        for(let j=0;j<19;j++) part(swing,pearl,colors[j%5],s*.61,-.2-j*.146,0,.109);
      }
      part(swing,box,side===1?rose:green,0,-3.08,0,1.45,.13,.52);
      part(swing,box,gold,0,-3.04,.262,1.45,.045,.025);
      moving.push(t=>swing.rotation.x=.38*Math.sin(t*1.76+side));
    }
  } else if (kind==='market') {
    for (let k=-1;k<=1;k++) {
      const x=k*2.62, dye=[green,red,0x316995][k+1];
      put(box,wood,x,.43,0,2.35,.85,1.13);
      put(box,cream,x,.88,0,2.42,.08,1.2);
      for(const s of [-1,1]) put(column,wood,x+s*1.1,1.2,-.43,.08,2.4,.08);
      for(let i=-4;i<=4;i++) {
        put(box,i%2?cream:dye,x+i*.28,2.33,0,.28,.07,2).rotation.x=.15;
        put(box,i%2?cream:dye,x+i*.28,2.08,.97,.28,.23,.055);
      }
      for(let j=-1;j<=1;j++) {
        put(column,0xbb803d,x+j*.74,.96,.12,.72,.14,.72);
        for(let i=0;i<12;i++) {
          const r=.08*Math.sqrt(i);
          put(pearl,[0x73912a,0xf48a1a,0xbb3431,0xd9ca74,0x743951][j+k+2],x+j*.74+r*Math.cos(i*2.4),1.22-.6*r,.12+r*Math.sin(i*2.4),.16,.19,.16);
        }
      }
    }
  } else if (kind==='kumar') {
    put(column,red,0,.07,0,4.2,.1,4.2);
    const moon = put(pearl,cream,0,2.95,-1.55,1.38,1.38,.16);
    moon.material = new T.MeshBasicMaterial({color:0xfff4db});
    put(rim,gold,0,2.95,-1.58,1.62);
    put(column,wood,0,1.27,-1.66,.08,2.45,.08);
    for(let i=0;i<16;i++) {
      const a=i*Math.PI/8, x=Math.cos(a),z=Math.sin(a);
      put(rim,cream,x,.136,z,.58,1.42,.36).rotation.set(-Math.PI/2,0,a-Math.PI/2);
      put(column,wood,x*1.9,.2,z*1.9,.23,.15,.23);
      put(pearl,0xffcb50,x*1.9,.34,z*1.9,.08,.22,.08);
    }
    put(column,gold,0,.23,0,.96,.2,.96);
    for(let i=0;i<7;i++) put(pearl,i%2?green:cream,.32*Math.cos(i),.4,.32*Math.sin(i),.22);
    put(pearl,wood,0,.5,0,.34,.5,.34);
    for(const x of [-2.4,2.4]) {
      put(column,wood,x,1.5,0,.09,3,.09);
      put(pearl,cream,x,2.78,0,.58,.8,.58);
    }
  } else if (kind==='durga') {
    put(box,red,0,1.98,-.9,6.6,3.96,.22);
    put(box,wood,0,.25,0,7,.5,3);
    for(let i=0;i<3;i++) put(box,i%2?gold:rose,0,4+i*.37,0,7.4-i*1.6,.37,3.5-i*.62);
    for(const x of [-3,-2,2,3]) {
      put(column,cream,x,2.18,1,.27,3.64,.27);
      for(const y of [.68,3.7]) put(column,gold,x,y,1,.53,.34,.53);
      put(spire,gold,x,5.07,0,.84,1.27,.84);
    }
    flowers(root,0,3.88,1.32,6.6);
    put(rim,gold,0,2.4,-.36,3.3);
    for(const s of [-1,1]) for(let j=-2;j<=2;j++) {
      const a=j*.49;
      put(column,gold,s*.9*Math.cos(a),2.22+.84*Math.sin(a),0,.115,1.54,.115).rotation.z=s*(a-Math.PI/2);
      put(pearl,cream,s*1.63*Math.cos(a),2.22+1.58*Math.sin(a),0,.18);
    }
    put(spire,rose,0,1.51,.18,1.7,2.12,1.15);
    put(pearl,gold,0,2.78,.19,.79,.91,.62);
    put(spire,gold,0,3.42,.2,.91,.76,.85);
    put(pearl,red,0,2.94,.5,.088);
    for(const s of [-1,1]) put(pearl,0x231722,s*.16,2.8,.48,.15,.06,.04);
  } else {
    const rath=kind==='rath';
    const cart=new T.Group();root.add(cart);
    part(cart,box,rath?red:rose,0,.78,0,2.44,.42,2.64);
    for(const s of [-1,1]) for(const q of [-1,1]) {
      part(cart,column,wood,s*1.24,.5,q*.79,1,.17,1).rotation.z=Math.PI/2;
      part(cart,rim,gold,s*1.34,.5,q*.79,.87).rotation.y=Math.PI/2;
      part(cart,column,gold,s*.97,1.86,q*1.04,.13,1.83,.13);
    }
    for(let i=0;i<(rath?4:1);i++) {
      const width=3.6-i*.69;
      part(cart,spire,rath?[red,gold,green,red][i]:rose,0,3.23+i*.72,0,width,1.05,width);
    }
    part(cart,pearl,gold,0,rath?5.91:3.8,0,.4);
    flowers(cart,0,2.78,1.14,2.32);
    if(rath) for(let i=-1;i<=1;i++) {
      part(cart,pearl,[cream,gold,0x201a21][i+1],i*.65,1.67,.64,.65,.72,.54);
      for(const side of [-1,1]) {
        part(cart,pearl,cream,i*.65+side*.13,1.7,.89,.22);
        part(cart,pearl,0x141117,i*.65+side*.13,1.7,.99,.095);
      }
      part(cart,box,red,i*.65,1.51,.9,.22,.062,.04);
    }
    const party=[];
    for(let i=0;i<6;i++) {
      const seated=!rath && i<2;
      const p=human({sh:i%2?red:cream,lg:i%2?rose:gold,w:i%2,sk:0xb47852,sit:seated});
      p.g.position.set((i%2?1:-1)*(seated?.39:.79),seated?.99:0,seated?0:i<4?2.23:-2.1);
      cart.add(p.g);
      if(!seated) party.push(p);
    }
    moving.push((t,dt)=>{
      const angle=t*.22;
      cart.position.set(3.2*Math.sin(angle),0,2.25*Math.cos(angle)-2.2);
      cart.rotation.y=Math.atan2(3.2*Math.cos(angle),-2.25*Math.sin(angle));
      const speed=.22*Math.hypot(3.2*Math.cos(angle),2.25*Math.sin(angle));
      for(const p of party) {
        const swing=stride(p,speed*dt,speed);
        p.arm.rotation.x=-.8+swing;
        p.other.rotation.x=-.8-swing;
      }
    });
  }
  return moving;
}

export function createCelebrations(scene,batch,locals) {
  const sites=new Map(), lamps=new T.Group();
  const flame=new T.MeshBasicMaterial({color:0xffbb43,toneMapped:false});
  for(const [x,z] of [[shiv[0]-6.4,shiv[1]],[radha[0],radha[1]-3.1],[gramadebati[0],gramadebati[1]-4.5],[basudeb[0],basudeb[1]-4.6]]) {
    for(let i=-3;i<=3;i++) {
      const u=x+(x===shiv[0]-6.4?0:i*.26), v=z+(x===shiv[0]-6.4?i*.26:0);
      part(lamps,column,wood,u,.21,v,.18,.34,.18);
      part(lamps,pearl,gold,u,.48,v,.096,.22,.096).material=flame;
    }
  }
  batch(lamps,new Set());
  scene.add(lamps);
  let current,active;
  return (t,dt,sim)=>{
    lamps.visible=sim.hour>=5 && sim.hour<6.4 || sim.hour>=18 && sim.hour<19.25;
    if(lamps.visible) flame.color.setRGB(2.6+.5*Math.sin(t*18),1,.16);
    const kind=sim.festival;
    if(kind!==current) {
      active?.root.removeFromParent();
      current=kind;
      active=sites.get(kind);
      if(!active && !['off','diwali','harvest'].includes(kind)) {
        const root=new T.Group();root.name=kind;
        root.position.set(-13,0,16);
        root.rotation.y=Math.PI;
        const moving=pavilion(root,kind);
        batch(root,new Set());
        active={root,moving};sites.set(kind,active);
      }
      if(active) scene.add(active.root);
      for(const a of locals) {
        const participate=events[kind] && a.id%3!==2 && a.job!=='student' && !(kind==='market' && (a.job==='farmer'||a.job==='teacher'));
        a.plan=participate ? {goal:events[kind], face:kind==='diwali'?{x:0,z:3}:{x:-13,z:16},
          x:(kind==='diwali'?0:-13)+(a.id%5-2)*1.12,z:(kind==='diwali'?6:12.5)+Math.floor(a.id/5)*1.16,
          action:kind==='durga'||kind==='kumar'||kind==='rath'?'pray':kind==='market'?'watch':'dance'} : null;
      }
    }
    if(active) {
      active.root.visible = sim.hour >= 5 && sim.hour < 22;
      if(active.root.visible) for(const move of active.moving) move(t,dt);
    }
  };
}
