// Positions are in game-map coordinates. The three approaches cross at the depot.
export const field={half:72,north:-148,south:60};
// Heights at four-unit grid nodes. The middle approaches and the base share the valley floor.
function nodeHeight(x,z){
 const ramp=n=>{const u=Math.min(1,Math.max(0,n));return u*u*(3-2*u)};
 const west=5*ramp((-x-32)/29)*ramp((z+133)/30)*ramp((-z+9)/32);
 const east=3*ramp((x-35)/27)*ramp((z+104)/26)*ramp((19-z)/29);
 return west+east;
}
const heights=new Map();
function vertexHeight(x,z){
 const key=x*1024+z;
 if(!heights.has(key))heights.set(key,nodeHeight(x,z));
 return heights.get(key);
}
export function fieldHeight(z,x){
 const left=Math.floor(x/4)*4,near=Math.floor(z/4)*4,u=(x-left)/4,v=(z-near)/4;
 const b=vertexHeight(left+4,near),c=vertexHeight(left,near+4);
 if(u+v<=1)return (1-u-v)*vertexHeight(left,near)+u*b+v*c;
 return (u+v-1)*vertexHeight(left+4,near+4)+(1-v)*b+(1-u)*c;
}
export const tileSize=8;
export const dividerZ=-8;
const openings=[-64,-56,-48,-40,-32,-24,-8,0,8,24,32,40,48,56,64];
const divider=Array.from({length:19},(_,i)=>(i-9)*8);
export const blocks=[[-48,-96],[48,-80],[-16,-48],[24,-56],[-32,-24],[40,-24],[-40,16],[24,16]].concat(divider.filter(x=>!openings.includes(x)).map(x=>[x,dividerZ])).map(([x,z])=>[x,z,tileSize,tileSize]);
export const baseZ=40;
const courtyard=[[-8,32],[8,32],[-8,40],[8,40],[-8,48],[0,48],[8,48]];
export const bricks=[[-56,-64],[56,-48],[-24,-80],[8,-80],[32,-64],[-32,-40],[0,-32],[24,-32],[8,0],[48,0]].concat(openings.map(x=>[x,dividerZ]),courtyard);
export const grassTiles=[[-56,8],[56,8],[-64,-96],[64,-72],[-32,-96],[0,-88],[24,-80],[-24,-64],[8,-56],[40,-48],[-40,-32],[8,-24],[32,-16],[-24,8],[0,8],[16,24]];
export function inGrass(x,z,tiles=grassTiles){return tiles.some(([cx,cz])=>Math.abs(x-cx)<tileSize/2&&Math.abs(z-cz)<tileSize/2)}
export const approaches=[
 [[-38,-78],[-31,-60],[-41,-35],[-24,-12],[-18,8],[-9,20]],
 [[-4,-88],[8,-68],[-5,-46],[5,-29],[-6,-12],[1,12]],
 [[36,-90],[27,-71],[39,-49],[29,-29],[40,-9],[20,12]]
];
// Four-way navigation around expanded static colliders leaves room for the tracks.
export function makeNavigator(obstacles,bounds=field){
 const cell=4;
 const blocked=(x,z)=>Math.abs(x)>bounds.half-4||z<bounds.north+4||z>bounds.south-4||obstacles.some(b=>Math.abs(x-b.x)<b.w/2+2&&Math.abs(z-b.z)<b.d/2+2);
 const nodes=[];
 for(let z=bounds.north+4;z<=bounds.south-4;z+=cell)for(let x=4-bounds.half;x<=bounds.half-4;x+=cell)if(!blocked(x,z))nodes.push({x,z,edges:[]});
 const index=new Map(nodes.map(n=>[n.x+','+n.z,n]));
 for(const n of nodes)for(const [dx,dz] of [[4,0],[-4,0],[0,4],[0,-4],[4,4],[-4,4],[4,-4],[-4,-4]]){
  const other=index.get((n.x+dx)+','+(n.z+dz));
  if(other&&!blocked(n.x+dx/2,n.z+dz/2)&&(!dx||!dz||(index.has((n.x+dx)+','+n.z)&&index.has(n.x+','+(n.z+dz)))))n.edges.push(other);
 }
 function nearest(x,z){let best,dist=Infinity;for(const n of nodes){const d=(x-n.x)**2+(z-n.z)**2;if(d<dist){dist=d;best=n}}return best}
 function route(p,x,z){
  const start=nearest(p.x,p.z),end=nearest(x,z),queue=[start],parents=new Map([[start,null]]);
  for(let i=0;i<queue.length;i++){const n=queue[i];if(n===end)break;
   for(const edge of n.edges)if(!parents.has(edge)){parents.set(edge,n);queue.push(edge)}
  }
  const result=[];if(!parents.has(end))return result;
  for(let n=end;n&&n!==start;n=parents.get(n))result.push(n);
  result.reverse();
  // Skip intermediate grid turns only when the full track width can pass.
  const smooth=[];let anchor=start;
  for(let i=0;i<result.length;){
   let last=i;
   for(let j=i+1;j<result.length;j++){
    const dx=result[j].x-anchor.x,dz=result[j].z-anchor.z;
    const steps=Math.ceil(Math.hypot(dx,dz));
    let clear=true;
    for(let k=1;k<=steps;k++){
     if(blocked(anchor.x+dx*k/steps,anchor.z+dz*k/steps)){clear=false;break}
    }
    if(!clear)break;
    last=j;
   }
   anchor=result[last];smooth.push(anchor);i=last+1;
  }
  return smooth;
 }
 return {route,nearest};
}
