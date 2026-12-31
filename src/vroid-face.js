// Actual CC0 pixiv VRoid beta female base: separate skin, mouth, sclera,
// irises, highlight and eyeline primitives and original expression targets.
import * as THREE from 'three';
import data from './character-data/vroid-head.js';
import t0 from './character-data/vroid-targets-0.js';
import t1 from './character-data/vroid-targets-1.js';
import t2 from './character-data/vroid-targets-2.js';
import t3 from './character-data/vroid-targets-3.js';
import t4 from './character-data/vroid-targets-4.js';
import t5 from './character-data/vroid-targets-5.js';
import tex0 from './character-data/vroid-tex-0.js';
import tex1 from './character-data/vroid-tex-1.js';
import tex2 from './character-data/vroid-tex-2.js';
import tex5 from './character-data/vroid-tex-5.js';
import tex6 from './character-data/vroid-tex-6.js';
import tex7 from './character-data/vroid-tex-7.js';
import {faceSurface,browMeshes} from './editorial-brows.js';
import {renderEditorialLashes} from './editorial-lashes.js';
import {traceVisibleRims} from './eyelid-rims.js';
import {renderFittedLiner} from './editorial-liner.js';
import {lipFinish,lipOutlineColor} from './lip-makeup.js';
import {smoothSeamNormals} from './mesh-normals.js';
import {lookColor,morph,expressionFor} from '../public/studio.js';
const byte=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0));
const shorts=x=>new Int16Array(byte(x).buffer),ushorts=x=>new Uint16Array(byte(x).buffer);
const base=Float32Array.from(shorts(data.positions),v=>v/10000),uv=Float32Array.from(ushorts(data.uv),v=>v/65535);
const parts=data.indices.map(p=>({...p,indices:ushorts(p.indices)})),targets=Object.fromEntries(Object.entries({...t0,...t1,...t2,...t3,...t4,...t5}).map(([id,v])=>[id,shorts(v)]));
const skinIndices=new Uint16Array(parts.filter(p=>p.material===7).flatMap(p=>Array.from(p.indices)));
const eyeIndices=new Uint16Array(parts.filter(p=>[1,5].includes(p.material)).flatMap(p=>Array.from(p.indices)));
const gauss=(x,s)=>Math.exp(-((x/s)**2)),clamp=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t;
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const pos=i=>V(base[3*i],base[3*i+1],base[3*i+2]);
const idsOf=mat=>[...new Set(parts.filter(p=>p.material===mat).flatMap(p=>Array.from(p.indices)))];
function anchor(p,ids){
 const refs=ids.map(i=>[i,p.distanceToSquared(pos(i))]).sort((a,b)=>a[1]-b[1]).slice(0,3);
 const w=refs.map(q=>1/Math.max(.000001,q[1])),sum=w.reduce((a,b)=>a+b,0);return {p:p.toArray(),refs:refs.map(q=>q[0]),weights:w.map(q=>q/sum)};
}
function fittedRims(){
 const eyes=idsOf(1),brows=idsOf(4),lashes=[],arches=[];
 for(const sign of [-1,1]){
  const ei=eyes.filter(i=>base[i*3]*sign>0),bi=brows.filter(i=>base[i*3]*sign>0),skin=faceSurface(base,skinIndices);
  const eyeX=ei.map(i=>Math.abs(base[i*3])),lo=Math.min(...eyeX),hi=Math.max(...eyeX),eyeY=ei.map(i=>base[i*3+1]),cy=(Math.max(...eyeY)+Math.min(...eyeY))*.5,ry=(Math.max(...eyeY)-Math.min(...eyeY))*.5;
  const rim=upper=>Array.from({length:9},(_,k)=>{const t=k/8,x=sign*mix(lo,hi,t),near=ei.filter(i=>Math.abs(base[3*i]-x)<.024),y=cy+(upper?1:-1)*ry*Math.pow(Math.sin(Math.PI*t),.68)*(upper?.93:.90)+.014*(t-.5),z=near.length?Math.max(...near.map(i=>base[i*3+2])):-.07;return anchor(V(x,y,Math.max(z,skin(x,y,z))+.002),ei);});
  lashes.push({upper:rim(true),lower:rim(false)});
  const bx=bi.map(i=>Math.abs(base[i*3])),min=Math.min(...bx),max=Math.max(...bx);
  arches.push(Array.from({length:7},(_,k)=>{const t=k/6,x=sign*mix(min,max,t),near=bi.filter(i=>Math.abs(base[3*i]-x)<.032),y=near.length?near.reduce((a,i)=>a+base[3*i+1],0)/near.length:.14,z=skin(x,y,-.02);return anchor(V(x,y-.017,z),bi);}));
 }return {lashes,arches};
}
const roots=fittedRims();
export function vroidEyelidRims(points){return traceVisibleRims(points,skinIndices,eyeIndices).map((x,i)=>x??roots.lashes[i]);}
function apply(p,id,w){if(!w||!targets[id])return;const d=targets[id];for(let k=0;k<d.length;k+=4){let i=d[k]*3;p[i]+=d[k+1]*w/10000;p[i+1]+=d[k+2]*w/10000;p[i+2]+=d[k+3]*w/10000;}}
export function deformVroid(look={},shot={}){
 const p=base.slice(),ex=expressionFor(look,shot),v=k=>morph(look,k),e=k=>morph(ex,k);
 // Original authored expression targets, not approximated mouth/eye motion.
 apply(p,0,1);apply(p,e('smileMorph')>=0?30:27,Math.abs(e('smileMorph'))*.65);
 apply(p,37,Math.max(0,e('mouthOpenMorph'))*.72);apply(p,29,Math.max(0,-e('mouthOpenMorph'))*.5);
 apply(p,13,Math.max(0,e('squintMorph'))*.72);apply(p,21,Math.max(0,-e('squintMorph'))*.65);
 apply(p,e('browLiftMorph')>=0?10:6,Math.abs(e('browLiftMorph'))*.55);
 const jaw=v('jawMorph')*.18+([0,.07,-.08,-.06,.14][look.faceShape]??0),eyeW=1.34+v('eyeWidthMorph')*.26+([0,-.14,.11,.20][look.eyeSize]??0),eyeH=.86+v('eyeHeightMorph')*.25+([0,.12,-.07,-.02,-.17][look.eyeShape]??0),spacing=v('eyeSpacingMorph')*.025+([0,-.023,.023][look.eyeSpacing]??0),tilt=.19+v('eyeTiltMorph')*.21+([0,0,.13,.25,-.15][look.eyeShape]??0);
 for(let i=0;i<p.length;i+=3){
  const x=base[i],y=base[i+1],z=base[i+2],side=x<0?-1:1,front=clamp((z+.27)/.21),ax=Math.abs(x),ew=gauss(ax-.145,.104)*gauss(y-.012,.115)*front,d=(x-side*.145),ey=y-.012;
  p[i]+=ew*(d*(eyeW-1)+side*spacing);p[i+1]+=ew*(ey*(eyeH-1)+d*tilt*side);
  p[i]+=x*gauss(y+.24,.13)*front*(.065+jaw+v('cheekMorph')*.087);p[i+1]+=(.032-v('chinMorph')*.035)*clamp((-y-.235)/.13)*front;
  p[i+2]+=.015*v('cheekMorph')*gauss(ax-.18,.10)*gauss(y+.135,.095)*front;
  const brow=gauss(ax-.145,.10)*gauss(y-.15,.060)*front;p[i+1]+=brow*(v('browMorph')*.045+side*(x-side*.145)*v('browAngleMorph')*.30);
  const ear=clamp((ax-.22)/.10)*clamp((-z-.18)/.15);p[i]+=(x-side*.23)*v('earMorph')*.32*ear;p[i+1]+=(y+.035)*v('earMorph')*.2*ear;
  const nose=gauss(x,.048)*gauss(y+.115,.066)*front,narrow=v('noseWidthMorph')*.27+([0,-.08,.10,-.19][look.noseShape]??0);
  p[i]+=x*narrow*nose;p[i+1]-=(v('noseLengthMorph')*.023+([0,-.009,.006,-.012][look.noseShape]??0))*nose;p[i+2]+=(v('noseDepthMorph')*.029+v('noseTipMorph')*.016*gauss(y+.13,.038))*nose;
  const mouth=gauss(x,.093)*gauss(y+.23,.058)*front;
  p[i]+=x*mouth*(v('mouthWidthMorph')*.40+([0,-.20,.10,-.08,.16][look.mouthShape]??0));p[i+1]+=mouth*(v('mouthPositionMorph')*.053+(y+.23)*(y>-.23?v('upperLipMorph'):v('lowerLipMorph'))*.25);p[i+2]+=mouth*(.012+.014*(y>-.23?v('upperLipMorph'):v('lowerLipMorph')));
 }
 return p;
}
function texture(id){
 const t=({0:tex0,1:tex1,2:tex2,5:tex5,6:tex6,7:tex7})[id],data=new Uint8Array(t.width*t.height*2),packed=t.chunks.flatMap(c=>Array.from(byte(c)));let out=0;
 for(let i=0;i<packed.length;){const code=packed[i++],n=(code&127)+1;if(code&128){const lum=packed[i++],alpha=packed[i++];for(let j=0;j<n;j++){data[out++]=lum;data[out++]=alpha;}}else{for(let j=0;j<n*2;j++)data[out++]=packed[i++];}}
 if(out!==data.length)throw Error('Corrupt VRoid texture');
 const rgba=new Uint8Array(t.width*t.height*4);for(let i=0,j=0;i<data.length;i+=2,j+=4){rgba[j]=rgba[j+1]=rgba[j+2]=data[i];rgba[j+3]=data[i+1];}
 const map=new THREE.DataTexture(rgba,t.width,t.height,THREE.RGBAFormat);map.colorSpace=THREE.SRGBColorSpace;map.flipY=false;map.minFilter=THREE.LinearFilter;map.magFilter=THREE.LinearFilter;map.needsUpdate=true;return map;
}
function geom(p,indices,col){
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p.slice(),3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(new THREE.BufferAttribute(indices,1));if(col)g.setAttribute('color',new THREE.BufferAttribute(col,3));smoothSeamNormals(g);return g;
}
const offset=V(0,2.8,.325);
function add(root,p,indices,material,name,col){const m=new THREE.Mesh(geom(p,indices,col),material);m.position.copy(offset);m.name=name;m.castShadow=true;m.receiveShadow=true;root.add(m);return m;}
function paint(look,p){
 const color=new THREE.Color(lookColor('skin',look)),rose=new THREE.Color(['#e88b8e','#ea839b','#f1ab86','#dc5f83'][look.blush]??'#e88b8e'),shadow=new THREE.Color(lookColor('eyeShadow',look)??'#b56779'),lip=new THREE.Color(look.lipColor?lookColor('lipColor',look):'#c65b72'),out=new Float32Array(p.length);
 for(let i=0;i<p.length;i+=3){const x=base[i],y=base[i+1],z=base[i+2],f=clamp((z+.25)*5),b=look.blush===4?0:gauss(Math.abs(x)-.183,.092)*gauss(y+.120,.095)*f*(look.blushStrengthMorph??10)/20*.95,s=look.eyeShadow===5?0:gauss(Math.abs(x)-.147,.083)*gauss(y-.09,.055)*f*((look.eyeShadowStrengthMorph??10)/20)*.74,mask=gauss(x,.062)*gauss(y+.23,.026)*f*.42;
  let c=color.clone().lerp(rose,Math.min(.67,b)).lerp(shadow,Math.min(.60,s)).lerp(lip,mask);
  const h=(look.highlightMorph??10)/20*.09*f*(gauss(x,.032)*gauss(y+.112,.03)+gauss(Math.abs(x)-.17,.055)*gauss(y+.06,.04));c.lerp(new THREE.Color('#ffe4d1'),h);
  if(look.freckles&&Math.abs(x)<.2&&y<-.01&&y>-.16&&Math.sin(x*211+y*149)*Math.sin(y*177-x*107)>.7)c.lerp(new THREE.Color('#9e6655'),.28*f);
  c.toArray(out,i);
 }return out;
}
function lipGeometry(root,p,look,shot){
 const skin=faceSurface(p,skinIndices),v=k=>morph(look,k),e=expressionFor(look,shot),xw=.091*(1+v('mouthWidthMorph')*.34+([0,-.23,.12,-.10,.18][look.mouthShape]??0)),center=-.225+v('mouthPositionMorph')*.037,opening=Math.max(0,morph(e,'mouthOpenMorph'))*.018;
 const finish=lipFinish(look),color=new THREE.Color(lookColor('skin',look)).lerp(new THREE.Color(look.lipColor?lookColor('lipColor',look):'#c75973'),Math.min(1,finish.opacity*1.3)),gloss=finish.gloss;
 const mat=new THREE.MeshPhysicalMaterial({color,roughness:.52-.24*gloss,clearcoat:.06+.56*gloss,clearcoatRoughness:.24,metalness:finish.metalness,side:THREE.DoubleSide});
 for(const upper of [true,false]){
  const points=[],ix=[],edge=[],nr=9,nc=40,full=upper?.016+.012*(1+v('upperLipMorph')):.019+.014*(1+v('lowerLipMorph'));
  for(let i=0;i<=nc;i++){let s=i/nc,u=2*s-1,x=xw*u,env=Math.pow(Math.max(0,1-u*u),.62),seam=center+(upper?1:-1)*opening*env+.004*Math.pow(Math.abs(u),1.5);let h=full*env*(upper?.82+.22*Math.cos((Math.abs(u)-.31)*Math.PI*2):1);
   for(let j=0;j<=nr;j++){const t=j/nr,y=seam+(upper?1:-1)*h*t,z=mix(skin(x,seam,.02),skin(x,seam+(upper?1:-1)*h,.02),t)+.005+.011*env*Math.sin(Math.PI*t);points.push(x,y,z);if(j===nr)edge.push(new THREE.Vector3(x,y,z+.0009));if(i<nc&&j<nr){let a=i*(nr+1)+j,b=a+nr+1;ix.push(a,a+1,b,a+1,b+1,b);}}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.setIndex(ix);g.computeVertexNormals();const m=new THREE.Mesh(g,mat.clone());m.position.copy(offset);m.name=upper?'vroid-lip-upper':'vroid-lip-lower';m.castShadow=false;m.receiveShadow=false;root.add(m);
  if(look.lipLiner&&((look.lipLinerStrengthMorph??10)>0)){const radius=(look.lipLiner===2?.0032:look.lipLiner===3?.0023:.0017)*((look.lipLinerStrengthMorph??10)/20)*1.5,outline=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge),40,radius,8,false),new THREE.MeshStandardMaterial({color:new THREE.Color(lipOutlineColor(look)).multiplyScalar(.78),roughness:.5}));outline.name=upper?'vroid-lip-outline-upper':'vroid-lip-outline-lower';outline.position.copy(offset);root.add(outline);}
 }
 mat.dispose();
}
export function makeVroidHead(root,look,shot,neckFit=1){
 const p=deformVroid(look,shot),skinColor=new THREE.Color(lookColor('skin',look)),skinMat=new THREE.MeshPhysicalMaterial({color:'#ffffff',vertexColors:true,map:texture(7),roughness:.76,clearcoat:0,specularIntensity:.12});
 const skin=add(root,p,skinIndices,skinMat,'vroid-authored-skin',paint(look,p));skin.userData.photoRetouch='skin';skin.castShadow=false;skin.receiveShadow=false;
 // Separate neck, continuously tapering into existing clothes behind chin.
 const shape=[[.107,-.72],[.109,-.61],[.106,-.52],[.109,-.440],[.117,-.374],[.127,-.295]].map(([r,y])=>new THREE.Vector2(r*neckFit,y));
 const neck=new THREE.Mesh(new THREE.LatheGeometry(shape,40),new THREE.MeshPhysicalMaterial({color:skinColor,roughness:.58,clearcoat:.1}));neck.position.set(0,2.8,.015);neck.name='vroid-independent-neck';neck.castShadow=true;root.add(neck);
 const eye=new THREE.Color(lookColor('eyeColor',look)??'#9a684b'),lip=new THREE.Color(lookColor('lipColor',look)??'#9c5367');
 const mats={
 0:new THREE.MeshStandardMaterial({color:lip.clone().multiplyScalar(.55),map:texture(0),roughness:.62,alphaTest:.18,side:THREE.DoubleSide}),
 1:new THREE.MeshStandardMaterial({color:'#fff5ed',map:texture(1),roughness:.55,alphaTest:.18,side:THREE.DoubleSide}),
 5:new THREE.MeshPhysicalMaterial({color:eye.clone().lerp(new THREE.Color('#ffffff'),.24),map:texture(5),roughness:.52,clearcoat:.12,alphaTest:.15,side:THREE.DoubleSide}),
 6:new THREE.MeshBasicMaterial({color:'#ffffff',map:texture(6),alphaTest:.08,transparent:true,depthWrite:false,side:THREE.DoubleSide})
 };

 for(const part of parts){if(mats[part.material]){const m=add(root,p,part.indices,mats[part.material],'vroid-authored-'+part.material);m.castShadow=false;if(part.material===6)m.renderOrder=3;else if(part.material===2)m.renderOrder=2;}}
 lipGeometry(root,p,look,shot);
 browMeshes(root,base,p,skinIndices,look,roots.arches);const rims=vroidEyelidRims(p);renderFittedLiner(root,base,p,rims,faceSurface(p,skinIndices),look);renderEditorialLashes(root,base,p,look,rims);
 return {p};
}
