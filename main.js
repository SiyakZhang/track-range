import {makeRun,cards,offer,newDriver,rank} from './rogue.js';
import {operationMission} from './mission.js';
import {dressValley} from './valley.js';
import {createInfantry} from './infantry.js';
import {buildGrass,makeBrickMaterial,createArcade} from './arcade.js';
import {battlefieldAudio} from './audio.js';
import {makeRadar} from './radar.js';
import {field,fieldHeight,blocks as fieldBlocks,bricks as fieldBricks,baseZ,dividerZ,grassTiles as fieldGrass,tileSize,inGrass as insideGrass,approaches,makeNavigator} from './battlefield.js';
import {roomLink,visiting,defense,operation,assault,runSeed} from './room.js';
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
const sky=operation?.sky??0xbacbd1;
scene.background = new T.Color(sky);
scene.fog = new T.FogExp2(sky,.008);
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
const obstacles=[];
function solid(x,y,z,w,h,d,color){
 if(y-h/2<ground(z,x)+1.6)obstacles.push({x,z,w,d});
 const o=box(x,y,z,w,h,d,color);
 o.userData.collider=world.createCollider(R.ColliderDesc.cuboid(w/2,h/2,d/2).setTranslation(x,y,z));
 return o;
}
scene.add(new T.HemisphereLight(0xf2f5ff,0xa38181,1.7));
const sun=new T.DirectionalLight(0xffe6b8,2.5);
sun.position.set(-28,55,18);sun.castShadow=true;scene.add(sun,sun.target);
Object.assign(sun.shadow.camera,{left:-45,right:45,top:45,bottom:-45,far:150});sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.035;
// Six-unit vertical curves connect the level road to the constant grade.
function ground(z,x=0){
 if(defense)return fieldHeight(z,x);
 const run=-z-9;
 if(run<=0)return 0;
 if(run<6)return .28*run*run/12;
 if(run<=25)return .28*(run-3);
 if(run<31)return 7-.28*(31-run)**2/12;
 return 7;
}
const run=assault?makeRun(runSeed):null;
const campaignKey='track-range.campaign.1';
function readCampaign(){
 try{
  const c=JSON.parse(sessionStorage.getItem(campaignKey));
  if(c&&Number.isInteger(c.round)&&c.round>=2&&c.round<=6&&Number.isFinite(c.xp)&&Array.isArray(c.builds)&&c.builds.length===2&&c.builds.every(b=>b&&Object.entries(b).every(([id,xp])=>Object.hasOwn(cards,id)&&Number.isFinite(xp))))return c;
 }catch{}
 return {round:1,xp:0,builds:[{},{}]};
}
const campaign=run&&!visiting?readCampaign():{round:1,xp:0,builds:[{},{}]};
let campaignRound=campaign.round;
const driverFor=i=>({...newDriver(),skills:{...campaign.builds[i]}});
const drivers=[driverFor(0),driverFor(1)];
let sector=0,sharedXp=campaign.xp,footXp=0,issued=0,quota=0,engaged=false,spawnAt=0;
const skill=(i,name)=>rank(drivers[i],name,sharedXp);
const maxHp=i=>[7,12,18,26][skill(i,'giant')];
const stack=(i,k)=>drivers[i].buff[k]??0;
const reloadFor=i=>2/(1+.16*stack(i,'reload')+.08*skill(i,'mini'));
const blocks=run?run.blocks:operation?[...fieldBlocks.filter(b=>b[1]===dividerZ),...operation.blocks.map(([x,z])=>[x,z,8,8])]:fieldBlocks;
const bricks=run?run.bricks:operation?[...fieldBricks.filter(b=>b[1]===dividerZ||b[1]>=32),...operation.bricks]:fieldBricks;
const grassTiles=run?run.grass:operation?operation.grass:fieldGrass;
function inGrass(x,z){return insideGrass(x,z,grassTiles)}
const bounds=run?run.bounds:defense?field:{half:32,north:-108,south:40};
const edge=bounds.half-1;
const verts=[],indices=[];
if(defense){
 const columns=bounds.half/2+1;
 for(let z=bounds.north;z<=bounds.south;z+=4)for(let x=-bounds.half;x<=bounds.half;x+=4){
  const a=verts.length/3;verts.push(x,ground(z,x),z);
  if(x<bounds.half&&z<bounds.south)indices.push(a,a+columns,a+1,a+columns,a+columns+1,a+1);
 }
}else{
 const rows=[bounds.south,...Array.from({length:32},(_,i)=>-9-i),bounds.north];
 for(const z of rows)verts.push(-edge,ground(z),z,edge,ground(z),z);
 for(let i=0;i<2*(rows.length-1);i+=2)indices.push(i,i+1,i+2,i+1,i+3,i+2);
}
function foundation(x,z,w,d){
 const heights=[ground(z,x)];
 for(const dx of [-w/2,w/2])for(const dz of [-d/2,d/2])heights.push(ground(z+dz,x+dx));
 return [Math.min(...heights),Math.max(...heights)];
}

// The visual terrain is built by createTracks, using the same height profile.
const terrainCollider=world.createCollider(R.ColliderDesc.trimesh(new Float32Array(verts),new Uint32Array(indices)));
let animateValley;
if(defense){
 // Low perimeter barriers follow each flank instead of enclosing the valley in tall cliffs.
 for(const x of [-edge,edge])for(let z=bounds.north;z<bounds.south;z+=8){
  const y=ground(z+4,x);solid(x,y-.3,z+4,1,3.4,8,0x8d8271);
 }
 for(const z of [bounds.north,bounds.south])solid(0,.5,z,edge*2+1,2,1,0x8d8271);
 animateValley=dressValley(scene,bounds,ground,solid,run);
}else{
for(const x of [-edge,edge])solid(x,5,(bounds.south+bounds.north)/2,1,20,bounds.south-bounds.north,0xa77866);
for(const z of [bounds.north,bounds.south])solid(0,5,z,edge*2+1,18,1,0xb98c72);
}
let seed=122;function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
for(let i=0;i<(defense?46:95);i++){
 const x=(bounds.half+4+random()*55)*(i%2?1:-1), z=35-random()*180;
 const rock=mesh(new T.DodecahedronGeometry(1),i%3?0xba816d:0x947079,x,1+ground(z,x),z);
 rock.scale.set(3+random()*10,4+random()*(defense?8:19),4+random()*9);rock.rotation.y=random()*6;
}
for(let z=30;z>-98;z-=5)for(const x of [-9,9]){
 const tile=box(x,ground(z)+.04,z,.22,.06,2,0xf5cd81);tile.rotation.x=Math.atan((ground(z-1)-ground(z+1))/2);
}
const concreteCover=[];
if(!defense)decorateRange({box,solid,ground});
if(defense){
 for(const [x,z,w,d] of blocks){
  const [low,high]=foundation(x,z,w,d),y=high+(z===dividerZ?8:5.6),bottom=low-.1;
  const yard=operation&&z!==dividerZ?operation.kind:null;
  const color=yard==='collect'?0x866643:yard==='break'?0x9d8e7b:0x66757a;
  const parts=new T.Group();scene.add(parts);
  const bodyMesh=solid(x,(y+bottom)/2,z,w,y-bottom,d,color);
  parts.add(bodyMesh);
  concreteCover.push({x,z,w,d,bottom,top:y,parts,collider:bodyMesh.userData.collider,obstacle:obstacles.at(-1),alive:true});
  if(yard==='collect'||yard==='break'){
   const courses=yard==='collect'?8:3;
   for(let i=1;i<=courses;i++)box(x,bottom+(y-bottom)*i/courses-.1,z,w+.05,.14,d+.05,yard==='collect'?0x594836:0x786e65,parts);
   if(yard==='collect')for(const dx of [-2.6,2.6])box(x+dx,(bottom+y)/2,z,.21,y-bottom+.12,d+.12,0x435256,parts);
   continue;
  }
  for(const dx of [-3.3,3.3])for(const side of [-1,1])box(x+dx,(bottom+y)/2,z+side*(d/2-.08),.55,y-bottom,.25,0x89918c,parts);
  box(x,y-.55,z,w,.17,d+.06,0x485a61,parts);
  box(x,y+.08,z,w,.16,d,0xa4afa9,parts);
 }
 buildGrass(scene,grassTiles,tileSize,ground);
}
const walls=[];
const brickMaterial=defense?makeBrickMaterial():null;
for(const [x,z] of (defense?bricks:[[-6,-4],[0,-4],[6,-4]])){
 const group=new T.Group();scene.add(group);
 const w=defense?tileSize:4.4,d=defense?tileSize:.88;
 const [bottom,top]=foundation(x,z,w,d),h=(defense?(z===dividerZ?8:4.8):2.4)+top-bottom;
 if(defense){
  const block=new T.Mesh(cube,brickMaterial);block.scale.set(w,h,d);block.position.y=h/2;block.castShadow=block.receiveShadow=true;group.add(block);
  for(const top of [0,h-.25])box(0,top+.125,0,w,.25,d,0x997359,group);
  if(run&&z===dividerZ&&x%16===0){
   // Concrete pilasters, sandbags and firing slits mark the breach line.
   for(const side of [-1,1])box(side*3.45,h*.5,3.96,.65,h,.22,0x807b70,group);
   box(0,h*.68,4.08,2.8,.58,.16,0x535653,group);
   box(0,h*.68,4.18,1.9,.19,.06,0x303837,group);
   for(let j=0;j<3;j++)box(-1.25+j*1.25,h+.16,.9,1.2,.34,.85,0x827b5d,group);
  }
  if(run&&z!==dividerZ&&(Math.abs(x*3+z)%5)<2){
   // Reinforced brick remnants alternate with the unadorned breakable tiles.
   const facade=box(0,h*.58,4.02,4.6,.85,.14,0x665e51,group);
   box(0,-.03,.6,.78,.46,.4,0x353e3b,facade);
   for(const dx of [-3.3,3.3])box(dx,h*.5,3.99,.48,h,.21,0x827869,group);
   box(0,h-.12,0,8,.3,8,0x847762,group);
  }
 }else for(let row=0;row<4;row++)for(let col=0;col<4;col++)box((col-1.5)*1.04+(row%2)*.18,row*.6+.3,0,1,.56,.85,[0x985642,0xb56c4e,0xa36049][(row+col)%3],group);
 group.position.set(x,bottom,z);
 const collider=world.createCollider(R.ColliderDesc.cuboid(w/2,h/2,d/2).setTranslation(x,bottom+h/2,z));
 walls.push({group,collider,w,d,alive:true});
}
let wave=0,baseHp=6,nextWave=2;
const base=defense&&!run?solid(0,1.8,baseZ,6,3.6,5,0x467987):null;
let flag=null,baseGun=null,gunMount=null;
if(base){
 box(0,8.4,baseZ,.16,9.6,.16,0xb9b4a0);
 const cloth=new T.PlaneGeometry(4.4,2.5,14,4);cloth.translate(2.2,-1.25,0);
 flag=new T.Mesh(cloth,new T.MeshStandardMaterial({color:0xc6272f,roughness:.94,side:T.DoubleSide}));
 flag.position.set(0,13,baseZ);scene.add(flag);
 gunMount=new T.Group();gunMount.position.set(1.55,4.35,baseZ-1.7);scene.add(gunMount);
 box(0,-.22,0,.75,.6,.75,0x394c4b,gunMount);
 baseGun=new T.Group();gunMount.add(baseGun);
 box(0,.08,-.1,.46,.42,.84,0x41494a,baseGun);
 box(0,.12,-1.03,.15,.15,1.42,0x303b3c,baseGun);
 box(-.36,.02,-.03,.32,.35,.48,0x877d59,baseGun);
 box(0,3.72,baseZ,6.4,.3,5.4,0xdbbc7e);
 box(0,4.4,baseZ,1.4,1.2,1.4,0x83d0c9);
 document.querySelector('h1').textContent='赤岩前哨';
}
const mission=operation?operationMission(operation,scene,ground,walls,box):null;
if(run){document.title='装甲远征';document.querySelector('aside h1').textContent='装甲远征'}
if(operation){document.title=operation.title;document.querySelector('aside h1').textContent=operation.title}
const dividerWalls=walls.filter(w=>defense&&w.group.position.z===dividerZ);
function acrossClosedDivider(a,b){
 return defense&&(a.z-dividerZ)*(b.z-dividerZ)<0&&dividerWalls.every(w=>w.group.visible&&w.group.parent);
}
function spotted(local,e){
 if(!local||!e.hp)return false;
 if(!defense)return true;
 const a=local.root.position,b=e.model.root.position;
 if(acrossClosedDivider(a,b)||(inGrass(b.x,b.z)&&a.distanceTo(b)>12&&(e.model.revealedUntil??0)<=(visiting?lastState?.arcade?.t:t)))return false;
 const start=v(a.x,a.y+.7,a.z),end=v(b.x,b.y+.7,b.z),ray=new T.Ray(start,end.clone().sub(start).normalize());
 function cross(x,z,w,d,low,high){
  const point=ray.intersectBox(new T.Box3(v(x-w/2,low,z-d/2),v(x+w/2,high,z+d/2)),v());
  return point&&start.distanceToSquared(point)<start.distanceToSquared(end);
 }
 const samples=Math.ceil(start.distanceTo(end)/2);
 for(let i=1;i<samples;i++){const u=i/samples,x=start.x+(end.x-start.x)*u,z=start.z+(end.z-start.z)*u;if(ground(z,x)>start.y+(end.y-start.y)*u)return false}
 return !concreteCover.some(b=>b.alive&&cross(b.x,b.z,b.w,b.d,b.bottom,b.top))&&
 !walls.some(w=>w.group.visible&&w.group.parent&&cross(w.group.position.x,w.group.position.z,w.w,w.d,w.group.position.y,w.group.position.y+w.group.children[0].scale.y));
}
function navigationGrid(){
 const barricades=walls.filter(w=>w.alive).map(w=>({x:w.group.position.x,z:w.group.position.z,w:w.w,d:w.d}));
 return makeNavigator([...obstacles,...barricades],bounds);
}
let navigate=defense?navigationGrid():null;
const terrain=createTracks(scene,ground,bounds,defense,!!run);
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
const spawnZ=defense?14:20;
const body=chassis(player,0,1.2,spawnZ);
// A zero-density barrel transfers contact forces to the chassis when driving.
const barrelLength=2.72;
const barrelCollider=world.createCollider(R.ColliderDesc.cuboid(.105,.105,barrelLength/2).setDensity(0).setFriction(.12),body);
function syncBarrelCollider(model=player,collider=barrelCollider){
 const rotation=model.turret.quaternion.clone().multiply(model.gun.quaternion);
 const base=model.gun.position.clone().applyQuaternion(model.turret.quaternion).add(model.turret.position);
 const mid=v(0,0,-barrelLength/2).applyQuaternion(rotation).add(base);
 collider.setTranslationWrtParent(mid.multiplyScalar(model.root.scale.x));
 collider.setRotationWrtParent(rotation);
}
syncBarrelCollider();
const enemies=[],allies=[];
function spawnEnemy(x,z,i,ally=false){
 if(defense){const spawn=navigate.nearest(x,z);x=spawn.x;z=spawn.z}
 const model=tank(ally?0x657a4a:i?0x795368:0x924f43,ally?'olive':i%2?'plum':'rust');
 model.root.position.set(x,ground(z,x)+.83,z);
 model.root.rotation.y=ally?0:defense?Math.PI:-Math.PI/2;
 const rigid=chassis(model,x,ground(z,x)+.86,z);
 const collider=world.createCollider(R.ColliderDesc.cuboid(1.15,.42,1.38).setTranslation(0,.69,-.05).setDensity(0),rigid);
 const slot=ally&&run?[0,1,2,3].find(n=>!allies.some(a=>a.hp&&a.slot===n)):null;
 (ally?allies:enemies).push({slot,model,collider,x,z,ally,hp:ally?1:2,lane:x< -8?0:x>8?2:1,leg:ally?0:wave===2?1:2,path:null,cursor:0,pauseUntil:0,lastMove:0,progress:v(x,ground(z,x),z),cooldown:ally?5:3+i%3,dx:0,patrolSign:1,target:null,gas:0,turn:0,brake:true,think:0});
}
const formation=[[-19,-9],[19,-7],[-11,9],[11,10]];
if(run)formation.slice(0,3).forEach(([x,z],i)=>spawnEnemy(x,spawnZ+z,i,true));
else if(defense){spawnEnemy(-10,1,0,true);spawnEnemy(16,8,1,true);spawnEnemy(-22,22,2,true)}
if(operation)operation.guards.forEach(([x,z],i)=>spawnEnemy(x,z,i));
if(!defense){spawnEnemy(-7,-62,0);spawnEnemy(7,-72,1)}
const playerMaxHp=7;
const keys=new Set();let heading=0,elevation=-.21,stage=0,hp=playerMaxHp,cooldown=0,t=0,locked=null,done=false,fire=false;
const sound=battlefieldAudio(camera);
const effects=createEffects(scene,ground,sound);
const shells=[];
const playerShotSpeed=186, enemyShotSpeed=58;
const shellGeo=new T.LatheGeometry([[0,-.21],[.068,-.21],[.075,-.13],[.067,.095],[.04,.17],[0,.23]].map(([x,y])=>new T.Vector2(x,y)),12);
const bombGeometry=new T.SphereGeometry(.26,10,8);bombGeometry.scale(.88,1.5,.88);
const tracerGeometry=new T.CylinderGeometry(.019,.004,1.25,8);
const tracerMaterial=new T.MeshBasicMaterial({color:0xffdf9a,transparent:true,opacity:.73,depthWrite:false});
let buddy=null,peerHp=playerMaxHp,peerCooldown=0,peerBlocked=false,joined=false;
let peerInput={keys:[],heading:0,elevation:-.21,fire:false,yaw:28,pitch:13},lastInput=0;
const peerAnchor=v(5,1,20);
let outcome=null,lastState=null,events=[],netClock=0,peerMarker=null,peerImpact=null;
const arcade=defense?createArcade({scene,ground,box,prizeList:run?.drops,drivers:run?drivers:null,skill,stack,targets:()=>enemies,canSee:(origin,e,owner)=>{
 const delta=e.model.root.position.clone().sub(origin),range=delta.length();
 const hit=world.castRay(new R.Ray(origin,delta.normalize()),range+1,true,undefined,undefined,undefined,owner.rigid);
 return hit?.collider.parent()?.handle===e.model.rigid?.handle;
},crash:p=>{effects.impact(p);notifyFx('impact',p)},launch:dropBomb,repair:i=>{if(i===0)hp=Math.min(maxHp(0),hp+3);else peerHp=Math.min(maxHp(1),peerHp+3)}}):null;
function dropBomb(origin,owner,order=null){
 const drop=origin.clone();drop.y-=.5;
 const obj=mesh(bombGeometry,0xa37342,...drop.toArray());
 shells.push({obj,velocity:v(0,-2,0),friendly:true,drone:true,order,source:owner,life:4});
}
const foot=defense?createInfantry(scene,box,ground,(a,b)=>{
 const delta=b.clone().sub(a),range=delta.length();
 return range<48&&!world.castRay(new R.Ray(a,delta.normalize()),range,true);
},(x,z)=>!obstacles.some(b=>Math.abs(b.x-x)<b.w/2+.35&&Math.abs(b.z-z)<b.d/2+.35)&&
 !walls.some(w=>w.alive&&Math.abs(w.group.position.x-x)<w.w/2+.35&&Math.abs(w.group.position.z-z)<w.d/2+.35),
 (a,b)=>{effects.smallArms(a,b,true);notifyFx('smallArms',a,b)},(p,x,z)=>navigate.route(p,x,z),()=>run?-108*sector:0,!!run):null;
let gunReady=0,burstLeft=3;
function baseMachineGun(){
 if(!baseGun||t<gunReady||!baseHp||done)return;
 gunReady=t+.20;
 const pivot=gunMount.position;
 const candidates=foot.troops.filter(u=>!u.friendly&&u.hp&&pivot.distanceToSquared(u.root.position)<31**2)
  .sort((a,b)=>pivot.distanceToSquared(a.root.position)-pivot.distanceToSquared(b.root.position));
 for(const u of candidates){
  const target=u.root.position.clone().add(v(0,1,0)),delta=target.clone().sub(pivot);
  if(world.castRay(new R.Ray(pivot,delta.clone().normalize()),delta.length(),true))continue;
  gunMount.rotation.y=Math.atan2(-delta.x,-delta.z);
  baseGun.rotation.x=Math.atan2(delta.y,Math.hypot(delta.x,delta.z));
  const muzzle=baseGun.localToWorld(v(0,.12,-1.75)),line=target.clone().sub(muzzle);
  if(world.castRay(new R.Ray(muzzle,line.clone().normalize()),line.length(),true))continue;
  effects.baseBurst(muzzle,target);notifyFx('baseBurst',muzzle,target);
  foot.damage(u);
  if(--burstLeft===0){burstLeft=3;gunReady=t+1.4}
  break;
 }
}
let defensePress=0,peerPress=0;
function setArcadeHud(label){
 const hud=$('arcadeHud');hud.textContent=label;
 $('ret').classList.toggle('parry-confirmed',label.includes('已拦截'));
}
function arcadeHud(i){
 const model=i?buddy:player;
 const warning=enemies.some(e=>e.hp>0&&e.warning===model)||shells.some(s=>!s.friendly&&s.warnTarget===model);
 return arcade.hud(i,t,warning,model&&inGrass(model.root.position.x,model.root.position.z));
}
function startBuddy(){
 joined=true;
 if(buddy?.rigid)return;
 buddy=tank(0x547f78,'blue');
 const p=hp>0?player.root.position:v(0,1,20);
 chassis(buddy,T.MathUtils.clamp(p.x+5,-26,26),ground(p.z,T.MathUtils.clamp(p.x+5,-26,26))+1.2,p.z);
 buddy.barrel=world.createCollider(R.ColliderDesc.cuboid(.105,.105,barrelLength/2).setDensity(0),buddy.rigid);
 syncBarrelCollider(buddy,buddy.barrel);peerHp=playerMaxHp;peerCooldown=0;peerAnchor.copy(buddy.root.position);
}
function notifyFx(kind,p,d){if(joined&&!visiting)events.push([kind,p.toArray(),d?.toArray()])}

let blocked=false;
function shot(pos,dir,friendly,source=friendly?player:null){
 if(source){
  source.revealedUntil=t+2;
  source.kickTime=0;
  source.rigid.applyImpulseAtPoint(dir.clone().multiplyScalar(-1.8),pos,true);
 }
 const obj=mesh(shellGeo,0x645e53,...pos.toArray());
 const tracer=new T.Mesh(tracerGeometry,tracerMaterial);tracer.position.y=-.81;obj.add(tracer);
 obj.quaternion.setFromUnitVectors(v(0,1,0),dir);effects.flash(pos,dir);notifyFx('shot',pos,dir);
 const idx=source===buddy?1:0,d=drivers[idx];
 const atom=run&&friendly&&source&&(source===player||source===buddy)?skill(idx,'atom'):0;
 if(atom)d.atomShots=(d.atomShots+1)%3;
 const nuke=atom>0&&d.atomShots===0;
 shells.push({obj,nuke,atom,velocity:dir.clone().multiplyScalar(friendly?playerShotSpeed:enemyShotSpeed),friendly,source,life:5});
}
function finish(win){
 if(done)return;$('draft').hidden=true;outcome=win;done=true;fire=false;document.exitPointerLock?.();const d=document.querySelector('dialog');
 d.querySelector('h2').textContent=win?'试炼完成':'车辆失去行动能力';
 d.querySelector('p').textContent=defense?(win?'已守住前哨的三波进攻。':baseHp<=0?'前哨已失守。':'小队失去行动能力。'):win?'已突破赤岩试车场，抵达撤离门。':'重新出发，再试一次。';if(run&&win){
  const final=campaignRound===6;
  d.querySelector('h2').textContent=final?'远征战役完成':'第 '+campaignRound+' 局胜利';
  d.querySelector('p').textContent=final?'最终指挥车已被摧毁。':visiting?'与房主会合，下一局领取改装。':'下一局可领取一项改装，已获得的能力和经验会保留。';
  d.querySelector('button').textContent=final?'开启新战役':visiting?'返回战场选择':'进入下一局';
  if(!visiting){
   if(final)sessionStorage.removeItem(campaignKey);
   else sessionStorage.setItem(campaignKey,JSON.stringify({round:campaignRound+1,xp:sharedXp,builds:drivers.map(d=>d.skills)}));
  }
 }if(operation&&win){d.querySelector('h2').textContent=operation.title;d.querySelector('p').textContent=operation.success}if(win)d.showModal();else setTimeout(()=>d.showModal(),1050);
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
 notifyFx('burn',model.root.position);
 effects.wreck(model,()=>{
  model.root.removeFromParent();
  world.removeRigidBody(model.rigid);
  model.rigid=null;
 });
}
function projectiles(){
 for(let i=shells.length-1;i>=0;i--){
  const s=shells[i],p=s.obj.position;s.velocity.y-=(s.drone?20:3)*dt;
  const delta=s.velocity.clone().multiplyScalar(dt);
  // A short game-space margin lets the successful parry burst clear the hull.
  if(!s.friendly&&arcade){
   const direction=delta.clone().normalize();
   const ahead=world.castRay(new R.Ray(p,direction),delta.length()+1.2,true,undefined,undefined,undefined,s.source?.rigid);
   const rigid=ahead?.collider.parent();
   const slot=rigid&&hp>0&&rigid.handle===body.handle?0:rigid&&peerHp>0&&rigid.handle===buddy?.rigid?.handle?1:-1;
   if(slot>=0&&arcade.parryReady(slot,t)){
    arcade.protect(slot,t);
    const burst=p.clone().addScaledVector(direction,Math.max(0,ahead.timeOfImpact-1.2));
    const outward=direction.negate();effects.parry(burst,outward);notifyFx('parry',burst,outward);
    scene.remove(s.obj);shells.splice(i,1);continue;
   }
  }
  const hit=world.castRayAndGetNormal(new R.Ray(p,delta.clone().normalize()),delta.length(),true,undefined,undefined,undefined,s.source?.rigid);
  const footHit=foot?.strike(p,delta.clone().normalize(),hit?.timeOfImpact??delta.length());
  if(footHit!=null){
   p.addScaledVector(delta.clone().normalize(),footHit);
   if(s.drone){effects.parcel(p);notifyFx('parcel',p)}
   if(s.nuke)areaNuke(p,s.atom);else if(s.atom)smallMushroom(p);
   foot.blast(p);effects.impact(p);notifyFx('impact',p);
   scene.remove(s.obj);shells.splice(i,1);continue}
  if(hit){
   p.addScaledVector(delta.clone().normalize(),hit.timeOfImpact);
   if(s.nuke){areaNuke(p,s.atom);scene.remove(s.obj);shells.splice(i,1);continue}
   if(s.atom)smallMushroom(p);
   if(s.drone){effects.parcel(p);notifyFx('parcel',p)}
   const handle=hit.collider.handle,owner=hit.collider.parent()?.handle,hitPlayer=owner===body.handle;
   if(!operation&&!s.friendly&&base&&handle===base.userData.collider.handle){
    baseHp=Math.max(0,baseHp-1);hitNotice='前哨正在受击';noticeUntil=t+2.5;
    if(!baseHp)finish(false);
   }
   foot?.blast(p.clone().addScaledVector(hit.normal,.12));
   const wall=walls.find(w=>w.alive&&w.collider.handle===handle);
   if(wall){
    if(defense){const center=wall.group.position.clone().add(v(0,wall.group.children[0].scale.y*.48,0));effects.rubble(center);notifyFx('rubble',center)}
    wall.alive=false;scene.remove(wall.group);world.removeCollider(wall.collider,true);
    if(defense){navigate=navigationGrid();for(const unit of [...enemies,...allies])unit.path=null}
   }
   const enemy=enemies.find(e=>e.model.rigid && e.model.rigid.handle===owner);
   let destroyed=false;
   const ally=allies.find(a=>a.model.rigid?.handle===owner&&owner!==undefined);
   if(!s.friendly&&ally?.hp>0){ally.hp=0;destroyed=true;destroyVehicle(ally.model);hitNotice='友军被击毁';noticeUntil=t+1.8}

   if(s.friendly&&enemy?.hp===0){hitNotice='命中残骸';noticeUntil=t+1.8}
   if(s.friendly&&enemy?.hp>0&&(!s.order||s.order===enemy)){
    const result=armorHit(enemy.model,hit.normal,s.velocity);
    enemy.hp=Math.max(0,Math.round((enemy.hp-(s.air?.7:s.drone?1:result.damage+(.2*(s.atom??0))))*10)/10);destroyed=enemy.hp===0;
    hitNotice=result.side+(destroyed?'击毁':'命中 · 敌装甲 '+enemy.hp+'/'+(enemy.maxHp??2));noticeUntil=t+1.8;
    if(destroyed){destroyVehicle(enemy.model);if(locked===enemy)locked=null}
   }
   const crew=hitPlayer&&hp>0?0:buddy?.rigid&&owner===buddy.rigid.handle&&peerHp>0?1:-1;
   const protection=!s.friendly&&crew>=0&&arcade?.protect(crew,t);
   if(!s.friendly&&hitPlayer&&hp>0&&!protection){
    hp=Math.max(0,hp-armorHit(player,hit.normal,s.velocity).damage);
    if(hp===0){destroyed=true;destroyVehicle(player);if(!joined||peerHp<=0)finish(false)}
   }
   if(!s.friendly&&buddy?.rigid?.handle===owner&&owner!==undefined&&peerHp>0&&!protection){
    peerHp=Math.max(0,peerHp-armorHit(buddy,hit.normal,s.velocity).damage);
    if(!peerHp){destroyed=true;destroyVehicle(buddy);if(hp<=0)finish(false)}
   }
   if(!destroyed&&!protection){effects.impact(p);notifyFx('impact',p)}
  }else {p.add(delta);s.obj.quaternion.setFromUnitVectors(v(0,1,0),s.velocity.clone().normalize())}
  if(hit||(s.life-=dt)<0){scene.remove(s.obj);shells.splice(i,1)}
 }

}
const rad=Math.PI/180;
function applyDrive(model,gas,turn,brake){
 const rigid=model.rigid,pos=rigid.translation(),rot=new T.Quaternion().copy(rigid.rotation());
 const up=v(0,1,0).applyQuaternion(rot),forward=v(0,0,-1).applyQuaternion(rot),side=v(1,0,0).applyQuaternion(rot);
 const ride=model.root.scale.x,footprint=Math.min(ride,1.35);
 const speed=v().copy(rigid.linvel()).dot(forward),reversing=gas*speed<-.35;
 model.throttle=T.MathUtils.damp(model.throttle,gas,brake||reversing?5:1.8,dt);
 model.steering=T.MathUtils.damp(model.steering,turn,3,dt);
 const limit=(model.throttle<0?5:12)*(model.pace??1);
 const impulses=[];
 const tall=ride>1.35, supportAxis=tall?v(0,1,0):up;
 const gravity=v().copy(world.gravity),normalGravity=Math.max(1,-gravity.dot(up));
 for(let s=0;s<2;s++){
  const sign=s?1:-1;
  const groundSpeed=speed+sign*v().copy(rigid.angvel()).dot(up)*1.36;
  const powered=Math.abs(gas)+Math.abs(turn)>.01;
  const target=brake?0:powered?model.throttle*limit-sign*model.steering*2.5:groundSpeed;
  model.belts[s]=T.MathUtils.damp(model.belts[s],target,brake||reversing?5:2.3,dt);
  model.touches[s]=false;
  for(const [i,z] of wheelStations.entries()){
   const point=v(sign*1.36,0,z).multiplyScalar(footprint).applyQuaternion(rot).add(pos);
   const hit=world.castRay(new R.Ray(point,up.clone().negate()),1.32*ride,true,undefined,undefined,undefined,rigid);
   let distance=hit?.timeOfImpact??1.32*ride,depth=0;
   if(hit?.collider.handle===terrainCollider.handle){
    const contact=point.clone().addScaledVector(up,-distance);
    depth=ground(contact.z,contact.x)-terrain.surfaceHeight(contact.x,contact.z);
    distance+=depth/Math.max(.4,up.y);
   }
   model.wheels[s*wheelStations.length+i].position.y=T.MathUtils.clamp(.34-distance/model.root.scale.x,-.78,-.18);
   if(!hit)continue;
   const vel=v().copy(rigid.velocityAtPoint(point));
   const error=1.08-distance/ride;
   const stiffness=51*(tall?ride/footprint:1);
   const load=T.MathUtils.clamp(error*stiffness-vel.dot(supportAxis)*(5.8+.6*(model.spring??0)),0,38);
   if(load<=0)continue;
   model.touches[s]=true;
   const along=vel.dot(forward);
   // A held brake can carry a static load on a slope, up to the contact grip.
   const support=brake?load/normalGravity:0;
   const grip=.83+.06*(model.spring??0)-Math.max(0,depth)*1.2;
   const traction=brake?-along*1.55:powered?
    T.MathUtils.clamp((model.belts[s]-along)*1.30,-5.4,5.4):-along*.17;
   const force=forward.clone().multiplyScalar(traction-support*gravity.dot(forward))
    .addScaledVector(side,-vel.dot(side)*2.4-support*gravity.dot(side)).clampLength(0,load*grip);
   impulses.push([supportAxis.clone().multiplyScalar(load*dt),point]);
   impulses.push([force.multiplyScalar(dt),point.clone().addScaledVector(up,-Math.min(distance,tall?footprint:Infinity)*.72)]);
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
 const flying=run&&hp>0&&runVehicle(0,player,[...keys],heading,dt);
 const speed=player.rigid&&!flying?applyDrive(player,hp?gas:0,hp?turn:0,!hp||keys.has('Space')):0;
 if(buddy?.rigid){
  const hasDriver=peerHp>0&&joined&&t-lastInput<.6;
  const k=hasDriver?peerInput.keys:[];
  if(!(run&&peerHp>0&&runVehicle(1,buddy,k,peerInput.heading,dt)))applyDrive(buddy,+k.includes('KeyW')-k.includes('KeyS'),+k.includes('KeyD')-k.includes('KeyA'),!hasDriver||k.includes('Space'));
 }
 for(const e of [...enemies,...allies]){
  if(!e.model.rigid)continue;
  if(e.hp>0&&(defense||stage===2))thinkEnemy(e);
  if(e.hp&&e.floatEnd>t){const p=e.model.root.position;e.model.rigid.setLinvel(v((e.floatX-p.x)*.7,Math.min(7,ground(p.z,p.x)+6-p.y),(e.floatZ-p.z)*.7),true);continue}
  applyDrive(e.model,e.hp?e.gas:0,e.hp?e.turn:0,!e.hp||e.brake);
 }
 world.step();
 if(player.rigid)syncVehicle(player);
 if(buddy?.rigid)syncVehicle(buddy);
 for(const e of [...enemies,...allies]){
  if(!e.model.rigid)continue;
  syncVehicle(e.model);e.dx=e.model.rigid.linvel().x;
 }
 return speed;
}
function approach(a,b,step){return a+T.MathUtils.clamp(Math.atan2(Math.sin(b-a),Math.cos(b-a)),-step,step)}
let leadPoint=null;
const cameraAnchor=v(0,1.2,spawnZ);
const barrelProbe=new R.Ball(.12),identity=new T.Quaternion();
const deck=new T.Box3(v(-1.4,-.35,-1.8),v(1.4,.53,2.1));
function clearance(model=player){
 const start=model.gun.getWorldPosition(v());
 const dir=v(0,0,-1).applyQuaternion(model.gun.getWorldQuaternion(new T.Quaternion()));
 const hit=world.castShape(start,identity,dir,barrelProbe,0,2.72*model.root.scale.x,true,undefined,undefined,undefined,model.rigid);
 const localOrigin=model.root.worldToLocal(start.clone());
 const localDir=dir.clone().applyQuaternion(model.root.quaternion.clone().invert());
 const deckContact=new T.Ray(localOrigin,localDir).intersectBox(deck,v());
 return Math.min((hit?.time_of_impact??hit?.timeOfImpact??Infinity)/model.root.scale.x,deckContact?localOrigin.distanceTo(deckContact):2.72);
}
// Sweep small angular increments. If driving has already pushed the tube
// against cover, allow rotations that increase the available clearance.
function turnBarrel(yaw,pitch,model=player,yawRate=+$('yaw').value,pitchRate=+$('pitch').value){
 const turret=model.turret.rotation,gun=model.gun.rotation;
 let room=clearance(model),obstructed=false;
 for(const [joint,axis,target,rate] of [[turret,'y',yaw,yawRate],[gun,'x',pitch,pitchRate]]){
  const movement=approach(joint[axis],target,rate*rad*dt)-joint[axis];
  const count=Math.ceil(Math.abs(movement)/(.32*rad));
  for(let i=0;i<count;i++){
   const before=joint[axis];joint[axis]+=movement/count;
   const next=clearance(model);
   if(next<2.719 && (room>=2.719||next<room-.000001)){joint[axis]=before;obstructed=true;break}
   room=next;
  }
 }
 syncBarrelCollider(model,model===player?barrelCollider:model.barrel);
 const stopped=obstructed||room<2.719;
 if(model===player)blocked=stopped;else peerBlocked=stopped;
}
function practiceImpact(muzzle,bore,rigid){
 const preview=muzzle.clone(),velocity=bore.clone().multiplyScalar(playerShotSpeed);
 for(let step=0;step<75;step++){
  velocity.y-=3*dt;
  const delta=velocity.clone().multiplyScalar(dt),direction=delta.clone().normalize();
  const contact=world.castRay(new R.Ray(preview,direction),delta.length(),true,undefined,undefined,undefined,rigid);
  preview.addScaledVector(direction,contact?.timeOfImpact??delta.length());
  if(contact)return preview;
 }
 return null;
}
function sightDepth(eye,dir,rigid){
 const hit=world.castRay(new R.Ray(eye,dir),145,true,undefined,undefined,undefined,rigid);
 return foot?.rayHit(eye,dir,hit?.timeOfImpact??145)?.distance??hit?.timeOfImpact;
}
function chaseOffset(m,yaw){return v(Math.sin(yaw)*8,4.2,Math.cos(yaw)*8).multiplyScalar(Math.max(1,m.root.scale.x**.78))}
function aim(){
 const p=player.root.position;
 const dir=v(-Math.sin(heading)*Math.cos(elevation),Math.sin(elevation),-Math.cos(heading)*Math.cos(elevation));
 cameraAnchor.lerp(p,1-Math.exp(-dt*8));
 camera.position.copy(cameraAnchor).add(chaseOffset(player,heading));
 camera.lookAt(camera.position.clone().add(dir));camera.updateMatrixWorld();
 const sight=sightDepth(camera.position,dir,body);
 const aimPoint=markedAim(0,player,dir,camera.position.clone().addScaledVector(dir,sight??110),precise);
 if(run&&(drivers[0].flight||drivers[0].landing)){$('bore').hidden=true;$('lead').hidden=true;if(fire&&drivers[0].flight)airFire(0,player,aimPoint.clone().sub(p).normalize());return}
 const origin=player.gun.getWorldPosition(v());
 leadPoint=null;
 if(locked&&!spotted(player,locked))locked=null;
 if(locked){const target=locked.model.root.position.clone();target.y+=.4;const flight=origin.distanceTo(target)/playerShotSpeed;leadPoint=target.addScaledVector(locked.model.rigid.linvel(),flight).add(v(0,1.5*flight*flight,0))}
 const local=aimPoint.sub(origin).applyQuaternion(player.root.quaternion.clone().invert()).normalize();
 const az=Math.atan2(-local.x,-local.z),el=Math.asin(local.y);
 turnBarrel(az,T.MathUtils.clamp(el,-.32,.64));
 const muzzle=player.gun.localToWorld(v(0,0,-2.72)),bore=v(0,0,-1).applyQuaternion(player.gun.getWorldQuaternion(new T.Quaternion()));
 if(fire&&!blocked&&cooldown<=0){shot(muzzle,bore.clone(),true);cooldown=reloadFor(0)}
 const impact=!defense&&stage===0?practiceImpact(muzzle,bore,body):null;
 if(impact)place('impact',impact);else $('impact').hidden=true;
 place('bore',muzzle.addScaledVector(bore,Math.max(6,sight??60)));
 if(leadPoint)place('lead',leadPoint);else $('lead').hidden=true;
}
function place(id,point){const p=point.clone().project(camera),el=$(id);el.hidden=p.z>1||p.z< -1;el.style.left=(p.x+1)*50+'%';el.style.top=(1-p.y)*50+'%'}
function thinkEnemy(e){
 if((e.think-=dt)>0)return;
 e.think=.18;
 const m=e.model,p=m.root.position,eye=m.gun.getWorldPosition(v());
 const targets=[];
 if(e.ally)targets.push(...enemies.filter(u=>u.hp>0).map(u=>u.model));
 else{
  if(hp>0)targets.push(player);
  if(joined&&peerHp>0&&buddy?.rigid)targets.push(buddy);
  targets.push(...allies.filter(u=>u.hp>0).map(u=>u.model));
 }
 targets.sort((a,b)=>p.distanceToSquared(a.root.position)-p.distanceToSquared(b.root.position));
 e.target=null;
 for(const target of targets){
  const delta=target.root.position.clone().sub(eye),range=delta.length();
  if(range>(e.ally?48:46))continue;
  if(defense&&!e.ally&&range>12&&inGrass(target.root.position.x,target.root.position.z)&&(target.revealedUntil??0)<=t)continue;
  const hit=world.castRay(new R.Ray(eye,delta.normalize()),range+2,true,undefined,undefined,undefined,m.rigid);
  if(hit?.collider.parent()?.handle===target.rigid.handle){e.target=target;break}
 }
 if(base&&!operation&&!e.ally&&p.distanceTo(base.position)<30){
  const toBase=base.position.clone().sub(eye);
  const obstruction=world.castRay(new R.Ray(eye,toBase.clone().normalize()),toBase.length()+2,true,undefined,undefined,undefined,m.rigid);
  if(obstruction?.collider.handle===base.userData.collider.handle)e.target=base;
  else if(!e.target)e.target=walls.find(w=>w.alive&&w.collider.handle===obstruction?.collider.handle)??null;
 }
 let gate=null;
 if(defense&&!operation&&!run&&!e.ally&&p.z<dividerZ+7){
  const closest=dividerWalls.reduce((best,w)=>Math.abs(w.group.position.x-e.x)<Math.abs(best.group.position.x-e.x)?w:best);
  gate=closest;
  if(!e.target&&gate.alive){
   const aim=gate.group.position.clone().add(v(0,2,0)).sub(eye),distance=aim.length();
   if(distance<35&&world.castRay(new R.Ray(eye,aim.normalize()),distance,true,undefined,undefined,undefined,m.rigid)?.collider.handle===gate.collider.handle)e.target=gate;
  }
 }
 const changingPosition=defense&&e.target&&e.cooldown>2&&e.cooldown<5&&e.target!==base;
 if(e.target&&(!changingPosition||e.target===gate)){e.brake=true;e.turn=e.gas=0;return}
 if(p.x>e.x+5)e.patrolSign=-1;
 if(p.x<e.x-5)e.patrolSign=1;
 let waypoint=v(e.x+6*e.patrolSign,p.y,e.z);
 if(defense){
  const stops=e.ally?(e.x<0?[[-14,-9],[-23,-16],[-12,-5]]:[[24,-6],[19,-17],[17,-6]]):approaches[e.lane];
  const breach=gate?.alive?gate:null;
  const opGoal=operation?(e.ally?mission.markers()[0]:null):null;
  const attacker=run?[player,buddy].filter(m=>m?.rigid&&(m===player?hp>0:joined&&peerHp>0)).sort((a,b)=>p.distanceToSquared(a.root.position)-p.distanceToSquared(b.root.position))[0]:null;
  const dest=attacker?.root.position;
  const offset=e.ally&&run?formation[e.slot??0]:null;
  const goal=run?(e.ally?[T.MathUtils.clamp((dest?.x??0)+offset[0],-bounds.half+5,bounds.half-5),(dest?.z??0)+offset[1]]:dest&&p.distanceTo(dest)<60?[dest.x,dest.z]:[e.x+(e.leg%2?4:-4),e.z]):operation?(opGoal?[opGoal.x,opGoal.z]:[e.x+(e.leg%2?5:-5),e.z]):gate?[gate.group.position.x,dividerZ+(breach?-16:12)]:stops[e.leg]??[e.lane===0?-5:e.lane===2?5:0,20];
  if(t<e.pauseUntil){e.brake=true;e.gas=e.turn=0;return}
  if(!e.path){
   e.path=navigate.route(p,...goal);e.cursor=0;e.lastMove=t;e.progress.copy(p);
  }
  while(e.cursor<e.path.length&&Math.hypot(e.path[e.cursor].x-p.x,e.path[e.cursor].z-p.z)<2.5)e.cursor++;
  if(e.cursor>=e.path.length){
   if(breach){e.target=breach;e.gas=e.turn=0;e.brake=true;return}
   if(operation||run)e.leg++;else if(e.ally)e.leg=(e.leg+1)%stops.length;else e.leg=p.z>dividerZ?stops.length:Math.min(stops.length,e.leg+1);
   e.pauseUntil=t+(e.ally?2.5:1.1+e.lane*.42);e.path=null;e.brake=true;e.gas=e.turn=0;return;
  }
  const node=e.path[e.cursor];waypoint.set(node.x,p.y,node.z);
  if(p.distanceTo(e.progress)>1){e.lastMove=t;e.progress.copy(p)}
  if(t-e.lastMove>4){
   e.path=null;e.lastMove=t;e.gas=-.65;e.turn=e.lane===0?1:-1;e.brake=false;e.think=.85;return;
  }
 }
 const forward=v(0,0,-1).applyQuaternion(m.root.quaternion);
 const desired=waypoint.sub(p);
 const angle=Math.atan2(desired.x*-forward.z+desired.z*forward.x,desired.x*forward.x+desired.z*forward.z);
 e.turn=T.MathUtils.clamp(angle*2,-1,1);
 e.gas=Math.abs(angle)<.9?(defense ? .55 : .34):0;e.brake=false;
 // A destructible barricade on the patrol route becomes a temporary target.
 const obstacle=world.castRay(new R.Ray(eye,desired.normalize()),6,true,undefined,undefined,undefined,m.rigid);
 const wall=walls.find(w=>w.alive&&w.collider.handle===obstacle?.collider.handle);
 if(wall){e.target=wall;e.brake=true;e.gas=e.turn=0}
}
function ai(){
 for(const [i,e] of [...enemies,...allies].entries()){
  if(!e.hp)continue;
  e.cooldown-=dt;const target=e.target;
  if(e.warning!==target)e.warning=null;
  if(!target||target.alive===false||target.rigid===null)continue;
  const m=e.model,origin=m.gun.getWorldPosition(v());
  const point=target.root?target.root.position:target===base?base.position:target.group.position.clone().add(v(0,1,0));
  const delta=point.clone().sub(origin),range=delta.length(),dir=delta.normalize();
  const imperfect=!e.ally&&!!target.rigid;
  const aimed=dir.clone();
  if(imperfect){
   if(e.aimTarget!==target){
    e.aimTarget=target;
    // Hold one error for this shot so the turret settles rather than jittering.
    const spread=.065+.025*Math.min(1,Math.abs(e.gas));
    e.aimAcross=(random()*2-1)*spread;e.aimHigh=(random()*2-1)*spread*.65;
   }
   aimed.addScaledVector(v(-dir.z,0,dir.x),e.aimAcross);aimed.y+=e.aimHigh;aimed.normalize();
  }
  const local=aimed.clone().applyQuaternion(m.root.quaternion.clone().invert());
  m.turret.rotation.y=approach(m.turret.rotation.y,Math.atan2(-local.x,-local.z),dt*.68);
  m.gun.rotation.x=approach(m.gun.rotation.x,T.MathUtils.clamp(Math.asin(local.y),-.32,.64),dt*.30);
  const bore=v(0,0,-1).applyQuaternion(m.gun.getWorldQuaternion(new T.Quaternion()));
  const hit=world.castRay(new R.Ray(origin,imperfect?dir:bore),range+3,true,undefined,undefined,undefined,m.rigid);
  const clear=target.rigid?hit?.collider.parent()?.handle===target.rigid.handle:hit?.collider.handle===(target.collider??base?.userData.collider)?.handle;
  if(e.cooldown<=0&&clear&&bore.dot(aimed)>.998){
   if(defense&&!e.ally&&(target===player||target===buddy)){
    if(e.warning!==target){e.warning=target;e.fireAfter=t+.8}
    if(t<e.fireAfter)continue;
   }
   shot(m.gun.localToWorld(v(0,0,-barrelLength)),bore,e.ally,m);shells.at(-1).warnTarget=e.warning;e.warning=null;e.aimTarget=null;e.cooldown=e.ally?7.8:imperfect?2.7+random()*1.2:5.5+i%3;
   if(e.boss){e.followUp=!e.followUp;e.cooldown=e.followUp?.95:4.8;}
  }else e.warning=null;
 }
}
let nextSupport=32,supportIndex=0;
let localAction=0,peerAction=0,actionKey='',requestedCard='',requestedRound=-1,chooserKey='';
function runLabel(){
 const alive=enemies.filter(e=>e.hp>0).length;
 const boss=enemies.find(e=>e.boss&&e.hp>0);
 return '第 '+campaignRound+'/6 局 · '+(campaignRound%3===0?(boss?'指挥车 '+boss.hp+'/'+boss.maxHp:'指挥车战区')+' · ':'')+'战区 '+(sector+1)+'/3 · 场上敌车 '+alive+' · 待援 '+Math.max(0,quota-issued)+(engaged?'':' · 向北推进至地图标记');
}
function awardChoice(i,id,round){
 const d=drivers[i];if(!run||done||d.round!==round||!d.offers.includes(id))return;
 d.skills[id]=sharedXp;d.offers=[];
}
function drawChoice(i){
 if(!run)return;
 const d=drivers[i],panel=$('draft'),key=d.round+':'+d.offers.join();
 panel.hidden=done||!d.offers.length||(i?peerHp:hp)<=0;
 if(!panel.hidden&&chooserKey!==key){
  document.exitPointerLock?.();fire=false;keys.clear();const list=panel.querySelector('div');list.replaceChildren();
  d.offers.forEach((id,n)=>{const b=document.createElement('button');b.textContent=(n+1)+' '+cards[id][0];const small=document.createElement('small');small.textContent=cards[id][1];b.append(small);
   b.onclick=()=>{if(visiting){requestedCard=id;requestedRound=d.round}else awardChoice(0,id,d.round)};list.append(b)});
 }
 chooserKey=key;
 const pos=(i?buddy:player)?.root.position;
 const altitude=pos?Math.round(pos.y-ground(pos.z,pos.x)):0;
 $('runKit').textContent=Object.keys(d.skills).map(k=>cards[k][0]+' '+skill(i,k)+'级'+(skill(i,k)<3?'（'+(sharedXp-d.skills[k])+'/'+(skill(i,k)===1?12:30)+'）':'')).join(' · ')+(d.landing?' · 旋翼缓降':d.flight?' · 高度 '+altitude+' · 电量 '+Math.ceil(d.fuel*100)+'%':'')+('atom' in d.skills?(d.atomShots===2?' · 下一发：大蘑菇':' · 大蘑菇倒计数 '+(3-d.atomShots)):'');
}
function decorateBoss(e){
 if(e.boss)return;e.boss=true;
 const m=e.model,scale=1.5;m.root.scale.setScalar(scale);
 if(!visiting){
  m.rigid.collider(0).setHalfExtents(v(1.4*1.35,.4*scale,2.13*1.35));
  e.collider.setHalfExtents(v(1.15*scale,.42*scale,1.38*scale));e.collider.setTranslationWrtParent(v(0,.69*scale,-.05*scale));
 }
 const roof=e.model.turret;
 for(const dx of [-1.1,1.1]){box(dx,.55,0,.2,.55,1.8,0xdd9a3d,roof);box(dx,.97,.45,.22,.27,.22,0xfe5c38,roof)}
 box(0,.95,.48,1.6,.3,.24,0x994038,roof);
}
function advanceRun(crew){
 replenishAllies();
 const zone=run.sectors[sector];
 if(campaignRound>1)for(const i of [0,1])if(i===0||joined)offer(drivers[i],campaignRound-2,runSeed,i);
 if(!quota)quota=zone.count+(joined?2:0);
 if(!engaged&&crew.some(m=>m.root.position.z<=zone.z+40)&&crew.some(m=>!drivers[m===buddy?1:0].offers.length))engaged=true;
 const alive=enemies.filter(e=>e.hp>0).length;
 if(engaged&&issued<quota&&alive<3+sector+(joined?1:0)&&t>=spawnAt){
  const [x,z]=zone.pads[(issued+Math.floor(t*2))%zone.pads.length];const pad=navigate.nearest(x,z);
  const lane=navigate.nearest(x<0?-16:16,zone.z-40);
  const connected=pad===lane||navigate.route(lane,pad.x,pad.z).length>0;
  const start=connected?pad:lane;
  const slots=[start,...start.edges].filter(n=>![...enemies,...allies].some(e=>e.hp&&Math.hypot(n.x-e.model.root.position.x,n.z-e.model.root.position.z)<4)&&crew.every(m=>Math.hypot(n.x-m.root.position.x,n.z-m.root.position.z)>7));
  if(slots.length){spawnEnemy(slots[0].x,slots[0].z,enemies.length);const e=enemies.at(-1);
   e.elite=sector>0&&issued%3===2;e.maxHp=e.hp=e.elite?3+sector:2;e.cooldown=e.elite?1.8:2.8;issued++;
   if(sector===2&&issued===quota&&campaignRound%3===0){
    decorateBoss(e);e.elite=true;e.maxHp=e.hp=(campaignRound===3?10:15)+(joined?4:0);
   }
   spawnAt=t+1.6}
  else spawnAt=t+.5;
 }
 for(const e of enemies)if(!e.hp&&!e.scored){e.scored=true;sharedXp+=e.elite?6:3}
 const infantryPoints=Math.min(6-footXp,foot.takeKills());sharedXp+=infantryPoints;footXp+=infantryPoints;
 if(engaged&&issued===quota&&!enemies.some(e=>e.hp)){
  if(sector===2){finish(true);return}
  sector++;footXp=0;quota=0;issued=0;engaged=false;spawnAt=t+1.5;

 }
 drawChoice(0);
}
function markedAim(i,m,dir,normal,held){
 if(!run||!skill(i,'scan'))return normal;
 const d=drivers[i],k=skill(i,'scan'),p=m.root.position;
 if(held&&d.pingReady<=t){
  let best=-1,score=.36;
  enemies.forEach((e,n)=>{const delta=e.model.root.position.clone().sub(p),r=delta.length();if(!e.hp||r>38+k*10)return;
   const value=dir.dot(delta.normalize())-.12*r/68;if(value>score){score=value;best=n}});
  if(best>=0){d.mark=best;d.markUntil=t+2+k*.8;d.pingReady=t+7}
 }
 const e=enemies[d.mark];return held&&e?.hp&&d.markUntil>t?e.model.root.position.clone():normal;
}
function updateDeliveryTag(){
 const tag=$('deliveryTag'),now=visiting?(lastState?.arcade?.t??0):t;
 const local=visiting?1:0;
 const order=[drivers[local],drivers[1-local]].find(d=>d.markUntil>now&&enemies[d.mark]?.hp);
 tag.hidden=!order;
 if(!order)return;
 const point=enemies[order.mark].model.root.position.clone().add(v(0,2.8,0)).project(camera);
 tag.hidden=point.z< -1||point.z>1;
 tag.style.left=(point.x*.5+.5)*innerWidth+'px';tag.style.top=(.5-point.y*.5)*innerHeight+'px';
 tag.textContent='待签收 #'+String(order.mark+1).padStart(2,'0')+' · '+Math.ceil(order.markUntil-now)+'秒';
}
function action(i,key){
 if(!run||done||!(i?peerHp:hp))return;
 const d=drivers[i],m=i?buddy:player;if(!m?.rigid||d.offers.length)return;
 const rotor=skill(i,'rotor'),lift=skill(i,'lift');
 if(key==='F'&&rotor){
  if(d.flight){d.flight=0;d.landing=true;return}
  if(d.fuel>.22){(i?m.barrel:barrelCollider).setSensor(true);d.landing=false;d.flight=Math.max(dt,t);d.alt=12+rotor*2}return;
 }
 if(lift&&key===(rotor?'G':'F')&&t>=d.liftReady){
  const near=enemies.filter(e=>e.hp&&e.model.root.position.distanceTo(m.root.position)<36).sort((a,b)=>m.root.position.distanceTo(a.model.root.position)-m.root.position.distanceTo(b.model.root.position));
  const anchor=near[0]?.model.root.position;if(!anchor)return;
  near.filter(e=>e.model.root.position.distanceTo(anchor)<15).slice(0,lift).forEach(e=>{effects.lift(e.model.root.position);notifyFx('lift',e.model.root.position);e.floatEnd=t+2+lift;e.floatX=anchor.x;e.floatZ=anchor.z});
  d.liftReady=t+10;return;
 }

}
function removeConcrete(cover){
  if(!cover.alive)return;
  cover.alive=false;cover.parts.removeFromParent();world.removeCollider(cover.collider,true);
  const index=obstacles.indexOf(cover.obstacle);if(index>=0)obstacles.splice(index,1);
}
function runVehicle(i,m,input,yaw,dt){
 const d=drivers[i],giant=skill(i,'giant'),mini=skill(i,'mini');
 const cap=maxHp(i),old=m.capacity??7;
 if(cap!==old){if(i)peerHp=Math.ceil(peerHp/old*cap);else hp=Math.ceil(hp/old*cap);m.capacity=cap}
 const scale=giant?[1,2,3.4,5][giant]:mini?[1,.76,.60,.48][mini]:1;
 if(m.root.scale.x!==scale){
  const oldScale=m.root.scale.x,pos=m.rigid.translation(),width=Math.min(scale,1.35);
  // Lift the hull as it grows so the enlarged tracks start above the terrain.
  if(scale>oldScale)m.rigid.setTranslation(v(pos.x,pos.y+.85*(scale-oldScale),pos.z),true);
  m.root.scale.setScalar(scale);m.root.position.copy(m.rigid.translation());
  effects.resizeBurst(m.root.position,giant>0);notifyFx(giant?'grow':'shrink',m.root.position);
  m.rigid.collider(0).setHalfExtents(v(1.4*width,.4*scale,2.13*width));
  m.rigid.collider(1)?.setHalfExtents(v(.105*scale,.105*scale,barrelLength/2*scale));
  syncBarrelCollider(m,i?m.barrel:barrelCollider);
 }
 if(giant){
  const p=m.root.position;
  const tip=m.gun.localToWorld(v(0,0,-barrelLength));
  function touching(x,z,w,d,top){
   return (p.y-.5*scale<top+1&&Math.abs(p.x-x)<w/2+1.6*scale&&Math.abs(p.z-z)<d/2+2.4*scale)||
    (tip.y<=top+.2&&Math.abs(tip.x-x)<=w/2+.3&&Math.abs(tip.z-z)<=d/2+.3);
  }
  const concrete=giant>=2?concreteCover.filter(c=>c.alive&&touching(c.x,c.z,c.w,c.d,c.top)):[];
  for(const c of concrete){const at=v(c.x,(c.bottom+c.top)/2,c.z);removeConcrete(c);effects.rubble(at);notifyFx('rubble',at)}
  const crushed=walls.filter(w=>w.alive&&touching(w.group.position.x,w.group.position.z,w.w,w.d,w.group.position.y+w.group.children[0].scale.y));
  for(const w of crushed){w.alive=false;effects.rubble(w.group.position);notifyFx('rubble',w.group.position);w.group.removeFromParent();world.removeCollider(w.collider,true)}
  if(crushed.length||concrete.length){navigate=navigationGrid();for(const e of [...enemies,...allies])e.path=null}
 }
 m.pace=(1+.17*stack(i,'engine')+.38*mini)/(1+.20*giant);m.spring=stack(i,'spring');
 if(!d.flight&&!d.landing){d.fuel=Math.min(1,d.fuel+dt*.047);return false}
 const level=skill(i,'rotor'),p=m.rigid.translation(),height=p.y-ground(p.z,p.x);
 if(d.flight){
  d.fuel=Math.max(0,d.fuel-dt/(16+4*level));
  if(!d.fuel){d.flight=0;d.landing=true}
 }
 const support=d.landing&&world.castRay(new R.Ray(p,v(0,-1,0)),1.1*scale,true,undefined,undefined,undefined,m.rigid);
 if(d.landing&&(height<1.1*scale||support)&&Math.abs(m.rigid.linvel().y)<6){
  d.landing=false;m.turret.rotation.y=0;m.gun.rotation.x=.12;
  const collider=i?m.barrel:barrelCollider;syncBarrelCollider(m,collider);collider.setSensor(false);
  m.throttle=m.steering=0;m.belts.fill(0);return false;
 }
 const spin=d.landing?1:Math.min(1,(t-d.flight)/.65);
 m.turret.rotation.y+=dt*(30+3*level)*spin;m.gun.rotation.x=0;syncBarrelCollider(m,i?m.barrel:barrelCollider);
 const climb=Number(input.includes('Space'))-Number(input.includes('ControlLeft')||input.includes('ControlRight'));
 d.alt=T.MathUtils.clamp(d.alt+dt*climb*14,2,30+level*8);
 const forward=Number(input.includes('KeyW'))-Number(input.includes('KeyS')),side=Number(input.includes('KeyD'))-Number(input.includes('KeyA'));
 const stick=Math.max(1,Math.hypot(forward,side)),speed=(12+level*2)*spin/stick,vel=m.rigid.linvel();
 const vertical=d.landing?-Math.min(8,Math.max(1.6,height*.9)):T.MathUtils.clamp((d.alt-height)*2,-9,14);
 const vx=T.MathUtils.damp(vel.x,(-Math.sin(yaw)*forward+Math.cos(yaw)*side)*speed,2,dt);
 const vz=T.MathUtils.damp(vel.z,(-Math.cos(yaw)*forward-Math.sin(yaw)*side)*speed,2,dt);
 const margin=Math.max(4,(barrelLength+1.6)*scale);
 m.rigid.setLinvel(v(T.MathUtils.clamp(vx,-bounds.half+margin-p.x,bounds.half-margin-p.x),
  spin<.8?vel.y:T.MathUtils.damp(vel.y,vertical+.27,5,dt),
  T.MathUtils.clamp(vz,bounds.north+margin-p.z,bounds.south-margin-p.z)),true);
 // Bank into the pilot's input and turn the fuselage independently of the rotor.
 const desired=new T.Quaternion().setFromEuler(new T.Euler(-forward*.21*spin,yaw,-side*.32*spin,'YXZ'));
 const error=desired.multiply(new T.Quaternion().copy(m.rigid.rotation()).invert());
 const sign=error.w<0?-1:1;
 m.rigid.setAngvel(v(error.x,error.y,error.z).multiplyScalar(5*sign*spin),true);
 m.touches.fill(false);
 if(spin>.8&&Math.floor(t*60)%5===0)effects.jet(m.root.position);
 return true;
}
function airFire(i,m,dir){
 const d=drivers[i];if(t<d.heat||t-d.flight<.65)return;
 const p=m.root.position.clone().add(v(0,.55,0)).addScaledVector(dir,1.8),obj=mesh(tracerGeometry,0xffcc68,...p.toArray());obj.scale.setScalar(.5);
 shells.push({obj,velocity:dir.clone().multiplyScalar(102),friendly:true,source:m,air:true,life:1.6});
 effects.smallArms(p,p.clone().addScaledVector(dir,2));d.burst=(d.burst??0)+1;d.heat=t+(d.burst%3===0?1.9:.14);
}
function smallMushroom(p){effects.mushroom(p,false);notifyFx('smallMushroom',p)}
function areaNuke(p,k){
 effects.mushroom(p);notifyFx('mushroom',p);
 for(const e of enemies){
  const r=e.model.root.position.distanceTo(p);if(!e.hp||r>6+2*k)continue;
  e.hp=Math.max(0,Math.round((e.hp-(r<3?3+.3*k:1+.25*k))*10)/10);if(!e.hp){destroyVehicle(e.model);if(locked===e)locked=null}
 }
 for(const w of walls)if(w.alive&&w.group.position.distanceTo(p)<5+k){w.alive=false;w.group.removeFromParent();world.removeCollider(w.collider,true)}
 navigate=navigationGrid();for(const e of [...enemies,...allies])e.path=null;
}
function replenishAllies(){
 if(t>=nextSupport){
  nextSupport=t+32;
  if(allies.filter(a=>a.hp>0).length<4){
   const pads=[[-24,24],[20,32],[-20,36],[32,28]];
   const vehicles=[player,buddy,...allies.map(a=>a.model),...enemies.map(a=>a.model)];
   for(let i=0;i<pads.length;i++){
    const [x,z]=pads[supportIndex++%pads.length],pad=navigate.nearest(x,z-(run?sector*108:0));
    if(vehicles.some(m=>m?.rigid&&Math.hypot(m.root.position.x-pad.x,m.root.position.z-pad.z)<5))continue;
    spawnEnemy(pad.x,pad.z,allies.length,true);break;
   }
  }
 }
}
function defenseMission(){
 replenishAllies();
 if(wave&&enemies.some(e=>e.hp>0))return;
 if(wave===3){finish(true);return}
 if((nextWave-=dt)>0)return;
 wave++;nextWave=4;
 const lanes=wave===1?[-32,6,30]:wave===2?[-34,31,3,-16]:[-32,0,31,-18,18];
 if(joined)lanes.push(wave%2?7:-7);
 lanes.forEach((x,i)=>spawnEnemy(x,(wave===1?-44:wave===2?-64:-57)-i*4,enemies.length));
}
const tasks=['击碎前方三面砖墙','沿坡道穿过第一道门架','击破两辆巡逻守卫','穿过尽头的撤离门'];
let previousYaw=0,previousPitch=0;
function atGate(z){
 return [hp>0?player:null,joined&&peerHp>0?buddy:null].some(m=>m&&m.root.position.z<=z&&Math.abs(m.root.position.x)<8);
}
function damageSmoke(){
 if(done)return;
 const emit=(model,health,max)=>{if(model&&health>0&&health<=max*.5&&model.root.visible)effects.damageSmoke(model,health/max,dt)};
 emit(player,visiting?lastState?.host?.[4]:hp,maxHp(0));
 emit(buddy,visiting?lastState?.peerHp:peerHp,maxHp(1));
 for(const e of enemies)emit(e.model,e.hp,2);
}
function tick(){
 effects.update(dt);if(done)return;t+=dt;cooldown=cooldown<=dt+1e-8?0:cooldown-dt;
 if(arcade){
  arcade.update(t,[hp>0?player:null,joined&&peerHp>0?buddy:null],enemies);
  setArcadeHud(arcadeHud(0));
 }
 const speed=drive(),p=player.root.position;
 const forward=v(0,0,-1).applyQuaternion(player.root.quaternion),yaw=Math.atan2(-forward.x,-forward.z);
 if(!$('stab').checked)heading+=Math.atan2(Math.sin(yaw-previousYaw),Math.cos(yaw-previousYaw));
 const hullPitch=Math.asin(T.MathUtils.clamp(forward.y,-1,1));
 if(!$( 'stab' ).checked)elevation=T.MathUtils.clamp(elevation+hullPitch-previousPitch,-.7,.48);
 previousPitch=hullPitch;previousYaw=yaw;if(hp>0)aim();if(joined&&peerHp>0)peerAim();if(stage===2||defense)ai();projectiles();if(done)return;
 if(defense){
  const crew=[hp>0?player:null,joined&&peerHp>0?buddy:null].filter(Boolean);
  foot.update(t,dt,[...crew,...allies.filter(a=>a.hp).map(a=>a.model),...enemies.filter(a=>a.hp).map(a=>a.model)],crew);
  baseMachineGun();
  if(run){advanceRun(crew)}else if(mission){
   const won=mission.update(crew,dt);
   if(won){$('mission').textContent=operation.success;finish(true);return}
   if(!wave&&mission.goals.some(g=>g.done)){
    wave=1;operation.reserve.forEach(([x,z])=>spawnEnemy(x,z,enemies.length));
    for(const a of allies)a.path=null;
   }
  }else defenseMission();
 }
 else {
 if(stage===0&&walls.every(w=>!w.alive))stage=1;
 if(stage===1&&atGate(-40))stage=2;
 if(stage===2&&enemies.every(e=>e.hp<=0))stage=3;
 if(stage===3&&atGate(-88))finish(true);
 }
 if(!hp&&joined&&buddy?.rigid){
  camera.position.copy(buddy.root.position).add(v(0,4.2,8));camera.lookAt(buddy.root.position);camera.updateMatrixWorld();
 }
 if(p.y< -5&&hp>0){hp=0;destroyVehicle(player);if(!joined||peerHp<=0)finish(false)}
 if(buddy?.rigid&&peerHp>0&&buddy.root.position.y< -5){peerHp=0;destroyVehicle(buddy);if(hp===0)finish(false)}
 $('mission').textContent=run?runLabel():mission?mission.label():defense?(wave?'守卫前哨 · 第 '+wave+'/3 波':'友军就位 · 首波将至')+' · 基地 '+baseHp+'/6 · 敌车 '+enemies.filter(e=>e.hp>0).length+' · 友军 '+allies.filter(e=>e.hp>0).length:(stage+1)+' / 4　'+tasks[stage];
 $('status').textContent='装甲　'+hp+' / '+maxHp(0)+'　｜　'+(cooldown>0?'装填 '+cooldown.toFixed(1)+' s':'就绪')+(blocked?'　炮管受阻':'')+(noticeUntil>t?'　'+hitNotice:'');
 $('dashboard').textContent=Math.round(Math.abs(speed)*3.6)+' km/h　｜　炮管 '+(player.gun.rotation.x/rad).toFixed(1)+'°　｜　'+(run?'荒原远征':operation?operation.title:defense?'守卫前哨':stage===0?'砖靶 '+walls.filter(w=>!w.alive).length+' / 3':stage===2?'守卫 '+enemies.filter(e=>e.hp>0).length:'山道试炼');
 sun.position.set(p.x-28,p.y+55,p.z+18);sun.target.position.copy(p);
}
function peerAim(){
 const m=buddy,c=peerInput;if(!m?.rigid)return;
 peerCooldown=Math.max(0,peerCooldown-dt);
 peerAnchor.lerp(m.root.position,1-Math.exp(-dt*8));
 const dir=v(-Math.sin(c.heading)*Math.cos(c.elevation),Math.sin(c.elevation),-Math.cos(c.heading)*Math.cos(c.elevation));
 const eye=peerAnchor.clone().add(chaseOffset(m,c.heading));
 const sight=sightDepth(eye,dir,m.rigid);
 const origin=m.gun.getWorldPosition(v());
 const aimPoint=markedAim(1,m,dir,eye.addScaledVector(dir,sight??110),c.precise);
 if(run&&(drivers[1].flight||drivers[1].landing)){peerMarker=null;peerImpact=null;if(drivers[1].flight&&c.fire&&t-lastInput<.6)airFire(1,m,aimPoint.clone().sub(m.root.position).normalize());return}
 const local=aimPoint.sub(origin).normalize().applyQuaternion(m.root.quaternion.clone().invert());
 turnBarrel(Math.atan2(-local.x,-local.z),T.MathUtils.clamp(Math.asin(local.y),-.32,.64),m,c.yaw,c.pitch);
 const bore=v(0,0,-1).applyQuaternion(m.gun.getWorldQuaternion(new T.Quaternion()));
 const muzzle=m.gun.localToWorld(v(0,0,-barrelLength));
 peerMarker=muzzle.clone().addScaledVector(bore,Math.max(6,sight??60)).toArray();
 peerImpact=(!defense&&stage===0?practiceImpact(muzzle,bore,m.rigid):null)?.toArray()??null;
 if(c.fire&&t-lastInput<.6&&!peerBlocked&&peerCooldown<1e-6){
  shot(muzzle,bore,true,m);peerCooldown=reloadFor(1);
 }
}
function pose(m,health){
 if(!m?.rigid)return null;
 return [m.root.position.toArray(),m.root.quaternion.toArray(),m.turret.rotation.y,m.gun.rotation.x,health,m.belts,m.wheels.map(w=>w.position.y),m.kickTime,v().copy(m.rigid.linvel()).toArray(),m.revealedUntil??0,m.root.scale.x,m.root.scale.y];
}
function broadcast(){
 room.send({type:'state',runState:run?{drivers,campaignRound,boss:enemies.findIndex(e=>e.boss),sector,sharedXp,quota,issued,engaged,concrete:concreteCover.map(c=>c.alive)}:null,operationState:mission?.snapshot(),gunPose:baseGun?[gunMount.rotation.y,baseGun.rotation.x]:null,infantry:foot?.snapshot(),arcade:arcade?.snapshot(t),arcadeHud:arcade?arcadeHud(1):'',stage,wave,baseHp,outcome,mission:$('mission').textContent,
  host:pose(player,hp),peer:pose(buddy,peerHp),peerHp,peerCooldown,peerBlocked,peerMarker,peerImpact,notice:noticeUntil>t?hitNotice:'',
  friends:allies.map(e=>pose(e.model,e.hp)),targets:enemies.map(e=>pose(e.model,e.hp)),walls:walls.map(w=>w.alive),
  rounds:shells.map(s=>[s.obj.position.toArray(),s.obj.quaternion.toArray(),!!s.drone]),events});
 events=[];
}
const guestRounds=[];
function copyPose(m,data,airborne=false){
 if(!m)return;
 m.root.visible=!!data;if(!data)return;
 m.root.scale.setScalar(data[10]??1);m.root.scale.y=data[11]??m.root.scale.x;m.revealedUntil=data[9]??0;
 m.root.position.fromArray(data[0]);m.root.quaternion.fromArray(data[1]);m.turret.rotation.y=data[2];m.gun.rotation.x=data[3];
 data[6].forEach((y,i)=>m.wheels[i].position.y=y);
 animateTracks(m,...data[5],.05);terrain.print(m,airborne?[false,false]:[true,true]);
 for(const part of m.gun.children)part.position.z=data[7]<.46?.20*Math.sin(Math.PI*data[7]/.46):0;
 if(data[4]===0&&!m.burned){m.burned=true;effects.wreck(m,()=>{})}
}
function receiveState(s){
 if(!buddy)startBuddy();
 joined=false;lastState=s;stage=s.stage;baseHp=s.baseHp;
 if(s.peer){
  const axis=v(0,0,-1).applyQuaternion(new T.Quaternion().fromArray(s.peer[1]));
  const yaw=Math.atan2(-axis.x,-axis.z),pitch=Math.asin(T.MathUtils.clamp(axis.y,-1,1));
  if(!$('stab').checked){heading+=Math.atan2(Math.sin(yaw-previousYaw),Math.cos(yaw-previousYaw));elevation=T.MathUtils.clamp(elevation+pitch-previousPitch,-.7,.48)}
  previousYaw=yaw;previousPitch=pitch;
 }
 if(run&&s.runState){const r=s.runState;campaignRound=r.campaignRound;r.concrete?.forEach((alive,i)=>{if(!alive)removeConcrete(concreteCover[i])});sector=r.sector;sharedXp=r.sharedXp;quota=r.quota;issued=r.issued;engaged=r.engaged;drivers[0]=r.drivers[0];drivers[1]=r.drivers[1];peerHp=s.peerHp;drawChoice(1)}
 copyPose(player,s.host,drivers[0].flight||drivers[0].landing);
 copyPose(buddy,s.peer,drivers[1].flight||drivers[1].landing);
 if(mission&&s.operationState)mission.receive(s.operationState);
 if(baseGun&&s.gunPose){[gunMount.rotation.y,baseGun.rotation.x]=s.gunPose}
 if(foot&&s.infantry)foot.receive(s.infantry,s.arcade.t);
 if(arcade&&s.arcade){arcade.receive(s.arcade,[player,buddy]);setArcadeHud(s.arcadeHud)}
 s.friends.forEach((data,i)=>{if(!allies[i])spawnEnemy(0,24,i,true);allies[i].hp=data?.[4]??0;copyPose(allies[i].model,data)});
 s.targets.forEach((data,i)=>{
  if(!enemies[i])spawnEnemy(0,-65,i);
  if(s.runState?.boss===i)decorateBoss(enemies[i]);enemies[i].hp=data?.[4]??0;enemies[i].motion=v().fromArray(data?.[8]??[0,0,0]);copyPose(enemies[i].model,data);
 });
 s.walls.forEach((alive,i)=>{walls[i].group.visible=alive});
 s.rounds.forEach(([p,q,drone],i)=>{
  if(!guestRounds[i])guestRounds.push(mesh(shellGeo,0xa78b62,0,0,0));
  const round=guestRounds[i];round.geometry=drone?bombGeometry:shellGeo;round.material=mat(drone?0xa37342:0xa78b62);
  round.position.fromArray(p);guestRounds[i].quaternion.fromArray(q);
 });
 while(guestRounds.length>s.rounds.length)guestRounds.pop().removeFromParent();
 for(const [kind,p,d] of s.events){
  if(kind==='shot')effects.flash(v().fromArray(p),v().fromArray(d));
  if(kind==='parry')effects.parry(v().fromArray(p),v().fromArray(d));
  if(kind==='smallArms'||kind==='baseBurst')effects[kind](v().fromArray(p),v().fromArray(d),kind==='smallArms');
  if(kind==='rubble')effects.rubble(v().fromArray(p));
  if(kind==='mushroom'||kind==='lift')effects[kind](v().fromArray(p));
  if(kind==='parcel')effects.parcel(v().fromArray(p));
  if(kind==='grow'||kind==='shrink')effects.resizeBurst(v().fromArray(p),kind==='grow');
  if(kind==='smallMushroom')effects.mushroom(v().fromArray(p),false);
  if(kind==='impact')effects.impact(v().fromArray(p));
 }
 $('mission').textContent=s.mission;
 $('status').textContent='装甲 '+s.peerHp+'/'+maxHp(1)+'　｜　'+(s.peerCooldown>0?'装填 '+s.peerCooldown.toFixed(1)+' s':'就绪')+(s.peerBlocked?'　炮管受阻':'')+(s.notice?'　'+s.notice:'');
 $('dashboard').textContent='2 号车　｜　炮管 '+((s.peer?.[3]??0)/rad).toFixed(1)+'°　｜　队友装甲 '+(s.host?.[4]??0)+'/'+maxHp(0);
 if(s.outcome!==null&&!done)finish(s.outcome);
}
const room=roomLink(startBuddy,()=>{
 peerPress=0;peerAction=0;drivers[1]={...newDriver(),skills:drivers[1].skills,round:drivers[1].round,offers:drivers[1].offers,buff:drivers[1].buff};arcade?.resetPeer();joined=false;peerInput.fire=false;peerInput.keys=[];
 if(buddy?.rigid&&peerHp>0){world.removeRigidBody(buddy.rigid);buddy.rigid=null;buddy.root.removeFromParent();buddy=null}
 if(!hp&&!done)finish(false);
},m=>{
 if(!Array.isArray(m.keys)||![m.heading,m.elevation,m.yaw,m.pitch].every(Number.isFinite))return;
 peerInput={precise:m.precise===true,keys:m.keys.slice(0,8),heading:m.heading,elevation:T.MathUtils.clamp(m.elevation,drivers[1].flight?-1.36:-.7,.48),fire:m.fire===true,yaw:T.MathUtils.clamp(m.yaw,10,50),pitch:T.MathUtils.clamp(m.pitch,5,28)};
 if(Number.isSafeInteger(m.defensePress)&&m.defensePress>peerPress){peerPress=m.defensePress;if(peerHp>0&&!done)arcade?.activate(1,t)}
 if(run&&peerHp>0){
  awardChoice(1,m.choice,m.round);
  if(Number.isSafeInteger(m.action)&&m.action>peerAction){peerAction=m.action;if(['F','G','H'].includes(m.actionKey))action(1,m.actionKey)}
 }
 lastInput=t;
},receiveState);
function guestTick(){
 effects.update(dt);if(!lastState)return;
 const local=lastState.peer?.[4]>0?buddy:player;
 if(run&&Math.floor(performance.now()*.06)%5===0)for(const [i,m] of [player,buddy].entries())if(m&&drivers[i].flight)effects.jet(m.root.position);
 cameraAnchor.lerp(local.root.position,1-Math.exp(-8*dt));
 const dir=v(-Math.sin(heading)*Math.cos(elevation),Math.sin(elevation),-Math.cos(heading)*Math.cos(elevation));
 camera.position.copy(cameraAnchor).add(chaseOffset(local,heading));camera.lookAt(camera.position.clone().add(dir));camera.updateMatrixWorld();
 if(lastState.peerMarker)place('bore',v().fromArray(lastState.peerMarker));else $('bore').hidden=true;
 if(locked&&!spotted(buddy,locked))locked=null;
 if(locked?.hp>0){const flight=buddy.root.position.distanceTo(locked.model.root.position)/playerShotSpeed;place('lead',locked.model.root.position.clone().addScaledVector(locked.motion,flight).add(v(0,.4+1.5*flight*flight,0)))}else $('lead').hidden=true;
 if(lastState.peerImpact)place('impact',v().fromArray(lastState.peerImpact));else $('impact').hidden=true;sun.position.copy(local.root.position).add(v(-28,55,18));sun.target.position.copy(local.root.position);
}
function networkTick(){
 if(visiting)guestTick();else tick();
 damageSmoke();
 if(++netClock%3!==0||!room.paired)return;
 if(visiting)room.send({type:'input',choice:requestedCard,round:requestedRound,action:localAction,actionKey,precise,defensePress,keys:[...keys],heading,elevation,fire,yaw:+$('yaw').value,pitch:+$('pitch').value});
 else broadcast();
}
const drawRadar=makeRadar($('radar'),bounds,obstacles);
const drawAtlas=makeRadar($('atlas'),bounds,obstacles,defense?ground:null);
const mapPanel=$('mapPanel');
let reports=[],nextReport=0;
function toggleMap(open){
 mapPanel.hidden=!open;
 if(open){fire=false;precise=false;keys.clear();document.exitPointerLock?.();$('closeMap').focus()}
}
$('openMap').onclick=()=>toggleMap(true);$('closeMap').onclick=()=>toggleMap(false);
let precise=false;
const canvas=renderer.domElement;
canvas.addEventListener('pointerdown',()=>{if($('audioOn').checked)sound.enable().catch(()=>{})});
$('audioOn').onchange=()=>{if($('audioOn').checked)sound.enable().catch(()=>{})};
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('mousedown',e=>{if(e.button===2&&document.pointerLockElement===canvas)precise=true});
addEventListener('mouseup',e=>{if(e.button===2)precise=false});
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==canvas)precise=false});

canvas.addEventListener('mousedown',e=>{if(done||e.button!==0)return;if(document.pointerLockElement!==canvas){canvas.requestPointerLock()?.catch(()=>{});return}fire=true});
addEventListener('mouseup',()=>fire=false);
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==canvas){fire=false;keys.clear()}});
addEventListener('blur',()=>{keys.clear();fire=false});
addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas){const sensitivity=precise ? .42 : 1;heading-=e.movementX*.0024*sensitivity;elevation=T.MathUtils.clamp(elevation-e.movementY*.002*sensitivity,drivers[visiting?1:0].flight?-1.36:-.7,.48)}});
addEventListener('keydown',e=>{
 if(!e.repeat&&e.code==='KeyM'){toggleMap(mapPanel.hidden);e.preventDefault();return}
 if(!mapPanel.hidden){if(e.code==='Escape')toggleMap(false);return}
 if(e.target instanceof HTMLInputElement)return;
 if(e.code==='Space')e.preventDefault();keys.add(e.code);
 if(e.repeat)return;
 if(run&&!$('draft').hidden&&/^Digit[123]$/.test(e.code)){$('draft').querySelectorAll('button')[Number(e.code.at(-1))-1]?.click();return}
 if(run&&['KeyF','KeyG'].includes(e.code)){actionKey=e.code.at(-1);if(visiting)localAction++;else action(0,actionKey)}
 if(e.code==='KeyE'&&arcade&&!done){if(visiting)defensePress++;else if(hp>0)arcade.activate(0,t)}
 if(e.code==='KeyR')restartLevel();
 if(e.code==='KeyQ'&&(stage===2||defense||visiting)){locked=locked?null:enemies.filter(a=>spotted(visiting?buddy:player,a)).sort((a,b)=>a.model.root.position.distanceTo(camera.position)-b.model.root.position.distanceTo(camera.position))[0]}
});
addEventListener('keyup',e=>keys.delete(e.code));
if(run){document.title='荒原远征';document.querySelector('aside h1').textContent='荒原远征'}
function restartLevel(){
 if(run&&visiting&&done&&outcome)location.assign('/');
 else if(run&&!visiting)location.assign('/?level=assault');
 else location.reload();
}
document.querySelector('dialog button').onclick=restartLevel;
for(const input of document.querySelectorAll('input[type=range]'))input.oninput=()=>input.nextElementSibling.value=input.value;
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)}
resize();addEventListener('resize',resize);
let last=performance.now(),acc=0;
renderer.setAnimationLoop(now=>{acc+=Math.max(0,Math.min(.12,(now-last)/1000));last=now;while(acc>=dt){networkTick();acc-=dt}const fov=precise?32:59;
 if(Math.abs(camera.fov-fov)>.02){camera.fov+=(fov-camera.fov)*.23;camera.updateProjectionMatrix()}
 const local=visiting?buddy:player;
 if(run)updateDeliveryTag();
 if(defense&&local)for(const e of enemies){
  if(!e.hp)continue;
  const p=e.model.root.position;
  e.model.root.visible=!acrossClosedDivider(local.root.position,p)&&(!inGrass(p.x,p.z)||spotted(local,e));
 }
 const visibleFoes=enemies.filter(e=>local&&spotted(local,e));
 const chart={objectives:run?[{x:0,z:run.sectors[sector].z,label:String(sector+1)}]:mission?.markers(),grass:defense?grassTiles:[],walls,base,local,friends:[...allies.filter(a=>a.hp>0).map(a=>a.model),visiting?player:buddy],
  foes:visibleFoes.filter(e=>e.model.root.position.distanceTo(local.root.position)<62).map(e=>e.model)};
 drawRadar(chart);
 if(now>=nextReport&&local){
  nextReport=now+3500;reports=[];
  for(const e of enemies){
   if(!e.hp||visibleFoes.includes(e))continue;
   const p=e.model.root.position,x=Math.round(p.x/16)*16,z=Math.round(p.z/16)*16;
   if(!reports.some(([cx,cz])=>cx===x&&cz===z))reports.push([x,z]);
  }
 }
 if(!mapPanel.hidden){
  const units=foot?.troops.filter(u=>u.hp&&u.friendly).map(u=>({...u.root.position,friendly:true}))??[];
  drawAtlas({...chart,large:true,foes:visibleFoes.map(e=>e.model),reports,infantry:units});
 }
 $('status').style.setProperty('--armor',((visiting?lastState?.peerHp??playerMaxHp:hp)/maxHp(visiting?1:0)*100)+'%');
 const loading=visiting?lastState?.peerCooldown??0:cooldown;
 $('bore').style.borderColor=loading>0?'#ffc777':'#e1ffe4';
 $('status').style.setProperty('--loaded',((1-loading/reloadFor(visiting?1:0))*100)+'%');
 const belts=visiting?lastState?.peer?.[5]:player.belts;
 sound.running(belts?(Math.abs(belts[0])+Math.abs(belts[1]))/2:0, !done&&(visiting?lastState?.peerHp:hp)>0,$('audioOn').checked);
 if(flag){
  const pos=flag.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){const x=pos.getX(i);pos.setZ(i,x*.14*Math.sin(x*1.55-now*.005)+x*.06*Math.sin(x*2.7-now*.008))}
  pos.needsUpdate=true;
 }
 foot?.render();animateValley?.(now*.001);renderer.render(scene,camera)});
