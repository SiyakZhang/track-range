import test from 'node:test';
import assert from 'node:assert/strict';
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
   return {sector,seed:runSeed,skills:drivers.map(d=>Object.keys(d.skills)),quota,issued};
  },
  clearExpedition(){
   const counts=[];
   for(let zone=0;zone<3;zone++){
    player.root.position.set(-16,1,run.sectors[zone].z);
    advanceRun([player]);awardChoice(0,drivers[0].offers[0],zone);
    let cleared=0;
    for(let frame=0;frame<150&&!done&&sector===zone;frame++){
     t+=2;advanceRun([player]);
     for(const e of enemies)if(e.hp){e.hp=0;destroyVehicle(e.model);cleared++}
    }
    counts.push(cleared);
   }
   return {counts,outcome};
  },
  courier(level,timeout){
   const driver=newDriver(),flights=[],crashes=[];
   const client={root:new T.Group()},targets=[0,1].map(x=>({hp:2,model:{root:new T.Group()}}));
   targets[0].model.root.position.x=5;targets[1].model.root.position.x=18;
   driver.mark=1;driver.markUntil=4;
   const system=createArcade({scene:new T.Scene(),ground:()=>0,box,drivers:[driver,newDriver()],prizeList:[],skill:()=>level,stack:()=>0,canSee:()=>true,
    launch:(pos,m,target)=>{flights.push(target===targets[1]);if(!timeout)target.hp=0},crash:()=>crashes.push(1)});
   const deadline=8+4*level;
   for(let i=0;i<(deadline+2)*60;i++)system.update(i/60,[client,null],targets);
   return {flights,crashes:crashes.length,visible:system.snapshot(deadline+2).drones[0]};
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
  async function open(url){
   const p=await browser.newPage();p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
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
   const h=await open(origin+'?level=assault&seed=21');await step(h,2);
   assert.equal(await h.locator('#draft button').count(),3);
   await h.locator('#draft button').nth(1).click();await step(h,4);
   const state=await h.evaluate(()=>window.probe.expedition());
   assert.equal(state.skills[0].length,1);assert.equal(state.quota,6);assert.equal(state.issued,1);
   for(const rank of [1,2,3]){
    const result=await h.evaluate(k=>window.probe.courier(k,true),rank);
    assert.ok(result.flights.length>0&&result.flights.every(Boolean));assert.equal(result.crashes,1);assert.equal(result.visible,false);
   }
   const win=await h.evaluate(()=>window.probe.courier(1,false));assert.ok(win.flights.every(Boolean));assert.equal(win.flights.length,1);assert.equal(win.crashes,0);
   const size=await h.evaluate(()=>window.probe.sizing());assert.ok(size.wallGone&&size.tall>1&&size.small<size.width&&size.reload<2);
   await h.close();
  });
  await t.test('all three finite armored reserves resolve with infantry still alive',async()=>{
   const h=await open(origin+'?level=assault&seed=99');
   const result=await h.evaluate(()=>window.probe.clearExpedition());
   assert.deepEqual(result,{counts:[6,9,12],outcome:true});await h.close();
  });
  await t.test('expedition crew shares seed and picks separate upgrades',async()=>{
   const h=await open(origin+'?level=assault&seed=31');await step(h,3);
   await h.locator('#draft button').first().click();await h.locator('#hostRoom').click();
   await h.waitForFunction(()=>document.querySelector('#invite').value);
   const link=new URL(await h.locator('#invite').inputValue());link.host=new URL(origin).host;
   const g=await open(link.href);await h.waitForFunction(()=>window.probe.state().joined);
   await step(h,8);await g.waitForFunction(()=>!document.querySelector('#draft').hidden);
   await g.locator('#draft button').first().click();await step(g,8);
   await h.waitForFunction(()=>window.probe.expedition().skills[1].length>0);
   await step(h,8);await g.waitForFunction(()=>document.querySelector('#draft').hidden);
   assert.deepEqual(await h.evaluate(()=>window.probe.expedition().skills),await g.evaluate(()=>window.probe.expedition().skills));
   assert.equal(await g.evaluate(()=>window.probe.expedition().seed),31);await g.close();await h.close();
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
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();await server.close()}
});
