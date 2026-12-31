// Recolorable, fitted shoe shapes and small physical trims.
import * as THREE from 'three';
import {whiteLeatherSneaker,highTopTrainer,stilettoPump,balletFlat,ankleBoot} from './character-data/shoe-donors.js';
const decode=(b,signed)=>{const a=Uint8Array.from(atob(b),c=>c.charCodeAt(0));return signed?new Int16Array(a.buffer):new Uint16Array(a.buffer);};
const DONORS=[whiteLeatherSneaker,highTopTrainer,stilettoPump,balletFlat,ankleBoot].map(d=>({...d,p:decode(d.positions,true),i:d.parts.map(s=>decode(s,false))}));
const component=(g,geo,mat,name)=>{const m=new THREE.Mesh(geo,mat);m.name=name;m.castShadow=true;m.receiveShadow=true;g.add(m);return m;};
const curve=(g,mat,points,r,name)=>component(g,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),Math.max(8,points.length-1),r,6,false),mat,name);
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
function donorRegions(g,d,points,materials,label){
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));const indices=[];for(const part of d.i)for(const i of part)indices.push(i);geo.setIndex(indices);geo.computeVertexNormals();
 for(const [i,material] of materials.entries()){material.side=THREE.DoubleSide;const region=geo.clone();region.setIndex(Array.from(d.i[i]));component(g,region,material,label+['-upper','-midsole','-outsole'][i]);}geo.dispose();
}

// The two shapes use actual sculpted CC0 geometry. Vertex clustering and
// material-region splitting keep the source small and the existing palette live.
export function addDonorSneaker(g,{style,w,len,sole,h,toe,hardware,strap,leather,trim,soleMat}){
 if(style!==9&&hardware!==0&&hardware!==3)return false; // other hardware is genuinely different geometry
 const d=DONORS[[6,9].includes(style)?1:0],points=[],floor=-.235,back=-.07,top=[6,9].includes(style)?.075:.027;
 const thickness=Math.min(.126,Math.max(.028,sole)),rise=Math.max(0,h-.025);
 const world=(x,y,z)=>{
  const atToe=smooth(.55,1,z),taper=toe===2?1-.42*atToe:toe===1?1-.10*atToe:toe===3?1+.22*atToe:1;
  let yy=y<d.sole?mix(floor,floor+thickness,y/d.sole):mix(floor+thickness,top,(y-d.sole)/(1-d.sole));
  // Forefoot and heel stay planted; the heel wedge and upper adjust together.
  yy+=rise*(1-smooth(.1,.55,z))*Math.sin(Math.PI*Math.min(1,Math.max(0,y)))*.66;
  return [x*w*.49*taper,yy,back+len*(toe===3?Math.min(.985,z):z)];
 };
 for(let i=0;i<d.p.length;i+=3)points.push(...world(d.p[i]/16000,d.p[i+1]/16000,d.p[i+2]/16000));
 const rubber=soleMat.clone(),tread=rubber.clone();tread.color.multiplyScalar(.76);tread.roughness=.84;tread.clearcoat=0;
 donorRegions(g,d,points,[leather,rubber,tread],'licensed-sneaker');
 // The donor is an open shoe. A soft, padded lined collar surrounds the
 // doll's ankle, avoiding a floating leg as width/sole controls change.
 const collarR=Math.max(.061,w*.30),collarZ=Math.max(.056,len*.18),cy=[6,9].includes(style)?.034:-.008;
 const rim=[];for(let j=0;j<=32;j++){const a=j/32*Math.PI*2;rim.push([Math.sin(a)*collarR,cy-Math.cos(a)*.005,Math.cos(a)*collarZ]);}
 curve(g,trim,rim,.008,'padded-ankle-collar');
 // Add independent soft laces and a stitched tongue above the sculpted upper.
 // Sample the transformed donor top, so the details follow adjustable sizing.
 function topAt(x,z){
  let result=-Infinity,nearest=Infinity;
  for(let i=0;i<points.length;i+=3){const dx=points[i]-x,dz=points[i+2]-z,dist=dx*dx+dz*dz;if(dist<.00048)result=Math.max(result,points[i+1]);if(dist<nearest){nearest=dist;}}
  if(Number.isFinite(result))return result+.003;
  let y=floor+.11;for(let i=0;i<points.length;i+=3){const dist=(points[i]-x)**2+(points[i+2]-z)**2;if(dist<=nearest+.0000001)y=Math.max(y,points[i+1]);}return y+.003;
 }
 const lace=soleMat.clone();lace.color.lerp(new THREE.Color('#f9f2e8'),.5);lace.roughness=.77;lace.clearcoat=.05;
 const rl=.0033*(1+strap*.40);
 if(hardware!==1)for(let j=0;j<5;j++){const z=back+len*(.43+j*.065),z2=z+len*.035,x=w*(.23-j*.012);
  for(const sign of [-1,1])curve(g,lace,[[sign*x,topAt(sign*x,z),z],[0,topAt(0,z2-.006)+.002,z2-.006],[-sign*x,topAt(-sign*x,z2),z2]],rl,'crossed-laces');
 }
 if(style===9){
  const accent=trim.clone();accent.color.lerp(soleMat.color,.45);
  for(const sign of [-1,1])curve(g,accent,[[sign*w*.43,topAt(sign*w*.43,back+len*.34),back+len*.34],[sign*w*.46,topAt(sign*w*.46,back+len*.48),back+len*.48],[sign*w*.39,topAt(sign*w*.39,back+len*.66),back+len*.66]],.007,'trainer-side-stripe');
 }
 return true;
}
// Physical outsole finishing for the procedural styles (not a decal).
export function finishSole(g,{outline,sole,soleMat,trim,leather,w,len,boot,heel,front,back,h}){
 const pts=outline.getPoints(32),top=-.235+sole;
 const welt=trim.clone();welt.color.lerp(new THREE.Color('#e4cab0'),.16);welt.roughness=.52;
 curve(g,welt,pts.map(p=>[p.x,top-.008+(heel?Math.max(0,h-.028)*Math.max(0,Math.min(1,(front-p.y)/len))**2:0),p.y]),.0042,'welt-seam');
 if(boot){const tread=soleMat.clone();tread.color.multiplyScalar(.75);const geo=new THREE.BoxGeometry(w*.76,.014,.019);
  for(let j=1;j<9;j++){const z=back+len*j/10,p=component(g,geo.clone(),tread,'outsole-tread');p.position.set(0,-.227,z);p.rotation.y=(j%2===0?.10:-.10);}
 }
 // A small stitched seam along the reinforced toe cap.
 const toe=[];for(let j=0;j<=12;j++){const a=Math.PI*j/12;toe.push([Math.cos(a)*w*.43,top+.045+Math.sin(a)*.017,front-.045+Math.sin(a)*.019]);}
 curve(g,trim,toe,.0022,'toe-cap-seam');
}
export function addSculptedHeel(g,{w,h,back,heel,sole,trim,look}){
 if(!heel&&h<=.065)return;
 const base=-.235,top=base+h+Math.min(.025,sole*.38),stiletto=look.shoes===5;
 const profiles=stiletto?[[base,.024,.025],[base+.018,.022,.026],[mix(base,top,.43),.027,.031],[mix(base,top,.76),.040,.042],[top,w*.36,.058]]:[[base,w*.31,.055],[base+.013,w*.35,.059],[mix(base,top,.55),w*.31,.051],[top,w*.39,.063]];
 const pts=[],tri=[],sides=24;for(let r=0;r<profiles.length;r++)for(let j=0;j<=sides;j++){const [y,x,z]=profiles[r],a=j/sides*2*Math.PI;pts.push(Math.sin(a)*x,y,back+.03+Math.cos(a)*z);if(r<profiles.length-1&&j<sides){const n=r*(sides+1)+j,k=n+sides+1;tri.push(n,k,n+1,n+1,k,k+1);}}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));geo.setIndex(tri);geo.computeVertexNormals();component(g,geo,trim,'sculpted-heel');
}

// Actual low ballet pump and classic pointed high heel with independent
// changes to sole height, toe shape and heel pitch. The original sculpted
// outsole, toe box and heel cup are kept rather than approximating with blocks.
export function addDonorDressShoe(g,{style,w,len,sole,h,toe,hardware,strap,arch=0,leather,trim,soleMat,side,metal,skin}){
 if(![2,4,5,7].includes(style)||(hardware===3&&style!==7))return false;
 const high=[5,7].includes(style),d=DONORS[high?2:3],floor=-.235,back=-.07,top=.023;
 const thickness=Math.max(.012,Math.min(high?.045:.053,sole*(high?.33:.52)));
 const actualRise=high?Math.max(.045,h):Math.max(.012,h*.41);
 const points=[];
 for(let i=0;i<d.p.length;i+=3){
  const x=d.p[i]/16000,y=d.p[i+1]/16000,z=d.p[i+2]/16000,cap=smooth(.58,1,z);
  const taper=toe===2?1-.38*cap:toe===1?1-.14*cap:toe===3?1+.22*cap:1;
  let yy;
  if(high){
   const upper=top-floor,heelBias=(1-smooth(.3,.78,z)),fore=(smooth(.25,.80,z));
   yy=floor+y*upper+(actualRise-.095)*heelBias*y*.82;
   yy+=Math.max(0,thickness-.022)*fore*smooth(.0,.14,y);
   yy+=arch*.018*Math.sin(Math.PI*Math.max(0,Math.min(1,(z-.22)/.60)))*smooth(.0,.14,y);
  }else{
   yy=y<d.sole?floor+y/d.sole*thickness:mix(floor+thickness,floor+.088+(style===4?.014:0),(y-d.sole)/(1-d.sole));
   yy+=actualRise*(1-smooth(.10,.6,z))*Math.sin(Math.PI*y);
   // The heel cup rises to meet the actual foot, not a floating low shoe.

  }
  points.push(x*w*.48*taper,yy,back+len*(toe===3?Math.min(.98,z):z));
 }
 const heelMat=trim.clone();heelMat.color.lerp(leather.color,.45);heelMat.roughness=.45;
 const outsole=soleMat.clone();outsole.color.lerp(leather.color,.44);outsole.roughness=.65;
 donorRegions(g,d,points,[leather,heelMat,outsole],high?'licensed-pump':'licensed-flat');
 // Reusable foot form is present only on the worn doll, never product cards.
 // z-sections fill the open shoe, respecting width, toe and heel pitch.
 if(skin){
  const rings=high?[[.11,-.033,.043,.055],[.25,-.022,.059,.055],[.41,-.057,.061,.041],[.56,-.114,.065,.033],[.73,-.159,.056,.020],[.89,-.18,.023,.011]]:[[.09,-.172,.042,.027],[.24,-.139,.055,.048],[.41,-.151,.060,.039],[.59,-.169,.058,.021],[.75,-.181,.049,.013],[.88,-.18,.022,.010]];
  const p=[],indices=[],n=20;
  for(let r=0;r<rings.length;r++)for(let j=0;j<=n;j++){const [z,y,rx,ry]=rings[r],a=j/n*Math.PI*2;const shift=high?(actualRise-.095)*(1-smooth(.3,.78,z))*.65+arch*.018*Math.sin(Math.PI*Math.max(0,Math.min(1,(z-.22)/.60))):0;p.push(Math.sin(a)*rx*w/.20,y+Math.cos(a)*ry+shift,back+len*z);if(r<rings.length-1&&j<n){const a0=r*(n+1)+j,b=a0+n+1;indices.push(a0,a0+1,b,a0+1,b+1,b);}}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setIndex(indices);geo.computeVertexNormals();const o=component(g,geo,skin,'fitted-foot');o.castShadow=false;
  const depth=high?Math.max(.055,.075-(actualRise-.095)):.16;const bridge=component(g,new THREE.CylinderGeometry(.049,.047,depth,24,5),skin,'fitted-ankle');bridge.position.set(0,.012-depth*.5,0);bridge.castShadow=false;
 }
 if(((style===4||style===7)&&hardware!==1)||hardware===2||hardware===4){
  const width=w*.43,cy=hardware===4||style===7?.025:-.098,z=back+len*.39,st=.009*(1+strap*.4);
  curve(g,leather,[[-width,cy-.060,z],[-width*.7,cy+.004,z],[0,cy+.023,z],[width*.7,cy+.004,z],[width,cy-.060,z]],st,'mary-jane-strap');
  const ring=new THREE.TorusGeometry(.014,.0028,6,16);const mark=component(g,ring,metal,'ankle-strap-buckle');mark.position.set(side*width*.72,cy+.013,z+.005);mark.rotation.y=side*.76;
 }
 return true;
}

export function addDonorBoot(g,{w,len,sole,h,toe,leather,trim,soleMat,shaft,centerAt,radiusAt}){
 const d=DONORS[4],points=[],floor=-.235,back=-.07,heelRise=Math.max(0,h-.025),soleHeight=Math.min(.12,sole*.75);
 const samples=[];
 // Normalize upper boot cross-sections to the same articulated calf radius
 // that coverage, buckles and knee pivot already use.
 for(let b=0;b<=20;b++){const y=b/20;let mx=.01,minZ=Infinity,maxZ=-Infinity;
  for(let i=0;i<d.p.length;i+=3)if(Math.abs(d.p[i+1]/16000-y)<.065){mx=Math.max(mx,Math.abs(d.p[i]/16000));minZ=Math.min(minZ,d.p[i+2]/16000);maxZ=Math.max(maxZ,d.p[i+2]/16000);}
  samples.push([mx,Number.isFinite(minZ)?(minZ+maxZ)*.5:.25,Number.isFinite(minZ)?Math.max(.04,(maxZ-minZ)*.5):.2]);
 }
 for(let i=0;i<d.p.length;i+=3){
  const x=d.p[i]/16000,y=d.p[i+1]/16000,z=d.p[i+2]/16000,taper=toe===2?1-.40*smooth(.55,1,z):toe===3?1+.21*smooth(.55,1,z):1;
  const yy=y<.12?mix(floor,floor+soleHeight,y/.12):y<.51?mix(floor+soleHeight,.085,(y-.12)/.39):mix(.085,.155,(y-.51)/.49);
  const band=samples[Math.min(20,Math.max(0,Math.round(y*20)))],rad=radiusAt(yy),[cx,cz]=centerAt(yy),blend=smooth(.37,.57,y);
  const ax=mix(x*w*.48*taper,cx+x/band[0]*rad,blend),az=mix(back+len*z,cz+(z-band[1])/band[2]*rad*.96,blend);
  points.push(ax,yy+heelRise*(1-smooth(.10,.6,z))*Math.sin(Math.PI*Math.min(1,y))*(1-blend),az);
 }
 const mid=soleMat.clone();mid.color.lerp(leather.color,.76);const tread=mid.clone();tread.color.multiplyScalar(.65);tread.roughness=.84;
 donorRegions(g,d,points,[leather,mid,tread],'licensed-boot');
 return true;
}
