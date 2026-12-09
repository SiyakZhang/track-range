import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from 'three';

// Tiles remain two triangles until a track touches them. Each edited tile keeps
// a shared world-space sampling grid so impressions also meet across its edges.
export function createTracks(scene,height,bounds={half:32,north:-108,south:40},valley=false,assault=false){
 const tileSize=4, cells=40, step=tileSize/cells;
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.97});
 // A repeatable dust/gravel texture gives the large clear lanes ground detail
 // without adding meshes or obstacles. Track deformations retain these UVs.
 if(assault){
  const side=128,data=new Uint8Array(side*side*4);let noise=12391;
  for(let i=0;i<data.length;i+=4){
   noise=(Math.imul(noise,1664525)+1013904223)>>>0;
   const value=204+(noise>>>27)-(noise%67===0?45:0);
   data[i]=value;data[i+1]=value;data[i+2]=value;data[i+3]=255;
  }
  const map=new T.DataTexture(data,side,side);map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true;
  material.map=map;
 }
 const dirt=new T.Color(0x76634d),burnt=new T.Color(0x594c41);
 const base=new T.Color(0xbf9264);
 const shoulder=new T.Color(0x97916b),road=new T.Color(0xc7a77c),tint=new T.Color();
 function paint(x,z,out){
  out.copy(base);
  if(valley){
   const center=3*Math.sin(z*.045);
   const verge=T.MathUtils.smoothstep(Math.abs(x-center),9,34);
   out.copy(road).lerp(shoulder,verge*(.76+.17*Math.sin(z*.12+x*.08)));
   out.multiplyScalar(.97+.04*Math.sin(x*.34+Math.cos(z*.18)));
  }
  if(assault){
   const weather=.5+.5*Math.sin(x*.22+z*.14+2*Math.sin(z*.067));
   out.lerp(dirt,.28+.42*weather);
   const wheelTrack=Math.abs(Math.abs(x)-16-1.4*Math.sin(z*.07));
   out.lerp(burnt,.27*(1-T.MathUtils.smoothstep(wheelTrack,1,4)));
  }
  return out;
 }
 const tiles=new Map();
 const key=(x,z)=>x+','+z;
 function geometry(x,z,n){
  const g=new T.PlaneGeometry(tileSize,tileSize,n,n);
  g.rotateX(-Math.PI/2);
  const pos=g.attributes.position,colors=new Float32Array(pos.count*3);
  for(let i=0;i<pos.count;i++){
   const wz=z+pos.getZ(i)+2;
   pos.setXYZ(i,x+pos.getX(i)+2,height(wz,x+pos.getX(i)+2),wz);
   paint(pos.getX(i),wz,tint).toArray(colors,i*3);
  }
  g.setAttribute('color',new T.BufferAttribute(colors,3));g.computeVertexNormals();return g;
 }
 // Sample the ramp at the same one-unit intervals as its collision strips.
 const patches=[];
 let vertexOffset=0;
 for(let x=-bounds.half;x<bounds.half;x+=4)for(let z=bounds.north;z<bounds.south;z+=4){
  const patch=geometry(x,z,z>=-40&&z< -8?4:1);
  tiles.set(key(x,z),{offset:vertexOffset,count:patch.attributes.position.count,mesh:null});
  vertexOffset+=patch.attributes.position.count;patches.push(patch);
 }
 const coarse=new T.Mesh(mergeGeometries(patches),material);
 coarse.receiveShadow=true;scene.add(coarse);
 for(const patch of patches)patch.dispose();
 function stamp(px,pz,ax,az){
  const radius=.46;
  for(let tx=Math.floor((px-radius)/4)*4;tx<=px+radius;tx+=4){
   for(let tz=Math.floor((pz-radius)/4)*4;tz<=pz+radius;tz+=4){
    const tile=tiles.get(key(tx,tz));if(!tile)continue;
    if(!tile.mesh){
     tile.mesh=new T.Mesh(geometry(tx,tz,cells),material);
     tile.mesh.receiveShadow=true;scene.add(tile.mesh);
     const positions=coarse.geometry.attributes.position;
     for(let k=tile.offset;k<tile.offset+tile.count;k++)positions.setXYZ(k,tx,-3,tz);
     positions.needsUpdate=true;
    }
    const {position,color,normal}=tile.mesh.geometry.attributes;
    const loX=Math.max(0,Math.floor((px-radius-tx)/step)),hiX=Math.min(cells,Math.ceil((px+radius-tx)/step));
    const loZ=Math.max(0,Math.floor((pz-radius-tz)/step)),hiZ=Math.min(cells,Math.ceil((pz+radius-tz)/step));
    const idx=(i,j)=>j*(cells+1)+i;
    for(let j=loZ;j<=hiZ;j++)for(let i=loX;i<=hiX;i++){
     const k=idx(i,j),dx=position.getX(k)-px,dz=position.getZ(k)-pz;
     const across=Math.abs(dx*ax+dz*az),along=Math.abs(-dx*az+dz*ax);
     if(across>.39||along>.19)continue;
     const taper=1-T.MathUtils.smoothstep(along,.10,.19);
     const center=1-T.MathUtils.smoothstep(across,.22,.34);
     const ridge=Math.max(0,1-Math.abs(across-.337)/.055);
     const tread=1-T.MathUtils.smoothstep(Math.abs(along-.065),.015,.07);
     const change=taper*(.038*ridge-center*(.067+.035*tread));
     const original=height(position.getZ(k),position.getX(k)),old=position.getY(k)-original;
     const depth=change<0?Math.min(old,change):old<-.001?old:Math.max(old,change);
     position.setY(k,original+depth);
     const shade=1+Math.min(0,depth)*2.8;
     paint(position.getX(k),position.getZ(k),tint);color.setXYZ(k,tint.r*shade,tint.g*shade,tint.b*shade);
    }
    for(let j=Math.max(0,loZ-1);j<=Math.min(cells,hiZ+1);j++)for(let i=Math.max(0,loX-1);i<=Math.min(cells,hiX+1);i++){
     const l=Math.max(0,i-1),r=Math.min(cells,i+1),b=Math.max(0,j-1),f=Math.min(cells,j+1);
     const nx=(position.getY(idx(l,j))-position.getY(idx(r,j)))/((r-l)*step);
     const nz=(position.getY(idx(i,b))-position.getY(idx(i,f)))/((f-b)*step);
     const len=Math.hypot(nx,1,nz);normal.setXYZ(idx(i,j),nx/len,1/len,nz/len);
    }
    position.needsUpdate=color.needsUpdate=normal.needsUpdate=true;
   }
  }
 }
 const previous=new WeakMap();
 function surfaceHeight(x,z){
  const tx=Math.floor(x/tileSize)*tileSize,tz=Math.floor(z/tileSize)*tileSize;
  const pos=tiles.get(key(tx,tz))?.mesh?.geometry.attributes.position;
  if(!pos)return height(z,x);
  const u=(x-tx)/step,w=(z-tz)/step;
  const i=Math.min(cells-1,Math.floor(u)),j=Math.min(cells-1,Math.floor(w));
  const a=j*(cells+1)+i,b=a+cells+1;
  const top=T.MathUtils.lerp(pos.getY(a),pos.getY(a+1),u-i);
  const bottom=T.MathUtils.lerp(pos.getY(b),pos.getY(b+1),u-i);
  return T.MathUtils.lerp(top,bottom,w-j);
 }
 function print(model,grounded){
  let ends=previous.get(model);if(!ends){ends=[null,null];previous.set(model,ends)}
  const axle=new T.Vector3(1,0,0).applyQuaternion(model.root.quaternion);
  const length=Math.hypot(axle.x,axle.z)||1;
  for(let s=0;s<2;s++){
   if(!grounded[s]){ends[s]=null;continue}
   const p=model.root.localToWorld(new T.Vector3(s?1.36:-1.36,0,.85));
   if(!ends[s]||p.distanceTo(ends[s])>4){ends[s]=p;continue}
   const delta=p.clone().sub(ends[s]);const distance=delta.length();delta.normalize();
   for(let d=.21;d<=distance;d+=.21){
    ends[s].addScaledVector(delta,.21);
    stamp(ends[s].x,ends[s].z,axle.x/length,axle.z/length);
   }
  }
 }
 return {print,surfaceHeight};
}
