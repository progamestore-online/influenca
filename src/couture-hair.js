// Hair-only UV rings extracted from four actual CC0 Mint hairstyle meshes.
// Retained original curved lock sections are reconstructed with cubic
// interpolation and smooth anisotropic surfaces, in a mobile triangle budget.
import * as THREE from 'three';
import waves from './character-data/hairstyle-long-wavy-hairstyle.js';
import ponytail from './character-data/hairstyle-high-ponytail-hairstyle.js';
import longBob from './character-data/hairstyle-long-bob-hairstyle.js';
import curls from './character-data/hairstyle-short-curly-bob-hairstyle.js';
import {morph,lookColor} from '../public/studio.js';
import {smoothSeamNormals} from './mesh-normals.js';
const models=[waves,ponytail,longBob,curls],bytes=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0)),s16=x=>new Int16Array(bytes(x).buffer),u16=x=>new Uint16Array(bytes(x).buffer);
const cache=new Map();
export function fitHairCollar(positions,look){
 const collared=look.neckline>=4||[0,1,4,5,8].includes(look.top);
 if(!collared||![0,2,5,6,8,9,11,12].includes(look.hairstyle))return;
 for(let i=0;i<positions.length;i+=3){
  const y=positions[i+1],weight=THREE.MathUtils.smoothstep(-y,.28,.54);
  positions[i]+=Math.sign(positions[i])*.030*weight;
  positions[i+1]+=.025*weight;
  if(positions[i+2]<-.22)positions[i+2]-=.026*weight;
 }
}
const cubic=(a,b,c,d,t)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
function sample(a,t,dim){
 const x=t*(a.length/dim-1),i=Math.floor(x),f=x-i,count=a.length/dim;
 const k=n=>Math.max(0,Math.min(count-1,n))*dim;
 return Array.from({length:dim},(_,j)=>cubic(a[k(i-1)+j],a[k(i)+j],a[k(i+1)+j],a[k(i+2)+j],f));
}
function load(model){
 if(cache.has(model))return cache.get(model);
 const positions=[],uvs=[],colors=[],indices=[],sides=10;
 for(const [strand,encoded] of model.locks.entries()){
   let a=Float32Array.from(s16(encoded),v=>v/10000); const count=a.length/9,n=model.segments,offset=positions.length/3;
   // Source rings form a genuine lock, but its centerline was sampled
   // coarsely. Smooth only the centerline, retaining endpoints and radius.
   for(let pass=0;pass<3;pass++){const out=a.slice();for(let r=1;r<count-1;r++)for(let q=0;q<3;q++)out[9*r+q]=a[9*r+q]*.62+(a[9*(r-1)+q]+a[9*(r+1)+q])*.19;a=out;}
   let prevAxis=null;
   const shade=.90+.10*Math.sin(strand*7.91)*Math.sin(strand*2.71);
   for(let k=0;k<=n;k++){
    const t=k/n,[x,y,z,ax,ay,az,bx,by,bz]=sample(a,t,9),before=sample(a,Math.max(0,t-.013),9),after=sample(a,Math.min(1,t+.013),9);
    const tangent=new THREE.Vector3(after[0]-before[0],after[1]-before[1],after[2]-before[2]).normalize(),sourceA=new THREE.Vector3(ax,ay,az),sourceB=new THREE.Vector3(bx,by,bz);
    const r1=sourceA.length(),r2=sourceB.length(),axis=sourceA.clone().projectOnPlane(tangent).normalize();
    if(prevAxis){const transport=prevAxis.clone().projectOnPlane(tangent).normalize();if(axis.dot(transport)<0)axis.negate();axis.lerp(transport,.68).normalize();}
    if(axis.lengthSq()<.001)axis.set(1,0,0).projectOnPlane(tangent).normalize();
    prevAxis=axis.clone();const axisB=tangent.clone().cross(axis).normalize();
    // Round elliptical cross-sections instead of angular ribbons. Retain
    // source widths but flatten depth slightly and vary strand density.
    const ra=Math.max(.0006,r1*.96),rb=Math.max(.00045,r2*.74);
    for(let j=0;j<=sides;j++){
      const u=j/sides,theta=u*Math.PI*2,c=Math.cos(theta),s=Math.sin(theta);
      const q=new THREE.Vector3(x,y,z).addScaledVector(axis,ra*c).addScaledVector(axisB,rb*s);
      positions.push(...q.toArray());uvs.push(u,t);
      const v=(shade*(.84+.16*Math.sin(t*Math.PI/2))+.05*Math.sin(t*Math.PI))*(.97+.03*Math.cos(theta*3+strand*.13));colors.push(v,v,v);
      if(k<n&&j<sides){const p=offset+k*(sides+1)+j,q=p+sides+1;indices.push(p,p+1,q,p+1,q+1,q);}
    }
   }
 }
 const d={position:new Float32Array(positions),uv:new Float32Array(uvs),color:new Float32Array(colors),index:new Uint32Array(indices)};
 cache.set(model,d);return d;
}
function fitPosition(p,look,headScale=1,bodyWidth=1){
 // Length is anchored at chin/shoulders, preserving cap/headwear fit.
 const length=morph(look,'hairLengthMorph'),volume=morph(look,'hairVolumeMorph');
 for(let i=0;i<p.length;i+=3){
  const y=p[i+1],z=p[i+2],low=Math.max(0,Math.min(1,(-y+.02)/.48)),outer=Math.max(.20,Math.min(1,Math.abs(p[i])/.39));
  // A slightly roomier cap fits both face models without face clipping;
  // length and width below shoulders track the proportional torso.
  const widthFactor=1.04+.18*volume*outer;
  p[i]*=widthFactor; p[i+2]=-.237+(z+.237)*(1.055+.17*volume*outer);
  if(y>.08){const u=Math.max(0,Math.min(1,(y-.08)/.35));p[i+1]=.08+(y-.08)*(1.055+.10*volume)+.075*u*u*(3-2*u);}
  // The high ponytail donor hangs behind the head. Lift and sweep the
  // rear tail only; the fitted hairline and temples are not moved.
  if(look.hairstyle===10&&z<-.53){const f=Math.max(0,Math.min(1,(-z-.53)/.29));p[i]+=.16*f;p[i+1]+=.15*f+Math.max(0,y-.18)*.14*f;p[i+2]-=.035*f;}

  if(y<-.3){const t=Math.max(0,Math.min(1,(-y-.30)/.42)),f=t*t*(3-2*t);p[i+1]=-.3+(p[i+1]+.3)*(1+.34*length*f);if(look.hairstyle===9||look.hairstyle===10){p[i]*=1+(bodyWidth/headScale-1)*f;p[i+1]=-.3+(p[i+1]+.3)*(1+(bodyWidth/headScale-1)*f);}}
 }
 fitHairCollar(p,look);
 return p;
}
function tex(){
 const width=128,height=64,raw=new Uint8Array(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const u=x/width,v=y/height;
  const t=Math.max(0,Math.min(1,.86+.043*Math.sin(u*2*Math.PI*18+.5*Math.sin(v*4))+.022*Math.sin(u*2*Math.PI*31+v*2)+.028*Math.sin(u*2*Math.PI*7-.15*Math.sin(v*5))));
  const k=(y*width+x)*4,q=Math.round(t*255);raw[k]=raw[k+1]=raw[k+2]=q;raw[k+3]=255;
 }
 const map=new THREE.DataTexture(raw,width,height,THREE.RGBAFormat);map.colorSpace=THREE.SRGBColorSpace;map.wrapS=THREE.RepeatWrapping;map.wrapT=THREE.RepeatWrapping;map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearFilter;map.needsUpdate=true;return map;
}
function mat(look,col){
 const glow=(look.hairShineMorph??10)/20,map=tex();
 return new THREE.MeshPhysicalMaterial({color:lookColor('hair',look),vertexColors:col,map,bumpMap:map,bumpScale:.00065,roughness:.52-.17*glow,metalness:0,specularIntensity:.48,envMapIntensity:.82,emissive:lookColor('hair',look),emissiveIntensity:.075,clearcoat:.035+.14*glow,clearcoatRoughness:.35+.12*(1-glow),anisotropy:.52+.20*glow,anisotropyRotation:Math.PI/2,side:THREE.DoubleSide});
}
function geometry(pos,uv,index,col){
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(new THREE.BufferAttribute(index,1));if(col)g.setAttribute('color',new THREE.BufferAttribute(col,3));smoothSeamNormals(g);g.computeBoundingSphere();return g;
}
function underVolume(root,look,headScale,bodyWidth){
 if(look.hairstyle===10)return; // ponytail exposes its neck intentionally
 const isLong=look.hairstyle===9,isCurly=look.hairstyle===12,rows=28,sides=48,pts=[],uv=[],ix=[];
 const profile=isLong?[[.32,.31,.20],[-.08,.38,.24],[-.42,.42,.22],[-.76,.38,.20],[-1.15,.24,.13],[-1.45,.025,.025]]:
 isCurly?[[.32,.30,.20],[-.05,.42,.24],[-.36,.42,.22],[-.62,.31,.20],[-.73,.06,.045]]:[[.32,.31,.20],[-.08,.37,.22],[-.40,.42,.20],[-.68,.375,.15],[-.73,.23,.08]];
 for(let j=0;j<=rows;j++){
  const t=j/rows,x=t*(profile.length-1),i=Math.min(profile.length-2,Math.floor(x)),f=x-i,[y,rx,rz]=profile[i].map((v,k)=>v+(profile[i+1][k]-v)*f);
  for(let q=0;q<=sides;q++){
   const u=q/sides,angle=1.15+u*(Math.PI*2-2.30),w=.985+.015*Math.sin(u*27+t*11);
   pts.push(Math.sin(angle)*rx*w,y,-.34+Math.cos(angle)*rz*w);uv.push(u,t);
   if(j<rows&&q<sides){const a=j*(sides+1)+q,b=a+sides+1;ix.push(a,a+1,b,a+1,b+1,b);}
  }
 }
 const g=geometry(fitPosition(new Float32Array(pts),look,headScale,bodyWidth),new Float32Array(uv),new Uint16Array(ix));
 const material=mat(look,false);material.color.multiplyScalar(.88);material.roughness=.63;
 const m=new THREE.Mesh(g,material);m.position.set(0,2.80,.325);m.name='couture-hair-under-volume';m.userData.photoRetouch='hair';m.userData.liveHairSubdivided=true;m.castShadow=true;m.receiveShadow=true;root.add(m);
}
export function renderCoutureHair(root,look,headScale=1,bodyWidth=1){
 const model=models[look.hairstyle-9];if(!model)return false;
 const d=load(model),cp=Float32Array.from(s16(model.cap.positions),v=>v/10000),cu=Float32Array.from(u16(model.cap.uv),v=>v/65535),ci=u16(model.cap.index);
 // Expand the original fitted hair cap with the same treatment as its locks.
 const cap=geometry(fitPosition(cp,look,headScale,bodyWidth),cu,ci);
 const body=geometry(fitPosition(d.position.slice(),look,headScale,bodyWidth),d.uv,d.index,d.color);
 underVolume(root,look,headScale,bodyWidth);
 for(const [g,col,name] of [[cap,false,'couture-hair-cap'],[body,true,'couture-hair-locks']]){
  const mesh=new THREE.Mesh(g,mat(look,col));mesh.position.set(0,2.80,.325);mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.photoRetouch='hair';mesh.userData.liveHairSubdivided=true;root.add(mesh);
 }
 return true;
}
