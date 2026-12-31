import * as THREE from 'three';
import {neckRadii} from './doll-proportions.js';
import {smoothSeamNormals} from './mesh-normals.js';
import {renderEditorialLashes} from './editorial-lashes.js';
import {renderDollEyes} from './editorial-eyes.js';
import {browMeshes} from './editorial-brows.js';
import {morph,expressionFor,lookColor} from '../public/studio.js';
import {lipFinish,lipOutlineColor} from './lip-makeup.js';
import headData from './character-data/head-points.js';
import animeDonor from './character-data/anime-head-delta.js';
import headIndex from './character-data/head-index.js';
import eyeData from './character-data/eye-points.js';
import eyeWidthMorph from './character-data/morph-eyeWidthMorph.js';
import noseTipMorph from './character-data/morph-noseTipMorph.js';
import eyeHeightMorph from './character-data/morph-eyeHeightMorph.js';
import noseLengthMorph from './character-data/morph-noseLengthMorph.js';
import mouthWidthMorph from './character-data/morph-mouthWidthMorph.js';
import earMorph from './character-data/morph-earMorph.js';
import chinMorph from './character-data/morph-chinMorph.js';
import noseDepthMorph from './character-data/morph-noseDepthMorph.js';
import jawMorph from './character-data/morph-jawMorph.js';
import lowerLipMorph from './character-data/morph-lowerLipMorph.js';
import eyeTiltMorph from './character-data/morph-eyeTiltMorph.js';
import noseWidthMorph from './character-data/morph-noseWidthMorph.js';
import upperLipMorph from './character-data/morph-upperLipMorph.js';
import browMorph from './character-data/morph-browMorph.js';
import browLiftMorph from './character-data/morph-browLiftMorph.js';
import mouthOpenMorph from './character-data/morph-mouthOpenMorph.js';
import mouthPositionMorph from './character-data/morph-mouthPositionMorph.js';
import squintMorph from './character-data/morph-squintMorph.js';
import browAngleMorph from './character-data/morph-browAngleMorph.js';
import smileMorph from './character-data/morph-smileMorph.js';
import eyeSpacingMorph from './character-data/morph-eyeSpacingMorph.js';
import cheekMorph from './character-data/morph-cheekMorph.js';
const targets={eyeWidthMorph,noseTipMorph,eyeHeightMorph,noseLengthMorph,mouthWidthMorph,earMorph,chinMorph,noseDepthMorph,jawMorph,lowerLipMorph,eyeTiltMorph,noseWidthMorph,upperLipMorph,browMorph,browLiftMorph,mouthOpenMorph,mouthPositionMorph,squintMorph,browAngleMorph,smileMorph,eyeSpacingMorph,cheekMorph};
function bytes(x){const str=atob(x);return Uint8Array.from(str,c=>c.charCodeAt(0));}
const short=x=>new Int16Array(bytes(x).buffer), index=x=>new Uint16Array(bytes(x).buffer);
const bp=Float32Array.from(short(headData.positions),x=>x/10000),ep=Float32Array.from(short(eyeData.positions),x=>x/10000);
const animeDepth=short(animeDonor.z);
const hc=bytes(headData.colors),ind=index(headIndex),ei=index(eyeData.index);
const decoded=Object.fromEntries(Object.entries(targets).map(([key,p])=>[key,p.map(q=>q.map(s=>short(s))) ]));
const adjacency=Array.from({length:bp.length/3},()=>new Set());
for(let i=0;i<ind.length;i+=3)for(let j=0;j<3;j++){
 const a=ind[i+j],b=ind[i+(j+1)%3];adjacency[a].add(b);adjacency[b].add(a);
}
function softenCheekDepth(p){
 const z=new Float32Array(p.length/3);
 for(let pass=0;pass<5;pass++){
  for(let i=0;i<z.length;i++){
   const x=bp[3*i],y=bp[3*i+1],depth=bp[3*i+2],neighbors=adjacency[i];
   // The ring at the eyelid and exact lips is preserved; soften the cheek
   // world-space curvature below it, where a scanned face has hard creases.
   const weight=gaussian(Math.abs(x)-.14,.11)*gaussian(y+.091,.039)*Math.max(0,Math.min(1,(depth+.16)*7))*.70;
   let avg=0;for(const j of neighbors)avg+=p[3*j+2];z[i]=neighbors.size?p[3*i+2]*(1-weight)+avg/neighbors.size*weight:p[3*i+2];
  }
  for(let i=0;i<z.length;i++)p[3*i+2]=z[i];
 }
}
function deformation(look,shot){
 const p=bp.slice(),eyes=ep.slice(),ex=expressionFor(look,shot),values={...look,...ex};
 if((look.faceModel??0)===0)for(let i=0;i<animeDepth.length;i++)p[i*3+2]+=animeDepth[i]/10000;
 const gain=key=> {
  const raw=morph(values,key);
  const offsets={eyeWidthMorph:([0,-.35,.28,.6][look.eyeSize]??0),eyeHeightMorph:([0,.3,-.16,.08,-.35][look.eyeShape]??0),eyeSpacingMorph:([0,-.3,.3][look.eyeSpacing]??0),
   jawMorph:([0,.15,-.22,-.15,.42][look.faceShape]??0),noseWidthMorph:([0,-.23,.15,-.35][look.noseShape]??0),noseLengthMorph:([0,-.28,.08,-.35][look.noseShape]??0),mouthWidthMorph:([0,-.28,.1,-.14,.18][look.mouthShape]??0),upperLipMorph:.26,lowerLipMorph:.30,noseDepthMorph:-.04,noseTipMorph:-.09};
  return Math.max(-1.2,Math.min(1.2,raw+(offsets[key]??0)));
 };
 for(const [key,pair] of Object.entries(decoded)){
  const n=gain(key);if(Math.abs(n)<.001)continue;const [a,b]=pair[n<0?0:1],w=Math.abs(n)/10000;
  for(const [dst,arr] of [[p,a],[eyes,b]])for(let i=0;i<arr.length;i+=4){const at=arr[i]*3;dst[at]+=arr[i+1]*w;dst[at+1]+=arr[i+2]*w;dst[at+2]+=arr[i+3]*w;}
 }
 // Fashion illustration exaggeration: enlarge the actual orbital topology
 // and the corresponding iris geometry together; blend into cheeks/temples.
 for(const side of [-1,1]){
   let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
   for(let i=0;i<eyes.length;i+=3)if(side*eyes[i]>=0){minX=Math.min(minX,eyes[i]);maxX=Math.max(maxX,eyes[i]);minY=Math.min(minY,eyes[i+1]);maxY=Math.max(maxY,eyes[i+1]);}
   const cx=(minX+maxX)/2,cy=(minY+maxY)/2,wide=1.56+morph(look,'eyeWidthMorph')*.16,high=2.24+morph(look,'eyeHeightMorph')*.32;
   for(let i=0;i<eyes.length;i+=3)if(side*eyes[i]>=0){const x=eyes[i]-cx;eyes[i]=cx+x*wide+side*.012;eyes[i+1]=cy+(eyes[i+1]-cy)*high+side*x*.24;}
   for(let i=0;i<p.length;i+=3)if(side*p[i]>0&&p[i+2]>-.23){const x=p[i]-cx,y=p[i+1]-cy,bridge=Math.min(1,Math.abs(p[i])/.065),blend=gaussian(x,.115)*gaussian(y,.082)*bridge*bridge*(3-2*bridge);p[i]+=(x*(wide-1)+side*.010)*blend;p[i+1]+=(y*(high-1)+side*x*.24)*blend;}
 }
 // Shift proportions smoothly without opening a seam at the nose bridge
 // or compressing the anatomical lip rings. Leave the rear head and neck fit.
 const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
 for(let i=0;i<p.length;i+=3){
  const x=p[i],y=p[i+1],z=p[i+2],ox=bp[i],oy=bp[i+1],front=ease((z+.23)/.21);
  p[i]+=x*.065*gaussian(y+.14,.13)*front;
  p[i+1]+=.041*ease((-y-.035)/.135)*ease((y+.50)/.10)*front;
  const nose=gaussian(x,.042)*gaussian(y+.087,.058)*front;
  p[i]-=x*.16*nose;p[i+2]-=Math.max(0,z-.055)*.12*nose;p[i+2]+=.009*gaussian(x,.022)*gaussian(y+.11,.024);
  const lip=gaussian(ox,.069)*gaussian(oy+.242,.041)*front;
  p[i+1]+=(oy+.241)*.40*lip;p[i+2]+=.019*lip;
 }
 softenCheekDepth(p);
 return {p,eyes};
}
const baseColor=(look)=>new THREE.Color(lookColor('skin',look));
// Clip the licensed head at an exact neck cross-section, then continue that
// ring as a single narrow sculpted neck into the torso. No shoulder geometry
// moves with the head, and the skin remains one continuous material.
export function cleanNeckMesh(pos,indices,colors,gloss=null,neckFit=1){
 const cut=-.43,positions=[],col=[],lipGloss=[],tri=[],boundary=new Map();
 const ease=t=>{const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u);};
 // Only the original neck surface under and behind the jaw is narrowed;
 // the chin, cheek and mouth contours are not part of this adjustment.
 const vertex=i=>({p:[pos[i*3]*(1-.34*ease((-pos[i*3+1]-.365)/.070)*ease((-pos[i*3+2]-.09)/.09)),pos[i*3+1],pos[i*3+2]],c:[colors[i*3],colors[i*3+1],colors[i*3+2]],g:gloss?.[i]??0});
 const add=v=>{const i=positions.length/3;positions.push(...v.p);col.push(...v.c);lipGloss.push(v.g??0);return i;};
 const cross=(a,b)=>{const t=(cut-a.p[1])/(b.p[1]-a.p[1]),v={p:a.p.map((x,j)=>x+(b.p[j]-x)*t),c:a.c.map((x,j)=>x+(b.c[j]-x)*t),g:a.g+(b.g-a.g)*t};v.p[1]=cut;const k=[v.p[0],v.p[2]].map(x=>Math.round(x*10000)).join(',');if(!boundary.has(k))boundary.set(k,v);return v;};
 // Reuse intact triangles' original vertices; clip only the crossing triangles.
 const kept=new Map();const old=i=>{if(!kept.has(i))kept.set(i,add(vertex(i)));return kept.get(i);};
 for(let i=0;i<indices.length;i+=3){const ids=[indices[i],indices[i+1],indices[i+2]],vs=ids.map(vertex);if(vs.every(v=>v.p[1]>=cut)){tri.push(...ids.map(old));continue;}if(vs.every(v=>v.p[1]<cut))continue;
  const poly=[];for(let j=0;j<3;j++){const a=vs[j],b=vs[(j+1)%3],keepA=a.p[1]>=cut,keepB=b.p[1]>=cut;if(keepA)poly.push(a);if(keepA!==keepB)poly.push(cross(a,b));}
  const face=poly.map(add);for(let j=2;j<face.length;j++)tri.push(face[0],face[j-1],face[j]);
 }
 const ring=[...boundary.values()];if(ring.length>5){const minZ=Math.min(...ring.map(v=>v.p[2])),maxZ=Math.max(...ring.map(v=>v.p[2])),cz=(minZ+maxZ)/2;
  const angle=v=>Math.atan2(v.p[2]-cz,v.p[0]),sorted=ring.sort((a,b)=>angle(a)-angle(b));let prev=sorted.map(add);
  // Narrow ellipse at the base is entirely inside the torso neckline. The
  // extension is continuous with the clipped neck ring, not the shoulders.
  for(const [y,mix,rx,rz] of [[-.447,.13,.115,.112],[-.467,.38,.108,.106],[-.490,.72,.103,.101],[-.525,.96,.101,.099],[-.60,1,.103,.102],[-.74,1,.110,.108]]){
   const [fitX,fitZ]=neckRadii(rx,rz,neckFit);
   const next=sorted.map(v=>{const a=angle(v);return add({p:[v.p[0]*(1-mix)+Math.cos(a)*fitX*mix,y,v.p[2]*(1-mix)+(-.31+Math.sin(a)*fitZ)*mix],c:v.c});});
   for(let j=0;j<next.length;j++){const k=(j+1)%next.length;tri.push(prev[j],prev[k],next[j],prev[k],next[k],next[j]);}prev=next;
  }
  const center=add({p:[0,-.78,-.31],c:sorted[0].c});for(let j=0;j<prev.length;j++)tri.push(prev[j],prev[(j+1)%prev.length],center);
 }
 return {pos:new Float32Array(positions),indices:new Uint16Array(tri),colors:new Float32Array(col),gloss:new Float32Array(lipGloss)};
}
function makeMesh(parent,pos,indices,colors,mat){
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('color',new THREE.BufferAttribute(colors,3));geo.setIndex(new THREE.BufferAttribute(indices,1));smoothSeamNormals(geo);
 const mesh=new THREE.Mesh(geo,mat);mesh.position.set(0,2.80,.325);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function gaussian(v,scale){return Math.exp(-Math.pow(v/scale,2));}
const skinBaseline=new THREE.Color().setRGB(219/255,155/255,130/255,THREE.SRGBColorSpace);
function faceColors(p,look){
 const out=new Float32Array(p.length),gloss=new Float32Array(p.length/3),base=baseColor(look),sample=new THREE.Color(),tone=new THREE.Color(),lip=new THREE.Color(look.lipColor?lookColor('lipColor',look):'#c95868'),blushColor=new THREE.Color(['#ed818b','#ed8b9f','#ef9e84','#d75c7a'][look.blush]??'#ed818b'),shadowColor=new THREE.Color(look.eyeShadow===5?'#000000':lookColor('eyeShadow',look)??'#b56a78'),glowColor=new THREE.Color('#ffe2ca'),freckleColor=new THREE.Color('#9f6250');
 for(let i=0;i<p.length/3;i++){
  sample.setRGB(hc[3*i]/255,hc[3*i+1]/255,hc[3*i+2]/255,THREE.SRGBColorSpace);
  // Paint in undeformed semantic coordinates; makeup follows every morph.
  const x=bp[3*i],y=bp[3*i+1],z=bp[3*i+2],front=Math.max(0,Math.min(1,(z+.13)*6));
  tone.setRGB(base.r*Math.min(1.45,Math.max(.40,sample.r/skinBaseline.r)),base.g*Math.min(1.45,Math.max(.36,sample.g/skinBaseline.g)),base.b*Math.min(1.45,Math.max(.32,sample.b/skinBaseline.b)));
  tone.lerp(base,.73);
  const blushStrength=(look.blushStrengthMorph??10)/20,blush=gaussian(Math.abs(x)-.19,.112)*gaussian(y+.105,.105)*front*(look.blush===4?0:blushStrength*(look.blush===3?1.40:1.14));
  tone.lerp(blushColor,Math.min(.70,blush));
  const eyeshadow=(look.eyeShadowStrengthMorph??10)/20,shadow=look.eyeShadow===5?0:gaussian(Math.abs(x)-.123,.091)*gaussian(y-.035,.029)*front*eyeshadow*.92;
  tone.lerp(shadowColor,Math.min(.74,shadow));
  const highlight=(look.highlightMorph??10)/20*.16*front*(gaussian(Math.abs(x)-.205,.052)*gaussian(y+.050,.026)+gaussian(x,.024)*gaussian(y+.109,.018)+.55*gaussian(x,.06)*gaussian(y-.10,.08));
  tone.lerp(glowColor,Math.min(.38,highlight));
  if(look.freckles&&front>.65&&Math.abs(x)<.24&&y>-.13&&y<-.015){let dots=Math.sin(x*207+y*151)*Math.sin(y*191-x*103);if(dots>.75)tone.lerp(freckleColor,.28);}
  const region=gaussian(x,.071)*gaussian(y+.242,.046)*front;
  const red=Math.max(0,Math.min(1,(sample.r-sample.g*1.50)*9.0+.32));
  const lipmask=Math.min(1,region*(.4+red*.95)*(z>.042?1:.4)*1.25);
  const finish=lipFinish(look);tone.lerp(lip,Math.min(1,lipmask*finish.opacity*1.24));
  if(look.lipLiner){const outline=new THREE.Color(lipOutlineColor(look)).multiplyScalar(.82),edge=4*lipmask*(1-lipmask)*Math.min(1,(look.lipLinerStrengthMorph??10)/20*1.3)*[0,.35,.65,.48][look.lipLiner];tone.lerp(outline,edge*front);}
  const seam=gaussian(y+.234,.006)*gaussian(x,.057)*lipmask; tone.multiplyScalar(1-seam*.17);
  gloss[i]=lipmask*finish.gloss;
  tone.toArray(out,i*3);
 }return {colors:out,gloss};
}
function tube(parent,points,material,r){const geom=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),32,r,8,false);const m=new THREE.Mesh(geom,material);parent.add(m);return m;}
export function makeEditorialHead(parent,look,shot,neckFit=1){
 const {p,eyes}=deformation(look,shot),skinmat=new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.54,clearcoat:.24,clearcoatRoughness:.38,specularIntensity:.38,emissive:baseColor(look),emissiveIntensity:.055,sheen:.09,sheenRoughness:.7,sheenColor:baseColor(look)});
 const paint=faceColors(p,look),neck=cleanNeckMesh(p,ind,paint.colors,paint.gloss,neckFit),skin=makeMesh(parent,neck.pos,neck.indices,neck.colors,skinmat);skin.userData.photoRetouch='skin';
 // Directionally smooth normals on the broad stylized cheek, rather
 // than giving the scanned under-eye crease hard specular highlights.
 const normals=skin.geometry.attributes.normal,positions=skin.geometry.attributes.position,N=new THREE.Vector3(),target=new THREE.Vector3();
 for(let i=0;i<positions.count;i++){
  const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i),front=Math.max(0,Math.min(1,(z+.18)*5));
  const w=gaussian(Math.abs(x)-.155,.108)*gaussian(y+.074,.080)*front*.87;
  if(w>.008){N.fromBufferAttribute(normals,i);target.set(x*2.05,(y+.045)*2.0,1).normalize();N.lerp(target,w).normalize();normals.setXYZ(i,N.x,N.y,N.z);}
 }normals.needsUpdate=true;
 skin.geometry.setAttribute('lipGloss',new THREE.BufferAttribute(neck.gloss,1));
 // Apply specular lip gloss only to the painted lip vertices, not waxy skin.
 skinmat.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float lipGloss; varying float vLipGloss;').replace('#include <begin_vertex>','#include <begin_vertex>\nvLipGloss = lipGloss;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vLipGloss;').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,0.14,clamp(vLipGloss*1.6,0.,1.));').replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat = mix(material.clearcoat,0.88,clamp(vLipGloss*1.5,0.,1.)); material.clearcoatRoughness=mix(material.clearcoatRoughness,0.12,clamp(vLipGloss*1.5,0.,1.));\n#endif');
 };
 renderDollEyes(parent,bp,p,ind,look);
 browMeshes(parent,bp,p,ind,look);
 renderEditorialLashes(parent,bp,p,look);
 return {p,eyes};
}
