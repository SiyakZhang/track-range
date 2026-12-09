import * as T from 'three';

export const wheelStations = [-1.65,-1.1,-.55,0,.55,1.1,1.65];
const rubber = new T.MeshStandardMaterial({color:0x353731,roughness:.98});
const steel = new T.MeshStandardMaterial({color:0x59584e,roughness:.8,metalness:.62});
const glass = new T.MeshStandardMaterial({color:0x243937,metalness:.68,roughness:.25});
const block = new T.BoxGeometry();
const wheelRadius=.305;
const treadCount=80;
const dummy=new T.Object3D();

function part(parent,geometry,material,x,y,z){
 const obj=new T.Mesh(geometry,material);
 obj.position.set(x,y,z);parent.add(obj);obj.castShadow=true;obj.receiveShadow=true;return obj;
}
function plate(parent,m,x,y,z,w,h,d){
 const obj=part(parent,block,m,x,y,z);obj.scale.set(w,h,d);return obj;
}
// Connect matched horizontal outlines to form welded armor panels.
function armor(parent,m,lower,upper){
 const points=[...lower,...upper],faces=[],n=lower.length;
 for(let i=0;i<n;i++){
  const j=(i+1)%n;
  faces.push(i,j,n+j,i,n+j,n+i);
 }
 for(let i=1;i<n-1;i++)faces.push(n,n+i,n+i+1,0,i+1,i);
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(faces.flatMap(i=>points[i]),3));
 geometry.computeVertexNormals();return part(parent,geometry,m,0,0,0);
}
function outline(w,front,rear,cut,y){
 return [[-w+cut,y,-front],[-w,y,-front+cut],[-w,y,rear-cut],[-w+cut,y,rear],[w-cut,y,rear],[w,y,rear-cut],[w,y,-front+cut],[w-cut,y,-front]];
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
 armor(root,paint,outline(1.24,2.15,2.05,.24,-.36),outline(1.53,2.45,2.22,.3,.15));
 armor(root,paint,outline(1.53,2.45,2.22,.3,.15),outline(1.44,1.38,2.12,.25,.48));
 for(let i=0;i<14;i++)plate(root,steel,0,.5,1.1+i*.074,1.86,.04,.035);
 const wheels=[], phase=[0,0];
 for(const side of [-1,1]){
  for(const z of wheelStations){
   const wheel=cylinder(root,rubber,side*1.36,-.51,z,wheelRadius,wheelRadius,.43,'x');
   cylinder(wheel,trim,0,-side*.22,0,.245,.245,.04);
   cylinder(wheel,paint,0,-side*.25,0,.105,.13,.08);
   wheels.push(wheel);
  }
  for(const z of [-1.98,1.98])cylinder(root,steel,side*1.36,-.27,z,.32,.32,.48,'x');
  for(let j=0;j<6;j++)plate(root,j%2?paint:trim,side*1.65,.015,-1.8+j*.72,.09,.38,.69);
  plate(root,paint,side*1.39,.25,0,.66,.09,4.45);
 }
 const pads=new T.InstancedMesh(block,steel,treadCount*2);
 pads.castShadow=true;pads.frustumCulled=false;root.add(pads);
 const turret=new T.Group();root.add(turret);turret.position.y=.51;
 armor(turret,paint,outline(1.22,1.58,1.36,.4,.01),outline(.92,1.08,1.25,.32,.65));
 for(const x of [-.56,.5]){
  cylinder(turret,trim,x,.69,.13,.34,.38,.1);
  plate(turret,glass,x,.78,-.09,.33,.11,.13);
 }
 plate(turret,trim,0,.31,1.45,1.72,.53,.34);
 for(let i=0;i<7;i++)plate(turret,steel,-.8+i*.265,.38,1.65,.045,.37,.04);
 cylinder(turret,steel,.81,1.12,.95,.008,.018,.99);
 const gun=new T.Group();turret.add(gun);gun.position.set(0,.29,-1.24);
 plate(gun,trim,0,0,-.09,.69,.45,.47);
 cylinder(gun,paint,0,0,-1.4,.075,.115,2.8,'z');
 cylinder(gun,trim,0,0,-1.3,.14,.14,.54,'z');
 cylinder(gun,steel,0,0,-2.8,.094,.094,.1,'z');
 cylinder(gun,rubber,0,0,-2.854,.064,.064,.012,'z');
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

