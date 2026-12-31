import * as THREE from 'three';
import {morph,lookColor} from '../public/studio.js';
import {bootShaftHeight} from './clothing-coverage.js';
import {addDonorSneaker,addDonorDressShoe,addDonorBoot,finishSole,addSculptedHeel} from './footwear-detail.js';
const v=(look,key)=>morph(look,key),mat=(color,choice=0)=>{
 const p=[[.5,.02,.10],[.36,.02,.16],[.19,.03,.69],[.91,0,.0],[.30,.02,.40],[.22,.7,.45]][choice]??[.5,.02,.10];
 return new THREE.MeshPhysicalMaterial({color,roughness:p[0],metalness:p[1],clearcoat:p[2],clearcoatRoughness:.20,...(choice===3?{sheen:1,sheenColor:color,sheenRoughness:.8}:{})});
};
const metal=(c='#cfac76')=>new THREE.MeshPhysicalMaterial({color:c,metalness:.75,roughness:.28,clearcoat:.3});
function mesh(g,geo,material,at=[0,0,0],scale,rot){let m=new THREE.Mesh(geo,material);m.position.set(...at);if(scale)m.scale.set(...scale);if(rot)m.rotation.set(...rot);m.castShadow=true;m.receiveShadow=true;g.add(m);return m;}
function path(g,material,points,r=.008){return mesh(g,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),Math.max(12,points.length*3),r,10,false),material);}
function shoePath(g,material,points,r=.008){return mesh(g,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),Math.min(48,Math.max(8,points.length)),r,6,false),material);}
function roundedRect(w,h,r){const s=new THREE.Shape(),x=-w/2,y=-h/2; r=Math.min(r,w/2,h/2);s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s;}
function roundedBox(g,w,h,d,r,material,at){const s=roundedRect(w,h,r),geo=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:Math.min(.012,r*.35),bevelThickness:.008,curveSegments:12});geo.translate(0,0,-d/2);return mesh(g,geo,material,at);}
function oval(g,m,at,size,rot){return mesh(g,new THREE.SphereGeometry(1,24,16),m,at,size,rot);}
// Continuous fitted footwear upper: round-to-pointed toe, curved instep, heel
// counter and tapered calf are one connected surface, independent from sole.
function loftUpper(g,material,profiles,tip,warp){
 // Insert interpolated cross-sections for softly curved leather rather
 // than visible stacked bands. Keep endpoint heights exact for occlusion.
 const points=profiles,sub=[];for(let k=0;k<points.length-1;k++){
  const a=points[Math.max(0,k-1)],b=points[k],c=points[k+1],d=points[Math.min(points.length-1,k+2)];
  for(let t of [0,.5])sub.push([b[0]+(c[0]-b[0])*t,...[1,2,3,4].map(i=>{const A=a[i]??0,B=b[i]??0,C=c[i]??0,D=d[i]??0;return .5*((2*B)+(-A+C)*t+(2*A-5*B+4*C-D)*t*t+(-A+3*B-3*C+D)*t*t*t);})]);
 }sub.push(points[points.length-1]);profiles=points[points.length-1][0]-points[0][0]>.085?sub:points;
 const pos=[],uv=[],ix=[],rows=profiles.length-1,sides=48;
 for(let r=0;r<=rows;r++)for(let j=0;j<=sides;j++){
  const [y,w,d,z,cx=0]=profiles[r],a=j/sides*Math.PI*2, c=Math.cos(a),ss=Math.sin(a);const toe=1-(.42-tip)*Math.max(0,c)**3;
  const zz=z+c*d;pos.push(cx+ss*w*toe,warp?warp(y,zz):y,zz);uv.push(j/sides,r/rows);if(r<rows&&j<sides){const n=r*(sides+1)+j,k=n+sides+1;ix.push(n,n+1,k,n+1,k+1,k);}
 }
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals();const normals=geo.attributes.normal;
 for(let r=0;r<=rows;r++){const a=r*(sides+1),b=a+sides,m=new THREE.Vector3().fromBufferAttribute(normals,a).add(new THREE.Vector3().fromBufferAttribute(normals,b)).normalize();normals.setXYZ(a,m.x,m.y,m.z);normals.setXYZ(b,m.x,m.y,m.z);}
 material.side=THREE.DoubleSide;return mesh(g,geo,material);
}
export function makeFootwear(parent,ankle,side,look,limb={}){
 const g=new THREE.Group();g.position.set(...ankle);parent.add(g);
 const color=lookColor('shoes',look),leather=mat(color,look.shoeMaterial||(look.shoes===3?2:1)),trim=mat(new THREE.Color(color).lerp(new THREE.Color('#3d283c'),.23)),hardware=metal(look.shoes===3?'#ebd4b9':'#cfac76'),soleMat=mat(look.shoes===3?new THREE.Color(color).multiplyScalar(.83):look.shoes===1||look.shoes===6?'#ded9cd':'#412c30',look.shoes===3?2:0);
 const boot=[0,3].includes(look.shoes),heel=[4,5].includes(look.shoes),sneaker=[1,6].includes(look.shoes),w=.20*(1+v(look,'shoeWidthMorph')*.30),len=.34*(1+v(look,'shoeLengthMorph')*.30),sole=.045+(v(look,'soleHeightMorph')+1)*.028+(look.shoes===3?.065:0),h=Math.max(.014,(heel?.095:.025)+v(look,'heelHeightMorph')*.065),back=-.07,front=len-.07;
 const tip=look.shoeToe===2?.20:look.shoeToe===1?.48:look.shoeToe===3?.58:.40;
 if(sneaker&&addDonorSneaker(g,{style:look.shoes,w,len,sole,h,toe:look.shoeToe,hardware:look.shoeHardware,strap:v(look,'strapWidthMorph'),leather,trim,soleMat}))return g;
 if(addDonorDressShoe(g,{style:look.shoes,w,len,sole,h,toe:look.shoeToe,hardware:look.shoeHardware,strap:v(look,'strapWidthMorph'),leather,trim,soleMat,side,metal:hardware,skin:limb.skin}))return g;
 // Foot-shaped sole follows an actual outlined extrusion rather than a sphere.
 const outline=new THREE.Shape();outline.moveTo(-w*.40,back);outline.bezierCurveTo(-w*.65,back+.10,-w*.57,front-.08,-w*tip,front-.025);outline.quadraticCurveTo(0,front+.025,w*tip,front-.025);outline.bezierCurveTo(w*.57,front-.08,w*.65,back+.10,w*.40,back);outline.quadraticCurveTo(0,back-.018,-w*.40,back);
 const geo=new THREE.ExtrudeGeometry(outline,{depth:sole,bevelEnabled:true,bevelSegments:3,bevelSize:.008,bevelThickness:.008,curveSegments:16});geo.rotateX(Math.PI/2);
 if(heel){const a=geo.attributes.position;for(let i=0;i<a.count;i++){const t=Math.max(0,Math.min(1,(front-a.getZ(i))/len));const r=Math.max(0,h-.028)*t*t;a.setY(i,a.getY(i)+r);}geo.computeVertexNormals();}
 const defaultSole=mesh(g,geo,soleMat,[0,-.235+sole,0]);
 const shaft=bootShaftHeight(look),kneeGap=limb.knee?limb.knee[1]-ankle[1]:Infinity,high=limb.upper&&limb.hip&&shaft>kneeGap+.02,lowerShaft=high?kneeGap+.025:shaft;
 const centerAt=y=>{if(!limb.knee||y<=0)return [0,0];const t=Math.min(1,y/kneeGap);return [(limb.knee[0]-ankle[0])*t,(limb.knee[2]-ankle[2])*t];};
 const bootRadius=y=>Math.max(w*(.42+.07*Math.min(1,y/Math.max(.16,shaft))),.061+.040*Math.min(1,y/(Number.isFinite(kneeGap)?kneeGap:.62))+.015*Math.max(0,(y-(Number.isFinite(kneeGap)?kneeGap:.62))/.24));
 const row=(y,r=bootRadius(y),scale=1,where=centerAt)=>{const [x,z]=where(y);return [y,r*scale,r*scale*.96,z,x];};
 const baseY=-.235+sole,footL=len*.51,footZ=(front+back)*.5;
 const profile=[[baseY,w*.44,footL*.93,footZ],[baseY+.016,w*.51,footL,footZ],[baseY+.047,w*.51,footL*.98,footZ],[baseY+.078,w*.47,footL*.84,footZ-.02],[baseY+.111,w*.42,footL*.60,footZ-.042],[baseY+.137,w*.38,footL*.40,0]];
 if(boot){const start=Math.max(.075,baseY+.145),range=lowerShaft-start;profile.push(row(start));for(const t of [.25,.5,.76,1])profile.push(row(start+range*t));}
 else profile.push([baseY+.15,w*.25,footL*.24,-.008]);
 if(boot){addDonorBoot(g,{w,len,sole,h,toe:look.shoeToe,leather,trim,soleMat,shaft:lowerShaft,centerAt,radiusAt:bootRadius});g.remove(defaultSole);defaultSole.geometry.dispose();const start=Math.min(.073,lowerShaft*.45),range=lowerShaft-start;loftUpper(g,leather,[row(start),...([.25,.50,.76,1].map(t=>row(start+range*t)))],.42);}
 else loftUpper(g,leather,profile,tip,heel?(y,z)=>y+Math.max(0,h-.028)*Math.max(0,Math.min(1,(front-z)/len))**2*Math.max(0,Math.min(1,(.02-y)/(.02-baseY))):null);
 if(!boot){finishSole(g,{outline,sole,soleMat,trim,leather,w,len,boot,heel,front,back,h});addSculptedHeel(g,{w,h,back,heel,sole,trim,look});}
 if(boot){const n=look.shoes===3?4:2;
  const strap=(target,y,radius,where)=>{const stripe=.023*(1+v(look,'strapWidthMorph')*.5),q=[[y-stripe,.99],[y-stripe*.7,1.10],[y+stripe*.7,1.10],[y+stripe,.99]].map(([h,s])=>row(h,radius,s,where));loftUpper(target,leather,q,.42);const [x,z]=where(y);if(look.shoeHardware!==1){const ring=roundedRect(.057,.047,.009).getPoints(24).map(p=>[x+side*radius*.32+p.x,y+p.y,z+radius*1.10]);shoePath(target,hardware,[...ring,ring[0]],.005);shoePath(target,hardware,[[x+side*radius*.32-.025,y,z+radius*1.14],[x+side*radius*.32+.026,y,z+radius*1.14]],.004);}};
  const cuff=(target,y,radius,where)=>{const [x,z]=where(y),rim=[];for(let j=0;j<=64;j++){const a=j/64*Math.PI*2;rim.push([x+Math.sin(a)*radius,y,z+Math.cos(a)*radius*.96]);}shoePath(target,trim,rim,.005);};
  for(let i=0;i<n;i++){const y=shaft*(i+1)/(n+1);if(!high||y<=kneeGap)strap(g,y,bootRadius(y),centerAt);}
  // Side zip and contrasting ankle/panel seam anchored to the articulated shaft.
  const zip=[];for(let j=0;j<=9;j++){const y=.075+(lowerShaft-.075)*j/9,[x,z]=centerAt(y),r=bootRadius(y);zip.push([x+side*r*.99,y,z-.012]);}
  shoePath(g,trim,zip,.0038);
  if(look.shoeHardware!==1){const end=zip[zip.length-1];roundedBox(g,.014,.041,.012,.004,hardware,[end[0],end[1]-.035,end[2]]);}
  if(!high)cuff(g,lowerShaft,bootRadius(lowerShaft),centerAt);
  else{const joint=new THREE.Group();joint.name='articulated-upper-boot';joint.position.set(...limb.knee);limb.upper.add(joint);const above=shaft-kneeGap,gap=limb.hip[1]-limb.knee[1],upperAt=y=>[(limb.hip[0]-limb.knee[0])*Math.max(0,y)/gap,(limb.hip[2]-limb.knee[2])*Math.max(0,y)/gap];const qs=[-.04,0,above*.35,above*.73,above].map(y=>row(y,bootRadius(kneeGap+y),1,upperAt));loftUpper(joint,leather,qs,.42);for(let i=0;i<n;i++){const y=shaft*(i+1)/(n+1);if(y>kneeGap)strap(joint,y-kneeGap,bootRadius(y),upperAt);}cuff(joint,above,bootRadius(shaft),upperAt);}
 }
 if((sneaker||look.shoeHardware===3)&&look.shoeHardware!==1)for(let j=0;j<4;j++){const z=.04+j*.03;shoePath(g,trim,[[-w*.30,-.03,z],[0,-.015,z+.009],[w*.30,-.03,z]],.006*(1+v(look,'strapWidthMorph')*.35));}
 if(heel||look.shoeHardware===2||look.shoeHardware===4){shoePath(g,leather,[[-w*.41,-.07,.04],[0,-.025,.04],[w*.41,-.07,.04]],.012*(1+v(look,'strapWidthMorph')*.5));if(look.shoeHardware!==1)roundedBox(g,.043,.033,.018,.005,hardware,[side*w*.32,-.041,.05]);}
 return g;
}
export function makeHandbag(parent,hand,look){
 if(!look.bag)return;const g=new THREE.Group();g.position.set(hand[0],hand[1]-.25,hand[2]+.035);parent.add(g);
 const color=lookColor('bag',look),body=mat(color,look.bagMaterial||(look.bag===4?2:1)),seam=mat(new THREE.Color(color).multiplyScalar(.78)),hardware=metal(look.bag===2?'#bec2cf':'#e1bb78');
 const w=(look.bag===3?.39:.31)*(1+v(look,'bagWidthMorph')*.4),h=.23*(1+v(look,'bagHeightMorph')*.4),d=.145*(1+v(look,'bagDepthMorph')*.45),r=Math.max(.025,.045+v(look,'bagShapeMorph')*.025),handle=.17*(1+v(look,'bagHandleMorph')*.7);
 if(look.bag===4){
  for(const x of [-w*.26,w*.26]){const geo=new THREE.SphereGeometry(1,48,32),p=geo.attributes.position;for(let i=0;i<p.count;i++){const a=p.getX(i),b=p.getY(i),c=p.getZ(i),crown=Math.max(0,b),dimple=Math.exp(-((a*a+c*c)/.24))*crown**6;p.setXYZ(i,a*w*.33*(1+.11*Math.sin(b*2)),b*h*.57-h*.10*dimple,c*d*.70*(1+.12*crown));}geo.computeVertexNormals();mesh(g,geo,body,[x,0,0]);path(g,hardware,[[x,h*.47,0],[x*.7,h*.69,0],[0,h*.53+handle,0]],.009);}
  const leaf=new THREE.Shape();leaf.moveTo(0,0);leaf.quadraticCurveTo(.07,.075,.14,.012);leaf.quadraticCurveTo(.065,-.043,0,0);const leafGeo=new THREE.ShapeGeometry(leaf,24);mesh(g,leafGeo,metal('#75824b'),[0,h*.54+handle,.018]);
 }
 else roundedBox(g,w,h,d,r,body,[0,0,0]);
 if(look.bag!==4){roundedBox(g,w*.96,h*.38,.027,r,body,[0,h*.19,d*.54]);const border=roundedRect(w*.94,h*.95,r).getPoints(35).map(p=>[p.x,p.y,d*.58]);path(g,seam,[...border,border[0]],.004);}
 const y=h*.5,hw=w*.34;
 if(look.bag!==4)for(const z of [-d*.28,d*.28])path(g,body,[[-hw,y,z],[-hw,y+handle*.43,z],[-hw*.65,y+handle,z],[hw*.65,y+handle,z],[hw,y+handle*.43,z],[hw,y,z]],.015);
 if(look.bag!==4)for(const x of [-hw,hw])roundedBox(g,.028,.05,.016,.007,hardware,[x,y-.006,d*.58]);
 if(look.bag!==4&&look.bagLock!==4){if(look.bagLock===2)oval(g,hardware,[0,.025,d*.70],[.031,.031,.012]);else {roundedBox(g,.063,.038,.022,.005,hardware,[0,.025,d*.68]);if(look.bagLock===3)roundedBox(g,.011,.045,.018,.003,seam,[0,.025,d*.80]);}}
 if((look.bag===3||look.bagPrint===1||look.bagPrint===2)&&look.bag!==4)for(let i=-4;i<=4;i++)for(const sign of [-1,1]){
  const x0=i*w/5-h*.3*sign,x1=i*w/5+h*.3*sign;if(Math.abs(x0)<w*.46&&Math.abs(x1)<w*.46)path(g,seam,[[x0,-h*.32,d*.60],[x1,h*.32,d*.60]],.003);
 }return g;
}
export function makeEyewear(parent,look,eyeWidth=1,eyeSpacing=1){
 const k=look.glasses;if(k===4||k===0)return false; if(k===2)return false;
 const gold=metal(look.glassesColor?lookColor('glassesColor',look):'#d9b36c'),lensColor=['#6b2d50','#ced7dc','#d06c8c','#34323b','#d8ac61'][look.glassesLens||0]??'#6b2d50';
 const clear=look.glassesLens===1||(k===1&&!look.glassesLens),lens=new THREE.MeshPhysicalMaterial({color:lensColor,roughness:.12,metalness:.10,clearcoat:1,transparent:clear,opacity:clear?.20:.80,depthWrite:!clear});
 const w=(k===9?.30:k===7?.27:.26)*(1+v(look,'frameWidthMorph')*.30),h=(k===6?.145:k===5?.16:k===1?.24:k===7?.23:k===8?.14:k===9?.23:.185),rt=.009*(1+v(look,'frameThicknessMorph')*.6),scale=1+v(look,'frameSizeMorph')*.40;
 const g=new THREE.Group();parent.add(g);g.position.set(0,2.80,.40);g.scale.setScalar(scale);
 for(const side of [-1,1]){
  const cx=side*.154*eyeSpacing,rect=k===6||k===9;
  const s=rect?roundedRect(w*eyeWidth,h,.035):new THREE.Shape();
  if(!rect){for(let i=0;i<=64;i++){let a=i/64*Math.PI*2,x=Math.cos(a)*w*.50*eyeWidth,y=Math.sin(a)*h*.50;if(k===5)y+=side*x*.28+Math.max(0,side*x)*.18;if(k===7){x*=1+(Math.sin(a)*.20);y+=Math.min(0,y)*.13;}if(i===0)s.moveTo(x,y);else s.lineTo(x,y);}}
  mesh(g,new THREE.ShapeGeometry(s,32),lens,[cx,0,.001]);const outline=s.getPoints(50).map(p=>[cx+p.x,p.y,.014]);path(g,gold,[...outline,outline[0]],rt);
  const outer=cx+side*w*.50*eyeWidth;path(g,gold,[[outer,0,.01],[outer+side*.018,0,-.07],[side*.35,.005,-(.26+v(look,'templeLengthMorph')*.09)]],rt*.8);
 }path(g,gold,[[-.034,0,.015],[0,.027,.027],[.034,0,.015]],rt);return true;
}
