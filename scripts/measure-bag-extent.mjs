// Diagnostic measurements in the lower-body coordinate system.
import * as THREE from 'three';
import {build} from 'esbuild';
import {writeFile,unlink} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {defaultLook,defaultShot} from '../public/studio.js';
const file=new URL('../.bag-extent-'+randomUUID()+'.mjs',import.meta.url);
const bundled=await build({entryPoints:['src/render3d.js'],bundle:true,platform:'node',format:'esm',packages:'external',write:false,logLevel:'silent'});
await writeFile(file,bundled.outputFiles[0].contents);
const previous=globalThis.document;
try{
 globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}})})};
 const {createCharacter,animateDoll}=await import(file.href);
 for(const bottom of [3,4,5,6])for(const bag of [1,3,6]){
  const look={...defaultLook,bottom,bag,hipMorph:20,skirtFlareMorph:20},shot={...defaultShot,motion:0};
  const doll=createCharacter(new THREE.Scene(),look,shot);animateDoll({doll,base:0},shot,0,0);doll.updateMatrixWorld(true);
  const lower=doll.userData.lowerBody,skirt=doll.userData.skirt.mesh,prop=doll.getObjectByName('fitted-detailed-handbag');
  const localBounds=object=>{const box=new THREE.Box3();object.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++)box.expandByPoint(lower.worldToLocal(o.localToWorld(new THREE.Vector3().fromBufferAttribute(p,i))));});return box;};
  const a=localBounds(skirt),b=localBounds(prop),origin=lower.worldToLocal(prop.getWorldPosition(new THREE.Vector3()));
  const config={1:[.225,.135],3:[.29,.19],6:[.245,.155]}[bag];
  const grip=lower.worldToLocal(prop.localToWorld(new THREE.Vector3(0,config[0]*.5+config[1]-.012,-.021)));
  const p=skirt.geometry.attributes.position,cross=new THREE.Box3();
  for(let i=0;i<p.count;i++){const v=lower.worldToLocal(skirt.localToWorld(new THREE.Vector3().fromBufferAttribute(p,i)));if(Math.abs(v.y-grip.y)<.03)cross.expandByPoint(v);}
  console.log(JSON.stringify({bottom,bag,skirt:[a.min.x,a.max.x,a.min.y,a.max.y],prop:[b.min.x,b.max.x,b.min.y,b.max.y],origin:origin.toArray(),grip:grip.toArray(),gripSideGap:a.min.x-grip.x,sectionEmpty:cross.isEmpty(),sectionMinX:cross.isEmpty()?null:cross.min.x}));
 }
}finally{globalThis.document=previous;await unlink(file);}
