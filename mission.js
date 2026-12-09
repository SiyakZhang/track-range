import * as T from 'three';

export function operationMission(config,scene,ground,walls,box){
 const {kind,points,exit}=config;
 const goals=points.map(([x,z],i)=>{
  const group=new T.Group();group.position.set(x,ground(z,x),z);scene.add(group);
  const ring=new T.Mesh(new T.RingGeometry(kind==='hold'?4.6:3.1,kind==='hold'?5:3.45,48),new T.MeshBasicMaterial({color:0xf7c95e,side:T.DoubleSide}));
  ring.geometry.rotateX(-Math.PI/2);
  const verts=ring.geometry.attributes.position,baseY=ground(z,x);
  for(let k=0;k<verts.count;k++)verts.setY(k,ground(z+verts.getZ(k),x+verts.getX(k))-baseY+.13);
  group.add(ring);
  if(kind==='collect'){
   box(0,.65,0,2.2,1.3,1.5,0xad8759,group);
   for(const side of [-.65,.65])box(side,.67,0,.17,1.38,1.55,0x565c50,group);
  }
  if(kind==='hold'){
   box(-3.8,1.85,0,.16,3.7,.16,0x89968d,group);
   box(-3.8,3.7,0,1.7,.54,.22,0xf4cc6b,group);
   for(let k=0;k<3;k++)box(-3.8,4.2+k*.55,0,1.9-k*.45,.08,.12,0xa3b3ad,group);
  }
  const targetWall=walls.find(w=>w.group.position.x===x&&w.group.position.z===z);
  if(kind==='break'){
   if(!targetWall)throw Error('Missing quarry objective wall');
   for(const side of [-1,1])box(0,2.4,side*4.04,3,.48,.10,0xffc157,group);
   box(0,5,0,2.8,.18,2.8,0xffc157,group);
  }
  const label=String.fromCharCode(65+i);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#343731';ctx.fillRect(2,2,60,60);ctx.strokeStyle='#ffcf68';ctx.lineWidth=4;ctx.strokeRect(3,3,58,58);
  ctx.fillStyle='#ffe49c';ctx.font='bold 42px sans-serif';ctx.textAlign='center';ctx.fillText(label,32,47);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  const sign=new T.Sprite(new T.SpriteMaterial({map:texture}));sign.scale.set(2.4,2.4,1);sign.position.y=kind==='break'?6.8:4;group.add(sign);
  return {x,z,label,group,ring,targetWall,done:false};
 });
 let gate;
 if(exit){
  gate=new T.Group();gate.position.set(exit[0],ground(exit[1],exit[0]),exit[1]);scene.add(gate);
  for(const x of [-4,4]){box(x,1.5,0,.5,3,.5,0x42786d,gate);box(x,3.2,0,.7,.4,.7,0x97efb4,gate)}
 }
 let hold=0;
 function markers(){
  const active=goals.filter(g=>!g.done);
  if(active.length)return kind==='hold'?active.slice(0,1):active;
  return exit?[{x:exit[0],z:exit[1],label:'★'}]:[];
 }
 function paint(){
  const next=goals.find(g=>!g.done);
  for(const g of goals){
   g.group.visible=!g.done||kind==='hold';
   g.ring.material.color.set(g.done?0x62c29c:kind==='hold'&&g!==next?0x6b777a:0xffcd65);
  }
  if(gate)gate.visible=!next;
 }
 function nearby(players,x,z,r){return players.some(m=>Math.hypot(m.root.position.x-x,m.root.position.z-z)<=r)}
 function update(players,dt){
  const pending=goals.find(g=>!g.done);
  if(kind==='hold'&&pending){
   hold=nearby(players,pending.x,pending.z,5)?Math.min(6,hold+dt):hold;
   if(hold>=6-1e-6){pending.done=true;hold=0}
  }else for(const g of goals){
   if(!g.done&&(kind==='break'?!g.targetWall.alive:nearby(players,g.x,g.z,3.4)))g.done=true;
  }
  paint();
  return goals.every(g=>g.done)&&(!exit||nearby(players,...exit,5));
 }
 function label(){
  const n=goals.filter(g=>g.done).length;
  if(n===goals.length)return exit?(kind==='collect'?'补给齐备 · 返回南侧 ★ 集结区':'砖垒已清 · 驶往北口 ★ 撤离'):'信标全部接通';
  if(kind==='hold')return '接通信标 '+goals[n].label+' · 圈内驻留 '+hold.toFixed(1)+' / 6 秒';
  return (kind==='collect'?'驶近补给箱':'击碎金色标记砖垒')+' · '+n+' / '+goals.length+' · M 查看位置';
 }
 paint();
 return {update,label,markers,goals,snapshot:()=>({done:goals.map(g=>g.done),hold}),receive(s){s.done.forEach((v,i)=>goals[i].done=v);hold=s.hold;paint()}};
}
