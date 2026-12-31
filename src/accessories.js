import * as THREE from 'three';
import {morph,lookColor} from '../public/studio.js';
const v=(look,key)=>morph(look,key),mat=(color,choice=0)=>{
 const p=[[.5,.02,.10],[.36,.02,.16],[.19,.03,.69],[.91,0,.0],[.30,.02,.40],[.22,.7,.45]][choice]??[.5,.02,.10];
 return new THREE.MeshPhysicalMaterial({color,roughness:p[0],metalness:p[1],clearcoat:p[2],clearcoatRoughness:.20,...(choice===3?{sheen:1,sheenColor:color,sheenRoughness:.8}:{})});
};
const metal=(c='#cfac76')=>new THREE.MeshPhysicalMaterial({color:c,metalness:.75,roughness:.28,clearcoat:.3});
function mesh(g,geo,material,at=[0,0,0],scale,rot){let m=new THREE.Mesh(geo,material);m.position.set(...at);if(scale)m.scale.set(...scale);if(rot)m.rotation.set(...rot);m.castShadow=true;m.receiveShadow=true;g.add(m);return m;}
function path(g,material,points,r=.008){return mesh(g,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),Math.max(12,points.length*3),r,10,false),material);}
function roundedRect(w,h,r){const s=new THREE.Shape(),x=-w/2,y=-h/2; r=Math.min(r,w/2,h/2);s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s;}
function roundedBox(g,w,h,d,r,material,at){const s=roundedRect(w,h,r),geo=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:Math.min(.012,r*.35),bevelThickness:.008,curveSegments:12});geo.translate(0,0,-d/2);return mesh(g,geo,material,at);}
function oval(g,m,at,size,rot){return mesh(g,new THREE.SphereGeometry(1,24,16),m,at,size,rot);}
export function makeFootwear(parent,ankle,side,look){
 const g=new THREE.Group();g.position.set(...ankle);parent.add(g);
 const color=lookColor('shoes',look),leather=mat(color,look.shoeMaterial),trim=mat(new THREE.Color(color).lerp(new THREE.Color('#3d283c'),.42)),hardware=metal(),soleMat=mat(look.shoes===1||look.shoes===6?'#ded9cd':'#412c30');
 const boot=[0,3].includes(look.shoes),heel=[4,5].includes(look.shoes),sneaker=[1,6].includes(look.shoes),w=.20*(1+v(look,'shoeWidthMorph')*.30),len=.34*(1+v(look,'shoeLengthMorph')*.30),sole=.045+(v(look,'soleHeightMorph')+1)*.028+(look.shoes===3?.065:0),h=Math.max(.014,(heel?.095:.025)+v(look,'heelHeightMorph')*.065),back=-.07,front=len-.07;
 const tip=look.shoeToe===2?.20:look.shoeToe===1?.48:.40;
 // Foot-shaped sole follows an actual outlined extrusion rather than a sphere.
 const outline=new THREE.Shape();outline.moveTo(-w*.40,back);outline.bezierCurveTo(-w*.65,back+.10,-w*.57,front-.08,-w*tip,front-.025);outline.quadraticCurveTo(0,front+.025,w*tip,front-.025);outline.bezierCurveTo(w*.57,front-.08,w*.65,back+.10,w*.40,back);outline.quadraticCurveTo(0,back-.018,-w*.40,back);
 const geo=new THREE.ExtrudeGeometry(outline,{depth:sole,bevelEnabled:true,bevelSegments:3,bevelSize:.008,bevelThickness:.008,curveSegments:16});geo.rotateX(Math.PI/2);mesh(g,geo,soleMat,[0,-.235+sole,0]);
 oval(g,leather,[0,-.12+sole*.32,.07],[w*.53,.085,len*.50],[h*.55,0,0]);oval(g,leather,[0,-.14+sole*.21,front-.055],[w*tip,.062,.075]);
 if(heel||h>.065){const heelGeo=new THREE.CylinderGeometry(w*.28,w*.17,h,18);mesh(g,heelGeo,trim,[0,-.238+h/2,back+.032]);}
 if(boot){const shaft=Math.max(.16,(look.shoes===3?.52:.27)*(1+v(look,'bootHeightMorph')*.65));mesh(g,new THREE.CylinderGeometry(w*.50,w*.43,shaft,36,1,false),leather,[0,shaft*.48-.035,0]);const n=look.shoes===3?4:2;
  for(let i=0;i<n;i++){let yy=shaft*(i+1)/(n+1);const pts=[];for(let j=0;j<=40;j++){let ang=j/40*2*Math.PI;pts.push([Math.cos(ang)*w*.51,yy,Math.sin(ang)*w*.51]);}path(g,trim,pts,.010*(1+v(look,'strapWidthMorph')*.5));if(look.shoeHardware!==1)roundedBox(g,.054,.045,.018,.008,hardware,[side*w*.40,yy,w*.33]);}
 }
 if((sneaker||look.shoeHardware===3)&&look.shoeHardware!==1)for(let j=0;j<4;j++){const z=.04+j*.03;path(g,trim,[[-w*.30,-.03,z],[0,-.015,z+.009],[w*.30,-.03,z]],.006*(1+v(look,'strapWidthMorph')*.35));}
 if(heel||look.shoeHardware===2||look.shoeHardware===4){path(g,leather,[[-w*.41,-.07,.04],[0,-.025,.04],[w*.41,-.07,.04]],.012*(1+v(look,'strapWidthMorph')*.5));if(look.shoeHardware!==1)roundedBox(g,.043,.033,.018,.005,hardware,[side*w*.32,-.041,.05]);}
 return g;
}
export function makeHandbag(parent,hand,look){
 if(!look.bag)return;const g=new THREE.Group();g.position.set(hand[0],hand[1]-.25,hand[2]+.035);parent.add(g);
 const color=lookColor('bag',look),body=mat(color,look.bagMaterial||1),seam=mat(new THREE.Color(color).multiplyScalar(.78)),hardware=metal(look.bag===2?'#bec2cf':'#e1bb78');
 const w=(look.bag===3?.39:.31)*(1+v(look,'bagWidthMorph')*.4),h=.23*(1+v(look,'bagHeightMorph')*.4),d=.145*(1+v(look,'bagDepthMorph')*.45),r=Math.max(.025,.045+v(look,'bagShapeMorph')*.025),handle=.17*(1+v(look,'bagHandleMorph')*.7);
 if(look.bag===4){for(const x of [-w*.24,w*.24])oval(g,body,[x,0,0],[w*.32,h*.62,d*.62]);}
 else roundedBox(g,w,h,d,r,body,[0,0,0]);
 if(look.bag!==4){roundedBox(g,w*.96,h*.38,.027,r,body,[0,h*.19,d*.54]);const border=roundedRect(w*.94,h*.95,r).getPoints(35).map(p=>[p.x,p.y,d*.58]);path(g,seam,[...border,border[0]],.004);}
 const y=h*.5,hw=w*.34;
 for(const z of [-d*.28,d*.28])path(g,body,[[-hw,y,z],[-hw,y+handle*.43,z],[-hw*.65,y+handle,z],[hw*.65,y+handle,z],[hw,y+handle*.43,z],[hw,y,z]],.015);
 for(const x of [-hw,hw])roundedBox(g,.028,.05,.016,.007,hardware,[x,y-.006,d*.58]);
 if(look.bagLock!==4){if(look.bagLock===2)oval(g,hardware,[0,.025,d*.70],[.031,.031,.012]);else {roundedBox(g,.063,.038,.022,.005,hardware,[0,.025,d*.68]);if(look.bagLock===3)roundedBox(g,.011,.045,.018,.003,seam,[0,.025,d*.80]);}}
 if((look.bag===3||look.bagPrint===1||look.bagPrint===2)&&look.bag!==4)for(let i=-4;i<=4;i++)for(const sign of [-1,1]){
  const x0=i*w/5-h*.3*sign,x1=i*w/5+h*.3*sign;if(Math.abs(x0)<w*.46&&Math.abs(x1)<w*.46)path(g,seam,[[x0,-h*.32,d*.60],[x1,h*.32,d*.60]],.003);
 }return g;
}
export function makeEyewear(parent,look,eyeWidth=1,eyeSpacing=1){
 const k=look.glasses;if(k===4||k===0)return false; if(k===2)return false;
 const gold=metal(look.glassesColor?lookColor('glassesColor',look):'#d9b36c'),lensColor=['#6b2d50','#ced7dc','#d06c8c','#34323b','#d8ac61'][look.glassesLens||0]??'#6b2d50';
 const clear=k===1||look.glassesLens===1,lens=new THREE.MeshPhysicalMaterial({color:lensColor,roughness:.12,metalness:.10,clearcoat:1,transparent:clear,opacity:clear?.20:.80,depthWrite:!clear});
 const w=.26*(1+v(look,'frameWidthMorph')*.30),h=(k===6?.145:k===5?.16:k===1?.24:.185),rt=.009*(1+v(look,'frameThicknessMorph')*.6),scale=1+v(look,'frameSizeMorph')*.40;
 const g=new THREE.Group();parent.add(g);g.position.set(0,2.80,.40);g.scale.setScalar(scale);
 for(const side of [-1,1]){
  const cx=side*.154*eyeSpacing,rect=k===6||k===9;
  const s=rect?roundedRect(w*eyeWidth,h,.035):new THREE.Shape();
  if(!rect){for(let i=0;i<=64;i++){let a=i/64*Math.PI*2,x=Math.cos(a)*w*.50*eyeWidth,y=Math.sin(a)*h*.50;if(k===5)y+=side*x*.28+Math.max(0,side*x)*.18;if(i===0)s.moveTo(x,y);else s.lineTo(x,y);}}
  mesh(g,new THREE.ShapeGeometry(s,32),lens,[cx,0,.001]);const outline=s.getPoints(50).map(p=>[cx+p.x,p.y,.014]);path(g,gold,[...outline,outline[0]],rt);
  const outer=cx+side*w*.50*eyeWidth;path(g,gold,[[outer,0,.01],[outer+side*.018,0,-.07],[side*.35,.005,-(.26+v(look,'templeLengthMorph')*.09)]],rt*.8);
 }path(g,gold,[[-.034,0,.015],[0,.027,.027],[.034,0,.015]],rt);return true;
}
