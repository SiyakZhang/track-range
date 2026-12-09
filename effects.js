import * as T from 'three';

function plumeTexture(){
 const c=document.createElement('canvas');c.width=c.height=96;
 const ctx=c.getContext('2d'),gradient=ctx.createRadialGradient(48,48,1,48,48,44);
 gradient.addColorStop(0,'rgba(255,255,255,.92)');gradient.addColorStop(.52,'rgba(255,255,255,.55)');gradient.addColorStop(1,'rgba(255,255,255,0)');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,96,96);
 const pixels=ctx.getImageData(0,0,96,96);
 for(let y=0;y<96;y++)for(let x=0;x<96;x++){
  const turbulence=Math.sin(x*.21+1.8*Math.cos(y*.16))+Math.cos(y*.32+.8*Math.sin(x*.17));
  pixels.data[(y*96+x)*4+3]*=.69+.15*turbulence;
 }
 ctx.putImageData(pixels,0,0);return new T.CanvasTexture(c);
}
export function createEffects(scene,ground){
 const map=plumeTexture(),particles=[],wrecks=[];
 const fragment=new T.IcosahedronGeometry(.12,0);
 const metal=new T.MeshStandardMaterial({color:0x453e37,roughness:.77,metalness:.45});
 const soot=new T.MeshStandardMaterial({color:0x282827,roughness:.94});
 function puff(position,velocity,size,life,color,fire=false){
  const mat=new T.SpriteMaterial({map,color,depthWrite:false,blending:fire?T.AdditiveBlending:T.NormalBlending});
  const obj=new T.Sprite(mat);obj.position.copy(position);scene.add(obj);obj.scale.setScalar(size);
  particles.push({obj,velocity,size,life,max:life,fire});
 }
 function impact(p,large=false){
  const strength=large?2.8:1;
  for(let i=0;i<(large?23:9);i++){
   const vel=new T.Vector3(Math.random()-.5,Math.random()*.8+.12,Math.random()-.5).multiplyScalar(3.3*strength);
   puff(p,vel,.55*strength,1.1+Math.random(),i%3?0x625950:0xa18a72);
   if(i%2===0)puff(p,vel.clone().multiplyScalar(.6),.8*strength,.18+Math.random()*.17,0xffa851,true);
  }
  for(let i=0;i<(large?16:5);i++){
   const obj=new T.Mesh(fragment,metal);obj.position.copy(p);obj.scale.setScalar(strength*Math.random()+.3);scene.add(obj);
   particles.push({obj,chip:true,velocity:new T.Vector3(Math.random()-.5,Math.random(),Math.random()-.5).multiplyScalar(8*strength),life:.95});
  }
 }
 function wreck(model){
  model.root.traverse(n=>{if(n.isMesh&&!n.userData.outline)n.material=soot});
  model.gun.rotation.x=-.16;
  const p=model.root.position.clone();p.y+=.7;
  impact(p,true);wrecks.push({p,time:0});
 }
 function blast(p,dir){
  puff(p,dir.clone().multiplyScalar(5),1.35,.09,0xffe8ac,true);
  for(let i=0;i<5;i++){
   const vel=dir.clone().multiplyScalar(1.6+Math.random()*2.2);
   vel.y+=.65+Math.random();
   puff(p,vel,.48,.44+Math.random()*.24,0x978d80);
  }
  // Two fans of ground dust spread out and break up along the grade.
  for(let i=0;i<32;i++){
   const a=(i/32+Math.random()*.018)*Math.PI*2;
   const ray=new T.Vector3(Math.cos(a),0,Math.sin(a));
   const start=p.clone().addScaledVector(ray,.3);
   start.y=ground(start.z)+.12;
   const lateral=1-Math.abs(ray.dot(dir));
   const speed=(3.8+4*lateral)*( .85+Math.random()*.3);
   puff(start,ray.multiplyScalar(speed),.58+Math.random()*.45,.5+Math.random()*.45,0xbe9f7a);
   particles.at(-1).dust=true;
  }
 }
 function update(dt){
  for(const w of wrecks){
   w.time-=dt;if(w.time>0)continue;w.time=.22;
   puff(w.p,new T.Vector3(.32,1.8,.12),1.2,2.6,0x36383c);
   puff(w.p,new T.Vector3(.1,1,.13),.8,.44,0xff9234,true);
  }
  for(let i=particles.length-1;i>=0;i--){
   const p=particles[i];p.life-=dt;
   if(p.life<=0){scene.remove(p.obj);if(!p.chip)p.obj.material.dispose();particles.splice(i,1);continue}
   if(p.chip){p.velocity.y-=14*dt;p.obj.rotation.x+=dt*4}
   else{
    const age=1-p.life/p.max;p.obj.scale.setScalar(p.size*(1+age*2.9));
    if(p.dust){p.obj.scale.x*=1.4;p.obj.scale.y*=.57}
    p.obj.material.opacity=(1-age)*(p.fire?1:.72);p.velocity.multiplyScalar(Math.exp(-dt*1.1));
    p.velocity.y+=dt*.8;
   }
   p.obj.position.addScaledVector(p.velocity,dt);
   if(p.dust)p.obj.position.y=ground(p.obj.position.z)+.1+(1-p.life/p.max)*.37;
  }
 }
 return {impact,wreck,update,flash:blast};
}
