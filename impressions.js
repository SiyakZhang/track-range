import * as T from 'three';

// Recycle a fixed number of tread impressions across the course.
export function createTracks(scene,height){
 const capacity=4800, stamp=new T.Object3D();
 const material=new T.MeshBasicMaterial({color:0x976f49,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(.53,.14),material,capacity);
 mesh.count=0;mesh.frustumCulled=false;scene.add(mesh);
 const previous=new WeakMap();let cursor=0;
 return function print(model,grounded){
  let ends=previous.get(model);
  if(!ends){ends=[null,null];previous.set(model,ends)}
  model.root.updateWorldMatrix(true,false);
  for(let s=0;s<2;s++){
   if(!grounded[s]){ends[s]=null;continue}
   const pos=model.root.localToWorld(new T.Vector3(s?1.36:-1.36,0,.85));
   if(!ends[s]){ends[s]=pos;continue}
   const delta=pos.clone().sub(ends[s]);delta.y=0;
   const length=delta.length();if(length>4){ends[s]=pos;continue}
   if(length<.23)continue;
   delta.normalize();
   for(let distance=.23;distance<=length;distance+=.23){
    const p=ends[s].addScaledVector(delta,.23);
    stamp.position.set(p.x,height(p.z)+.014,p.z);
    const slope=(height(p.z+.05)-height(p.z-.05))/.1;
    const normal=new T.Vector3(0,1,-slope).normalize();
    const axle=new T.Vector3(1,0,0).transformDirection(model.root.matrixWorld);
    axle.addScaledVector(normal,-axle.dot(normal)).normalize();
    stamp.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(axle,normal.clone().cross(axle),normal));
    stamp.updateMatrix();mesh.setMatrixAt(cursor,stamp.matrix);
    cursor=(cursor+1)%capacity;mesh.count=Math.min(capacity,mesh.count+1);
   }
   mesh.instanceMatrix.needsUpdate=true;
  }
 };
}
