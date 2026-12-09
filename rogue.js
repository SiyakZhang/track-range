export function dice(seed){
 let n=seed>>>0;
 return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
}
export const cards={
 rotor:['电风扇驾校','F 高速转炮管起飞，再按缓降。WASD 压杆侧倾，松手悬停，空格升高、Ctrl 降低。左键三连发。'],
 drone:['外卖飞行队','每架只接一单。12／16／20 秒超时坠机，换机等待 14／11／8 秒。升级增加僚机。'],
 scan:['点名罚站','按住右键给一辆车挂上穿墙号码牌，炮塔跟瞄。外卖机优先送到。'],
 atom:['蘑菇罐头','普通主炮增伤并炸出小蘑菇，每第三发打出大蘑菇。'],
 lift:['月球停车场','F 放飞附近敌车。学过飞行则用 G；浮空仍可被双方射击。'],
 giant:['面包发酵','车身长宽高 ×2／3.4／5，装甲 12／18／26 点。推倒砖墙，二级起也能撞碎实心工事。'],
 mini:['缩水洗车','缩小车体，跑得更快，主炮射速 +8／16／24%。和发酵二选一。']
};
export function makeRun(seed){
 const random=dice(seed),blocks=[],bricks=[],grass=[],drops=[],sectors=[];
 const loot=dice(seed^0x6da183f5);
 const types=[['spring','簧','#849864'],['engine','油','#ca9157'],['reload','填','#a37399'],['charge','充','#5295b0']];
 for(let i=0;i<3;i++){
  const z=-24-i*108,used=new Set();
  for(let j=0;j<38;j++){
   const x=(Math.floor(random()*11)-5)*8,d=z-Math.floor(random()*10)*8,key=x+','+d;
   if(used.has(key)||Math.abs(x)===16||d===z-32)continue;used.add(key);
   if(j<3&&!blocks.some(([bx,bz])=>Math.abs(bx-x)<=8&&Math.abs(bz-d)<=8))blocks.push([x,d,8,8]);else (j%3?bricks:grass).push([x,d]);
  }
  // Sample reachable slots on both reserved lanes and the cross street.
  const slots=[];
  for(const lane of [-16,16])for(let row=0;row<10;row++)slots.push([lane,z+4-8*row]);
  for(const x of [-32,-8,0,8,32])slots.push([x,z-32]);
  function place(item,eligible){
   const options=slots.filter(eligible),cell=options[Math.floor(loot()*options.length)];
   slots.splice(slots.indexOf(cell),1);
   const [kind,icon,color]=item;
   drops.push([kind,cell[0]+(loot()-.5)*1.4,cell[1]+(loot()-.5)*1.4,icon,color]);
  }
  const repair=['repair','+','#679952'];
  place(repair,cell=>cell[1]>=z-12);
  place(repair,cell=>cell[1]<z-12&&cell[1]>=z-44);
  place(repair,cell=>cell[1]<z-44);
  for(const item of types)place(item,()=>true);
  const count=[6,9,12][i],pads=Array.from({length:count+3},(_,j)=>[(j%2?1:-1)*(8+Math.floor(random()*5)*8),z-20-Math.floor(random()*48)]);
  sectors.push({z,count,pads});
 }
 // Players choose which tile to breach before entering the reserved lanes.
 for(let x=-48;x<=48;x+=8)bricks.push([x,-8]);
 return {seed,blocks,bricks,grass,drops,sectors,bounds:{half:48,north:-320,south:40}};
}
export const newDriver=()=>({skills:{},buff:{},offers:[],round:-1,mark:-1,markUntil:0,pingReady:0,flight:0,fuel:1,liftReady:0,atomShots:0,heat:0});
export const rank=(driver,id,xp)=>driver.skills[id]===undefined?0:1+Number(xp-driver.skills[id]>=12)+Number(xp-driver.skills[id]>=30);
export function offer(d,sector,seed,slot){
 if(d.round===sector)return;
 d.round=sector;
 const random=dice((seed^Math.imul(sector+1,92821)^Math.imul(slot+1,9137))>>>0);
 const pool=Object.keys(cards).filter(k=>!(k in d.skills)&&!(k==='mini'&&'giant' in d.skills)&&!(k==='giant'&&'mini' in d.skills));
 const out=[];
 for(const k of ['drone','scan','lift','atom']){
  const pair={drone:'scan',scan:'drone',lift:'atom',atom:'lift'}[k];
  if(k in d.skills&&pool.includes(pair)){out.push(pair);pool.splice(pool.indexOf(pair),1);break}
 }
 while(out.length<3&&pool.length)out.push(pool.splice(Math.floor(random()*pool.length),1)[0]);
 d.offers=out;
}
