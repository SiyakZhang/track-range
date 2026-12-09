import * as T from 'three';

// Keep the tall groves around the perimeter; the roadside scrub stays below the hull.
export function dressValley(scene,bounds,ground,solid,run){
 let seed=run?(run.seed^73691)>>>0:73691;
 const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 const trunks=[],leaves=[],stones=[],object=new T.Object3D();
 function part(list,x,y,z,sx,sy,sz,color){
  object.position.set(x,y,z);object.rotation.set(0,random()*6.28,0);object.scale.set(sx,sy,sz);object.updateMatrix();
  list.push([object.matrix.clone(),color]);
 }
 for(let i=0;i<135;i++){
  const end=i%4===0;
  const x=end?(random()-.5)*150:(bounds.half+2+random()*12)*(i%2?1:-1);
  const z=end?(i%8?bounds.north-4-random()*16:bounds.south+5+random()*18):bounds.north+random()*(bounds.south-bounds.north);
  const y=ground(z,x),h=4+random()*5;
  part(trunks,x,y+h*.25,z,.23,h*.5,.23,0x685346);
  for(let k=0;k<3;k++){
   const r=h*(.33-k*.065);
   part(leaves,x,y+h*(.43+k*.19),z,r,h*.49,r,[0x475748,0x56684f,0x657951][k]);
  }
 }
 for(const [x,z] of [[-63,-71],[-64,-66],[62,-47],[65,-43],[-63,16],[60,27]]){
  const y=ground(z,x);solid(x,y+1.4,z,.65,2.8,.65,0x715d48);
  part(leaves,x,y+3.7,z,2.2,4,2.3,0x597456);part(leaves,x,y+5.6,z,1.6,3.1,1.5,0x71835e);
 }
 for(let i=0;i<590;i++){
  const x=(random()-.5)*(bounds.half*2-6),z=bounds.north+4+random()*(bounds.south-bounds.north-8);
  if(Math.abs(x)<12||Math.abs(z+8)<5)continue;
  const r=.12+random()*.42;
  part(stones,x,ground(z,x)+r*.09,z,r,r*.54,r*.81,i%3?0x918469:0x778059);
 }
 // Large silhouettes live beyond the perimeter. Inside the field only shallow
 // blast scars are added, keeping both assault lanes open.
 const structures=[],drums=[],scars=[],fires=[];
 function structure(x,y,z,w,h,d,tint,yaw=0,tilt=0){
  object.position.set(x,y,z);object.rotation.set(0,yaw,tilt);object.scale.set(w,h,d);object.updateMatrix();
  structures.push([object.matrix.clone(),tint]);
 }
 if(run){
  const first=Math.floor(random()*3);
  run.sectors.forEach(({z},i)=>{
   const sign=random()<.5?-1:1,x=sign*(bounds.half+9),depth=z-24-random()*22,y=ground(depth,x);
   const type=(first+i)%3;
   if(type===0){
    // Roofless workshops and a pair of scorched chimneys.
    for(let n=0;n<6;n++){
     const height=3+random()*6;
     structure(x,y+height/2,depth+n*3,1.2,height,2.8,0x655954);
     if(n%2===0)structure(x+sign*3,y+height,depth+n*3,7,.34,.3,0x3e4445,0,.1);
    }
    for(let n=0;n<2;n++)part(drums,x+sign*(6+4*n),y+8-n*2,depth-3,1.15,16-n*4,1.15,0x705548);
    fires.push([x+6*sign,y+16,depth-3]);
   }else if(type===1){
    // Elevated water tank with a service platform, legs and cross-braces.
    for(const dx of [-2,2])for(const dz of [-2,2])structure(x+dx,y+4,depth+dz,.4,8,.4,0x655747);
    for(const dz of [-2,2])structure(x,y+4,depth+dz,.24,8,.24,0x66584e,0,.47);
    structure(x,y+8,depth,6,.4,6,0x615951);part(drums,x,y+10,depth,3.3,4,3.3,0x718487);
    part(drums,x,y+12.1,depth,3.5,.35,3.5,0x4e5d62);
   }else{
    // Field depot with a tent line, cargo stacks and a parked supply truck.
    for(let n=0;n<3;n++){
     const dz=depth+n*8;structure(x,y+1.3,dz,5,2.6,6,0x7b8066);
     for(const side of [-1,1])structure(x+side*1.4,y+3.1,dz,3.1,.22,6.5,0x929077,0,-side*.38);
     structure(x-sign*2.54,y+1.1,dz,.15,2.2,2.2,0x454a40);
    }
    for(let n=0;n<7;n++)structure(x+sign*(5+n%3*1.7),y+.7+Math.floor(n/5)*1.4,depth+Math.floor(n/3)*2,1.5,1.4,1.6,0x897451);
    structure(x,y+1.9,depth-10,2.8,2.3,5,0x667265);structure(x,y+1.55,depth-13,2.7,1.9,2.2,0x53625b);
    for(const dx of [-1.3,1.3])for(const dz of [-12.6,-8.2])structure(x+dx,y+.7,depth+dz, .58,1.4,1.4,0x353c3a);
   }
   for(let j=0;j<12;j++){
    const sx=(random()-.5)*80,sz=z-random()*74,r=1+random()*1.6;
    part(scars,sx,ground(sz,sx)+.035,sz,r,.07,r*.78,0x726252);
    part(scars,sx,ground(sz,sx)+.065,sz,r*.72,.055,r*.61,0x554c43);
    for(let n=0;n<5;n++){
     const a=random()*Math.PI*2,dx=sx+Math.cos(a)*r,dz=sz+Math.sin(a)*r;
     part(stones,dx,ground(dz,dx)+.04,dz,.25+random()*.28,.16,.32,0x6f5e51);
    }
   }
   // Low sandbag firing positions sit on the far shoulder.
   for(let n=0;n<9;n++)for(let row=0;row<2;row++)
    structure(-sign*(bounds.half+1.8)+Math.sin(n*.42),ground(z+n,-sign*bounds.half)+.27+row*.43,z+n+.45*row,1.2,.48,1.1,0x958663);
  });
 }
 function batch(parts,geometry){
  if(!parts.length)return;
  const mesh=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({roughness:.96,flatShading:true}),parts.length);
  parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c))});
  mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
 }
 batch(trunks,new T.CylinderGeometry(1,1,1,6));batch(leaves,new T.ConeGeometry(1,1,8));batch(stones,new T.DodecahedronGeometry(1,0));
 batch(structures,new T.BoxGeometry());batch(drums,new T.CylinderGeometry(1,1,1,12));batch(scars,new T.CylinderGeometry(1,1,1,12));
 if(!fires.length)return;
 const smoke=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshLambertMaterial({color:0x726e68,transparent:true,opacity:.46,depthWrite:false}),fires.length*9);
 smoke.frustumCulled=false;scene.add(smoke);
 return time=>{
  let index=0;
  for(const [x,y,z] of fires)for(let n=0;n<9;n++){
   const u=(n/9+time*.065)%1,r=(1.1+3.4*u)*Math.min(1,u*12,(1-u)*10);
   object.position.set(x+u*u*9,y+u*19,z+Math.sin(n*2+time*.18)*u*2);
   object.rotation.set(0,time*.12+n,n*.7);object.scale.set(r*1.2,r,r);object.updateMatrix();smoke.setMatrixAt(index++,object.matrix);
  }
  smoke.instanceMatrix.needsUpdate=true;
 };

}
