import * as THREE from 'three';
import {morph,lookColor} from '../public/studio.js';
import {structuredFlap,topHandleBody,softTote} from './character-data/bag-donors.js';
const decode=(b,signed)=>{const a=Uint8Array.from(atob(b),c=>c.charCodeAt(0));return signed?new Int16Array(a.buffer):new Uint16Array(a.buffer);};
const models=[structuredFlap,topHandleBody,softTote].map(s=>({...s,p:decode(s.positions,true),faces:s.parts.map(x=>decode(x,false))}));
const config={
 1:{source:1,w:.32,h:.225,d:.145,handle:.135,kind:'saddle'},
 2:{source:0,w:.265,h:.205,d:.128,handle:.14,kind:'mini'},
 3:{source:2,w:.395,h:.29,d:.17,handle:.19,kind:'tote'},
 4:{w:.31,h:.23,d:.145,handle:.135,kind:'cherry'},
 5:{w:.365,h:.18,d:.097,handle:.105,kind:'envelope'},
 6:{source:1,w:.345,h:.245,d:.158,handle:.155,kind:'couture'},
 7:{source:0,w:.355,h:.20,d:.135,handle:.20,kind:'chain'}
};
const v=(look,k)=>morph(look,k);
const fabric=(color,kind=1)=>{const p=[[.54,.02,.12],[.36,.02,.18],[.19,.03,.74],[.88,0,.02],[.29,.03,.48],[.22,.7,.54]][kind]??[.45,.02,.16];return new THREE.MeshPhysicalMaterial({color,roughness:p[0],metalness:p[1],clearcoat:p[2],clearcoatRoughness:.21,...(kind===3?{sheen:1,sheenColor:color,sheenRoughness:.82}:{})});};
const metal=color=>new THREE.MeshPhysicalMaterial({color,metalness:.76,roughness:.24,clearcoat:.42});
function mesh(g,geo,m,p=[0,0,0],name='bag-detail',r){const o=new THREE.Mesh(geo,m);o.name=name;o.position.set(...p);if(r)o.rotation.set(...r);o.castShadow=true;o.receiveShadow=true;g.add(o);return o;}
function curve(g,m,points,r,name){return mesh(g,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),Math.max(8,Math.min(28,points.length*2)),r,6,false),m,undefined,name);}
function rect(w,h,r){const a=-w/2,b=-h/2,s=new THREE.Shape();r=Math.min(r,w/2,h/2);s.moveTo(a+r,b);s.lineTo(a+w-r,b);s.quadraticCurveTo(a+w,b,a+w,b+r);s.lineTo(a+w,b+h-r);s.quadraticCurveTo(a+w,b+h,a+w-r,b+h);s.lineTo(a+r,b+h);s.quadraticCurveTo(a,b+h,a,b+h-r);s.lineTo(a,b+r);s.quadraticCurveTo(a,b,a+r,b);return s;}
function box(g,m,w,h,d,r,p,name){const ge=new THREE.ExtrudeGeometry(rect(w,h,r),{depth:d,bevelEnabled:true,bevelSegments:2,bevelSize:Math.min(.009,r*.28),bevelThickness:.004,steps:1,curveSegments:6});ge.translate(0,0,-d*.5);return mesh(g,ge,m,p,name);}
const ball=(g,m,r,p,name)=>mesh(g,new THREE.SphereGeometry(r,10,8),m,p,name);
const ring=(g,m,r,t,p,name,rot)=>mesh(g,new THREE.TorusGeometry(r,t,6,14),m,p,name,rot);
const smooth=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
function printRelief(x,y,print){
 if(print===1)return Math.pow(Math.abs(Math.sin(Math.PI*(x*2.3+y*2.4))*Math.sin(Math.PI*(x*2.3-y*2.4))),.48);
 if(print===2){const row=Math.floor(y*4.25),sx=x*5.2+(row%2)*.42;return Math.pow(Math.abs(Math.sin(Math.PI*sx)*Math.sin(Math.PI*y*4.25)),.23)*.55;}
 return 0;
}
// Fitted CC0 body surface. Source shapes retain seams and soft folds;
// external handles and closure are separately authored, so they are editable.
function donor(g,data,kind,{w,h,d,shape,print,body,flap}){
 const vertices=[];
 for(let i=0;i<data.p.length;i+=3){
  let x=data.p[i]/16000,y=data.p[i+1]/16000,z=data.p[i+2]/16000;
  const edge=Math.max(0,1-Math.abs(x))**.6*Math.max(0,1-Math.abs(y))**.6;
  const rounded=kind==='saddle'?.24:kind==='mini'||kind==='chain'?.055:kind==='tote'?.04:.03;
  const taper=1-(rounded+shape*.075)*Math.max(0,-y)**2;
  const puff=printRelief(x,y,print)*edge*Math.max(0,Math.abs(z)-.35)*.64;
  z+=Math.sign(z)*puff;
  // Bag roundness softens / squares the original form without scaling hardware.
  x*=taper;z*=1+shape*.10*(1-y*y);
  vertices.push(x*w*.5,y*h*.5,z*d*.5);
 }
 const ge=new THREE.BufferGeometry();ge.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
 const indices=[];for(const p of data.faces)for(const i of p)indices.push(i);ge.setIndex(indices);ge.computeVertexNormals();
 for(const [i,mat] of [body,flap].entries())if(data.faces[i].length){const part=ge.clone();part.setIndex(Array.from(data.faces[i]));mat.side=THREE.DoubleSide;mesh(g,part,mat,undefined,i===0?'licensed-bag-body':'licensed-bag-flap');}
 ge.dispose();
 return (x,y)=>{
  // Take the nearby front of the transformed imported body. Small details
  // are then sewn onto its actual curved surface, never an imaginary box.
  let found=-Infinity,dist=Infinity,z=d*.5;
  const tol=Math.min(w,h)*.09;
  for(let i=0;i<vertices.length;i+=3){const dx=vertices[i]-x,dy=vertices[i+1]-y,r=dx*dx+dy*dy;
   if(r<tol*tol)found=Math.max(found,vertices[i+2]);
   if(r<dist){dist=r;z=vertices[i+2];}}
  return Math.max(d*.24,Number.isFinite(found)?found:z);
 };
}
function addHandle(g,{kind,w,h,d,handle,body,flap,seam,hardware}){
 const y=h*.5,hw=w*.31;
 const pearl=new THREE.MeshPhysicalMaterial({color:'#fff4df',roughness:.25,metalness:.12,clearcoat:.7});
 const arch=t=>new THREE.Vector3(Math.cos(Math.PI*t)*hw,y+Math.sin(Math.PI*t)*handle,.012);
 const arc=new THREE.CatmullRomCurve3(Array.from({length:33},(_,i)=>arch(i/32)));
 if(kind==='chain'||kind==='envelope'){
  if(kind==='chain'){
   const n=Math.max(12,Math.min(42,Math.ceil(arc.getLength()/.018)));
   for(let i=0;i<=n;i++){const p=arc.getPointAt(i/n),tangent=arc.getTangentAt(i/n).normalize();const obj=ring(g,hardware,.013,.0034,p.toArray(),'chain-link');obj.scale.set(1,1.23,1);obj.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),tangent);if(i%2)obj.rotateY(Math.PI/2);}
  }else{
   const ps=[],n=Math.max(12,Math.min(42,Math.ceil(arc.getLength()/.017)));for(let i=0;i<=n;i++)ps.push(arc.getPointAt(i/n).toArray());curve(g,hardware,ps,.0034,'pearl-wristlet');for(const p of ps)ball(g,pearl,.0095,p,'wristlet-pearl');
  }
 }else if(kind==='saddle'||kind==='couture'){
  const ps=[];for(let i=0;i<=16;i++)ps.push(arch(i/16).toArray());curve(g,flap,ps,.015,'rolled-handle');
  curve(g,seam,ps.map(p=>[p[0],p[1],p[2]+.012]),.002,'handle-topstitch');
 }else{
  for(const z of [-d*.24,d*.24]){
   const ps=[];for(let i=0;i<=16;i++)ps.push([Math.cos(Math.PI*i/16)*hw,y+Math.sin(Math.PI*i/16)*handle,z]);
   curve(g,flap,ps,kind==='tote'?.012:.015,'rolled-handle');
   curve(g,seam,ps.map(p=>[p[0],p[1],p[2]+.009]),.0016,'handle-topstitch');
  }
 }
 for(const x of [-hw,hw]){
  box(g,flap,.027,.045,.014,.008,[x,y-.006,d*.38],'leather-handle-tab');
  ring(g,hardware,.015,.0037,[x,y+.01,d*.40],'handle-ring');
 }
}
function addLock(g,look,{w,h,d,front,kind,hardware,seam}){
 if(look.bagLock===4)return;
 const type=look.bagLock||((kind==='saddle'||kind==='envelope')?2:kind==='couture'?3:1);
 const y=kind==='envelope'?-.045*h:h*.04,z=front(0,y)+.011;
 const scale=Math.min(w/.31,h/.21,1.25);
 if(type===5){for(const side of [-1,1])ring(g,hardware,.019*scale,.004*scale,[side*.014*scale,y,z],'double-ring-clasp');}
 else if(type===2){const o=ball(g,hardware,.025*scale,[0,y,z],'round-clasp');o.scale.z=.37;ring(g,seam,.016*scale,.0021,[0,y,z+.010*scale],'clasp-ring');}
 else{box(g,hardware,.061*scale,.037*scale,.013,.007,[0,y,z],type===3?'turn-lock':'square-clasp');if(type===3){box(g,seam,.011*scale,.025*scale,.012,.004,[0,y,z+.010],'lock-toggle');}}
}
function surfaceFinish(g,{kind,w,h,d,front,print,seam,hardware,flap}){
 // Flexible edge binding follows the imported facade.
 if(kind==='tote'||print===3||kind==='couture'){
  const pts=[];for(let i=0;i<=60;i++){const a=i/60*Math.PI*2,x=w*.45*Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.42,y=h*.42*Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.42;pts.push([x,y,front(x,y)+.002]);}
  curve(g,seam,pts,print===3?.0035:.0022,'stitched-edge-binding');
 }
 // Fine embossed quilting is in the donor surface; stitching gives the
 // diamond channels a visible material edge even at small mobile sizes.
 if(print===1){
  for(let k=-3;k<=3;k++)for(const sign of [-1,1]){
   const pts=[];for(let j=0;j<=18;j++){const y=h*(-.38+j/18*.76),x=k*w*.22+sign*y*.90;if(Math.abs(x)>w*.44)continue;pts.push([x,y,front(x,y)+.002]);}
   if(pts.length>2)curve(g,seam,pts,.0017,'diamond-topstitch');
  }
 }
 if(print===2&&kind==='envelope'){for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++){const x=i*w*.12+(j%2)*w*.025,y=j*h*.14;if(Math.abs(x)>w*.43)continue;const z=front(x,y)+.004;curve(g,seam,[[x-w*.038,y,z],[x-w*.032,y+h*.046,z],[x+w*.032,y+h*.046,z],[x+w*.038,y,z]],.0013,'croc-scale-stitch');}}
 if(kind==='couture'||kind==='mini'||kind==='tote'){
  for(const x of [-w*.35,w*.35])for(const z of [-d*.31,d*.31]){const foot=ball(g,hardware,.0095,[x,-h*.5-.006,z],'metal-base-stud');foot.scale.set(1,.65,1);}
 }
}
function cherry(g,{w,h,d,handle,body,seam,hardware,print,shape,look}){
 for(const off of [-w*.26,w*.26]){
  const ge=new THREE.SphereGeometry(1,36,24),p=ge.attributes.position;
  for(let i=0;i<p.count;i++){const a=p.getX(i),b=p.getY(i),c=p.getZ(i),crown=Math.max(0,b),dimple=Math.exp(-((a*a+c*c)/.24))*crown**6,relief=1+printRelief(a,b,print)*.035;
   p.setXYZ(i,a*w*.33*(1+.11*Math.sin(b*2))*(1+shape*.06)*relief,b*h*.57-h*.10*dimple,c*d*.70*(1+.12*crown)*relief);}
  ge.computeVertexNormals();mesh(g,ge,body,[off,0,0],'cherry-purse-shell');
  const pts=[[off,h*.47,0],[off*.7,h*.59,0],[0,h*.53+handle,0]];curve(g,hardware,pts,.008,'sculpted-cherry-stem-handle');
  curve(g,seam,[[off-w*.15,h*.21,d*.50],[off,h*.30,d*.66],[off+w*.15,h*.21,d*.50]],.0017,'cherry-closure-seam');
 }
 const leaf=new THREE.Shape();leaf.moveTo(0,0);leaf.quadraticCurveTo(.07,.075,.14,.012);leaf.quadraticCurveTo(.065,-.043,0,0);
 mesh(g,new THREE.ShapeGeometry(leaf,20),metal('#75824b'),[0,h*.54+handle,.018],'cherry-leaf');
 addLock(g,look,{w,h,d,front:()=>d*.55,kind:'cherry',hardware,seam});
}
function envelope(g,{w,h,d,body,flap,shape,print}){
 const s=rect(w*.96,h*.86,h*(.11+shape*.035));const geo=new THREE.ExtrudeGeometry(s,{depth:d*.82,bevelEnabled:true,bevelSegments:5,bevelSize:.012,bevelThickness:.008,steps:1,curveSegments:18});geo.translate(0,0,-d*.41);
 mesh(g,geo,body,undefined,'padded-envelope-shell');
 const f=new THREE.Shape();f.moveTo(-w*.45,h*.33);f.quadraticCurveTo(-w*.46,h*.46,-w*.34,h*.44);f.lineTo(w*.34,h*.44);f.quadraticCurveTo(w*.46,h*.46,w*.45,h*.33);f.lineTo(w*.05,-h*.15);f.quadraticCurveTo(0,-h*.19,-w*.05,-h*.15);f.closePath();
 const ge=new THREE.ExtrudeGeometry(f,{depth:.008,bevelEnabled:true,bevelSegments:3,bevelSize:.005,bevelThickness:.003,curveSegments:12});mesh(g,ge,flap,[0,0,d*.48],'envelope-flap');
 return ()=>d*.55;
}
export function makeDetailedHandbag(parent,hand,look){
 const c=config[look.bag];if(!c)return;
 const g=new THREE.Group(),color=new THREE.Color(lookColor('bag',look)),kind=c.kind;
 const body=fabric(color,look.bagMaterial||(kind==='mini'?5:kind==='cherry'?2:1));
 const flap=fabric(color.clone().lerp(new THREE.Color(kind==='couture'?'#f1bdb0':'#453342'),kind==='couture'?.18:.12),look.bagMaterial||(kind==='mini'?5:1));
 const seam=fabric(color.clone().lerp(new THREE.Color(look.bagPrint===3?'#f1ddc5':'#342433'),look.bagPrint===3?.48:.19),1),hardware=metal(kind==='mini'?'#d3d5e0':'#e1bb78');
 const w=c.w*(1+v(look,'bagWidthMorph')*.4),h=c.h*(1+v(look,'bagHeightMorph')*.4),d=c.d*(1+v(look,'bagDepthMorph')*.45),handle=c.handle*(1+v(look,'bagHandleMorph')*.7),shape=v(look,'bagShapeMorph'),print=look.bagPrint||(kind==='tote'||kind==='chain'?1:0);
 const grasp=new THREE.Vector3(hand[0],hand[1]+.012,hand[2]+.021);
 const handleTop=new THREE.Vector3(0,h*(kind==='cherry'?.53:.5)+handle,0);
 g.position.copy(grasp).sub(handleTop);g.name='fitted-detailed-handbag';parent.add(g);
 g.userData.skirtFit={grasp,handleTop,width:w,height:h};
 const opts={kind,w,h,d,handle,shape,body,flap,seam,hardware,print,look};
 if(kind==='cherry'){cherry(g,opts);return g;}
 const front=kind==='envelope'?envelope(g,opts):donor(g,models[c.source],kind,opts);
 if(kind!=='envelope'){
  box(g,flap,w*.78,.025,d*.63,.010,[0,h*.48,0],'soft-top-closure');
  curve(g,hardware,[[-w*.35,h*.505,0],[-w*.15,h*.519,0],[w*.16,h*.519,0],[w*.35,h*.505,0]],.0022,'zip-track');
  ring(g,hardware,.009,.0025,[w*.23,h*.505,d*.025],'zip-puller',[Math.PI/2,0,0]);
 }
 addHandle(g,opts);addLock(g,look,{...opts,front});surfaceFinish(g,{...opts,front});
 if(kind==='couture'){
  const tagShape=rect(.048,.064,.014).getPoints(24).map(p=>[p.x+w*.38,p.y+h*.32,d*.54]);curve(g,hardware,[...tagShape,tagShape[0]],.0021,'couture-charm-surround');
  box(g,flap,.037,.052,.007,.009,[w*.38,h*.32,d*.52],'plain-leather-charm');
 }
 return g;
}
