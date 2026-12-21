import * as T from 'three';
import { radha } from './geography.js';

export function addRadhakrishna(sc, obstacles, bx, cy, mesh, M) {
  const [cx, cz] = radha;
  const shrine = new T.Group();
  shrine.name = 'Rapeya Radhakrishna Mandir';
  shrine.position.set(cx, 0, cz);
  sc.add(shrine);
  const lime = M(0xf7f2da), ivory = M(0xfffcef), stone = M(0xbcb69b),
    shadow = M(0x4c4b40), blue = M(0x33618b), iron = M(0x505458), ochre = M(0xb35827);
  const box = (w,h,d,m,x,y,z) => bx(w,h,d,m,x,y,z,shrine);
  const ring = (a,b,h,y,m) => cy(a,b,h,m,0,y,0,shrine,28);
  obstacles.push([cx,cz,4.55,4.55], [cx-3.9,cz,3.8,3.8]);
  box(4.55,.36,4.55,stone,0,.18,0);
  box(3.95,2.64,3.95,lime,0,1.65,0);
  for (let i=0;i<7;i++) {
    const w = 4.12 + .22*Math.cos(i*1.8);
    box(w,.13,w,i%2 ? lime : ivory,0,.48+i*.41,0);
  }
  // Stepped projections on each face follow the curving rekha deul silhouette.
  const profile = [[-1,1],[-.77,1],[-.77,.94],[-.64,.94],[-.64,1.02],[-.48,1.02],[-.48,.96],[-.36,.96],[-.36,1.09],
    [.36,1.09],[.36,.96],[.48,.96],[.48,1.02],[.64,1.02],[.64,.94],[.77,.94],[.77,1],[1,1]];
  const vertices = [], indices = [];
  const radius = t => 1.96 - .12*t - .92*t**3;
  for (let side=0;side<4;side++) {
    const angle = side*Math.PI/2, c = Math.cos(angle), s = Math.sin(angle);
    for (let i=0;i<=32;i++) {
      for (const [f,lip] of [[0,0],[.18,.057],[.77,.057],[1,0]]) {
        const t = (i+f)/33;
        for (const [u,v] of profile) {
          const r = radius(t) + (Math.abs(u) > .36 ? lip : lip*.24);
          const k = vertices.length/3, j = k-profile.length;
          if ((i || f) && u !== -1) indices.push(j-1,j,k, j-1,k,k-1);
          vertices.push((u*c+v*s)*r,2.95+5.84*t,(v*c-u*s)*r);
        }
      }
    }
    const face = new T.Group();
    face.rotation.y = angle;
    shrine.add(face);
    for (const y of [1.55,4.05,6.23]) {
      const z = y < 2 ? 2.2 : radius((y-2.95)/5.84)*1.09+.04;
      bx(.87,1.36,.15,ivory,0,y,z,face);
      bx(.53,.95,.16,y<2 ? shadow : stone,0,y,z+.04,face);
      for (let j=0;j<4;j++) bx(1.06-j*.19,.125,.36,lime,0,y+.67+j*.13,z,face);
      for (const x of [-.37,.37]) cy(.08,.09,1.1,ivory,x,y,z+.1,face,8);
      cy(.18,.24,.62,stone,0,y-.14,z+.15,face,8);
      mesh(new T.SphereGeometry(.14,8,6),stone,0,y+.25,z+.15,face);
    }
  }
  const tower = new T.BufferGeometry();
  tower.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  tower.setIndex(indices);
  tower.computeVertexNormals();
  mesh(tower,lime,0,0,0,shrine);
  ring(1.08,1.38,.3,8.89,ivory);
  ring(1.08,1.08,.46,9.2,lime);
  const rib = new T.SphereGeometry(1,8,6);
  for (let i=0;i<28;i++) {
    const a=i*Math.PI/14;
    mesh(rib,ivory,1.04*Math.cos(a),9.25,1.04*Math.sin(a),shrine).scale.set(.185,.34,.185);
  }
  ring(.68,1.16,.34,9.66,lime);
  for (let i=0;i<5;i++) ring(.55-i*.1,.67-i*.1,.165,9.91+i*.17,i%2 ? iron : stone);
  ring(.018,.032,1.65,11.21,iron);
  const flag = new T.BufferGeometry();
  flag.setAttribute('position',new T.Float32BufferAttribute([0,12,0, .78,11.77,.08, 0,11.6,0],3));
  flag.computeVertexNormals();
  ochre.side = T.DoubleSide;
  mesh(flag,ochre,0,0,0,shrine);
  // The low blue-roofed porch is on the right as seen from home.
  box(3.8,.3,3.8,stone,-3.9,.15,0);
  box(3.8,2.72,.2,lime,-3.9,1.6,1.78);
  box(4.2,.22,4.14,blue,-3.9,3.12,0);
  for (const x of [-5.65,-3.93,-2.21]) {
    cy(.15,.19,2.68,ivory,x,1.66,-1.65,shrine,12);
    for (const y of [.45,2.89]) box(.45,.29,.45,lime,x,y,-1.65);
  }
  for (const x of [-4.79,-3.07]) {
    const arch = new T.TorusGeometry(.84,.115,6,16,Math.PI);
    mesh(arch,ivory,x,2.12,-1.65,shrine);
  }
}
