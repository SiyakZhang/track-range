import * as T from 'three';

export const wheelStations = [-1.65,-1.1,-.55,0,.55,1.1,1.65];
const rubber = new T.MeshStandardMaterial({color:0x353731,roughness:.98});
const steel = new T.MeshStandardMaterial({color:0x59584e,roughness:.8,metalness:.62});
const block = new T.BoxGeometry();
const wheelRadius=.305;
const treadCount=80;
const dummy=new T.Object3D();

function part(parent,geometry,material,x,y,z){
 const obj=new T.Mesh(geometry,material);
 obj.position.set(x,y,z);parent.add(obj);obj.castShadow=true;obj.receiveShadow=true;return obj;
}
function cylinder(parent,m,x,y,z,top,bottom,len,axis){
 const obj=part(parent,new T.CylinderGeometry(top,bottom,len,20),m,x,y,z);
 if(axis==='x')obj.rotation.z=Math.PI/2;
 if(axis==='z')obj.rotation.x=Math.PI/2;
 return obj;
}
export function buildTank(scene,color){
 const root=new T.Group();scene.add(root);
 const paint=new T.MeshStandardMaterial({color,roughness:.83,metalness:.28,side:T.DoubleSide});
 const trim=paint.clone();trim.color.multiplyScalar(.75);
 const wheels=[], phase=[0,0];
 for(const side of [-1,1]){
  for(const z of wheelStations){
   const wheel=cylinder(root,rubber,side*1.36,-.51,z,wheelRadius,wheelRadius,.43,'x');
   cylinder(wheel,trim,0,-side*.22,0,.245,.245,.04);
   cylinder(wheel,paint,0,-side*.25,0,.105,.13,.08);
   wheels.push(wheel);
  }
  for(const z of [-1.98,1.98])cylinder(root,steel,side*1.36,-.27,z,.32,.32,.48,'x');

 }
 const pads=new T.InstancedMesh(block,steel,treadCount*2);
 pads.castShadow=true;pads.frustumCulled=false;root.add(pads);
 const turret=new T.Group();root.add(turret);turret.position.y=.51;
 const gun=new T.Group();turret.add(gun);
 return {root,turret,gun,wheels,pads,phase};
}
export function animateTracks(model,left,right,dt){
 for(let s=0;s<2;s++){
  const travel=(s?right:left)*dt;
  model.phase[s]+=travel;
  const row=model.wheels.slice(s*7,s*7+7);
  for(const wheel of row)wheel.rotateY(travel/wheelRadius);
  const path=[[-1.98,.06],[1.98,.06],[2.22,-.09],[2.29,-.28],[2.17,-.5],
   ...row.map(w=>[w.position.z,w.position.y-wheelRadius]).reverse(),[-2.17,-.5],[-2.29,-.28],[-2.22,-.09],[-1.98,.06]];
  const lengths=path.slice(1).map(([z,y],i)=>Math.hypot(z-path[i][0],y-path[i][1]));
  const loop=lengths.reduce((a,b)=>a+b,0);
  for(let i=0;i<treadCount;i++){
   let u=T.MathUtils.euclideanModulo(i*loop/treadCount-model.phase[s],loop),j=0;
   while(j<lengths.length-1&&u>lengths[j])u-=lengths[j++];
   const [az,ay]=path[j],[bz,by]=path[j+1],f=u/lengths[j];
   dummy.position.set(s?1.36:-1.36,ay+(by-ay)*f,az+(bz-az)*f);
   dummy.rotation.set(-Math.atan2(by-ay,bz-az),0,0);
   dummy.scale.set(.56,.075,loop/treadCount*.91);dummy.updateMatrix();
   model.pads.setMatrixAt(s*treadCount+i,dummy.matrix);
  }
 }
 model.pads.instanceMatrix.needsUpdate=true;
}

