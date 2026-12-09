import * as T from 'three';

export function makeBrickMaterial(){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
 const g=canvas.getContext('2d');g.fillStyle='#684c40';g.fillRect(0,0,256,128);
 const tones=['#bb7653','#ae6449','#c17e59','#ae7053'];
 for(let row=0;row<4;row++)for(let col=-1;col<5;col++){
  const x=col*64+(row%2)*32,y=row*32;
  g.fillStyle=tones[(row*3+col+4)%4];g.fillRect(x+1,y+1,62,30);
  g.fillStyle='#d49368';g.fillRect(x+2,y+2,60,2);
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 return new T.MeshStandardMaterial({map,roughness:.98});
}

export function buildGrass(scene,tiles,size,ground){
 const positions=[],colors=[];
 const color=new T.Color();
 function tri(a,b,c,shade){positions.push(...a,...b,...c);color.set(shade);for(let i=0;i<3;i++)colors.push(color.r,color.g,color.b)}
 let seed=42;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(const [cx,cz] of tiles){
  const left=cx-size/2,right=cx+size/2;
  for(let z=cz-size/2;z<cz+size/2;z++){
   const a=[left,ground(z)+.035,z],b=[right,a[1],z],c=[right,ground(z+1)+.035,z+1],d=[left,c[1],z+1];
   tri(a,c,b,0x526d3d);tri(a,d,c,0x526d3d);
  }
  for(let i=0;i<340;i++){
   const x=left+.24+rand()*(size-.48),z=cz-size/2+.24+rand()*(size-.48),y=ground(z),h=.46+rand()*.58;
   const tip=[x+.13,y+h,z+.09],shade=[0x668641,0x759452,0x8b9d58,0x486b3e][i%4];
   tri([x-.21,y,z],[x+.21,y,z],tip,shade);tri([x,y,z-.2],[x,y,z+.2],tip,shade);
  }
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
 scene.add(new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})));
}

const prizes=[['drone',8,16,'翼','#4cb0bf'],['helmet',-8,0,'盾','#607cc4'],['repair',24,-8,'+','#679952'],['drone',-32,-16,'翼','#4cb0bf'],['helmet',8,-48,'盾','#607cc4'],['repair',32,-56,'+','#679952']];
function token(scene,x,y,z,symbol,tint){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
 const g=canvas.getContext('2d');g.fillStyle=tint;g.fillRect(4,4,88,88);g.strokeStyle='#ffe8aa';g.lineWidth=5;g.strokeRect(6,6,84,84);
 g.fillStyle='white';g.textAlign='center';g.textBaseline='middle';g.font='bold 56px sans-serif';g.fillText(symbol,48,50);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 const marker=new T.Sprite(new T.SpriteMaterial({map}));marker.scale.set(2,2,1);marker.position.set(x,y,z);scene.add(marker);return marker;
}
const fresh=()=>({active:0,ready:0,helmet:0,drone:0,next:0,notice:'',until:0});
export function createArcade({scene,ground,box,hit,repair}){
 const crews=[fresh(),fresh()];
 const items=prizes.map(([kind,x,z,symbol,tint])=>({kind,x,z,marker:token(scene,x,ground(z)+1.65,z,symbol,tint)}));
 const drones=crews.map(()=>{
  const group=new T.Group();box(0,0,0,.78,.28,.56,0x376771,group);
  for(const x of [-.56,.56])for(const z of [-.4,.4])box(x,.15,z,.72,.07,.24,0x91cdc7,group);
  scene.add(group);group.visible=false;return group;
 });
 function show(i,model,on,t){
  const drone=drones[i];drone.visible=!!model&&on;
  if(drone.visible)drone.position.copy(model.root.position).add(new T.Vector3(Math.cos(t*2)*1.8,3.1+.22*Math.sin(t*4),Math.sin(t*2)*1.8));
 }
 function update(t,models,enemies){
  for(const [i,model] of models.entries()){
   const c=crews[i];if(!model){show(i,null,false,t);continue}
   const p=model.root.position;
   for(const item of items){
    if(!item.marker.visible||Math.hypot(item.x-p.x,item.z-p.z)>2.4)continue;
    item.marker.visible=false;c.until=t+2;
    if(item.kind==='repair'){repair(i);c.notice='拾取维修包 · 装甲 +3'}
    else if(item.kind==='helmet'){c.helmet=t+7;c.notice='拾取护盾'}
    else{c.drone=t+18;c.next=t;c.notice='无人机已升空'}
   }
   show(i,model,c.drone>t,t);
   if(c.drone>t&&t>=c.next){
    let nearest=null,dist=22**2;
    for(const e of enemies){if(e.hp<=0)continue;const d=e.model.root.position.distanceToSquared(p);if(d<dist){nearest=e;dist=d}}
    if(nearest){hit(nearest);c.next=t+2}
   }
  }
 }
 function activate(i,t){const c=crews[i];if(t>=c.ready){c.active=t+1.4;c.ready=t+6}}
 function protect(i,t){
  const c=crews[i];if(c.helmet>t)return true;
  if(c.active<=t)return false;
  c.active=0;c.notice='已拦截来弹';c.until=t+1.5;return true;
 }
 function hud(i,t,warn,grass){
  const c=crews[i],left=end=>Math.ceil(end-t)+'秒';
  return [warn?'⚠ 来弹预警':'',c.active>t?'主动防御已展开':c.ready>t?'主动防御 '+left(c.ready):'E 主动防御',grass?'草丛内':'',c.helmet>t?'护盾 '+left(c.helmet):'',c.drone>t?'无人机 '+left(c.drone):'',c.until>t?c.notice:''].filter(Boolean).join(' · ');
 }
 function snapshot(t){return {t,items:items.map(a=>a.marker.visible),drones:drones.map(a=>a.visible)}}
 function receive(s,models){items.forEach((a,i)=>a.marker.visible=s.items[i]);models.forEach((m,i)=>show(i,m,s.drones[i],s.t))}
 return {update,activate,protect,hud,snapshot,receive,resetPeer(){crews[1]=fresh()}};
}
