import * as T from 'three';

// Squads share their simulation with the host. Their bodies never obstruct a barrel.
export function createInfantry(scene,box,ground,clear,walkable,flash,route,front=()=>0,assault=false){
 const troops=[];
 const rearPads=[[-44,-72],[-32,-84],[-18,-72],[-8,-84],[0,-72],[16,-84],[25,-73],[37,-88],[46,-70],[56,-88]];
 function squads(count,depth){
  return Array.from({length:count},(_,i)=>[(i%2?16:-16)+((i>>1)%2?1:-1)*.9,depth(i)-Math.floor(i/4)*3]);
 }
 const friendlyPads=assault?squads(16,i=>i<8?12:-19):Array.from({length:6},(_,i)=>[(i%2?1:-1)*(5+(i>>1)*5),18+i]);
 const hostilePads=assault?squads(24,i=>i<12?-46:-65):rearPads;
 for(const friendly of [true,false])for(const [i,[x,z]] of (friendly?friendlyPads:hostilePads).entries()){
  const root=new T.Group();if(!assault)scene.add(root);
  const coat=friendly?0x506d54:0x935c53;
  box(0,.99,0,.42,.62,.30,coat,root);
  box(0,1.47,0,.27,.28,.24,0xb58b6d,root);
  box(0,1.63,0,.34,.15,.31,coat,root);
  box(.21,1.08,-.22,.15,.15,.65,0x424849,root);
  const legs=[-.12,.12].map(dx=>box(dx,.36,0,.15,.69,.18,0x484d43,root));
  root.position.set(x,ground(z,x),z);
  troops.push({friendly,root,legs,home:x,spawnZ:z,path:[],planAt:assault?i*.09:0,leg:0,hp:2,delay:i*.28,fallen:0});
 }
 const parts=troops[0].root.children.length;
 const batch=assault?new T.InstancedMesh(troops[0].root.children[0].geometry,
  new T.MeshStandardMaterial({roughness:.95}),troops.length*parts):null;
 const hidden=new T.Matrix4().makeScale(0,0,0);
 if(batch){
  troops.forEach((u,i)=>u.root.children.forEach((part,j)=>batch.setColorAt(i*parts+j,part.material.color)));
  batch.castShadow=batch.receiveShadow=true;batch.frustumCulled=false;scene.add(batch);
 }
 function render(){
  if(!batch)return;
  troops.forEach((u,i)=>{
   if(u.root.visible)u.root.updateMatrixWorld(true);
   u.root.children.forEach((p,j)=>batch.setMatrixAt(i*parts+j,u.root.visible?p.matrixWorld:hidden));
  });
  batch.instanceMatrix.needsUpdate=true;
 }
 render();
 const dir=new T.Vector3(),local=new T.Vector3();
 let kills=0;
 function down(u){if(!u.friendly)kills++;u.hp=0;u.fallen=0;u.root.rotation.z=1.45;u.root.position.y=ground(u.root.position.z,u.root.position.x)+.18}
 function update(t,dt,vehicles,players=[]){
  for(const [i,u] of troops.entries()){
   const p=u.root.position;
   if(!u.hp){
    u.fallen+=dt;u.root.visible=u.fallen<2;
    if(u.fallen<6+(i%3))continue;
    const pads=u.friendly?(assault?friendlyPads:[[u.home,u.spawnZ],[-22,u.spawnZ],[22,u.spawnZ]]):hostilePads;
    let spawn=null;
    for(let k=0;k<pads.length;k++){
     const [x,baseZ]=pads[(k+(u.friendly?(assault?i:0):i-friendlyPads.length))%pads.length];
     const z=baseZ+front();
     if(!walkable(x,z)||vehicles.some(m=>Math.hypot(m.root.position.x-x,m.root.position.z-z)<3))continue;
     if(!u.friendly&&players.some(m=>Math.hypot(m.root.position.x-x,m.root.position.z-z)<30))continue;
     if(troops.some(a=>a.hp&&Math.hypot(a.root.position.x-x,a.root.position.z-z)<1.2))continue;
     spawn=[x,z];break;
    }
    if(!spawn){u.fallen-=.6;continue}
    const [x,z]=spawn;
    p.set(x,ground(z,x),z);u.root.rotation.set(0,u.friendly?0:Math.PI,0);u.root.visible=true;
    u.hp=2;u.delay=.4;u.path=[];u.planAt=t;u.fallen=0;
   }
   for(const model of vehicles){
    if(p.distanceToSquared(model.root.position)>9)continue;
    model.root.worldToLocal(local.copy(p));
    if(Math.abs(local.x)<1.55&&Math.abs(local.z)<2.15){down(u);break}
   }
   if(!u.hp)continue;
   if(t>=u.planAt){
    u.planAt=t+2.8+(i%4)*.19;
    const rivals=troops.filter(a=>a.hp&&a.friendly!==u.friendly);
    rivals.sort((a,b)=>a.root.position.distanceToSquared(p)-b.root.position.distanceToSquared(p));
    const rival=rivals[0]?.root.position;
    if(assault&&rival&&rival.distanceToSquared(p)<26**2&&clear(p.clone().add(new T.Vector3(0,1.15,0)),rival.clone().add(new T.Vector3(0,1,0)))){
     u.path=[];u.legs.forEach(leg=>leg.rotation.x=0);
    }else{
     u.path=rival?route(p,rival.x,rival.z):[];
     if(!u.path.length){
      const x=[-28,0,28][(i+u.leg++)%3],z=front()+(u.friendly?8:-20);
      u.path=route(p,x,z);
     }
    }
   }
   const node=u.path[0];
   if(node){
    const dx=node.x-p.x,dz=node.z-p.z,dist=Math.hypot(dx,dz),step=Math.min(dist,dt*2.4);
    if(dist<.25)u.path.shift();
    else{
     const x=p.x+dx/dist*step,z=p.z+dz/dist*step;
     if(walkable(x,z)){p.set(x,ground(z,x),z);u.root.rotation.y=Math.atan2(-dx,-dz);u.legs.forEach((leg,k)=>leg.rotation.x=Math.sin(t*8+i+k*Math.PI)*.45)}
     else u.path=[];
    }
   }
   u.delay-=dt;if(u.delay>0)continue;u.delay=.8+(i%3)*.15;
   const origin=p.clone();origin.y+=1.15;
   const target=troops.filter(a=>a.hp&&a.friendly!==u.friendly).sort((a,b)=>a.root.position.distanceToSquared(p)-b.root.position.distanceToSquared(p)).find(a=>clear(origin,a.root.position.clone().add(new T.Vector3(0,1,0))));
   if(!target)continue;
   const to=target.root.position.clone();to.y+=1;
   dir.subVectors(to,origin);u.root.rotation.y=Math.atan2(-dir.x,-dir.z);
   if(Math.sin(i*11+t*5)>.25){if(--target.hp===0)down(target)}else to.x+=1.2;
   flash(origin,to);
  }
 }
 function rayHit(start,direction,max){
  let victim=null,best=max;const ray=new T.Ray(start,direction);
  for(const u of troops){
   if(!u.hp)continue;const p=u.root.position;
   const hit=ray.intersectBox(new T.Box3(new T.Vector3(p.x-.27,p.y,p.z-.27),new T.Vector3(p.x+.27,p.y+1.73,p.z+.27)),local);
   if(hit&&hit.distanceTo(start)<best){victim=u;best=hit.distanceTo(start)}
  }
  return victim?{unit:victim,distance:best}:null;
 }
 function strike(start,direction,max){
  const hit=rayHit(start,direction,max);if(hit)down(hit.unit);
  return hit?.distance??null;
 }
 function blast(origin){
  for(const u of troops){
   if(!u.hp)continue;
   const center=u.root.position.clone();center.y+=.85;
   if(origin.distanceToSquared(center)<=3.5**2&&clear(origin,center))down(u);
  }
 }
 function snapshot(){return troops.map(u=>[u.root.position.x,u.root.position.z,u.root.rotation.y,u.hp,u.root.visible])}
 function receive(rows,t){rows.forEach(([x,z,yaw,hp,visible],i)=>{
  const u=troops[i];u.hp=hp;u.root.visible=visible;u.root.rotation.set(0,yaw,hp?0:1.45);u.root.position.set(x,ground(z,x)+(hp?0:.18),z);
  u.legs.forEach((leg,k)=>leg.rotation.x=hp?Math.sin(t*8+i+k*Math.PI)*.35:0);
 })}
 return {render,takeKills(){const n=kills;kills=0;return n},damage(u){if(u.hp>0&&--u.hp===0)down(u)},update,rayHit,strike,blast,snapshot,receive,troops};
}
