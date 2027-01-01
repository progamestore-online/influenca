import * as THREE from 'three';
import {smoothSeamNormals} from './mesh-normals.js';
import {smoothPhotoMesh} from './photo-mesh.js';
import {lookColor,morph} from '../public/studio.js';
import {renderCoutureHair,fitHairCollar} from './couture-hair.js';
import encodedPos from './character-data/longhair-points.js';
import encodedUV from './character-data/longhair-uv.js';
import encodedIndex from './character-data/longhair-index.js';
import meta from './character-data/longhair-meta.js';
import tex0 from './character-data/longhair-texture-0.js';
import tex1 from './character-data/longhair-texture-1.js';
import tex2 from './character-data/longhair-texture-2.js';
import tex3 from './character-data/longhair-texture-3.js';
import tex4 from './character-data/longhair-texture-4.js';
import tex5 from './character-data/longhair-texture-5.js';
import bun from './character-data/hair-bun.js';
import bob from './character-data/hair-bob.js';
import ponytail from './character-data/hair-ponytail.js';
import braids from './character-data/hair-braids.js';
import curly from './character-data/hair-curly.js';
import short from './character-data/hair-short.js';
const choices={1:bun,2:bob,3:ponytail,4:bun,5:braids,6:curly,7:short};
const chunks=[tex0,tex1,tex2,tex3,tex4,tex5];
const bytes=x=>Uint8Array.from(atob(x),v=>v.charCodeAt(0));
const base=Float32Array.from(new Int16Array(bytes(encodedPos).buffer),v=>v/10000);
const uv=Float32Array.from(new Uint16Array(bytes(encodedUV).buffer),v=>v/65535);
const tris=new Uint16Array(bytes(encodedIndex).buffer);
const packed=new Uint8Array(meta.width*meta.height*2);let offset=0;for(const c of chunks){const b=bytes(c);packed.set(b,offset);offset+=b.length;}
export function renderAuthoredLongHair(root,look,headScale=1,bodyWidth=1){
 if(look.hairstyle>=9&&renderCoutureHair(root,look,headScale,bodyWidth))return root.children[root.children.length-1];
 const source=choices[look.hairstyle];const pos=source?Float32Array.from(new Int16Array(bytes(source.positions).buffer),v=>v/10000):base;
 const uvs=source?Float32Array.from(new Uint16Array(bytes(source.uv).buffer),v=>v/65535):uv,indices=source?new Uint16Array(bytes(source.index).buffer):tris;
 const data=source?bytes(source.texture):packed,dimensions=source??meta;
 const p=pos.slice();
 for(let i=0;i<p.length;i+=3){
  // Keep the fitted hairline; give the lower locks a couture wave and fuller silhouette.
  const y=p[i+1],t=Math.max(0,Math.min(1,(-y+.06)/.95)),side=p[i]<0?-1:1;
  const wave=look.hairstyle===0?1:0; if(!source)p[i]=p[i]*(1+.30*t)+side*.085*wave*t*Math.sin(11*y+1.5);
  if(!source&&y<-.12)p[i+1]=-.12+(y+.12)*1.00;
  if(!source&&y>.20)p[i+1]+=.13*Math.min(1,(y-.20)/.24);
  if(look.hairstyle===4&&p[i+2]<-.47){const f=Math.min(1,(-p[i+2]-.47)/.22);p[i]+=side*.25*f;p[i+1]+=.12*f;}
  p[i+2]+=wave*t*.065*Math.sin(11*y+side*.6);
  const volume=morph(look,'hairVolumeMorph'),length=morph(look,'hairLengthMorph');p[i]*=1+.16*volume*Math.max(.28,t);p[i+2]=-.24+(p[i+2]+.24)*(1+.14*volume*Math.max(.28,t));if(y<-.3)p[i+1]=-.3+(p[i+1]+.3)*(1+.3*length);
  // The enlarged head retains its fitted hair cap; lengths below the
  // shoulders follow the smaller body rather than stretching to the floor.
  if(!source&&headScale!==1&&p[i+1]<-.31){
   const f=Math.min(1,(-p[i+1]-.31)/.40),w=f*f*(3-2*f);
   p[i]*=1+(bodyWidth/headScale-1)*w;
   p[i+1]=-.31+(p[i+1]+.31)*(1+(bodyWidth/headScale-1)*w);
  }
 }
 fitHairCollar(p,look);
 let geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.BufferAttribute(p,3));geom.setAttribute('uv',new THREE.BufferAttribute(uvs,2));geom.setIndex(new THREE.BufferAttribute(indices,1));smoothSeamNormals(geom);
 // A bounded single subdivision removes polygonal hair ridges on mobile profile close-ups.
 const refined=smoothPhotoMesh(geom,5300);if(refined){geom.dispose();geom=refined;}
 const rgba=new Uint8Array(dimensions.width*dimensions.height*4);for(let i=0,j=0;i<data.length;i+=2,j+=4){rgba[j]=rgba[j+1]=rgba[j+2]=data[i];rgba[j+3]=data[i+1];}
 const tex=new THREE.DataTexture(rgba,dimensions.width,dimensions.height,THREE.RGBAFormat);tex.flipY=true;tex.colorSpace=THREE.SRGBColorSpace;tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearFilter;tex.needsUpdate=true;
 const hair=new THREE.MeshPhysicalMaterial({map:tex,color:lookColor('hair',look),roughness:.57-.21*((look.hairShineMorph??10)/20),metalness:0,anisotropy:.54,anisotropyRotation:Math.PI/2,bumpMap:tex,bumpScale:.002,clearcoat:.04+.23*((look.hairShineMorph??10)/20),clearcoatRoughness:.48,alphaTest:.40,side:THREE.DoubleSide});
 const m=new THREE.Mesh(geom,hair);m.userData.photoRetouch='hair';m.userData.liveHairSubdivided=Boolean(refined);m.position.set(0,2.80,.325);m.castShadow=true;m.receiveShadow=true;root.add(m);return m;
}
