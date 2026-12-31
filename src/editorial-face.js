import * as THREE from 'three';
import {smoothSeamNormals} from './mesh-normals.js';
import {morph,expressionFor,lookColor} from '../public/studio.js';
import headData from './character-data/head-points.js';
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
const hc=bytes(headData.colors),ind=index(headIndex),ei=index(eyeData.index);
const decoded=Object.fromEntries(Object.entries(targets).map(([key,p])=>[key,p.map(q=>q.map(s=>short(s))) ]));
const centered=(i,values)=>[values[i*3],values[i*3+1],values[i*3+2]];
function deformation(look,shot){
 const p=bp.slice(),eyes=ep.slice(),ex=expressionFor(look,shot),values={...look,...ex};
 const gain=key=> {
  const raw=morph(values,key);
  const offsets={eyeWidthMorph:([0,-.35,.28,.6][look.eyeSize]??0),eyeHeightMorph:([0,.3,-.16,.08,-.35][look.eyeShape]??0),eyeSpacingMorph:([0,-.3,.3][look.eyeSpacing]??0),
   jawMorph:([0,.15,-.22,-.15,.42][look.faceShape]??0),noseWidthMorph:([0,-.23,.15,-.35][look.noseShape]??0),noseLengthMorph:([0,-.28,.08,-.35][look.noseShape]??0),mouthWidthMorph:([0,-.28,.1,-.14,.18][look.mouthShape]??0)};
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
   const cx=(minX+maxX)/2,cy=(minY+maxY)/2,wide=1.40+Math.max(0,morph(look,'eyeWidthMorph'))*.22,high=1.67+Math.max(0,morph(look,'eyeHeightMorph'))*.20;
   for(let i=0;i<eyes.length;i+=3)if(side*eyes[i]>=0){eyes[i]=cx+(eyes[i]-cx)*wide;eyes[i+1]=cy+(eyes[i+1]-cy)*high;}
   for(let i=0;i<p.length;i+=3)if(side*p[i]>0&&p[i+2]>-.23){const x=p[i]-cx,y=p[i+1]-cy,blend=gaussian(x,.123)*gaussian(y,.13);p[i]+=x*(wide-1)*blend;p[i+1]+=y*(high-1)*blend;}
 }
 // Taper the incomplete source shoulder boundary into the neck volume.
 // Keep actual face and jaw vertices unchanged.
 for(let i=0;i<p.length;i+=3){const t=Math.max(0,Math.min(1,(-p[i+1]-.40)/.19)),w=t*t*(3-2*t);p[i]*=1-.62*w;p[i+2]=-.29+(p[i+2]+.29)*(1-.60*w);}
 return {p,eyes};
}
const baseColor=(look)=>new THREE.Color(lookColor('skin',look));
function makeMesh(parent,pos,indices,colors,mat){
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('color',new THREE.BufferAttribute(colors,3));geo.setIndex(new THREE.BufferAttribute(indices,1));smoothSeamNormals(geo);
 const mesh=new THREE.Mesh(geo,mat);mesh.position.set(0,2.80,.325);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function gaussian(v,scale){return Math.exp(-Math.pow(v/scale,2));}
const skinBaseline=new THREE.Color().setRGB(219/255,155/255,130/255,THREE.SRGBColorSpace);
function faceColors(p,look){
 const out=new Float32Array(p.length),base=baseColor(look),sample=new THREE.Color(),tone=new THREE.Color(),lip=new THREE.Color(look.lipColor?lookColor('lipColor',look):'#b76570');
 for(let i=0;i<p.length/3;i++){
  sample.setRGB(hc[3*i]/255,hc[3*i+1]/255,hc[3*i+2]/255,THREE.SRGBColorSpace);
  const x=p[3*i],y=p[3*i+1],z=p[3*i+2],front=Math.max(0,Math.min(1,(z+.10)*7));
  tone.setRGB(base.r*Math.min(1.5,Math.max(.36,sample.r/skinBaseline.r)),base.g*Math.min(1.55,Math.max(.30,sample.g/skinBaseline.g)),base.b*Math.min(1.6,Math.max(.25,sample.b/skinBaseline.b)));
  const blush=gaussian(Math.abs(x)-.20,.10)*gaussian(y+.095,.08)*front*(look.blush===4?0:.25+(look.blush||0)*.06);tone.lerp(new THREE.Color(['#cc777f','#e288a4','#e2a17d','#c85b86'][look.blush]??'#cc777f'),Math.min(.43,blush));
  if(look.freckles&&front>.65&&Math.abs(x)<.24&&y>-.13&&y<-.015){let dots=Math.sin(x*207+y*151)*Math.sin(y*191-x*103);if(dots>.75)tone.lerp(new THREE.Color('#9f6250'),.28);}
  // Tint only the actual lip surface in the lower front face. UV colors keep the mouth seam and eye sockets anatomical.
  const redness=Math.max(0,(sample.r-sample.g*1.7));const lipmask=gaussian(x,.09)*gaussian(y+.21,.045)*Math.min(1,redness*3+.2)*front;
  tone.lerp(lip,Math.min(.78,lipmask*.85));tone.toArray(out,i*3);
 }return out;
}
function tube(parent,points,material,r){const geom=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),32,r,8,false);const m=new THREE.Mesh(geom,material);parent.add(m);return m;}
export function makeEditorialHead(parent,look,shot){
 const {p,eyes}=deformation(look,shot),skinmat=new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.46,clearcoat:.19,clearcoatRoughness:.36,specularIntensity:.62,sheen:.12,sheenRoughness:.7,sheenColor:baseColor(look)});
 makeMesh(parent,p,ind,faceColors(p,look),skinmat);
 // Both eyes use real proxy geometry. A radial color field provides a customizable iris independent of skin tone.
 const bounds=[-1,1].map(s=>{let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,minZ=Infinity,maxZ=-Infinity;for(let i=0;i<eyes.length;i+=3)if(s*eyes[i]>=0){minX=Math.min(minX,eyes[i]);maxX=Math.max(maxX,eyes[i]);minY=Math.min(minY,eyes[i+1]);maxY=Math.max(maxY,eyes[i+1]);minZ=Math.min(minZ,eyes[i+2]);maxZ=Math.max(maxZ,eyes[i+2]);}return {x:(maxX+minX)/2,y:(minY+maxY)/2,rx:(maxX-minX)/2,ry:(maxY-minY)/2,z:maxZ,minZ};});
 const eyeCols=new Float32Array(eyes.length),iris=new THREE.Color(lookColor('eyeColor',look)),white=new THREE.Color('#fbf1e9'),pupil=new THREE.Color('#1e141d'),limbal=new THREE.Color('#483127');
 for(let i=0;i<eyes.length;i+=3){
  const x=eyes[i],y=eyes[i+1],z=eyes[i+2],b=bounds[x>0?1:0];const dx=(x-b.x)/b.rx,dy=(y-b.y)/b.ry,r=Math.sqrt(dx*dx+dy*dy),front=z>b.minZ+(b.z-b.minZ)*.55;
  let c=white.clone();if(front&&r<.83){if(r<.38)c.copy(pupil);else if(r>.72)c.copy(limbal);else c.copy(iris).multiplyScalar(.85+.20*Math.sin(Math.atan2(dy,dx)*25));}
  if(front&&dx<-.12&&dx>-.37&&dy>.18&&dy<.42&&r<.55)c.lerp(white,.7);
  c.toArray(eyeCols,i);
 }
 makeMesh(parent,eyes,ei,eyeCols,new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.18,clearcoat:1,clearcoatRoughness:.08}));
 // A brow and fine lash sweep follows the sculpted mesh surface instead of hovering in front.
 const dark=new THREE.MeshStandardMaterial({color:look.browColor?lookColor('browColor',look):'#312326',roughness:.58});
 const surface=(x,y)=>{let best=-.7,dist=Infinity;for(let i=0;i<p.length;i+=3){const d=(x-p[i])**2+(y-p[i+1])**2;if(p[i+2]>-.09){if(d<dist){dist=d;best=p[i+2];}else if(d<dist+.00045)best=Math.max(best,p[i+2]);}}return best+.325;};
 for(let i=0;i<bounds.length;i++){const b=bounds[i],sign=i===0?-1:1;
  const browY=b.y+b.ry+.051+morph(look,'browMorph')*.03+morph(expressionFor(look,shot),'browLiftMorph')*.018,arch=[.028,.006,.042,.017,.025][look.browShape]??.028;
  const coords=[[-1,.00],[-.4,arch*.8],[.24,arch],[.85,.005]].map(([x,y])=>{const xx=b.x+x*b.rx,yy=browY+y+sign*x*morph(look,'browAngleMorph')*.026;return [xx,2.8+yy,surface(xx,yy)+.003];});tube(parent,coords,dark,look.browShape===4?.012:.0075);
  const lash=[];for(let j=0;j<=12;j++){const x=b.x+sign*(j/12-.5)*b.rx*1.65,y=b.y+b.ry*(.39+.24*Math.sin(j/12*Math.PI));lash.push([x,2.8+y,surface(x,y)+.012]);}tube(parent,lash,dark,look.lashStyle===1?.006:.009);
  for(let j=look.lashStyle===1?9:6;j<12;j++){const pt=lash[j],len=look.lashStyle===2?.04:look.lashStyle===3?.035:.025; tube(parent,[pt,[pt[0]+sign*len*.26,pt[1]+len*.65,pt[2]+.009],[pt[0]+sign*len*.65,pt[1]+len,pt[2]+.005]],dark,.0019);}
 }
 return {p,eyes,bounds};
}
