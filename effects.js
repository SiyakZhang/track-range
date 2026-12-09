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
export function createEffects(scene,ground,sound){
 const map=plumeTexture(),particles=[],wrecks=[];
 const waves=[],fireballs=[],clouds=[];
 const ring=new T.RingGeometry(.80,1,72);
 const globe=new T.IcosahedronGeometry(1,2);
 function wave(p,radius,duration,color=0xffe3ab){
  const material=new T.MeshBasicMaterial({color,transparent:true,opacity:.58,side:T.DoubleSide,depthWrite:false});
  const obj=new T.Mesh(ring,material);
  obj.position.set(p.x,ground(p.z,p.x)+.16,p.z);
  const slope=(ground(p.z+.1,p.x)-ground(p.z-.1,p.x))/.2;
  obj.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(-(ground(p.z,p.x+.1)-ground(p.z,p.x-.1))/.2,1,-slope).normalize());
  obj.scale.setScalar(.3);scene.add(obj);waves.push({obj,age:0,radius,duration});
 }
 function fireball(p,radius,duration){
  const material=new T.ShaderMaterial({
   uniforms:{age:{value:0}},transparent:true,depthWrite:false,
   vertexShader:`varying vec3 n; void main(){n=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`uniform float age;varying vec3 n;void main(){
    vec3 q=normalize(n);float folds=sin(q.x*11.+sin(q.y*8.+age*5.))*cos(q.z*9.-age*6.);
    float heat=clamp(.82-age*.82+folds*.25,0.,1.);
    vec3 color=mix(vec3(.28,.048,.012),vec3(1.,.31,.025),smoothstep(.05,.55,heat));
    color=mix(color,vec3(1.,.94,.62),smoothstep(.48,.93,heat));
    gl_FragColor=vec4(color,1.-smoothstep(.48,1.,age));
    #include <colorspace_fragment>
   }`
  });
  const obj=new T.Mesh(globe,material);obj.position.copy(p);obj.scale.setScalar(.12);scene.add(obj);
  fireballs.push({obj,radius,duration,age:0});
 }
 function advance(list,dt,draw){
  for(let i=list.length-1;i>=0;i--){
   const fx=list[i];fx.age+=dt;
   if(fx.age>=fx.duration){scene.remove(fx.obj);if(fx.obj.isInstancedMesh)fx.obj.dispose();fx.obj.material.dispose();list.splice(i,1);continue}
   draw(fx,fx.age/fx.duration);
  }
 }
 const fragment=new T.IcosahedronGeometry(.12,0);
 const metal=new T.MeshStandardMaterial({color:0x453e37,roughness:.77,metalness:.45});
 const soot=new T.MeshStandardMaterial({color:0x282827,roughness:.94});
 function puff(position,velocity,size,life,color,fire=false){
  const mat=new T.SpriteMaterial({map,color,depthWrite:false,blending:fire?T.AdditiveBlending:T.NormalBlending});
  const obj=new T.Sprite(mat);obj.position.copy(position);scene.add(obj);obj.scale.setScalar(size);
  particles.push({obj,velocity,size,life,max:life,fire});
 }
 function impact(p,large=false){
  sound.burst(p,large?'wreck':'impact');
  const strength=large?2.8:1;
  fireball(p,large?3.6:1.45,large?1.1:.52);
  wave(p,large?8.5:3.3,large?1:.5);
  if(large){
   for(let i=0;i<4;i++){
    const offset=new T.Vector3(Math.cos(i*1.7)*1.15,.6+i*.36,Math.sin(i*1.7)*.92);
    fireball(p.clone().add(offset),1.25+i*.17,.74+i*.09);
   }
  }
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
 function wreck(model,onExpire){
  model.root.traverse(n=>{if(n.isMesh&&!n.userData.outline)n.material=soot});
  model.gun.rotation.x=-.16;
  const p=model.root.position.clone();p.y+=.7;
  impact(p);wrecks.push({model,p,time:0,remaining:3,onExpire});
 }
 function blast(p,dir){
  sound.burst(p,'shot');
  wave(p,8.2,.7);
  fireball(p.clone().addScaledVector(dir,.45),.8,.16);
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
   start.y=ground(start.z,start.x)+.12;
   const lateral=1-Math.abs(ray.dot(dir));
   const speed=(5.8+5*lateral)*( .85+Math.random()*.3);
   puff(start,ray.multiplyScalar(speed),1.05+Math.random()*.58,.85+Math.random()*.45,0x986e49);
   particles.at(-1).dust=true;
  }
 }
 const traces=[],streak=new T.CylinderGeometry(.025,.025,1,4);
 function update(dt){
  advance(traces,dt,()=>{});
  advance(clouds,dt,(fx,u)=>{
   const rise=T.MathUtils.smoothstep(u,0,.23),spread=T.MathUtils.smoothstep(u,0,.65);
   fx.obj.scale.setScalar(fx.scale*(.24+.76*rise+.13*spread));
   fx.obj.position.y=fx.base+fx.scale*u*1.7;
   fx.obj.material.opacity=1-T.MathUtils.smoothstep(u,.55,1);
   const cooling=T.MathUtils.smoothstep(u,.12,.65);
   fx.obj.material.color.setRGB(1-.55*cooling,.92-.43*cooling,.86-.31*cooling);
   fx.obj.material.emissiveIntensity=1.8*(1-T.MathUtils.smoothstep(u,.03,.35));
  });
  advance(waves,dt,(fx,u)=>{
   fx.obj.scale.setScalar(.3+fx.radius*(1-(1-u)**2));
   fx.obj.material.opacity=.62*(1-u)**1.35;
  });
  advance(fireballs,dt,(fx,u)=>{
   fx.obj.scale.setScalar(fx.radius*(.13+.87*Math.sin(Math.min(1,u*2)*Math.PI/2)));
   fx.obj.position.y+=dt*.8;fx.obj.material.uniforms.age.value=u;
  });
  for(let i=wrecks.length-1;i>=0;i--){
   const w=wrecks[i];
   w.p.copy(w.model.root.position);w.p.y+=.7;
   w.remaining-=dt;
   if(w.remaining<=1e-8){
    impact(w.p,true);
    wrecks.splice(i,1);
    w.onExpire();
    continue;
   }
   w.time-=dt;if(w.time>0)continue;w.time=.29;
   puff(w.p,new T.Vector3(.52,2.9,.18),1.85,3.4,0x36383c);
   puff(w.p,new T.Vector3(.1,1.7,.13),1.65,.66,0xff9234,true);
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
   if(p.chip){
    const floor=ground(p.obj.position.z,p.obj.position.x)+.08*p.obj.scale.y;
    if(p.obj.position.y<=floor&&p.velocity.y<0){
     p.obj.position.y=floor;p.velocity.y*=-.27;p.velocity.x*=.58;p.velocity.z*=.58;
    }
   }
   if(p.dust)p.obj.position.y=ground(p.obj.position.z,p.obj.position.x)+.1+(1-p.life/p.max)*.37;
  }
 }
 const brickChip=new T.BoxGeometry(.5,.25,.35),clay=new T.MeshStandardMaterial({color:0xb17c58,roughness:1});
 function rubble(center){
  for(let i=0;i<30;i++){
   const x=(Math.random()-.5)*7.5,z=(Math.random()-.5)*7.5;
   const at=center.clone().add(new T.Vector3(x,Math.random()*3-1,z));
   const speed=new T.Vector3(x*.75,1+Math.random()*3,z*.75);
   const obj=new T.Mesh(brickChip,clay);obj.position.copy(at);scene.add(obj);
   particles.push({obj,chip:true,velocity:speed,life:.8+Math.random()*.65});
   if(i%3===0)puff(at,speed.clone().multiplyScalar(.32),1.4,.85,0xad8d74);
  }
 }
 function parry(p,outward){
  sound.burst(p,'parry');
  wave(p,4.5,.48,0x73edff);fireball(p,1.05,.22);
  for(let n=0;n<18;n++){
   const velocity=outward.clone().multiplyScalar(3+Math.random()*5);
   velocity.x+=(Math.random()-.5)*11;velocity.y+=(Math.random()-.25)*7;velocity.z+=(Math.random()-.5)*11;
   puff(p,velocity,.13,.15+Math.random()*.16,0xffcf83,true);
   if(n%3===0)puff(p,velocity.clone().multiplyScalar(.23),.58,.6+Math.random()*.36,0x928b7f);
  }
 }

 function damageSmoke(model,fraction,dt){
  model.smokeDelay=(model.smokeDelay??0)-dt;
  if(model.smokeDelay>0)return;
  model.smokeDelay=.16+fraction*.48;
  const start=model.root.localToWorld(new T.Vector3(.55,.9,1.35));
  puff(start,new T.Vector3(.25,1.8,.12),.43+(1-fraction)*.34,1.45,fraction<.3?0x393939:0x686764);
 }
 function smallArms(start,end,rifle=false){
  if(rifle){sound.burst(start,'rifle');puff(start,new T.Vector3(0,.2,0),.36,.08,0xffd99a,true)}
  const delta=end.clone().sub(start);
  const tracer=new T.Mesh(streak,new T.MeshBasicMaterial({color:0xffce85}));
  tracer.position.copy(start).lerp(end,.5);tracer.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.clone().normalize());tracer.scale.y=delta.length();
  scene.add(tracer);traces.push({obj:tracer,age:0,duration:.065});
 }
 function baseBurst(start,end){
  smallArms(start,end);sound.burst(start,'baseGun');
  puff(start,new T.Vector3(0,.2,0),.48,.09,0xffde9a,true);
 }
 function jet(p){
  for(const x of [-1,1])puff(p.clone().add(new T.Vector3(x,0,0)),new T.Vector3(0,-11,0),1.05,.46,0x65e5ff,true);
 }
 // Build a lobed cap above a narrow stalk so the silhouette survives the flash.
 function mushroom(p,large=true){
  const scale=large?2.5:.63,duration=large?8.5:2.4;
  if(large){impact(p,true);wave(p,22,1.55);fireball(p,5.4,1.1)}
  const lobes=new T.InstancedMesh(globe,new T.MeshStandardMaterial({transparent:true,depthWrite:false,roughness:1,emissive:0xef621c,emissiveIntensity:1.8}),27);
  const pose=new T.Object3D();let n=0;
  function lobe(x,y,z,w,h,color){
   pose.position.set(x,y,z);pose.scale.set(w,h,w);pose.rotation.y=n*.73;pose.updateMatrix();
   lobes.setMatrixAt(n,pose.matrix);lobes.setColorAt(n++,new T.Color(color));
  }
  for(let i=0;i<6;i++)lobe(Math.sin(i)*.16,.6+i*1.05,0,.72+i*.07,1.1,i%2?0xae805e:0xb49478);
  for(let i=0;i<14;i++){
   const a=i*Math.PI/7;lobe(2.95*Math.cos(a),6.3+.2*Math.sin(3*a),2.95*Math.sin(a),1.7,1.13,i%3?0xb98f70:0xe4a164);
  }
  for(let i=0;i<6;i++){const a=i*Math.PI/3;lobe(1.8*Math.cos(a),7.2,1.8*Math.sin(a),1.9,1.2,0xd3ac8e)}
  lobe(0,7.5,0,2.45,1.35,0xddb79b);
  // Wisps around the lip soften the silhouette as the hot cap rolls outward.
  for(let i=0;i<(large?12:5);i++){
   const a=i*2.4,radial=new T.Vector3(Math.cos(a),0,Math.sin(a));
   const lip=p.clone().addScaledVector(radial,scale*2.9);lip.y+=scale*5.8;
   puff(lip,radial.multiplyScalar(scale*.95).add(new T.Vector3(0,scale*.8,0)),
    scale*2.2,duration*.72,i%3?0x857568:0xb69c80);
  }
  lobes.name=large?'mushroom-large':'mushroom-small';lobes.position.copy(p);lobes.scale.setScalar(scale*.24);
  scene.add(lobes);clouds.push({obj:lobes,age:0,duration,scale,base:p.y});
 }
 function lift(p){
  wave(p,5,.8,0xbb84ff);
  for(let i=0;i<8;i++){const a=i*Math.PI/4;
   puff(p.clone().add(new T.Vector3(Math.cos(a)*2,0,Math.sin(a)*2)),new T.Vector3(0,5,0),.5,1,0xa685ff,true)}
 }
 function resizeBurst(p,growing){
  wave(p,growing?9:3.6,.7,growing?0xffbf63:0x7df1c4);
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6,dir=new T.Vector3(Math.cos(a),.2,Math.sin(a));
   const at=p.clone().addScaledVector(dir,growing?1:3);at.y=ground(at.z,at.x)+.25;
   puff(at,dir.multiplyScalar(growing?5:-3),growing?1.2:.55,.8,growing?0xb08e65:0x66dcba,!growing);
  }
 }
 function parcel(p){wave(p,4.8,.55,0xffd68a);fireball(p,1.65,.35)}
 return {resizeBurst,parcel,lift,jet,mushroom,baseBurst,smallArms,damageSmoke,impact,wreck,update,rubble,parry,flash:blast};
}
