import { decorateRange } from './art.js';
import { createEffects } from './effects.js';
import { loadBodywork } from './bodywork.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildTank, animateTracks, wheelStations } from './vehicle.js';
import { createTracks } from './impressions.js';
import * as T from 'three';
import R from '@dimforge/rapier3d-compat';
await R.init();
const $ = id => document.getElementById(id);
const world = new R.World({x:0,y:-16,z:0});
const dt = 1/60;
world.timestep = dt;
const scene = new T.Scene();
scene.background = new T.Color(0xbacbd1);
scene.fog = new T.FogExp2(0xbacbd1,.008);
const camera = new T.PerspectiveCamera(59,1,.1,340);
const renderer = new T.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const materials=new Map();
function mat(color){
 if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.9,flatShading:true}));
 return materials.get(color);
}
const cube=new T.BoxGeometry(1,1,1);
function mesh(geometry,color,x,y,z,parent=scene){
 const o=new T.Mesh(geometry,mat(color)); o.position.set(x,y,z);parent.add(o);o.castShadow=true;o.receiveShadow=true;return o;
}
function box(x,y,z,w,h,d,color,parent){
 const o=mesh(cube,color,x,y,z,parent);o.scale.set(w,h,d);return o;
}
function solid(x,y,z,w,h,d,color){
 const o=box(x,y,z,w,h,d,color);
 o.userData.collider=world.createCollider(R.ColliderDesc.cuboid(w/2,h/2,d/2).setTranslation(x,y,z));
 return o;
}
scene.add(new T.HemisphereLight(0xf2f5ff,0xa38181,1.7));
const sun=new T.DirectionalLight(0xffe6b8,2.5);
sun.position.set(-28,55,18);sun.castShadow=true;scene.add(sun,sun.target);
Object.assign(sun.shadow.camera,{left:-45,right:45,top:45,bottom:-45,far:150});sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.035;
const ground=(z)=>Math.min(7,Math.max(0,(-z-12)*.28));
const verts=[],indices=[];
for(const z of [40,-12,-37,-105])verts.push(-31,ground(z),z,31,ground(z),z);
for(let i=0;i<6;i+=2)indices.push(i,i+1,i+2,i+1,i+3,i+2);

// The visual terrain is built by createTracks, using the same height profile.
const terrainCollider=world.createCollider(R.ColliderDesc.trimesh(new Float32Array(verts),new Uint32Array(indices)));
for(const x of [-31,31])solid(x,5,-32,1,20,146,0xa77866);
for(const z of [-105,40])solid(0,5,z,63,18,1,0xb98c72);
let seed=122;function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
for(let i=0;i<95;i++){
 const x=(34+random()*55)*(i%2?1:-1), z=35-random()*180;
 const rock=mesh(new T.DodecahedronGeometry(1),i%3?0xba816d:0x947079,x,1+ground(z),z);
 rock.scale.set(3+random()*10,4+random()*19,4+random()*9);rock.rotation.y=random()*6;
}
for(let z=30;z>-98;z-=5)for(const x of [-9,9]){
 const tile=box(x,ground(z)+.04,z,.22,.06,2,0xf5cd81);if(z< -12&&z> -37)tile.rotation.x=Math.atan(.28);
}
decorateRange({box,solid,ground});
const walls=[];
for(const x of [-6,0,6]){
 const group=new T.Group();scene.add(group);
 for(let row=0;row<4;row++)for(let col=0;col<4;col++)box((col-1.5)*1.04+(row%2)*.18,row*.6+.3,0,1,.56,.85,[0x985642,0xb56c4e,0xa36049][(row+col)%3],group);
 group.position.set(x,0,-4);
 const collider=world.createCollider(R.ColliderDesc.cuboid(2.2,1.2,.44).setTranslation(x,1.2,-4));
 walls.push({group,collider,alive:true});
}
const terrain=createTracks(scene,ground);
const environment=new RoomEnvironment();
const generator=new T.PMREMGenerator(renderer);
scene.environment=generator.fromScene(environment,.05).texture;
scene.environmentIntensity=.43;
environment.dispose();generator.dispose();
const installBody=await loadBodywork();
function tank(color,team){
 const model=buildTank(scene,color);
 installBody(model,team);
 animateTracks(model,0,0,dt);
 return model;
}
const tracks=(model,left,right)=>animateTracks(model,left,right,dt);
const player=tank(0x486977,'blue');
function chassis(model,x,y,z){
 const rigid=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x,y,z).setRotation(model.root.quaternion).setAngularDamping(.9).setLinearDamping(.12));
 world.createCollider(R.ColliderDesc.cuboid(1.4,.4,2.13).setMass(10).setFriction(.35),rigid);
 rigid.enableCcd(true);
 Object.assign(model,{rigid,throttle:0,steering:0,belts:[0,0],touches:[false,false],kickTime:1});
 model.root.position.set(x,y,z);
 return rigid;
}
const body=chassis(player,0,1.2,20);
// A zero-density barrel transfers contact forces to the chassis when driving.
const barrelLength=2.72;
const barrelCollider=world.createCollider(R.ColliderDesc.cuboid(.105,.105,barrelLength/2).setDensity(0).setFriction(.12),body);
function syncBarrelCollider(){
 const rotation=player.turret.quaternion.clone().multiply(player.gun.quaternion);
 const base=player.gun.position.clone().applyQuaternion(player.turret.quaternion).add(player.turret.position);
 const mid=v(0,0,-barrelLength/2).applyQuaternion(rotation).add(base);
 barrelCollider.setTranslationWrtParent(mid);
 barrelCollider.setRotationWrtParent(rotation);
}
syncBarrelCollider();
const enemies=[-7,7].map((x,i)=>{
 const model=tank(i?0x795368:0x924f43,i?'plum':'rust');const z=-62-i*10;
 model.root.position.set(x,ground(z)+.83,z);
 model.root.rotation.y=-Math.PI/2;
 const rigid=chassis(model,x,ground(z)+.86,z);
 const collider=world.createCollider(R.ColliderDesc.cuboid(1.15,.42,1.38).setTranslation(0,.69,-.05).setDensity(0),rigid);
 return {model,collider,x,z,hp:2,cooldown:5+i*4,dx:0,patrolSign:1};
});
const playerMaxHp=8;
const keys=new Set();let heading=0,elevation=-.21,stage=0,hp=playerMaxHp,cooldown=0,t=0,locked=null,done=false,fire=false;
const effects=createEffects(scene,ground);
const shells=[];
const playerShotSpeed=186, enemyShotSpeed=145;
const shellGeo=new T.LatheGeometry([[0,-.21],[.068,-.21],[.075,-.13],[.067,.095],[.04,.17],[0,.23]].map(([x,y])=>new T.Vector2(x,y)),12);
const tracerGeometry=new T.CylinderGeometry(.019,.004,1.25,8);
const tracerMaterial=new T.MeshBasicMaterial({color:0xffdf9a,transparent:true,opacity:.73,depthWrite:false});
const reloadSeconds=2;
let blocked=false;
function shot(pos,dir,friendly,source=friendly?player:null){
 if(source){
  source.kickTime=0;
  source.rigid.applyImpulseAtPoint(dir.clone().multiplyScalar(-1.8),pos,true);
 }
 const obj=mesh(shellGeo,0x645e53,...pos.toArray());
 const tracer=new T.Mesh(tracerGeometry,tracerMaterial);tracer.position.y=-.81;obj.add(tracer);
 obj.quaternion.setFromUnitVectors(v(0,1,0),dir);effects.flash(pos,dir);
 shells.push({obj,velocity:dir.clone().multiplyScalar(friendly?playerShotSpeed:enemyShotSpeed),friendly,source,life:5});
}
function finish(win){
 done=true;fire=false;document.exitPointerLock?.();const d=document.querySelector('dialog');
 d.querySelector('h2').textContent=win?'试炼完成':'车辆失去行动能力';
 d.querySelector('p').textContent=win?'已突破赤岩试车场，抵达撤离门。':'重新出发，再试一次。';if(win)d.showModal();else setTimeout(()=>d.showModal(),1050);
}
// Use the struck collider face in chassis coordinates. Top and bottom contacts
// use the incoming direction to resolve the horizontal arcade armor sector.
function armorHit(model,normal,velocity){
 const inverse=model.root.quaternion.clone().invert();
 const face=v().copy(normal).applyQuaternion(inverse);
 if(Math.abs(face.y)>.75)face.copy(velocity).negate().applyQuaternion(inverse);
 if(Math.abs(face.x)>Math.abs(face.z))return {side:'侧面',damage:2};
 return face.z<0?{side:'正面',damage:1}:{side:'背面',damage:2};
}
let hitNotice='',noticeUntil=0;
function destroyVehicle(model){
 effects.wreck(model,()=>{
  model.root.removeFromParent();
  world.removeRigidBody(model.rigid);
  model.rigid=null;
 });
}
function projectiles(){
 for(let i=shells.length-1;i>=0;i--){
  const s=shells[i],p=s.obj.position;s.velocity.y-=3*dt;
  const delta=s.velocity.clone().multiplyScalar(dt);
  const hit=world.castRayAndGetNormal(new R.Ray(p,delta.clone().normalize()),delta.length(),true,undefined,undefined,undefined,s.source?.rigid);
  if(hit){
   p.addScaledVector(delta.clone().normalize(),hit.timeOfImpact);
   const handle=hit.collider.handle,owner=hit.collider.parent()?.handle,hitPlayer=owner===body.handle;
   const wall=walls.find(w=>w.alive&&w.collider.handle===handle);
   if(wall){wall.alive=false;scene.remove(wall.group);world.removeCollider(wall.collider,true)}
   const enemy=enemies.find(e=>e.model.rigid && e.model.rigid.handle===owner);
   let destroyed=false;
   if(s.friendly&&enemy?.hp===0){hitNotice='命中残骸';noticeUntil=t+1.8}
   if(s.friendly&&enemy?.hp>0){
    const result=armorHit(enemy.model,hit.normal,s.velocity);
    enemy.hp=Math.max(0,enemy.hp-result.damage);destroyed=enemy.hp===0;
    hitNotice=result.side+(destroyed?'击毁':'命中 · 敌装甲 '+enemy.hp+'/2');noticeUntil=t+1.8;
    if(destroyed){destroyVehicle(enemy.model);if(locked===enemy)locked=null}
   }
   if(!s.friendly&&hitPlayer&&hp>0){
    hp=Math.max(0,hp-armorHit(player,hit.normal,s.velocity).damage);
    if(hp===0){destroyed=true;destroyVehicle(player);finish(false)}
   }
   if(!destroyed)effects.impact(p);
  }else {p.add(delta);s.obj.quaternion.setFromUnitVectors(v(0,1,0),s.velocity.clone().normalize())}
  if(hit||(s.life-=dt)<0){scene.remove(s.obj);shells.splice(i,1)}
 }

}
const rad=Math.PI/180;
function applyDrive(model,gas,turn,brake){
 const rigid=model.rigid,pos=rigid.translation(),rot=new T.Quaternion().copy(rigid.rotation());
 const up=v(0,1,0).applyQuaternion(rot),forward=v(0,0,-1).applyQuaternion(rot),side=v(1,0,0).applyQuaternion(rot);
 const speed=v().copy(rigid.linvel()).dot(forward),reversing=gas*speed<-.35;
 model.throttle=T.MathUtils.damp(model.throttle,gas,brake||reversing?5:1.35,dt);
 model.steering=T.MathUtils.damp(model.steering,turn,3,dt);
 const limit=model.throttle<0?5:12;
 const impulses=[];
 for(let s=0;s<2;s++){
  const sign=s?1:-1;
  const groundSpeed=speed+sign*v().copy(rigid.angvel()).dot(up)*1.36;
  const powered=Math.abs(gas)+Math.abs(turn)>.01;
  const target=brake||reversing?0:powered?model.throttle*limit-sign*model.steering*2.5:groundSpeed;
  model.belts[s]=T.MathUtils.damp(model.belts[s],target,brake||reversing?5:2.3,dt);
  model.touches[s]=false;
  for(const [i,z] of wheelStations.entries()){
   const point=v(sign*1.36,0,z).applyQuaternion(rot).add(pos);
   const hit=world.castRay(new R.Ray(point,up.clone().negate()),1.32,true,undefined,undefined,undefined,rigid);
   let distance=hit?.timeOfImpact??1.32,depth=0;
   if(hit?.collider.handle===terrainCollider.handle){
    const contact=point.clone().addScaledVector(up,-distance);
    depth=ground(contact.z)-terrain.surfaceHeight(contact.x,contact.z);
    distance+=depth/Math.max(.4,up.y);
   }
   model.wheels[s*wheelStations.length+i].position.y=T.MathUtils.clamp(.34-distance,-.78,-.18);
   if(!hit)continue;
   const vel=v().copy(rigid.velocityAtPoint(point));
   const load=T.MathUtils.clamp((1.08-distance)*51-vel.dot(up)*5.8,0,38);
   if(load<=0)continue;
   model.touches[s]=true;
   const along=vel.dot(forward);
   const grip=.83-Math.max(0,depth)*1.2;
   const traction=brake||reversing?-along*1.55:powered?
    T.MathUtils.clamp((model.belts[s]-along)*1.18,-4.8,4.8):-along*.17;
   const force=forward.clone().multiplyScalar(traction)
    .addScaledVector(side,-vel.dot(side)*2.4).clampLength(0,load*grip);
   impulses.push([up.clone().multiplyScalar(load*dt),point]);
   impulses.push([force.multiplyScalar(dt),point.clone().addScaledVector(up,-distance*.72)]);
  }
 }
 for(const [impulse,point] of impulses)rigid.applyImpulseAtPoint(impulse,point,true);
 return speed;
}
function syncVehicle(model){
 model.root.position.copy(model.rigid.translation());model.root.quaternion.copy(model.rigid.rotation());
 tracks(model,...model.belts);terrain.print(model,model.touches);
 model.kickTime+=dt;
 const k=model.kickTime;
 const retreat=k<.075 ? .20*Math.sin(k/.075*Math.PI/2):k<.46 ? .20*(1-T.MathUtils.smoothstep(k,.075,.46)):0;
 for(const part of model.gun.children)part.position.z=retreat;
}
function drive(){
 const gas=Number(keys.has('KeyW'))-Number(keys.has('KeyS')),turn=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
 const speed=applyDrive(player,gas,turn,keys.has('Space'));
 for(const e of enemies){
  const model=e.model,active=e.hp>0&&stage===2;
  if(!model.rigid)continue;
  if(model.root.position.x>e.x+5)e.patrolSign=-1;
  if(model.root.position.x<e.x-5)e.patrolSign=1;
  const heading=v(0,0,-1).applyQuaternion(model.root.quaternion);
  const yaw=Math.atan2(-heading.x,-heading.z);
  const steer=T.MathUtils.clamp(Math.sin(yaw+Math.PI/2)*2,-1,1);
  applyDrive(model,active ? .27*e.patrolSign : 0,active?steer:0,!active);
 }
 world.step();
 syncVehicle(player);
 for(const e of enemies){
  if(!e.model.rigid)continue;
  syncVehicle(e.model);e.dx=e.model.rigid.linvel().x;
 }
 return speed;
}
function approach(a,b,step){return a+T.MathUtils.clamp(Math.atan2(Math.sin(b-a),Math.cos(b-a)),-step,step)}
let leadPoint=null;
const cameraAnchor=v(0,1.2,20);
const barrelProbe=new R.Ball(.12),identity=new T.Quaternion();
const deck=new T.Box3(v(-1.4,-.35,-1.8),v(1.4,.53,2.1));
function clearance(){
 const start=player.gun.getWorldPosition(v());
 const dir=v(0,0,-1).applyQuaternion(player.gun.getWorldQuaternion(new T.Quaternion()));
 const hit=world.castShape(start,identity,dir,barrelProbe,0,2.72,true,undefined,undefined,undefined,body);
 const localOrigin=player.root.worldToLocal(start.clone());
 const localDir=dir.clone().applyQuaternion(player.root.quaternion.clone().invert());
 const deckContact=new T.Ray(localOrigin,localDir).intersectBox(deck,v());
 return Math.min(hit?.time_of_impact??hit?.timeOfImpact??2.72,deckContact?localOrigin.distanceTo(deckContact):2.72);
}
// Sweep small angular increments. If driving has already pushed the tube
// against cover, allow rotations that increase the available clearance.
function turnBarrel(yaw,pitch){
 const turret=player.turret.rotation,gun=player.gun.rotation;
 let room=clearance(),obstructed=false;
 for(const [joint,axis,target,rate] of [[turret,'y',yaw,+$('yaw').value],[gun,'x',pitch,+$('pitch').value]]){
  const movement=approach(joint[axis],target,rate*rad*dt)-joint[axis];
  const count=Math.ceil(Math.abs(movement)/(.32*rad));
  for(let i=0;i<count;i++){
   const before=joint[axis];joint[axis]+=movement/count;
   const next=clearance();
   if(next<2.719 && next<=room+.00001){joint[axis]=before;obstructed=true;break}
   room=next;
  }
 }
 syncBarrelCollider();
 blocked=obstructed||room<2.719;
}
function aim(){
 const p=player.root.position;
 const dir=v(-Math.sin(heading)*Math.cos(elevation),Math.sin(elevation),-Math.cos(heading)*Math.cos(elevation));
 cameraAnchor.lerp(p,1-Math.exp(-dt*8));
 camera.position.copy(cameraAnchor).add(v(Math.sin(heading)*8,4.2,Math.cos(heading)*8));
 camera.lookAt(camera.position.clone().add(dir));camera.updateMatrixWorld();
 const hit=world.castRay(new R.Ray(camera.position,dir),145,true,undefined,undefined,undefined,body);
 const aimPoint=camera.position.clone().addScaledVector(dir,hit?.timeOfImpact??110);
 const origin=player.gun.getWorldPosition(v());
 leadPoint=null;
 if(locked){const target=locked.model.root.position.clone();target.y+=.4;const flight=origin.distanceTo(target)/playerShotSpeed;leadPoint=target.add(v(locked.dx*flight,1.5*flight*flight,0))}
 const local=aimPoint.sub(origin).applyQuaternion(player.root.quaternion.clone().invert()).normalize();
 const az=Math.atan2(-local.x,-local.z),el=Math.asin(local.y);
 turnBarrel(az,T.MathUtils.clamp(el,-.32,.64));
 const muzzle=player.gun.localToWorld(v(0,0,-2.72)),bore=v(0,0,-1).applyQuaternion(player.gun.getWorldQuaternion(new T.Quaternion()));
 if(fire&&!blocked&&cooldown<=0){shot(muzzle,bore.clone(),true);cooldown=reloadSeconds}
 if(stage===0){
  const preview=muzzle.clone(),velocity=bore.clone().multiplyScalar(playerShotSpeed);
  let contact=null;
  for(let step=0;step<75&&!contact;step++){
   const interval=dt;
   const delta=velocity.clone().multiplyScalar(interval);
   delta.y-=3*dt*dt;
   velocity.y-=3*interval;
   const dir=delta.clone().normalize();
   contact=world.castRay(new R.Ray(preview,dir),delta.length(),true,undefined,undefined,undefined,body);
   preview.addScaledVector(dir,contact?.timeOfImpact??delta.length());
  }
  if(contact)place('impact',preview);else $('impact').hidden=true;
 }else $('impact').hidden=true;
 place('bore',muzzle.addScaledVector(bore,Math.max(6,hit?.timeOfImpact??60)));
 if(leadPoint)place('lead',leadPoint);else $('lead').hidden=true;
}
function place(id,point){const p=point.clone().project(camera),el=$(id);el.hidden=p.z>1||p.z< -1;el.style.left=(p.x+1)*50+'%';el.style.top=(1-p.y)*50+'%'}
function ai(){
 for(const [i,e] of enemies.entries()){
  if(e.hp<=0)continue;
  const model=e.model,origin=model.gun.getWorldPosition(v());
  const toward=player.root.position.clone().sub(origin),range=toward.length();
  const local=toward.clone().normalize().applyQuaternion(model.root.quaternion.clone().invert());
  model.turret.rotation.y=approach(model.turret.rotation.y,Math.atan2(-local.x,-local.z),dt*.68);
  model.gun.rotation.x=approach(model.gun.rotation.x,T.MathUtils.clamp(Math.asin(local.y),-.32,.64),dt*.30);
  const bore=v(0,0,-1).applyQuaternion(model.gun.getWorldQuaternion(new T.Quaternion()));
  const muzzle=model.gun.localToWorld(v(0,0,-barrelLength));
  const visible=world.castRay(new R.Ray(origin,bore),range+2,true,undefined,undefined,undefined,model.rigid);
  if((e.cooldown-=dt)<=0&&range<47&&visible?.collider.parent()?.handle===body.handle&&bore.dot(toward.normalize())>.998){
   shot(muzzle,bore,false,model);e.cooldown=7.8+i*.8;
  }
 }
}
const tasks=['击碎前方三面砖墙','沿坡道穿过第一道门架','击破两辆巡逻守卫','穿过尽头的撤离门'];
let previousYaw=0,previousPitch=0;
function tick(){
 effects.update(dt);if(done)return;t+=dt;cooldown=cooldown<=dt+1e-8?0:cooldown-dt;
 const speed=drive(),p=player.root.position;
 const forward=v(0,0,-1).applyQuaternion(player.root.quaternion),yaw=Math.atan2(-forward.x,-forward.z);
 if(!$('stab').checked)heading+=Math.atan2(Math.sin(yaw-previousYaw),Math.cos(yaw-previousYaw));
 const hullPitch=Math.asin(T.MathUtils.clamp(forward.y,-1,1));
 if(!$( 'stab' ).checked)elevation=T.MathUtils.clamp(elevation+hullPitch-previousPitch,-.7,.48);
 previousPitch=hullPitch;previousYaw=yaw;aim();if(stage===2)ai();projectiles();if(done)return;
 if(stage===0&&walls.every(w=>!w.alive))stage=1;
 if(stage===1&&p.z<=-40&&Math.abs(p.x)<8)stage=2;
 if(stage===2&&enemies.every(e=>e.hp<=0))stage=3;
 if(stage===3&&p.z<=-88&&Math.abs(p.x)<8)finish(true);
 if(p.y< -5)finish(false);
 $('mission').textContent=(stage+1)+' / 4　'+tasks[stage];
 $('status').textContent='装甲　'+hp+' / '+playerMaxHp+'　｜　'+(cooldown>0?'装填 '+cooldown.toFixed(1)+' s':'就绪')+(blocked?'　炮管受阻':'')+(noticeUntil>t?'　'+hitNotice:'');
 $('dashboard').textContent=Math.round(Math.abs(speed)*3.6)+' km/h　｜　炮管 '+(player.gun.rotation.x/rad).toFixed(1)+'°　｜　'+(stage===0?'砖靶 '+walls.filter(w=>!w.alive).length+' / 3':stage===2?'守卫 '+enemies.filter(e=>e.hp>0).length:'山道试炼');
 sun.position.set(p.x-28,p.y+55,p.z+18);sun.target.position.copy(p);
}
const canvas=renderer.domElement;
canvas.addEventListener('mousedown',e=>{if(done||e.button!==0)return;if(document.pointerLockElement!==canvas){canvas.requestPointerLock()?.catch(()=>{});return}fire=true});
addEventListener('mouseup',()=>fire=false);
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==canvas){fire=false;keys.clear()}});
addEventListener('blur',()=>{keys.clear();fire=false});
addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas){heading-=e.movementX*.0024;elevation=T.MathUtils.clamp(elevation-e.movementY*.002,-.7,.48)}});
addEventListener('keydown',e=>{
 if(e.target instanceof HTMLInputElement)return;
 if(e.code==='Space')e.preventDefault();keys.add(e.code);
 if(e.repeat)return;
 if(e.code==='KeyR')location.reload();
 if(e.code==='KeyQ'&&stage===2){locked=locked?null:enemies.filter(a=>a.hp>0).sort((a,b)=>a.model.root.position.distanceTo(camera.position)-b.model.root.position.distanceTo(camera.position))[0]}
});
addEventListener('keyup',e=>keys.delete(e.code));
document.querySelector('dialog button').onclick=()=>location.reload();
for(const input of document.querySelectorAll('input[type=range]'))input.oninput=()=>input.nextElementSibling.value=input.value;
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)}
resize();addEventListener('resize',resize);
let last=performance.now(),acc=0;
renderer.setAnimationLoop(now=>{acc+=Math.max(0,Math.min(.12,(now-last)/1000));last=now;while(acc>=dt){tick();acc-=dt}renderer.render(scene,camera)});
