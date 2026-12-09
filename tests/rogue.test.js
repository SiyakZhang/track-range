import assert from 'node:assert/strict';
import test from 'node:test';
import {makeRun,newDriver,offer,rank} from '../rogue.js';

test('seeded expedition preserves breach lanes and per-sector supplies',()=>{
 for(const seed of [0,42,4294967295]){
  const map=makeRun(seed);
  assert.deepEqual(map,makeRun(seed));
  assert.equal(map.sectors.length,3);
  assert.equal(map.drops.length,18);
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
