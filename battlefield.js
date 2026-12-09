// Positions are in game-map coordinates. The three approaches cross at the depot.
export const field={half:56,north:-132,south:52};
export const tileSize=8;
export const dividerZ=-8;
const openings=[-40,-32,-24,-8,0,8,24,32,40];
const divider=Array.from({length:15},(_,i)=>(i-7)*8);
export const blocks=[[-40,-96],[-16,-88],[16,-96],[40,-80],[-40,-56],[-16,-48],[0,-64],[24,-56],[-32,-24],[-16,-32],[48,-16],[40,-24],[-40,16],[-16,8],[24,16]].concat(divider.filter(x=>!openings.includes(x)).map(x=>[x,dividerZ])).map(([x,z])=>[x,z,tileSize,tileSize]);
export const baseZ=40;
const courtyard=[[-8,32],[8,32],[-8,40],[8,40],[-8,48],[0,48],[8,48]];
export const bricks=[[-24,-80],[8,-80],[32,-64],[-32,-40],[0,-32],[24,-32],[8,0],[48,0]].concat(openings.map(x=>[x,dividerZ]),courtyard);
export const grassTiles=[[-32,-96],[0,-88],[24,-80],[-24,-64],[8,-56],[40,-48],[-40,-32],[8,-24],[32,-16],[-24,8],[0,8],[16,24]];
export function inGrass(x,z){return grassTiles.some(([cx,cz])=>Math.abs(x-cx)<tileSize/2&&Math.abs(z-cz)<tileSize/2)}
export const approaches=[
 [[-38,-78],[-31,-60],[-41,-35],[-24,-12],[-18,8],[-9,20]],
 [[-4,-88],[8,-68],[-5,-46],[5,-29],[-6,-12],[1,12]],
 [[36,-90],[27,-71],[39,-49],[29,-29],[40,-9],[20,12]]
];
// Four-way navigation around expanded static colliders leaves room for the tracks.
export function makeNavigator(obstacles){
 const cell=4;
 const blocked=(x,z)=>Math.abs(x)>52||z< -128||z>48||obstacles.some(b=>Math.abs(x-b.x)<b.w/2+2&&Math.abs(z-b.z)<b.d/2+2);
 const nodes=[];
 for(let z=-128;z<=48;z+=cell)for(let x=-52;x<=52;x+=cell)if(!blocked(x,z))nodes.push({x,z,edges:[]});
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
