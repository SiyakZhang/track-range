import * as T from 'three';

// Keep the tall groves around the perimeter; the roadside scrub stays below the hull.
export function dressValley(scene,bounds,ground,solid){
 let seed=73691;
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
 function batch(parts,geometry){
  const mesh=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({roughness:.96,flatShading:true}),parts.length);
  parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c))});
  mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
 }
 batch(trunks,new T.CylinderGeometry(1,1,1,6));batch(leaves,new T.ConeGeometry(1,1,8));batch(stones,new T.DodecahedronGeometry(1,0));
}
