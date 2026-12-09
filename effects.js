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
 const waves=[],fireballs=[];
 const ring=new T.RingGeometry(.80,1,72);
 const globe=new T.IcosahedronGeometry(1,2);
 function wave(p,radius,duration){
  const material=new T.MeshBasicMaterial({color:0xffe3ab,transparent:true,opacity:.58,side:T.DoubleSide,depthWrite:false});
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
   if(fx.age>=fx.duration){scene.remove(fx.obj);fx.obj.material.dispose();list.splice(i,1);continue}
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
  fireball(p,large?2.75:1.15,large?.90:.46);
  wave(p,large?6.2:2.65,large?.84:.43);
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
  wave(p,6.8,.63);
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
  fireball(p,.83,.16);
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
 function smallArms(start,end){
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
  for(const x of [-1,1])puff(p.clone().add(new T.Vector3(x,0,0)),new T.Vector3(0,-7,0),.8,.35,0x65e5ff,true);
 }
 function mushroom(p){
  impact(p,true);wave(p,12,1.2);
  for(let i=0;i<10;i++)puff(p.clone().add(new T.Vector3(0,i*.6,0)),new T.Vector3(0,2,0),2+i*.08,2.7,0x795e54);
  for(let i=0;i<18;i++){
   const a=i*Math.PI/9,radial=new T.Vector3(Math.cos(a),0,Math.sin(a));
   puff(p.clone().addScaledVector(radial,2.5).add(new T.Vector3(0,6.6,0)),radial.multiplyScalar(1.4).add(new T.Vector3(0,2,0)),3.8,3.2,i%3?0x856757:0xed994d);
  }
 }
 return {jet,mushroom,baseBurst,smallArms,damageSmoke,impact,wreck,update,rubble,parry,flash:blast};
}
