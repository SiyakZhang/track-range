import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

// Inject only in the test server so the real shell, physics and render loop
// can be stepped deterministically without exposing a debug API in the demo.
function scenario(mode){
 renderer.setAnimationLoop(null);
 function check(ok,message){if(!ok)throw Error(message)}
 function advance(n){for(let i=0;i<n;i++)tick()}
 function strike(model,friendly){
  const p=model.root.position.clone();
  const dir=v(1,0,0).applyQuaternion(model.root.quaternion);
  shot(p.clone().addScaledVector(dir,5),dir.negate(),friendly,null);
  for(let n=0;n<8&&shells.length;n++)projectiles();
 }
 advance(60);
 const [a,b]=enemies;
 if(mode==='defeat'){
  for(let i=0;i<4;i++)strike(player,false);
  check(done&&hp===0,'player defeat did not trigger');
  advance(180);
  check(!player.root.parent&&!player.rigid,'player wreck survived defeat');
  return;
 }
 const handles=[a,b].map(e=>e.model.rigid.handle);
 const at=a.model.root.position.clone();
 const ray=()=>world.castRay(new R.Ray(v(at.x,at.y,at.z+4),v(0,0,-1)),8,true);
 locked=a;
 strike(a.model,true);
 check(!locked&&a.hp===0,'kill or lock release failed');
 if(mode==='simultaneous')strike(b.model,true);
 advance(60);
 strike(a.model,true);
 check(hitNotice.includes('残骸'),'repeat shot missed wreck');
 if(mode==='simultaneous'){
  // Both wrecks reach expiry in the same physics step.
  advance(120);
 }else{
  strike(b.model,true);advance(119);
  check(ray()?.collider.parent()?.handle===handles[0],'burning wreck lost collision early');
  advance(1);
 }
 check(!a.model.root.parent&&!a.model.rigid&&!world.getRigidBody(handles[0]),'first wreck was not cleared');
 check(!ray(),'shell ray obstructed after despawn');
 if(mode==='staggered')check(b.model.root.parent&&b.model.rigid,'second wreck disappeared early');
 else check(!b.model.root.parent&&!b.model.rigid,'overlapping expiry skipped the second wreck');
 check(scene.children.filter(n=>n.material?.isShaderMaterial).length>=5,'secondary fireball missing');
 advance(240);
 check(!b.model.root.parent&&!world.getRigidBody(handles[1]),'second body survived');
 advance(240);
 check(!scene.children.some(n=>n.isSprite||n.material?.isShaderMaterial),'lingering smoke or fire');
 // Drive through the exact lane formerly occupied by the first vehicle.
 body.setTranslation(v(at.x,ground(at.z)+.9,at.z+8),true);
 body.setLinvel(v(),true);body.setAngvel(v(),true);keys.add('KeyW');
 advance(220);keys.clear();
 check(player.root.position.z<at.z-3,'chassis blocked on cleared lane');
}
test('wreck lifecycle in a running WebGL game',async t=>{
 const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0},plugins:[{
  name:'wreck-test-entry',transform(src,id){
   if(id.replaceAll('\\','/').endsWith('/main.js'))return src+'\nwindow.runWreckTest='+scenario.toString()+';';
  }
 }]});
 let browser;
 try{
  await server.listen();
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  for(const mode of ['staggered','simultaneous','defeat'])await t.test(mode,async()=>{
   const page=await browser.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   try{
    await page.goto(server.resolvedUrls.local[0]+'?level=trial');await page.waitForFunction(()=>!!window.runWreckTest);
    await page.evaluate(mode=>window.runWreckTest(mode),mode);
    if(mode==='defeat'){
     await page.locator('dialog button').click();
     await page.waitForFunction(()=>document.getElementById('status').textContent.includes('7 / 7'));
     assert.equal(await page.locator('dialog').isVisible(),false);
    }
    assert.deepEqual(errors,[]);
   }finally{await page.close()}
  });
 }finally{await browser?.close();await server.close()}
});

