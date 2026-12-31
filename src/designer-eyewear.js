// Original, parametric spectacle design fitted to the existing sculpted head.
// No external frame geometry, texture, brand mark or network dependency.
import * as THREE from 'three';
import {morph,lookColor} from '../public/studio.js';
import {faceSurface} from './editorial-brows.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const color=(c,metalness=.65,roughness=.28)=>new THREE.MeshPhysicalMaterial({color:c,metalness,roughness,clearcoat:.56,clearcoatRoughness:.16});
const mesh=(g,geo,mat,name)=>{const m=new THREE.Mesh(geo,mat);m.name=name;m.castShadow=!mat.transparent;m.receiveShadow=!mat.transparent;g.add(m);return m;};
function tube(g,pts,r,mat,name,closed=false,segments=24){
 const curve=new THREE.CatmullRomCurve3(pts,closed,'centripetal');return mesh(g,new THREE.TubeGeometry(curve,segments,r,8,closed),mat,name);
}
function jewel(g,p,r,material,name,scale=[1,1,1]){
 const m=mesh(g,new THREE.IcosahedronGeometry(r,0),material,name);m.position.copy(p);m.scale.set(...scale);return m;
}
const fitStyle={
 // [width relative to the eye, half width lower bound, half height, rim section]
 1:[1.39,.108,.108,.0075],2:[1.56,.120,.105,.009],3:[1.61,.128,.086,.015],
 5:[1.63,.129,.084,.012],6:[1.53,.119,.071,.010],7:[1.57,.128,.110,.0065],
 8:[1.49,.118,.079,.0075],9:[1.87,.146,.114,.016],
 10:[1.74,.140,.111,.0125],11:[1.61,.132,.084,.015],12:[1.61,.132,.100,.008],
 13:[1.68,.140,.114,.0075],14:[1.62,.136,.066,.003]
};
function outline(k){
 const s=new THREE.Shape();
 if(k===2){
  s.moveTo(0,-1);s.bezierCurveTo(-.34,-.57,-1.10,.14,-.98,.59);s.bezierCurveTo(-.87,1.19,-.29,1.23,0,.52);s.bezierCurveTo(.28,1.24,.9,1.18,1,.59);s.bezierCurveTo(1.10,.14,.37,-.57,0,-1);
 }else if(k===3||k===6||k===9){
  const b=k===6?.17:.34;s.moveTo(-1+b,-1);s.lineTo(1-b,-1);s.quadraticCurveTo(1,-1,1,-1+b);s.lineTo(1,1-b);s.quadraticCurveTo(1,1,1-b,1);s.lineTo(-1+b,1);s.quadraticCurveTo(-1,1,-1,1-b);s.lineTo(-1,-1+b);s.quadraticCurveTo(-1,-1,-1+b,-1);
 }else if(k===5||k===11){
  s.moveTo(-1,.25);s.bezierCurveTo(-.92,.85,-.44,.93,.06,.74);s.bezierCurveTo(.45,.65,.83,.92,1.12,1.08);s.bezierCurveTo(1.08,.34,.90,-.57,.40,-.88);s.bezierCurveTo(-.18,-1.15,-.90,-.78,-1,.25);
 }else if(k===7||k===13){
  s.moveTo(-1,.47);s.bezierCurveTo(-.89,.91,-.43,1,.04,1);s.bezierCurveTo(.63,1,1,.82,1,.38);s.bezierCurveTo(.97,-.37,.40,-1.08,-.06,-1.07);s.bezierCurveTo(-.54,-1.06,-.95,-.31,-1,.47);
 }else if(k===10){
  s.moveTo(-1,.1);s.bezierCurveTo(-.91,.74,-.56,.87,-.11,.69);s.bezierCurveTo(.38,.74,.72,1.27,1.14,1.04);s.bezierCurveTo(1.29,.49,1.10,-.35,.67,-.84);s.bezierCurveTo(.34,-1.20,-.40,-.94,-.70,-.67);s.bezierCurveTo(-.91,-.48,-1.07,-.05,-1,.1);
 }else if(k===12){
  // Slightly softened, six-sided designer silhouette.
  s.moveTo(-.98,-.35);s.lineTo(-.59,-.91);s.quadraticCurveTo(-.54,-1,-.43,-1);s.lineTo(.53,-1);s.quadraticCurveTo(.61,-1,.67,-.91);s.lineTo(.99,-.35);s.quadraticCurveTo(1.04,-.25,1,.02);s.lineTo(.88,.66);s.quadraticCurveTo(.86,.79,.74,.85);s.lineTo(.05,1.03);s.quadraticCurveTo(-.05,1.07,-.15,1.02);s.lineTo(-.79,.82);s.quadraticCurveTo(-.90,.76,-.92,.62);s.lineTo(-1,.02);s.quadraticCurveTo(-1.02,-.22,-.98,-.35);
 }else if(k===14){
  s.moveTo(-1,0);s.bezierCurveTo(-.49,.95,.28,1.15,1.06,.10);s.bezierCurveTo(.43,-.87,-.53,-1.03,-1,0);
 }else{s.absellipse(0,0,1,1,0,Math.PI*2,false);}
 return s.getSpacedPoints(48).slice(0,-1);
}
function pointsOf(o){
 const p=o.geometry.attributes.position,ids=o.geometry.index?new Set(o.geometry.index.array):Array.from({length:p.count},(_,i)=>i);
 return Array.from(ids,i=>V(p.getX(i)+o.position.x,p.getY(i)+o.position.y,p.getZ(i)+o.position.z));
}
export function measureEyewearFit(parent,eyeScale=1,eyeSpacing=1){
 const face=parent.children.find(o=>o.isMesh&&o.userData.photoRetouch==='skin'&&o.geometry.index);
 const eyes=parent.children.filter(o=>o.isMesh&&(/^fashion-eye-/.test(o.name)||o.name==='vroid-authored-1'));
 const skin=face?pointsOf(face):[],eyePts=eyes.flatMap(pointsOf),lashes=parent.children.filter(o=>o.isMesh&&/^editorial-(lower-lashes|eyelashes)$/.test(o.name)).flatMap(pointsOf);
 const p=face?.geometry.attributes.position,skinDepth=face?faceSurface(p.array,face.geometry.index.array):null;
 const surface=(x,y)=>skinDepth?skinDepth(x-face.position.x,y-face.position.y,-Infinity)+face.position.z:-Infinity;
 const e=eyePts.filter(p=>Math.abs(p.x)>.001),eyeBox=e.length?new THREE.Box3().setFromPoints(e):null;
 const y=eyeBox?(eyeBox.min.y+eyeBox.max.y)*.5:2.80;
 const each=[-1,1].map(side=>{
  const b=e.length?new THREE.Box3().setFromPoints(e.filter(q=>q.x*side>0)):null;
  if(!b||b.isEmpty())return {center:.145*eyeSpacing,halfW:.086*eyeScale,halfH:.049,z:.355};
  return {center:Math.abs(b.getCenter(V(0,0,0)).x),halfW:(b.max.x-b.min.x)*.5,halfH:(b.max.y-b.min.y)*.5,z:b.max.z};
 });
 const center=(each[0].center+each[1].center)*.5,halfW=(each[0].halfW+each[1].halfW)*.5;
 const sideSupport=(side,height,z)=>{
  const near=skin.filter(q=>q.x*side>.15&&Math.abs(q.y-height)<.075&&Math.abs(q.z-z)<.065);
  return near.length?Math.max(...near.map(q=>side*q.x)):.34;
 };
 const ear=side=>{
  const around=skin.filter(q=>q.x*side>.24&&q.y>y-.11&&q.y<y+.09&&q.z<.17).sort((a,b)=>Math.abs(b.x)-Math.abs(a.x));
  if(!around.length)return V(side*.35,y-.025,.015);
  const top=around.slice(0,Math.min(8,around.length));return V(side*(Math.max(...top.map(q=>Math.abs(q.x)))+.007),y-.016,top.reduce((s,q)=>s+q.z,0)/top.length);
 };
 return {y,center,halfW,each,skin,eyePts,lashes,surface,sideSupport,ear};
}
// Multiple radial rings give each optical lens an actual curved front rather
// than a flat filled outline. The back is closed by an edge strip.
function lensMesh(g,rim,at,mat,k,side){
 const N=rim.length,R=5,positions=[],index=[];
 const point=(i,r,zOff)=>at(rim[i].x*r,rim[i].y*r,zOff,r);
 for(let face=0;face<2;face++){
  const base=positions.length/3,z=face===0?.0015:-.0015;
  positions.push(...at(0,0,z,0).toArray());
  for(let j=1;j<=R;j++)for(let i=0;i<N;i++)positions.push(...point(i,j/R,z).toArray());
  for(let i=0;i<N;i++){const first=base+1+i,next=base+1+(i+1)%N;index.push(base,first,next);}
  for(let j=1;j<R;j++)for(let i=0;i<N;i++){const a=base+1+(j-1)*N+i,b=base+1+(j-1)*N+(i+1)%N,c=a+N,d=b+N;index.push(a,c,b,b,c,d);}
 }
 const B=1+R*N;
 for(let i=0;i<N;i++){const a=1+(R-1)*N+i,b=1+(R-1)*N+(i+1)%N;index.push(a,b,a+B,b,b+B,a+B);}
 // Lens shape is mirrored across the nose. DoubleSide keeps both surfaces
 // visible; normals are computed from consistently oriented front/back faces.
 for(let i=0;i<index.length;i+=3){const isBack=index[i]>=B&&index[i+1]>=B&&index[i+2]>=B; if(isBack!==(side<0)){const t=index[i+1];index[i+1]=index[i+2];index[i+2]=t;}}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(index);geo.computeVertexNormals();
 const o=mesh(g,geo,mat,'eyewear-lens-'+side);return o;
}
export function makeDesignerEyewear(parent,look,eyeWidth=1,eyeSpacing=1){
 const k=look.glasses,cfg=fitStyle[k];if(!cfg)return false;
 const g=new THREE.Group();g.name='fitted-eyewear-'+k;parent.add(g);
 const fit=measureEyewearFit(parent,eyeWidth,eyeSpacing),size=1+morph(look,'frameSizeMorph')*.40,width=1+morph(look,'frameWidthMorph')*.30,thick=1+morph(look,'frameThicknessMorph')*.60,temple=1+morph(look,'templeLengthMorph')*.36;
 const [w,floor,h,t]=cfg,rx=clamp(Math.max(floor,fit.halfW*w)*size*width,.06,.214),ry=clamp(h*size*(fit.each[0].halfH+fit.each[1].halfH>.13?1.08:1),.04,.175),rt=t*thick;
 const rim=outline(k),minU=Math.min(...rim.map(p=>p.x)),maxU=Math.max(...rim.map(p=>p.x)),cx=Math.max(fit.center,Math.abs(minU)*rx+.021+rt*.55);
 const y=fit.y+(k===5||k===11?.010:k===10?.006:0);
 const glossColor=look.glassesColor?lookColor('glassesColor',look):({3:'#211b24',9:'#3d2937',10:'#eabade',11:'#563447',12:'#b7bac2',14:'#e1c08b'}[k]||'#d5ad68');
 const frame=color(glossColor,[3,5,9,10,11].includes(k)?.20:.82,[3,5,9,10,11].includes(k)?.22:.23);
 const detail=color(k===12?'#ede1bd':'#f1d4a0',.83,.22),pearl=color('#fff3df',.11,.18),crystal=color('#ffecfb',.25,.15);
 const lensColors=['#57424f','#cddfe9','#d8739b','#342b37','#d8ac61'],defaultTints={1:1,2:2,3:3,5:1,6:1,7:4,8:1,9:3,10:2,11:1,12:1,13:3,14:1};
 const tint=look.glassesLens||defaultTints[k],opacity=tint===1?.19:tint===2?.47:tint===3?.82:.57;
 const lens=new THREE.MeshPhysicalMaterial({color:lensColors[tint],metalness:.02,roughness:.18,clearcoat:1,clearcoatRoughness:.14,transparent:true,opacity,side:THREE.DoubleSide,depthWrite:false,envMapIntensity:.45});
 // Curvature follows the head across the lens; set the minimum common depth
 // from actual face/eye/lash intersections to avoid clipping after morphs.
 const depthAt=(u,v,r)=>-.065*u-.020*u*u+.016*(1-r*r);
 const lensPoints=[];
 for(let side of [-1,1])for(let f of [0,.33,.66,1])for(const q of rim){
  const u=q.x*f,v=q.y*f,x=side*(cx+u*rx),yy=y+v*ry,z=fit.surface(x,yy);
  if(Number.isFinite(z))lensPoints.push(z-depthAt(u,v,f)+.017+rt*.7);
 }
 for(const p of [...fit.eyePts,...fit.lashes]){
  const u=(Math.abs(p.x)-cx)/rx,v=(p.y-y)/ry;
  if(Math.abs(u)<1.14&&Math.abs(v)<1.2)lensPoints.push(p.z-depthAt(u,v,Math.min(1,Math.hypot(u,v)))+.019+rt*.55);
 }
 const z=Math.max(fit.each[0].z+.031,fit.each[1].z+.031,...(fit.eyePts.length?[]:[.388]),...lensPoints);
 const joins=[];
 for(const side of [-1,1]){
  const at=(u,v,offset=0,r=1)=>V(side*(cx+u*rx),y+v*ry,z+depthAt(u,v,r)+offset);
  lensMesh(g,rim,at,lens,k,side);
  const edge=rim.map(p=>at(p.x,p.y,.002));
  tube(g,edge,k===14?rt*.55:rt,frame,'eyewear-rim-'+side,true,64);
  if(k===10||k===12)tube(g,rim.map(p=>at(p.x*1.014,p.y*1.014,rt*.5)),rt*.26,detail,'eyewear-inlay-'+side,true,64);
  if(k===10||k===11){
   const dots= k===10?[.36,.57,.79,1]:[.44,.70,.95];
   for(const u of dots){
    const q=rim.filter(p=>p.y>0).sort((a,b)=>Math.abs(a.x-u)-Math.abs(b.x-u))[0];
    const p=at(q.x,q.y,rt*.83+.002);
    if(k===10)jewel(g,p,rt*.68,crystal,'eyewear-crystal-'+side,[1.17,1.05,.8]);
    else {const m=mesh(g,new THREE.SphereGeometry(rt*.55,10,8),pearl,'eyewear-pearl-'+side);m.position.copy(p);m.scale.z=.80;}
   }
  }
  const nearInner=rim.filter(p=>Math.abs(p.y-(k===13?.60:.20))<.32).sort((a,b)=>a.x-b.x)[0]||rim.reduce((a,b)=>a.x<b.x?a:b);
  const nearOuter=rim.filter(p=>p.y>-.05&&p.y<.75).sort((a,b)=>b.x-a.x)[0]||rim.reduce((a,b)=>a.x>b.x?a:b);
  const inner=at(nearInner.x,nearInner.y,.002),outer=at(nearOuter.x,nearOuter.y,.001);joins.push(inner);
  const fitting=fit.ear(side),earX=Math.abs(fitting.x),earZ=fitting.z;
  const hinge=outer.clone().add(V(side*rt*.85,0,-.013));
  const block=mesh(g,new THREE.BoxGeometry(rt*1.65,rt*1.65,rt*2.25),detail,'eyewear-hinge-'+side);block.position.copy(hinge);
  // The arm starts at the actual rim, opens around the head's maximum
  // section, then wraps over and down toward the ear. Length morph only
  // affects the rear hook, not the front lens.
  const front=[hinge,hinge.clone().add(V(side*.009,-.002,-.031))];
  for(const zz of [outer.z*.68+earZ*.32,outer.z*.40+earZ*.60,earZ+.027]){
   const t=clamp((outer.z-zz)/Math.max(.13,outer.z-earZ),0,1),yy=THREE.MathUtils.lerp(hinge.y,fitting.y,t);
   const xx=Math.max(THREE.MathUtils.lerp(Math.abs(hinge.x),earX,t),fit.sideSupport(side,yy,zz)+.013+rt*.45);
   front.push(V(side*xx,yy,zz));
  }
  front.push(fitting.clone(),V(side*(earX-.009),fitting.y-.024*temple,earZ-.042*temple),V(side*(earX-.022),fitting.y-.052*temple,earZ-.061*temple));
  tube(g,front,rt*(k===14?1.6:.63),frame,'eyewear-temple-'+side,false,36);
  const dot=hinge.clone();dot.z+=rt*1.4;jewel(g,dot,Math.max(.003,rt*.34),detail,'eyewear-screw-'+side,[1,1,.45]);
  const padY=inner.y-.030,padX=side*Math.max(.014,Math.min(Math.abs(inner.x)*.75,.058)),padDepth=fit.surface(padX,padY);
  const pad=V(padX,padY,Number.isFinite(padDepth)?padDepth+.005:inner.z-.057);
  tube(g,[inner,inner.clone().add(V(-side*.009,-.010,-.017)),pad],Math.max(.002,.3*rt),detail,'eyewear-pad-arm-'+side,false,12);
  const silicon=new THREE.MeshPhysicalMaterial({color:'#efc8a6',roughness:.43,transparent:true,opacity:.79,depthWrite:false});
  const cushion=mesh(g,new THREE.SphereGeometry(1,12,8),silicon,'eyewear-nose-pad-'+side);cushion.position.copy(pad);cushion.scale.set(.008,.019,.0045);cushion.rotation.z=side*-.37;
  if(k===14)for(const p of [inner,outer])jewel(g,p.clone().add(V(0,0,.003)),.0061,detail,'eyewear-rimless-mount-'+side,[1,.85,.55]);
 }
 const mid=joins[0].clone().add(joins[1]).multiplyScalar(.5);mid.y+=k===13?.012:.021;
 const nose=fit.surface(0,mid.y);mid.z=Math.max(mid.z+.009,Number.isFinite(nose)?nose+.015:0);
 tube(g,[joins[0],mid,joins[1]],Math.max(.003,rt*.74),frame,'eyewear-bridge',false,20);
 if(k===13){
  const a=joins[0].clone().add(V(-.006,.027,-.002)),b=joins[1].clone().add(V(.006,.027,-.002)),m=mid.clone().add(V(0,.032,-.001));
  tube(g,[a,m,b],rt*.53,detail,'eyewear-double-bridge',false,16);
 }
 g.userData.eyewear={rx,ry,cx,y,z,style:k};
 return true;
}
