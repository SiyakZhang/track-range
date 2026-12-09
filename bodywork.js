import {paintArmor,outlinePanel} from './art.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as T from 'three';

// Adapt the artist's Z-up mesh coordinates to the demo chassis and pivots.
const sizing=new T.Matrix4().makeScale(-.69,.58,.54)
 .multiply(new T.Matrix4().makeRotationX(-Math.PI/2));
sizing.premultiply(new T.Matrix4().makeScale(1,1,-1));
sizing.setPosition(.13,-.84,-.45);
const gunParts=new Set([3,13]);
const turretParts=new Set([4,6,16,17,18,23,26,28]);
// Replace the baked running gear with suspension-driven wheels and track links.
const runningGear=new Set([2,8,9,20,21,24,25,27,30]);
export async function loadBodywork(){
 const {scene}=await new GLTFLoader().loadAsync('/models/abrams.gltf');
 const components=[];
 scene.traverse(node=>{
  if(!node.isMesh)return;
  const number=Number(node.name.match(/Object_(\d+)/)?.[1]);
  if(runningGear.has(number))return;
  const pivot=gunParts.has(number)?'gun':turretParts.has(number)?'turret':'root';
  const offset=pivot==='gun'?new T.Vector3(.1,.66,-1.5):pivot==='turret'?new T.Vector3(0,.48,0):new T.Vector3();
  const geom=node.geometry.clone().applyMatrix4(sizing).translate(-offset.x,-offset.y,-offset.z);
  components.push({pivot,geom,material:node.material,outlined:[11,13,18,19].includes(number)});
 });
 return function install(model,team){
  model.turret.position.set(0,.48,0);model.gun.position.set(.1,.18,-1.5);
  for(const {pivot,geom,material,outlined} of components){
   const mesh=new T.Mesh(geom,paintArmor(material,team));mesh.castShadow=mesh.receiveShadow=true;
   model[pivot].add(mesh);
   if(outlined)outlinePanel(model[pivot],geom);
  }
 };
}
