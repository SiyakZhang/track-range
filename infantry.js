import * as T from 'three';

// Squads share their simulation with the host. Their bodies never obstruct a barrel.
export function createInfantry(scene,box,ground,clear,walkable,flash){
 const troops=[];
 for(const friendly of [true,false])for(let i=0;i<6;i++){
  const side=i%2?1:-1,x=side*(5+(i>>1)*5),z=friendly?18+i:-20-i;
  const root=new T.Group();scene.add(root);
  const coat=friendly?0x506d54:0x935c53;
  box(0,.99,0,.42,.62,.30,coat,root);
  box(0,1.47,0,.27,.28,.24,0xb58b6d,root);
  box(0,1.63,0,.34,.15,.31,coat,root);
  box(.21,1.08,-.22,.15,.15,.65,0x424849,root);
  const legs=[-.12,.12].map(dx=>box(dx,.36,0,.15,.69,.18,0x484d43,root));
  root.position.set(x,ground(z),z);
  troops.push({friendly,root,legs,home:x,hp:2,delay:i*.28,fallen:0});
 }
 const dir=new T.Vector3(),local=new T.Vector3();
 function down(u){u.hp=0;u.fallen=0;u.root.rotation.z=1.45;u.root.position.y=ground(u.root.position.z)+.18}
 function update(t,dt,vehicles){
  for(const [i,u] of troops.entries()){
   const p=u.root.position;
   if(!u.hp){u.fallen+=dt;u.root.visible=u.fallen<3;continue}
   for(const model of vehicles){
    if(p.distanceToSquared(model.root.position)>9)continue;
    model.root.worldToLocal(local.copy(p));
    if(Math.abs(local.x)<1.55&&Math.abs(local.z)<2.15){down(u);break}
   }
   if(!u.hp)continue;
   const z=p.z+(u.friendly?-1:1)*dt*1.35;
   const x=u.home+Math.sin(t*.50+i)*1.4;
   const walking=(u.friendly?z> -4:z<4)&&walkable(x,z);
   if(walking){p.set(x,ground(z),z);u.legs.forEach((leg,k)=>leg.rotation.x=Math.sin(t*8+i+k*Math.PI)*.45)}
   u.delay-=dt;if(u.delay>0)continue;u.delay=1.7+(i%3)*.35;
   const origin=p.clone();origin.y+=1.15;
   const target=troops.filter(a=>a.hp&&a.friendly!==u.friendly).sort((a,b)=>a.root.position.distanceToSquared(p)-b.root.position.distanceToSquared(p)).find(a=>clear(origin,a.root.position.clone().add(new T.Vector3(0,1,0))));
   if(!target)continue;
   const to=target.root.position.clone();to.y+=1;
   dir.subVectors(to,origin);u.root.rotation.y=Math.atan2(-dir.x,-dir.z);
   if(Math.sin(i*11+t*5)>.25){if(--target.hp===0)down(target)}else to.x+=1.2;
   flash(origin,to);
  }
 }
 function strike(start,direction,max){
  let victim=null,best=max;const ray=new T.Ray(start,direction);
  for(const u of troops){
   if(!u.hp)continue;const p=u.root.position;
   const hit=ray.intersectBox(new T.Box3(new T.Vector3(p.x-.27,p.y,p.z-.27),new T.Vector3(p.x+.27,p.y+1.73,p.z+.27)),local);
   if(hit&&hit.distanceTo(start)<best){victim=u;best=hit.distanceTo(start)}
  }
  if(victim)down(victim);return victim?best:null;
 }
 function snapshot(){return troops.map(u=>[u.root.position.x,u.root.position.z,u.root.rotation.y,u.hp,u.root.visible])}
 function receive(rows,t){rows.forEach(([x,z,yaw,hp,visible],i)=>{
  const u=troops[i];u.hp=hp;u.root.visible=visible;u.root.rotation.set(0,yaw,hp?0:1.45);u.root.position.set(x,ground(z)+(hp?0:.18),z);
  u.legs.forEach((leg,k)=>leg.rotation.x=hp?Math.sin(t*8+i+k*Math.PI)*.35:0);
 })}
 return {update,strike,snapshot,receive,troops};
}
