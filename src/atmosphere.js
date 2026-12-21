import * as T from 'three';

export function createAtmosphere({sc, gr, roadMaterial, bx, M, ctex, people, cam}) {
  const concrete = ctex(256,128,g => {
    g.fillStyle='#938c7c'; g.fillRect(0,0,256,128);
    for(let i=0;i<3200;i++) {
      g.fillStyle=i%2?'#50493838':'#f0ede438';
      g.fillRect(Math.random()*256,Math.random()*128,2,1);
    }
  });
  const cement = M(0xffffff,{map:concrete}), silt=M(0x42382a), timber=M(0x49331e);
  const wire = new T.LineBasicMaterial({color:0x241e1b});
  let prev;
  for(const x of [-33,-16,-4,9.6,24,34]) {
    const z=6.84;
    bx(0.14,6.6,0.14,cement,x,3.3,z);
    bx(0.12,0.09,1.4,timber,x,6.28,z);
    for(const side of [-0.53,0,0.53]) {
      bx(0.09,0.18,0.09,timber,x,6.4,z+side);
      if(prev!=null) {
        const span = new T.QuadraticBezierCurve3(new T.Vector3(prev,6.48,z+side),new T.Vector3((prev+x)/2,5.15,z+side),new T.Vector3(x,6.48,z+side));
        sc.add(new T.Line(new T.BufferGeometry().setFromPoints(span.getPoints(12)),wire));
      }
    }
    prev=x;
  }
  const root = new T.Object3D();
  for(const [start,end] of [[-24,-14],[-8,-4],[9.4,15.1],[18.5,24],[27,32]]) {
    const centre=(start+end)/2;
    bx(end-start,0.05,0.36,silt,centre,0.02,6.98);
    for(const z of [6.76,7.2]) bx(end-start,0.14,0.09,cement,centre,0.06,z);
  }
  const birds = new T.InstancedMesh(new T.ConeGeometry(0.08,0.48,3),new T.MeshBasicMaterial({color:0x29272a}),24);
  const leaves = new T.InstancedMesh(new T.PlaneGeometry(0.13,0.07),new T.MeshLambertMaterial({color:0x939635,side:T.DoubleSide}),50);
  const shade = ctex(64,64,g=>{
    const r=g.createRadialGradient(32,32,0,32,32,32);
    r.addColorStop(0,'#100b07b0');r.addColorStop(1,'#100b0700');g.fillStyle=r;g.fillRect(0,0,64,64);
  });
  const shadows = new T.InstancedMesh(new T.PlaneGeometry(1.25,0.86).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}),people.length);
  sc.add(shadows,birds,leaves);
  const trees=[[-9,-1],[7,-6],[-19,-8],[28,2],[-24,2]];
  const puddles = new T.InstancedMesh(new T.CircleGeometry(1,20).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x586974,roughness:0.08,metalness:0.42,transparent:true,depthWrite:false}),25);
  for(let i=0;i<25;i++) {
    root.position.set(-21+i*2.1,0.047,9.5+1.2*Math.sin(i*7));
    root.rotation.set(0,i*0.2,0); root.scale.set(0.53+Math.random(),1,0.15+Math.random()*0.36);
    root.updateMatrix(); puddles.setMatrixAt(i,root.matrix);
  }
  const pools = new T.Group();
  pools.name = 'Monsoon lowlands';
  for (const [x,z,w,d] of [[13,14,6,2.28],[22,13,6.8,1.76],[28,13,4.72,1.88],[5.6,21,2.1,4.25],[21,31,5,3.55]]) {
    const pool = new T.Mesh(puddles.geometry,puddles.material);
    pool.position.set(x,.057,z);
    pool.userData.width=w;
    pool.userData.depth=d;
    pools.add(pool);
  }
  sc.add(puddles,pools);
  return (t,dt,sim)=>{
    roadMaterial.roughness=1-sim.wet*0.68;
    roadMaterial.color.setScalar(1-sim.wet*0.48);
    gr.material.color.setScalar(1-sim.wet*0.26);
    puddles.visible=sim.wet>0.02;
    puddles.material.opacity=sim.wet*0.76;
    pools.visible=sim.climate==='monsoon' && sim.wet>.31;
    if(pools.visible) {
      const amount=T.MathUtils.smoothstep(sim.wet,.31,1);
      for(const pool of pools.children) {
        pool.scale.set(pool.userData.width*amount,1,pool.userData.depth*amount);
        pool.position.y=.055+.045*amount;
      }
    }
    let count=0;
    for(const p of people) {
      const v=p.g.position;
      if(!p.g.visible || !p.g.parent || v.distanceToSquared(cam.position)>3600) continue;
      root.matrix.makeTranslation(v.x,v.y+0.053,v.z);
      shadows.setMatrixAt(count++,root.matrix);
    }
    shadows.count=count; shadows.instanceMatrix.needsUpdate=true;
    birds.visible=sim.daylight>0.25 && !sim.rain;
    root.scale.setScalar(1);
    if(birds.visible) for(let i=0;i<12;i++) for(const side of [-1,1]) {
      const phase=t*0.18+i*0.37;
      root.position.set(8+30*Math.sin(phase)+side*0.2,9+i*0.6+Math.cos(phase*3),13+19*Math.cos(phase));
      root.rotation.set(0,0,side*(1.42+0.58*Math.sin(t*10+i)));root.updateMatrix();
      birds.setMatrixAt(i*2+(side>0?1:0),root.matrix);
    }
    birds.instanceMatrix.needsUpdate=true;
    leaves.count = sim.climate === 'autumn' ? 50 : sim.climate === 'monsoon' ? 18 : 8;
    leaves.material.color.setHex(sim.climate === 'autumn' ? 0xc67a33 : 0x939635);
    for(let i=0;i<leaves.count;i++) {
      const [x,z]=trees[i%5], u=(t*0.15+i*0.379)%1;
      root.position.set(x+Math.sin(i*27)+u*sim.wind*3,4.2*(1-u),z+Math.sin(t+i));
      root.rotation.set(t+i,i,t*2);root.updateMatrix();leaves.setMatrixAt(i,root.matrix);
    }
    leaves.instanceMatrix.needsUpdate=true;
  };
}
