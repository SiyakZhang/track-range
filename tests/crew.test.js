import test from 'node:test';
import assert from 'node:assert/strict';
import {cards,newDriver,offer} from '../rogue.js';
import {createServer} from 'vite';
import {chromium} from 'playwright-core';

// Step the real simulation and exchange real WebSocket packets, independently
// of how the browser throttles background WebGL tabs in CI.
function fixture(){
 renderer.setAnimationLoop(null);
 let supportShots=0;const fireShell=shot;
 shot=(...args)=>{if(allies.some(a=>a.model===args[3]))supportShots++;return fireShell(...args)};
 window.probe={
  step(n){for(let i=0;i<n;i++)networkTick()},
  state(){return {supportShots,joined,paired:room.paired,peerZ:buddy?.root.position.z,input:peerInput.keys,
   warm:peerCooldown,stage,wave,baseHp,done,outcome,walls:walls.map(w=>w.alive),units:enemies.map(e=>[e.hp,e.model.root.position.toArray(),e.leg,e.target===base,e.target===player,e.gas,e.turn]),friendHp:allies.map(a=>a.hp),snapshot:lastState}},
  expedition(){
   return {sector,round:campaignRound,seed:runSeed,skills:drivers.map(d=>Object.keys(d.skills)),quota,issued};
  },
  clearExpedition(){
   const counts=[];let bossHp=0;
   for(let zone=0;zone<3;zone++){
    player.root.position.set(-16,1,run.sectors[zone].z);
    advanceRun([player]);awardChoice(0,drivers[0].offers[0],drivers[0].round);
    let cleared=0;
    for(let frame=0;frame<150&&!done&&sector===zone;frame++){
     t+=2;advanceRun([player]);
     for(const e of enemies)if(e.hp){if(e.boss)bossHp=e.maxHp;e.hp=0;destroyVehicle(e.model);cleared++}
    }
    counts.push(cleared);
   }
   return {counts,outcome,bossHp};
  },
  playBuild(order){
   function check(ok,what){if(!ok)throw Error(order.join('/')+' sector '+sector+': '+what)}
   const d=drivers[0];
   for(let zone=0;zone<3;zone++){
    const z=run.sectors[zone].z,at=v(-16,ground(z,-16)+1,z);
    body.setTranslation(at,true);player.root.position.copy(at);body.setLinvel(v(),true);
    campaignRound=zone+2;advanceRun([player]);check(d.offers.includes(order[zone]),'card missing');
    awardChoice(0,order[zone],zone);t+=2;advanceRun([player]);
    const target=enemies.find(e=>e.hp>0);check(target,'no enemy');
    const near=player.root.position.clone().add(v(0,0,-9));
    target.model.root.position.copy(near);target.model.rigid.setTranslation(near,true);
    world.step();runVehicle(0,player,[],0,dt);
    if('giant' in d.skills)check(hp===maxHp(0)&&player.root.scale.y>1,'giant');
    if('mini' in d.skills)check(reloadFor(0)<2&&body.collider(0).halfExtents().x<1.4,'mini');
    if('scan' in d.skills){
     d.pingReady=0;markedAim(0,player,v(0,0,-1),v(),true);check(enemies[d.mark]===target,'scan');
    }
    arcade.update(t,[player,null],enemies);
    if('drone' in d.skills)check(arcade.snapshot(t).drones[0],'drone launch');
    if('lift' in d.skills){action(0,'rotor' in d.skills?'G':'F');check(target.floatEnd>t,'lift')}
    if('rotor' in d.skills){
     action(0,'F');t+=.8;check(runVehicle(0,player,['Space'],0,dt),'flight');
     airFire(0,player,v(0,0,-1));check(shells.at(-1)?.air,'air burst');action(0,'F');check(!d.flight,'landing');
    }
    if('atom' in d.skills){
     d.atomShots=2;shot(near.clone().add(v(0,0,4)),v(0,0,-1),true,player);
     check(shells.at(-1).nuke&&d.atomShots===0,'charged shell');const oldHp=target.hp;
     for(let j=0;j<12;j++)projectiles();check(target.hp<oldHp,'blast damage');
    }
    if(zone===2){
     const before=d.buff;let clock=10000;
     for(let spring=0;spring<=2;spring++)for(let engine=0;engine<=2;engine++)
      for(let reload=0;reload<=2;reload++)for(let charge=0;charge<=2;charge++){
       d.buff={spring,engine,reload,charge};runVehicle(0,player,[],0,dt);
       const mini=skill(0,'mini'),giant=skill(0,'giant');
       check(player.spring===spring&&Math.abs(player.pace-(1+.17*engine+.38*mini)/(1+.2*giant))<1e-9,'handling stacks');
       check(Math.abs(reloadFor(0)-2/(1+.16*reload+.08*mini))<1e-9,'reload stack');
       clock+=24;arcade.activate(0,clock);check(arcade.protect(0,clock)==='parry','shield');
       const ready=clock+6/(1+.22*charge);
       arcade.activate(0,ready-.01);check(!arcade.protect(0,ready-.01),'early shield');
       arcade.activate(0,ready+.01);check(arcade.protect(0,ready+.01)==='parry','shield recharge');
      }
     d.buff=before;
    }
    // Fast-forward the remaining engagements; keep the real reserve, XP and victory logic.
    for(let frame=0;frame<200&&sector===zone&&!done;frame++){
     for(const e of enemies)if(e.hp){e.hp=0;destroyVehicle(e.model)}
     t+=2;advanceRun([player]);
    }
    check(zone===2?outcome===true:sector===zone+1,'progression');
   }
   return Object.keys(d.skills);
  },
  stageDelivery(){
   drivers[0].skills={drone:sharedXp};drivers[1].skills={scan:sharedXp};drivers.forEach(d=>d.offers=[]);
   while(enemies.length<2)spawnEnemy(-16,-18,enemies.length);
   for(const [m,x,z] of [[player,-16,-34],[buddy,-16,-34],[enemies[0].model,-7,-34],[enemies[1].model,-16,-55]]){
    const p=v(x,ground(z,x)+1,z);m.root.position.copy(p);m.rigid.setTranslation(p,true);m.rigid.setLinvel(v(),true);
   }
   world.step();peerAnchor.copy(buddy.root.position);drivers[1].pingReady=0;
  },
  scanReceived(){return peerInput.precise&&peerInput.heading===0&&peerInput.elevation===0},
  sendScan(){heading=0;elevation=0;precise=true},
  deliveryResult(){
   peerAim();const marked=drivers[1].mark;
   for(let frame=0;frame<600;frame++){
    arcade.update(t+frame/60,[player,buddy],enemies);
    const parcel=shells.find(s=>s.drone);if(parcel)return {marked,delivered:enemies.indexOf(parcel.order)};
   }
   return {marked,delivered:-1};
  },
  mushroomCycle(){
   world.step();
   const d=drivers[0];d.skills.atom=0;const order=[];
   for(let j=0;j<6;j++){shot(v(0,6,12),v(0,-1,0),true,player);order.push(shells.at(-1).nuke);for(let n=0;n<40;n++)projectiles()}
   const count=name=>scene.children.filter(o=>o.name===name).length,initial=[count('mushroom-small'),count('mushroom-large')];
   for(let j=0;j<180;j++)effects.update(dt);
   const lingering=[count('mushroom-small'),count('mushroom-large')];for(let j=0;j<360;j++)effects.update(dt);
   return {order,initial,lingering,remaining:count('mushroom-large')};
  },
  giantLanding(){
   sharedXp=34;drivers[0].skills={giant:0,rotor:30};drivers[0].offers=[];
   function sim(n,input){keys.clear();input.forEach(k=>keys.add(k));for(let j=0;j<n;j++){t+=dt;drive();heading=0;elevation=-.21;aim()}}
   sim(180,['Space']);action(0,'F');sim(260,['Space','KeyS']);action(0,'F');sim(540,[]);
   const z=player.root.position.z;sim(300,['KeyW']);
   return {travel:z-player.root.position.z,pitch:player.root.rotation.x,tracks:player.touches,solid:!barrelCollider.isSensor()};
  },
  helicopterTrial(){
   const d=drivers[0];d.skills.rotor=sharedXp;d.offers=[];action(0,'F');
   function frames(n,input){
    for(let j=0;j<n;j++){
     t+=dt;if(!runVehicle(0,player,input,0,dt))applyDrive(player,0,0,true);
     world.step();syncVehicle(player);
    }
   }
   const parts=player.turret.children.length;frames(250,['Space','KeyD']);const peak=player.root.position.y,bank=player.root.rotation.z,deployed=Math.abs(player.turret.rotation.y)>Math.PI*8&&player.turret.children.length===parts;
   frames(120,[]);const drift=Math.hypot(body.linvel().x,body.linvel().z),hover=player.root.position.y;
   action(0,'F');frames(650,[]);return {peak,bank,deployed,drift,hover,landed:!d.landing&&!d.flight,y:player.root.position.y};
  },
  assaultFirefight(){
   world.step();
   let volleys=0;effects.smallArms=()=>{volleys++};
   const friends=foot.troops.filter(u=>u.friendly),foes=foot.troops.filter(u=>!u.friendly);
   const soldier=foes[0];foot.damage(soldier);foot.damage(soldier);let respawned=false;
   for(let i=0;i<900;i++){foot.update(i*dt,dt,[],[player]);if(soldier.hp>0)respawned=true}
   foot.render();return {friends:friends.length,foes:foes.length,volleys,respawned,snapshot:foot.snapshot().length};
  },
  openingFormation(){
   let gap=Infinity;
   for(let j=0;j<900;j++){
    tick();
    const pts=[player,...allies.map(a=>a.model)].map(m=>m.root.position);
    for(let n=0;n<pts.length;n++)for(let k=n+1;k<pts.length;k++)gap=Math.min(gap,pts[n].distanceTo(pts[k]));
   }
   return gap;
  },
  driveThroughConcrete(){
   const c=concreteCover[0],at=v(c.x,ground(c.z+10,c.x)+1,c.z+10);
   body.setTranslation(at,true);body.setRotation(new T.Quaternion(),true);body.setLinvel(v(),true);
   syncVehicle(player);drivers[0].skills.giant=0;sharedXp=12;keys.add('KeyW');
   for(let frame=0;frame<900;frame++){
    drive();if(player.root.position.z<c.z-5)break;
   }
   return {passed:player.root.position.z<c.z-5,removed:!c.alive,y:player.root.position.y};
  },
  concreteCheck(destroy){
   const c=concreteCover[0],handle=c.collider.handle;
   if(destroy){
    const at=v(c.x,ground(c.z,c.x)+1,c.z+5.9);player.root.position.copy(at);body.setTranslation(at,true);
    drivers[0].skills.giant=sharedXp;runVehicle(0,player,[],0,dt);
    if(!c.alive)throw Error('rank one broke concrete');
    sharedXp+=12;runVehicle(0,player,[],0,dt);
   }
   return {alive:c.alive,mesh:!!c.parts.parent,collider:!!world.getCollider(handle),obstacle:obstacles.includes(c.obstacle)};
  },
  courier(level,timeout,marker=0){
   const driver=newDriver(),flights=[],crashes=[];
   const client={root:new T.Group()},targets=[0,1].map(x=>({hp:2,model:{root:new T.Group()}}));
   targets[0].model.root.position.x=5;targets[1].model.root.position.x=18;
   const crew=[driver,newDriver()];if(marker!==null){crew[marker].mark=1;crew[marker].markUntil=4}
   const system=createArcade({scene:new T.Scene(),ground:()=>0,box,drivers:crew,prizeList:[],skill:()=>level,stack:()=>0,canSee:()=>true,
    launch:(pos,m,target)=>{flights.push(target===targets[1]);if(!timeout)target.hp=0},crash:()=>crashes.push(1)});
   const deadline=8+4*level;let first=0;
   for(let i=0;i<(deadline+2)*60;i++){system.update(i/60,[client,null],targets);if(flights.length&&!first)first=i}
   return {flights,first,crashes:crashes.length,visible:system.snapshot(deadline+2).drones[0]};
  },
  sizing(){
   const w=dividerWalls.find(w=>w.group.position.x===0);
   const p=w.group.position.clone().add(v(0,1,6));player.root.position.copy(p);body.setTranslation(p,true);
   drivers[0].skills.giant=sharedXp;runVehicle(0,player,[],0,dt);
   const tall=player.root.scale.y,width=body.collider(0).halfExtents().x,wallGone=!w.alive;
   delete drivers[0].skills.giant;drivers[0].skills.mini=sharedXp;runVehicle(0,player,[],0,dt);
   return {tall,width,wallGone,small:body.collider(0).halfExtents().x,reload:reloadFor(0)};
  },
  opening(){return {sealed:dividerWalls.every(w=>w.alive),targets:enemies.filter(e=>spotted(player,e)).length,spawned:enemies.length}},
  turf(){return {grass:inGrass(player.root.position.x,player.root.position.z),z:player.root.position.z,hp}},
  incoming(){
   const pos=player.root.position.clone().add(v(3,0,0));shot(pos,v(-1,0,0),false,null);
   for(let n=0;n<4;n++)projectiles();
   return hp;
  },
  peerDefenseActive(){return arcadeHud(1).includes('已展开')},
  moveBuddyToDrop(){buddy.rigid.setTranslation(v(8,1.1,16),true);buddy.rigid.setLinvel(v(),true)},
  cleanWave(){
   for(const e of enemies.filter(e=>e.hp>0)){
    const p=e.model.root.position.clone(),dir=v(1,0,0).applyQuaternion(e.model.root.quaternion);
    shot(p.clone().addScaledVector(dir,2.1),dir.negate(),true,null);
    for(let n=0;n<4;n++)projectiles();
   }
  },
  advanceTrial(){
   for(const wall of walls.filter(w=>w.alive)){
    shot(wall.group.position.clone().add(v(0,1.1,4)),v(0,0,-1),true,null);
    for(let n=0;n<4;n++)projectiles();
   }
   buddy.rigid.setTranslation(v(0,8,-42),true);
  },
  exitGate(){buddy.rigid.setTranslation(v(0,8,-90),true)},
  defendFromGate(){
   let shots=0,firstShot=null;
   const fireRound=shot;
   shot=(...args)=>{firstShot??=t;if(args[2]&&!args[3])shots++;return fireRound(...args)};
   for(let frame=0;frame<60*360&&!done;frame++){
    keys.clear();keys.add(frame<90?'KeyS':'Space');fire=false;
    if(frame%6===0){
     const origin=player.gun.getWorldPosition(v());
     const targets=enemies.filter(e=>e.hp>0).sort((a,b)=>origin.distanceTo(a.model.root.position)-origin.distanceTo(b.model.root.position));
     const gate=dividerWalls.find(w=>w.alive&&w.group.position.x===0);
     if(gate){const delta=gate.group.position.clone().add(v(0,2,0)).sub(camera.position);
      heading=Math.atan2(-delta.x,-delta.z);elevation=Math.atan2(delta.y,Math.hypot(delta.x,delta.z));fire=true;
     }
     for(const e of targets){
      const delta=e.model.root.position.clone().sub(origin);
      const hit=world.castRay(new R.Ray(origin,delta.clone().normalize()),delta.length()+1,true,undefined,undefined,undefined,body);
      if(hit?.collider.parent()?.handle!==e.model.rigid.handle)continue;
      const center=e.model.root.position.clone().add(v(0,.32,0)),look=center.clone().sub(camera.position);
      heading=Math.atan2(-look.x,-look.z);elevation=Math.atan2(look.y,Math.hypot(look.x,look.z));
      const bore=v(0,0,-1).applyQuaternion(player.gun.getWorldQuaternion(new T.Quaternion()));
      fire=bore.dot(center.sub(origin).normalize())>.9993;break;
     }
    }
    tick();
   }
   return {outcome,shots,firstShot,elapsed:t,wave,state:window.probe.state()};
  },
  climb(rolling){
   const z=rolling?-25:-6;
   body.setTranslation(v(0,ground(z)+.88,z),true);
   keys.add('Space');for(let i=0;i<90;i++)tick();
   if(rolling)body.setLinvel(v(0,-.28,1),true);
   keys.clear();keys.add('KeyW');
   let airborne=0,maxAirborne=0,middleSpeed=0,pitch=0,rollback=0;
   for(let n=0;n<720&&player.root.position.z>-48;n++){
    tick();const p=player.root.position;
    rollback=Math.max(rollback,p.z-z);
    if(p.z<-23&&p.z>-26){middleSpeed=-body.linvel().z;pitch=Math.asin(v(0,0,-1).applyQuaternion(player.root.quaternion).y)}
    airborne=player.touches.some(Boolean)?0:airborne+1;maxAirborne=Math.max(maxAirborne,airborne);
   }
   return {end:player.root.position.z,rollback,middleSpeed,pitch,maxAirborne};
  },
  infantryAndGrass(){
   const [a,b]=foot.troops;
   const pos=a.root.position.clone().add(v(0,1,2));
   shot(pos,v(0,0,-1),true,null);projectiles();
   body.setTranslation(b.root.position.clone().add(v(0,1,0)),true);world.step();syncVehicle(player);
   foot.update(0,dt,[player]);
   body.setTranslation(v(0,1,8),true);world.step();syncVehicle(player);
   for(let n=0;n<450;n++)turnBarrel(Math.PI,0);
   return {shot:a.hp,crushed:b.hp,grass:inGrass(player.root.position.x,player.root.position.z),yaw:player.turret.rotation.y,blocked};
  },
  infantryBattle(){
   world.step();
   const u=foot.troops[0],p=u.root.position.clone();
   shot(p.clone().add(v(1.6,3,0)),v(0,-1,0),true,null);
   for(let i=0;i<4;i++)projectiles();
   const splashKill=!u.hp;
   // Open the middle lane with normal projectiles, then simulate two minutes.
   for(const wall of dividerWalls.filter(w=>Math.abs(w.group.position.x)<=8)){
    shot(wall.group.position.clone().add(v(0,2,6)),v(0,0,-1),true,null);projectiles();
   }
   let first=0,last=0,respawned=false;
   const fx=effects.smallArms;effects.smallArms=(a,b)=>{if(t<60)first++;else last++;fx(a,b)};
   for(let n=1;n<=7200;n++){
    t=n*dt;foot.update(t,dt,[]);effects.update(dt);
    if(u.hp>0)respawned=true;
   }
   return {splashKill,respawned,first,last};
  },
  outpostDefense(){
   world.step();
   const enemies=foot.troops.filter(u=>!u.friendly),soldier=enemies[0],ally=foot.troops[0];
   const nearestZ=Math.max(...enemies.map(u=>u.root.position.z));
   soldier.root.position.set(12,0,26);t=1;baseMachineGun();const behindWall=soldier.hp;
   soldier.root.position.set(0,0,24);ally.root.position.set(2,0,24);
   for(let i=0;i<30;i++){t+=dt;baseMachineGun()}
   const defeated=!soldier.hp;
   // A player camping the original pad forces reinforcements into another lane.
   for(const [i,e] of enemies.entries())if(i)e.root.position.z+=12;
   const camper={root:new T.Group()};camper.root.position.set(soldier.home,0,soldier.spawnZ);
   soldier.fallen=8;foot.update(t,dt,[],[camper]);
   return {count:enemies.length,nearestZ,behindWall,defeated,friendlyHp:ally.hp,respawned:soldier.hp>0,
    distance:camper.root.position.distanceTo(soldier.root.position),rear:soldier.root.position.z};
  },
  visitGoal(idx,peer=false){
   const model=peer?buddy:player;
   const [x,z]=idx===2?operation.exit:operation.points[idx];
   model.rigid.setTranslation(v(x,ground(z,x)+.88,z),true);model.rigid.setLinvel(v(),true);
  },
  hitGoal(idx){
   const [x,z]=operation.points[idx],at=v(x,ground(z,x)+2,z+6);
   shot(at,v(0,0,-1),true,null);projectiles();
  },
  unlockedRoutes(){
   const gate=dividerWalls.find(w=>w.group.position.x===0);
   shot(gate.group.position.clone().add(v(0,2,6)),v(0,0,-1),true,null);projectiles();
   const points=[...operation.points];if(operation.exit)points.push(operation.exit);
   return points.every(([x,z])=>navigate.route(player.root.position,x,z).length>0);
  },
  callSupport(){nextSupport=t;defenseMission()},
  droneSortie(){
   body.setTranslation(v(8,1,16),true);spawnEnemy(-32,24,0);world.step();syncVehicle(player);
   const enemy=enemies[0],drone=scene.children.find(o=>o.userData.rotors);
   let launchHeight=null,launchFrame=-1,hitFrame=-1;
   let offset=null;
   arcade.update(0,[player,null],enemies);const deck=drone.position.y;
   for(let frame=1;frame<=650;frame++){
    t=frame*dt;arcade.update(t,[player,null],enemies);
    const bomb=shells.find(s=>s.drone);
    if(bomb&&launchFrame<0){
     launchFrame=frame;launchHeight=bomb.obj.position.y;
     const p=enemy.model.root.position;offset=Math.hypot(bomb.obj.position.x-p.x,bomb.obj.position.z-p.z);
    }
    projectiles();if(enemy.hp<2){hitFrame=frame;break}
   }
   return {deck,launchHeight,launchFrame,hitFrame,offset};
  },
  aimTrial(){
   const shooter=enemies[0],m=shooter.model;
   function park(model,z){
    model.rigid.setTranslation(v(-12,ground(z)+.88,z),true);
    model.rigid.setRotation(new T.Quaternion(),true);model.rigid.setLinvel(v(),true);
   }
   park(player,-102);park(m,-72);world.step();syncVehicle(player);syncVehicle(m);
   shooter.target=player;shooter.cooldown=0;
   let fired=0,hits=0;
   const prev=shot;shot=(...args)=>{if(args[3]===m)fired++;return prev(...args)};
   for(let i=0;i<60*110;i++){
    t+=dt;ai();const before=hp;projectiles();if(hp<before){hits++;hp=playerMaxHp}
    effects.update(dt);
   }
   return {fired,hits};
  },
  smokeCheck(){
   hp=playerMaxHp;damageSmoke();const full=player.smokeDelay??0;
   hp=3;damageSmoke();const low=player.smokeDelay;
   hp=6;damageSmoke();return {full,low,afterRepair:player.smokeDelay};
  },
  climbWestFlank(){
   const z=-86;body.setTranslation(v(-21,.95,z),true);body.setRotation(new T.Quaternion().setFromAxisAngle(v(0,1,0),Math.PI/2),true);
   keys.add('KeyW');for(let i=0;i<600&&body.translation().x>-62;i++)tick();
   const p=body.translation(),hit=world.castRay(new R.Ray(v(p.x,15,p.z),v(0,-1,0)),20,true,undefined,undefined,undefined,body);
   return {x:p.x,height:ground(p.z,p.x),physicsHeight:15-hit.timeOfImpact,grounded:player.touches.every(Boolean),
    flat:[-120,-80,-40,-12,0,32].every(z=>[-30,0,30].every(x=>ground(z,x)===0))};
  },
  slopeStop(){
   body.setTranslation(v(0,ground(-25)+.88,-25),true);keys.add('Space');
   for(let i=0;i<120;i++)tick();
   const start=player.root.position.clone();
   for(let i=0;i<180;i++)tick();
   return start.distanceTo(player.root.position);
  },
  guestFire(on){fire=on;elevation=-.12},
  park(){body.setTranslation(v(-50,ground(42)+1,42),true);body.setLinvel(v(),true)}
 };
}
test('LAN crew and defense objectives',async t=>{
 const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0},plugins:[{
  name:'crew-test',transform(src,id){if(id.replaceAll('\\','/').endsWith('/main.js'))return src+'\n('+fixture.toString()+')();'}
 }]});
 let browser;
 try{
  await server.listen();browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  const origin=server.resolvedUrls.local[0],errors=[];
  async function open(url,round=1){
   const p=await browser.newPage();p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
   if(round>1)await p.addInitScript(n=>{if(!sessionStorage.getItem('track-range.campaign.1'))sessionStorage.setItem('track-range.campaign.1',JSON.stringify({round:n,xp:0,builds:[{},{}]}))},round);
   await p.goto(url);await p.waitForFunction(()=>window.probe);return p;
  }
  const step=(p,n)=>p.evaluate(n=>window.probe.step(n),n);
  await t.test('level selection waits for deployment',async()=>{
   const p=await browser.newPage();await p.goto(origin);
   assert.equal(await p.locator('#lobby').isVisible(),true);
   assert.equal(await p.evaluate(()=>typeof window.probe),'undefined');
   await p.locator('#deploy').click();
   await p.waitForFunction(()=>!!window.probe);
   assert.equal((await p.evaluate(()=>window.probe.state())).friendHp.length,3);
   await p.close();
  });
  await t.test('expedition draft, marked delivery, timeout and size changes',async()=>{
   const h=await open(origin+'?level=assault&seed=21',2);await step(h,2);
   assert.equal(await h.locator('#draft button').count(),3);
   await h.locator('#draft button').nth(1).click();await step(h,4);
   const state=await h.evaluate(()=>window.probe.expedition());
   assert.equal(state.skills[0].length,1);assert.equal(state.quota,6);assert.equal(state.issued,1);
   for(const rank of [1,2,3]){
    const result=await h.evaluate(k=>window.probe.courier(k,true),rank);
    assert.ok(result.flights.length>0&&result.flights.every(Boolean));assert.equal(result.crashes,1);assert.equal(result.visible,false);
   }
   const win=await h.evaluate(()=>window.probe.courier(1,false));assert.ok(win.flights.every(Boolean));assert.equal(win.flights.length,1);assert.equal(win.crashes,0);
   const teamed=await h.evaluate(()=>window.probe.courier(1,false,1));assert.deepEqual(teamed,win);
   const unmarked=await h.evaluate(()=>window.probe.courier(1,false,null));assert.deepEqual(unmarked.flights,[false]);
   const size=await h.evaluate(()=>window.probe.sizing());assert.ok(size.wallGone&&size.tall>1&&size.small<size.width&&size.reload<2);
   await h.close();
  });
  await t.test('every third main gun shot blooms large even on ground impacts',async()=>{
   const h=await open(origin+'?level=assault&seed=10');
   const result=await h.evaluate(()=>window.probe.mushroomCycle());
   assert.deepEqual(result,{order:[false,false,true,false,false,true],initial:[4,2],lingering:[0,2],remaining:0});await h.close();
  });
  await t.test('fivefold hull drives forward after landing in the reported Edge seed',async()=>{
   const h=await open(origin+'?level=assault&seed=3706210924');const r=await h.evaluate(()=>window.probe.giantLanding());
   assert.ok(r.travel>15&&Math.abs(r.pitch)<.15&&r.tracks.every(Boolean)&&r.solid,JSON.stringify(r));await h.close();
  });
  await t.test('six victorious expeditions award next-round cards and two commanders',async()=>{
   const h=await open(origin+'?level=assault&seed=42');
   let previous=[];
   for(let n=1;n<=6;n++){
    await step(h,3);assert.equal((await h.evaluate(()=>window.probe.expedition())).round,n);
    assert.deepEqual((await h.evaluate(()=>window.probe.expedition())).skills[0],previous);
    if(n===1)assert.equal(await h.locator('#draft').isVisible(),false);
    else{await h.locator('#draft button').first().click();await step(h,2)}
    previous=(await h.evaluate(()=>window.probe.expedition())).skills[0];
    assert.equal(previous.length,n-1);
    const result=await h.evaluate(()=>window.probe.clearExpedition());
    assert.deepEqual(result,{counts:[6,9,12],outcome:true,bossHp:n===3?10:n===6?15:0});
    await h.locator('dialog button').click();await h.waitForFunction(()=>window.probe&&!window.probe.state().done);
   }
   assert.equal((await h.evaluate(()=>window.probe.expedition())).round,1);await h.close();
  });
  await t.test('rotor climbs, banks, holds a hover and lands under power',async()=>{
   const h=await open(origin+'?level=assault&seed=31');const r=await h.evaluate(()=>window.probe.helicopterTrial());
   assert.ok(r.peak>32&&Math.abs(r.bank)>.15&&r.deployed&&r.drift<1&&r.hover>35&&r.landed&&r.y<2,JSON.stringify(r));await h.close();
  });
  await t.test('assault frontline squads exchange fire and replace casualties',async()=>{
   const h=await open(origin+'?level=assault&seed=292');
   const r=await h.evaluate(()=>window.probe.assaultFirefight());
   assert.equal(r.friends,16);assert.equal(r.foes,24);assert.ok(r.volleys>0&&r.respawned&&r.snapshot===40,JSON.stringify(r));
   const first=await h.evaluate(()=>window.probe.expedition().seed);
   await h.keyboard.press('r');await h.waitForFunction(seed=>window.probe&&window.probe.expedition().seed!==seed,first);
   await h.close();
  });
  await t.test('opening escort holds separate formation positions',async()=>{
   const h=await open(origin+'?level=assault&seed=31');const gap=await h.evaluate(()=>window.probe.openingFormation());assert.ok(gap>6,'gap '+gap);await h.close();
  });
  await t.test('rank two giant drives through a concrete emplacement on tracks',async()=>{
   const h=await open(origin+'?level=assault&seed=31');
   const result=await h.evaluate(()=>window.probe.driveThroughConcrete());
   assert.ok(result.removed&&result.passed&&Number.isFinite(result.y),JSON.stringify(result));await h.close();
  });
  await t.test('all three finite armored reserves resolve with infantry still alive',async()=>{
   const h=await open(origin+'?level=assault&seed=99');
   const result=await h.evaluate(()=>window.probe.clearExpedition());
   assert.deepEqual(result,{counts:[6,9,12],outcome:true,bossHp:0});await h.close();
  });
  await t.test('expedition crew shares seed and picks separate upgrades',async()=>{
   const h=await open(origin+'?level=assault&seed=31',2);await step(h,3);
   await h.locator('#draft button').first().click();await h.locator('#hostRoom').click();
   await h.waitForFunction(()=>document.querySelector('#invite').value);
   const link=new URL(await h.locator('#invite').inputValue());link.host=new URL(origin).host;
   const g=await open(link.href);await h.waitForFunction(()=>window.probe.state().joined);
   await step(h,8);await g.waitForFunction(()=>!document.querySelector('#draft').hidden);
   await g.locator('#draft button').first().click();await step(g,8);
   await h.waitForFunction(()=>window.probe.expedition().skills[1].length>0);
   await step(h,8);await g.waitForFunction(()=>document.querySelector('#draft').hidden);
   assert.deepEqual(await h.evaluate(()=>window.probe.expedition().skills),await g.evaluate(()=>window.probe.expedition().skills));
   assert.equal(await g.evaluate(()=>window.probe.expedition().seed),31);
   const removed={alive:false,mesh:false,collider:false,obstacle:false};
   assert.deepEqual(await h.evaluate(()=>window.probe.concreteCheck(true)),removed);
   await step(h,8);await g.waitForFunction(()=>!window.probe.concreteCheck(false).alive);
   assert.deepEqual(await g.evaluate(()=>window.probe.concreteCheck(false)),removed);
   await h.evaluate(()=>window.probe.stageDelivery());await g.evaluate(()=>window.probe.sendScan());await step(g,8);
   await h.waitForFunction(()=>window.probe.state().input&&window.probe.scanReceived());
   assert.deepEqual(await h.evaluate(()=>window.probe.deliveryResult()),{marked:1,delivered:1});await g.close();await h.close();
  });
  for(const id of ['supply','relay','quarry'])await t.test('playable operation '+id,async()=>{
   const h=await open(origin+'?level='+id);await step(h,4);
   assert.ok(await h.evaluate(()=>window.probe.unlockedRoutes()));
   const visit=async(idx,n=4,peer=false)=>{await h.evaluate(([i,p])=>window.probe.visitGoal(i,p),[idx,peer]);await step(h,n)};
   let guest;
   if(id==='supply'){
    await visit(1);
    await h.locator('#hostRoom').click();await h.waitForFunction(()=>document.querySelector('#invite').value);
    const invite=new URL(await h.locator('#invite').inputValue());invite.host=new URL(origin).host;
    guest=await open(invite.href);await h.waitForFunction(()=>window.probe.state().joined);await step(h,6);
    await guest.waitForFunction(()=>window.probe.state().snapshot?.operationState.done[1]);
    await visit(0,4,true);await visit(2,6,true);
   }else if(id==='relay'){
    await visit(1,20);await visit(0,180);
    assert.ok(!(await h.evaluate(()=>window.probe.state().done)));
    await visit(0,190);await visit(1,370);
   }else{
    await visit(2);assert.ok(!(await h.evaluate(()=>window.probe.state().done)));
    for(const i of [1,0]){await h.evaluate(i=>window.probe.hitGoal(i),i);await step(h,3)}
   }
   assert.equal(await h.evaluate(()=>window.probe.state().outcome),true);
   assert.ok(await h.locator('dialog').isVisible());
   if(guest){await guest.waitForFunction(()=>window.probe.state().outcome===true);await guest.close()}
   await h.close();
  });
  await t.test('opening wall conceals the first wave from spotting and lock',async()=>{
   const h=await open(origin+'?level=defense');await step(h,150);
   const state=await h.evaluate(()=>window.probe.opening());
   assert.ok(state.spawned>0&&state.sealed);assert.equal(state.targets,0);
   await h.keyboard.press('q');await step(h,1);assert.ok(await h.locator('#lead').isHidden());await h.close();
  });
  await t.test('drive through a grass tile and intercept one enemy round with E',async()=>{
   const h=await open(origin+'?level=defense');await step(h,12);
   await h.keyboard.down('w');
   let entered=false,crossed=false;
   for(let n=0;n<20;n++){
    await step(h,12);const state=await h.evaluate(()=>window.probe.turf());
    entered ||=state.grass;
    if(state.z<3){crossed=true;break}
   }
   assert.ok(entered&&crossed);await h.keyboard.up('w');await h.keyboard.press('e');await step(h,1);
   const initial=(await h.evaluate(()=>window.probe.turf())).hp;
   assert.equal(await h.evaluate(()=>window.probe.incoming()),initial);
   await step(h,1);assert.ok(await h.locator('#ret').evaluate(el=>el.classList.contains('parry-confirmed')));
   assert.ok(await h.evaluate(()=>window.probe.incoming())<initial);
   await h.close();
  });
  await t.test('expand map, shell and overrun infantry, rotate turret in grass',async()=>{
   const h=await open(origin+'?level=defense');await h.keyboard.press('m');assert.ok(await h.locator('#mapPanel').isVisible());
   await h.locator('#closeMap').click();assert.ok(await h.locator('#mapPanel').isHidden());
   const state=await h.evaluate(()=>window.probe.infantryAndGrass());
   assert.equal(state.shot,0);assert.equal(state.crushed,0);assert.ok(state.grass&&!state.blocked&&Math.abs(state.yaw)>3,JSON.stringify(state));
   await h.close();
  });
  await t.test('nearby shell bursts defeat infantry and both minutes have firefights',async()=>{
   const h=await open(origin+'?level=defense');
   const result=await h.evaluate(()=>window.probe.infantryBattle());
   assert.ok(result.splashKill&&result.respawned&&result.first>0&&result.last>0,JSON.stringify(result));
   await h.close();
  });
  await t.test('rear reinforcements avoid players and the outpost gun respects cover',async()=>{
   const h=await open(origin+'?level=defense');const r=await h.evaluate(()=>window.probe.outpostDefense());
   assert.ok(r.count===10&&r.nearestZ<=-70&&r.respawned&&r.distance>=30&&r.rear<=-70,JSON.stringify(r));
   assert.ok(r.behindWall===2&&r.defeated&&r.friendlyHp===2,JSON.stringify(r));await h.close();
  });
  await t.test('mid-session join, second driver, shared waves and victory',async()=>{
   const h=await open(origin+'?level=defense');await step(h,150);
   await h.locator('#hostRoom').click();await h.waitForFunction(()=>document.querySelector('#invite').value);
   const invite=new URL(await h.locator('#invite').inputValue());invite.host=new URL(origin).host;
   const g=await open(invite.href);await h.waitForFunction(()=>window.probe.state().joined);
   await step(h,3);await g.waitForFunction(()=>window.probe.state().snapshot?.wave===1);
   await h.evaluate(()=>window.probe.callSupport());await step(h,3);
   await g.waitForFunction(()=>window.probe.state().friendHp.length===4);
   const start=await h.evaluate(()=>window.probe.state().peerZ);
   await g.keyboard.down('w');await g.evaluate(()=>window.probe.guestFire(true));await step(g,3);
   await h.waitForFunction(()=>window.probe.state().input.includes('KeyW'));
   await step(h,36);const after=await h.evaluate(()=>window.probe.state());
   assert.ok(after.peerZ<start);assert.ok(after.warm>0);
   await g.waitForFunction(z=>window.probe.state().peerZ<z,start);
   await g.keyboard.up('w');await g.evaluate(()=>window.probe.guestFire(false));await step(g,3);
   await h.evaluate(()=>window.probe.moveBuddyToDrop());await step(h,6);
   await g.waitForFunction(()=>window.probe.state().snapshot?.arcade?.drones[1]===true);
   assert.equal(await g.evaluate(()=>window.probe.state().snapshot.arcade.items[0]),false);
   await g.keyboard.press('e');await step(g,3);
   await h.waitForFunction(()=>window.probe.peerDefenseActive());await step(h,3);
   await g.waitForFunction(()=>window.probe.state().snapshot.arcadeHud.includes('已展开'));
   for(let w=1;w<=3;w++){
    const progress=await h.evaluate(()=>window.probe.state());assert.equal(progress.wave,w);
    await h.evaluate(()=>window.probe.cleanWave());await step(h,250);
   }
   await g.waitForFunction(()=>window.probe.state().outcome===true);
   assert.equal(await h.evaluate(()=>window.probe.state().outcome),true);
   await g.close();await h.close();
  });
  await t.test('either crew member can cross both gates; full room rejects a third client',async()=>{
   const h=await open(origin+'?level=trial');await h.locator('#hostRoom').click();
   await h.waitForFunction(()=>document.querySelector('#invite').value);
   const invite=new URL(await h.locator('#invite').inputValue());invite.host=new URL(origin).host;
   const g=await open(invite.href);await h.waitForFunction(()=>window.probe.state().joined);
   const third=await open(invite.href);await third.waitForFunction(()=>document.querySelector('#roomState').textContent.includes('已满'));await third.close();
   await step(h,3);await h.evaluate(()=>window.probe.advanceTrial());await step(h,6);
   await g.waitForFunction(()=>window.probe.state().stage===2);
   await h.evaluate(()=>window.probe.cleanWave());await step(h,3);
   await h.evaluate(()=>window.probe.exitGate());await step(h,3);
   await g.waitForFunction(()=>window.probe.state().outcome===true);
   await g.close();await h.waitForFunction(()=>!window.probe.state().joined);
   await h.close();
  });
  await t.test('single player can defend all waves using normal controls',async()=>{
   const h=await open(origin+'?level=defense');
   const play=await h.evaluate(()=>window.probe.defendFromGate());
   assert.equal(play.outcome,true,JSON.stringify(play));assert.equal(play.wave,3);assert.ok(play.shots>=4);
   assert.ok(play.firstShot<35);assert.ok(play.elapsed<240);await h.close();
  });
  for(const rolling of [false,true])await t.test(rolling?'recover from rollback and climb':'drive through toe and crest',async()=>{
   const h=await open(origin+'?level=trial');const run=await h.evaluate(r=>window.probe.climb(r),rolling);
   assert.ok(run.end<=-48&&run.rollback<1&&run.maxAirborne<6,JSON.stringify(run));
   assert.ok(run.pitch>.12&&run.pitch<.4);await h.close();
  });
  await t.test('drone lifts off before firing and its round takes time to hit',async()=>{
   const h=await open(origin+'?level=defense');const flight=await h.evaluate(()=>window.probe.droneSortie());
   assert.ok(flight.offset<1&&flight.launchHeight-flight.deck>10&&flight.launchFrame>120&&flight.hitFrame>flight.launchFrame+30,JSON.stringify(flight));await h.close();
  });
  await t.test('AI fires both hits and physical misses, and smoke stops after repair',async()=>{
   const h=await open(origin+'?level=trial');
   const smoke=await h.evaluate(()=>window.probe.smokeCheck());
   assert.equal(smoke.full,0);assert.ok(smoke.low>0);assert.equal(smoke.afterRepair,smoke.low);
   const sample=await h.evaluate(()=>window.probe.aimTrial());
   assert.ok(sample.fired>=25&&sample.hits>0&&sample.hits<sample.fired,JSON.stringify(sample));await h.close();
  });
  await t.test('defense valley stays level and tracks can climb the western flank',async()=>{
   const h=await open(origin+'?level=defense');const climb=await h.evaluate(()=>window.probe.climbWestFlank());
   assert.ok(climb.flat&&climb.x< -61&&climb.height>4.8&&climb.grounded,JSON.stringify(climb));
   assert.ok(Math.abs(climb.physicsHeight-climb.height)<.03);await h.close();
  });
  await t.test('brake holds on the training slope',async()=>{
   const h=await open(origin+'?level=trial');
   assert.ok(await h.evaluate(()=>window.probe.slopeStop())<.35);await h.close();
  });
  await t.test('unopposed AI advances and can destroy base in solo play',async()=>{
   const h=await open(origin+'?level=defense');await h.evaluate(()=>window.probe.park());
   for(let i=0;i<32;i++){
    await step(h,600);if(await h.evaluate(()=>window.probe.state().done))break;
   }
   const state=await h.evaluate(()=>window.probe.state());
   assert.ok(state.supportShots>0,JSON.stringify(state));assert.ok(state.walls.some(alive=>!alive));assert.equal(state.baseHp,0);assert.equal(state.outcome,false);await h.close();
  });
  await t.test('every legal three-card acquisition order advances through the expedition',async()=>{
   const builds=new Map();
   const ids=Object.keys(cards);
   const expected=ids.flatMap(a=>ids.flatMap(b=>ids.map(c=>[a,b,c]))).filter(keys=>
    new Set(keys).size===3&&!(keys.includes('mini')&&keys.includes('giant')));
   for(let seed=0;seed<30000&&builds.size<expected.length;seed++){
    function enumerate(keys){
     if(keys.length===3){const key=keys.join('/');if(!builds.has(key))builds.set(key,seed);return}
     const d=newDriver();for(const k of keys)d.skills[k]=0;
     offer(d,keys.length,seed,0);for(const k of d.offers)enumerate([...keys,k]);
    }
    enumerate([]);
   }
   assert.equal(builds.size,180);
   const p=await browser.newPage();p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(()=>sessionStorage.removeItem('track-range.campaign.1'));
   try{for(const keys of expected){
    const seed=builds.get(keys.join('/'));assert.ok(seed!==undefined);
    await p.goto(origin+'?level=assault&seed='+seed);await p.waitForFunction(()=>window.probe);
    assert.deepEqual(await p.evaluate(keys=>window.probe.playBuild(keys),keys),keys);
   }}finally{await p.close()}
  });
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();await server.close()}
});
