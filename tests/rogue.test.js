import assert from 'node:assert/strict';
import test from 'node:test';
import {cards,makeRun,newDriver,offer,rank} from '../rogue.js';

test('seeded expedition preserves breach lanes and per-sector supplies',()=>{
 for(const seed of [0,42,4294967295]){
  const map=makeRun(seed);
  assert.deepEqual(map,makeRun(seed));
  assert.equal(map.sectors.length,3);
  assert.equal(map.drops.length,21);
  assert.ok(map.blocks.every(([x])=>Math.abs(x)!==16));
  assert.ok(map.bricks.filter(([,z])=>z!==-8).every(([x])=>Math.abs(x)!==16));
 }
 assert.notDeepEqual(makeRun(42).blocks,makeRun(1).blocks);
});

test('new cards grow from acquisition XP; paired choices respect size exclusion',()=>{
 const d=newDriver();d.skills={drone:20,giant:0};
 assert.deepEqual([20,31,32,49,50,90].map(x=>rank(d,'drone',x)),[1,1,2,2,3,3]);
 for(let i=0;i<3;i++){
  offer(d,i,3,0);
  assert.equal(d.offers[0],'scan');
  assert.ok(!d.offers.includes('mini'));assert.equal(new Set(d.offers).size,3);
 }
});

test('4096 expeditions reserve two full-width lanes and one crossing in every sector',()=>{
 for(let seed=0;seed<4096;seed++){
  const map=makeRun(Math.imul(seed,2654435761)>>>0);
  assert.equal(map.drops.filter(([id])=>id==='repair').length,9);
  for(const [,x,z] of map.drops)assert.ok([...map.blocks,...map.bricks].every(([bx,bz])=>Math.abs(x-bx)>5.4||Math.abs(z-bz)>5.4));
  const cover=[...map.blocks,...map.bricks.filter(([,z])=>z!==-8)];
  for(const {z} of map.sectors){
   const local=cover.filter(([,depth])=>depth<=z&&depth>=z-72);
   assert.ok(local.every(([x,depth])=>Math.abs(x)!==16&&depth!==z-32));
   assert.ok(map.blocks.filter(([,depth])=>depth<=z&&depth>=z-72).length<=3);
  }
  for(const [i,[x,z]] of map.blocks.entries())
   assert.ok(map.blocks.slice(i+1).every(([bx,bz])=>Math.abs(bx-x)>8||Math.abs(bz-z)>8));
 }
});

test('every pair of legal acquisition orders preserves independent levels for both drivers',()=>{
 const orders=[];
 function extend(keys){
  if(keys.length===3){orders.push(keys);return}
  for(const id of Object.keys(cards)){
   if(keys.includes(id)||(id==='mini'&&keys.includes('giant'))||(id==='giant'&&keys.includes('mini')))continue;
   extend([...keys,id]);
  }
 }
 extend([]);assert.equal(orders.length,180);
 for(const a of orders)for(const b of orders){
  const drivers=[newDriver(),newDriver()];
  [a,b].forEach((order,slot)=>order.forEach((key,i)=>drivers[slot].skills[key]=20*i+slot));
  for(const [slot,keys] of [a,b].entries()){
   for(const [i,key] of keys.entries())assert.equal(rank(drivers[slot],key,41),[3,2,1][i]);
   assert.deepEqual(Object.keys(drivers[slot].skills),keys);
  }
 }
});
