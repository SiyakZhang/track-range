import * as T from 'three';

const schemes={
 olive:['#697c53','#c2d9a4','#384936'],
 blue:['#407c92','#e0d6ad','#264457'],
 rust:['#af4734','#edd08e','#553643'],
 plum:['#8a4667','#e9ab61','#3d364f']
};
export function paintArmor(original,team){
 const finish=original.clone();
 // Baked roughness maps include polished patches; enamel needs a reliable matte floor.
 finish.roughnessMap=null;
 finish.roughness=/Light/.test(original.name)?.44:.89;
 finish.metalness=/MainMetal|material/i.test(original.name)?.09:.22;
 finish.envMapIntensity=.28;
 if(!/MainMetal|material/i.test(original.name))return finish;
 const [coat,stripe,shadow]=schemes[team].map(c=>new T.Color(c));
 const rgb=c=>'vec3('+c.toArray().map(n=>n.toFixed(4)).join(',')+')';
 finish.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 panel;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npanel=position;');
  const pattern=team==='blue'?'abs(panel.x) + panel.z*.10':'panel.z + abs(panel.x)*.62';
  shader.fragmentShader='varying vec3 panel;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   float grain=clamp(dot(diffuseColor.rgb,vec3(.3,.58,.12))*3.6,.12,1.15);
   float band=fract((${pattern})*.62+.12);
   vec3 enamel=mix(${rgb(shadow)},${rgb(coat)},smoothstep(.05,.58,grain));
   enamel=mix(enamel,${rgb(stripe)},smoothstep(.81,.83,band)*(1.-smoothstep(.91,.93,band))*.67);
   diffuseColor.rgb=mix(diffuseColor.rgb,enamel*(.46+.54*grain),.87);`);
 };
 finish.customProgramCacheKey=()=>team;
 return finish;
}

export function decorateRange({box,solid,ground}){
 const ivory=0xdacfb7, blue=0x33687a, dark=0x344551,amber=0xe49950;
 // Shelters, ventilation hoods and striped portal columns repeat along the route.
 for(const [x,z] of [[-22,11],[22,-7],[-22,-50],[22,-83]]){
  const y=ground(z),face=Math.sign(-x);
  solid(x,y+1.75,z,7,3.5,8,blue);
  box(x,y+3.65,z,7.5,.42,8.55,ivory);
  solid(x+.9*face,y+4.45,z+1,3.4,1.3,3.1,dark);
  for(let i=0;i<4;i++)box(x+3.52*face,y+2,z-2.7+i*1.75,.12,.88,1.28,0x203947);
  for(const end of [-1,1])box(x,y+1.7,z+end*4.03,6.7,.29,.09,amber);
 }
 for(const z of [-40,-88]){
  const y=ground(z);
  for(const side of [-1,1]){
   solid(side*8,y+2.9,z,1.05,5.8,1.45,dark);
   for(let i=0;i<3;i++)box(side*8,y+1.2+i*1.4,z+.75,1.08,.48,.12,i===1?(z===-88?0x65bdab:amber):ivory);
   box(side*8,y+5.8,z,1.65,.6,1.9,ivory);
  }
  solid(0,y+6.25,z,17,.65,1.3,blue);
  for(let i=-2;i<=2;i++)box(i*2.8,y+6.23,z+.69,1.1,.18,.1,z===-88?0x88e1bd:0xffce80);
 }
}


const ink=new T.MeshBasicMaterial({color:0x253643,side:T.BackSide,depthWrite:false});
ink.onBeforeCompile=shader=>{
 shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed += normal * .013;');
};
export function outlinePanel(parent,geometry){
 const edge=new T.Mesh(geometry,ink);
 edge.userData.outline=true;
 parent.add(edge);
}
