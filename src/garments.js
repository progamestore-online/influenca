import * as THREE from 'three';
import {exposedMidriff} from './clothing-coverage.js';

// Pattern-inspired ring mesh: every panel has real vertices, normals and UVs.
// This is a lightweight cloth approximation for interactive posing, not a full
// physical cloth solver. All geometry is original and deterministic.
const TAU=Math.PI*2;
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
function section(profile,t){
 const x=t*(profile.length-1),i=Math.min(profile.length-2,Math.floor(x)),f=smooth(x-i);
 return profile[i].map((v,j)=>mix(v,profile[i+1][j],f));
}
function clothNormals(geometry,rows,sides){
 geometry.computeVertexNormals();
 const normals=geometry.attributes.normal,normal=new THREE.Vector3(),other=new THREE.Vector3();
 // The UV seam needs separate vertices, but it shares a smooth surface.
 for(let row=0;row<=rows;row++){
  const first=row*(sides+1),last=first+sides;
  normal.fromBufferAttribute(normals,first).add(other.fromBufferAttribute(normals,last)).normalize();
  normals.setXYZ(first,normal.x,normal.y,normal.z);
  normals.setXYZ(last,normal.x,normal.y,normal.z);
 }
}
function clothGeometry(profile,{rows=30,sides=72,pleats=0,pleatCount=12,folds=.012,hem=.0,phase=0,neck=0}={}){
 const positions=[],uv=[],indices=[];
 for(let i=0;i<=rows;i++){
  const t=i/rows,[y,a,b,z]=section(profile,t);
  for(let j=0;j<=sides;j++){
   const theta=j/sides*TAU,c=Math.cos(theta),s=Math.sin(theta);
   // Gentle fabric tension folds plus optional pressed longitudinal pleats.
   const wave=Math.sin(theta*7+t*8+phase)*.47+Math.sin(theta*11-t*13+phase)*.29+Math.sin(theta*3+t*17)*.24;
   const pleat=pleats*t*(.70*Math.sin(theta*pleatCount)+.27*Math.sin(theta*pleatCount*2));
   const ridge=folds*(.35+.65*Math.sin(Math.PI*t))*wave+pleat;
   const front=Math.max(0,c);
   const neckDrop=neck*Math.pow(front,5)*Math.pow(1-t,5);
   positions.push(s*(a+ridge),y-neckDrop+hem*Math.pow(t,8)*Math.sin(theta*8+phase),z+c*(b+ridge*.72));
   uv.push(j/sides,1-t);
   if(i<rows&&j<sides){const n=i*(sides+1)+j,next=n+sides+1;indices.push(n,n+1,next,n+1,next+1,next);}
  }
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);clothNormals(g,rows,sides);g.computeBoundingSphere();
 return g;
}
function shell(parent,geometry,material){
 material.side=THREE.DoubleSide;
 const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function stitch(parent,material,points,r=.003){
 const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
 return shell(parent,new THREE.TubeGeometry(curve,Math.max(10,points.length*4),r,8,false),material);
}
function edge(parent,material,geometry,row,sides=72,r=.005){
 const p=geometry.attributes.position,points=[];
 for(let j=0;j<=sides;j++){const i=row*(sides+1)+j;points.push([p.getX(i),p.getY(i),p.getZ(i)]);}
 return stitch(parent,material,points,r);
}
function seam(parent,material,geometry,column,rows=30,sides=72,r=.003){
 const p=geometry.attributes.position,points=[];
 for(let i=0;i<=rows;i++){const j=i*(sides+1)+column;points.push([p.getX(j),p.getY(j),p.getZ(j)]);}
 return stitch(parent,material,points,r);
}
// Only the uncovered belly band is built; covered torso regions never poke
// through cropped/long tops or the waistband. A small navel indentation is
// part of the smooth body surface, not an extra object.
export function makeMidriff(parent,skin,look,{waist=1,hipRatio=1}={}){
 const span=exposedMidriff(look);if(!span)return null;const {lower,upper}=span,height=upper-lower,w=.195*waist;
 // Close-fit hoodie at maximum folds: radial clearance -0.00055 before,
 // +0.00242 after recessing this covered ring; retain the exposed band.
 const g=clothGeometry([[upper,w-.003,.142,0],[upper-height*.30,w*.96,.139,.002],[lower+height*.32,w*.97,.145,.004],[lower,.205*hipRatio,.151,0]],{rows:22,sides:72,folds:0});
 if(height>.15){const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(z>0)p.setZ(i,z-.009*Math.exp(-Math.pow(x/.021,2)-Math.pow((y-(lower+height*.42))/.018,2)));}clothNormals(g,22,72);}
 const m=shell(parent,g,skin);m.name='exposed-midriff';return m;
}
// A continuous fitted trouser yoke follows the hips into the two leg
// meshes. This replaces the old spherical hip/pelvis piece.
export function makeTrouserYoke(parent,material,trim,{width=1,shorts=false}={}){
 const rows=22,sides=72,profile=[[1.745,.192,.141,0],[1.69,.221,.157,.002],[1.60,.239,.156,.004],[1.53,.245,.140,0],[1.47,.238,.121,0]];
 const geometry=clothGeometry(profile,{rows,sides,folds:.0025,hem:0}),p=geometry.attributes.position;
 for(let i=0;i<=rows;i++)for(let j=0;j<=sides;j++){
  const k=i*(sides+1)+j,t=i/rows,a=j/sides*Math.PI*2;
  p.setX(k,p.getX(k)*(1+(width-1)*.36));p.setY(k,p.getY(k)-.054*Math.pow(t,4)*Math.pow(Math.abs(Math.cos(a)),6));
 }
 clothNormals(geometry,rows,sides);geometry.computeBoundingSphere();const yoke=shell(parent,geometry,material);
 edge(parent,trim,geometry,0,sides,.005);
 // Restrained fly seam rather than an imposed round silhouette.
 seam(parent,trim,geometry,0,rows,sides);
 return yoke;
}
// Half-widths at upper chest, chest, waist and hem. Neck and sleeve placement
// use the same shoulder anchor across all cuts.
const topCuts={
 0:{width:[.289,.248,.214,.244],folds:.012,tailored:true},
 1:{width:[.286,.246,.196,.241],folds:.008,tailored:true},
 2:{width:[.276,.238,.213,.214],folds:.014},
 3:{width:[.278,.243,.223,.231],folds:.016},
 4:{width:[.294,.254,.220,.251],folds:.011,tailored:true},
 6:{width:[.293,.258,.238,.222],folds:.021},
 7:{width:[.278,.233,.194,.223],folds:.018},
 8:{width:[.295,.26,.234,.241],folds:.01,tailored:true},
 9:{width:[.276,.235,.196,.224],folds:.018},
};
export function makeTop(parent,mat,trim,{kind=0,fit=0,length=0,waist=1,fold=0,neckline=0}={}){
 const cut=topCuts[kind]??topCuts[3], [shoulder,chest,middle,hem]=cut.width;
 const loose=1+fit*.19, bottomY=Math.min(1.98,1.73-length*.23-(kind===5?.16:0)+(kind===6?.10:0));
 const waistY=Math.max(1.90,bottomY+.035);
 const hemWidth=Math.max(hem*loose,.202*waist),hemDepth=Math.max(.164*loose,.153);
 const profile=[[2.31,.127,.122,0],[2.26,.242,.158,.01],[2.18,shoulder*loose,.182*loose,.016],[2.05,chest*loose,.177*loose,.005],[waistY,middle*loose*waist,.158*loose,.003],[bottomY,hemWidth,hemDepth,0]];
 const neck=[.022,.015,.06,.12,.045,0][neckline]??.025;
 const g=clothGeometry(profile,{folds:cut.folds*(1+.65*fold),neck,phase:kind*.7,hem:cut.tailored?.003:.006});
 const top=shell(parent,g,mat);
 edge(parent,trim,g,0,72,.006);edge(parent,trim,g,30,72,.006);
 seam(parent,trim,g,18,30,72,.0025);seam(parent,trim,g,54,30,72,.0025);
 if(cut.tailored){
   seam(parent,trim,g,0,30,72,.0025);seam(parent,trim,g,36,30,72,.0025);
   const front=(x,y,extra=.012)=>{
     // Read the local front surface from the garment profile, at the actual
     // tailoring point. This makes lapels and pockets follow changes of fit.
     let nearest=profile[0],distance=Infinity;
     for(let i=0;i<=120;i++){const q=section(profile,i/120),d=Math.abs(q[0]-y);if(d<distance){distance=d;nearest=q;}}
     return nearest[3]+nearest[2]*Math.sqrt(Math.max(.08,1-(x/nearest[1])**2))+extra;
   };
   const lapelMat=mat.clone();lapelMat.color.multiplyScalar(.82);lapelMat.roughness=Math.min(1,mat.roughness+.08);lapelMat.side=THREE.DoubleSide;
   const buttonMat=new THREE.MeshPhysicalMaterial({color:'#d4b082',roughness:.42,metalness:.52});
   for(const side of [-1,1]){
     const lapelEnd=Math.max(1.92,bottomY+.024);
     const points=[[side*.145,2.28],[side*.06,2.17],[side*.125,2.14],[side*.06,lapelEnd],[side*.201*loose,2.10],[side*.15,2.17]];
     const shape=new THREE.Shape();points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
     const geo=new THREE.ShapeGeometry(shape),p=geo.attributes.position;
     for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i);p.setZ(i,front(x,y,.021));}
     geo.computeVertexNormals();shell(parent,geo,lapelMat);
     stitch(parent,trim,[...points,points[0]].map(([x,y])=>[x,y,front(x,y,.025)]),.0025);
     const py=Math.max(bottomY+.050,1.84), inner=side*.107*loose, outer=side*.185*loose;
     stitch(parent,trim,[[inner,py,front(inner,py,.012)],[outer,py+.013,front(outer,py+.013,.014)]],.005);
   }
   for(const y of [2.02,1.94,1.86].filter(y=>y>bottomY+.035)){
     const button=shell(parent,new THREE.SphereGeometry(.013,12,8),buttonMat);button.scale.z=.58;button.position.set(.015,y,front(.015,y,.024));
   }
 }
 return top;
}
export function makeSleeve(parent,mat,trim,a,b,{start=.11,end=.085,fit=0,fold=0,phase=0,cuff=false,puff=0}={}){
 const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),delta=B.clone().sub(A),length=delta.length();
 const k=1+fit*.33;
 const p=[[0,start*k,start*k*.92,0],[length*.18,start*k*.99+puff*.7,start*k*.94+puff*.7,0],[length*.54,mix(start,end,.5)*k+puff,mix(start,end,.5)*k*.95+puff*.95,0],[length*.86,end*k*1.08+puff*.5,end*k+puff*.5,0],[length,end*k,end*k*.93,0]];
 const g=clothGeometry(p,{rows:18,sides:40,folds:Math.max(.003,.008+.006*fold),phase});
 const group=new THREE.Group();
 group.position.copy(A);group.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());parent.add(group);
 const m=shell(group,g,mat);seam(group,trim,g,10,18,40);if(cuff)edge(group,trim,g,18,40,.006);return m;
}
// Width/depth after the hip define the A-line, bias-cut, pressed and gathered cuts.
const skirtCuts={
 3:{belowHip:[[.277,.210],[.313,.238],[.352,.268]],pleats:.004,folds:.010,hem:.009},
 4:{belowHip:[[.259,.192],[.271,.199],[.309,.231]],pleats:.002,folds:.008,hem:.007},
 5:{belowHip:[[.295,.222],[.333,.250],[.374,.279]],pleats:.029,folds:.005,hem:.005},
 6:{belowHip:[[.311,.234],[.383,.294],[.448,.343]],pleats:.019,folds:.012,hem:.017},
};
export function makeSkirt(parent,mat,trim,{length=.42,flare=0,fold=0,kind=3}={}){
 const cut=skirtCuts[kind]??skirtCuts[3],spread=1+flare*.38;
 const rows=34,sides=96,waist=1.66;
 const profile=[[waist,.205,.157,0],[waist-length*.13,.238,.182,0],...cut.belowHip.map(([width,depth],i)=>[
  waist-length*[.42,.72,1][i],width*(1+(spread-1)*[.45,.76,1][i]),depth*(1+(spread-1)*[.45,.76,1][i]),0,
 ])];
 const g=clothGeometry(profile,{rows,sides,pleats:cut.pleats*(1+fold*.5),pleatCount:kind===6?12:16,folds:cut.folds*(1+.60*fold),hem:cut.hem,phase:kind*.47});
 const skirt=shell(parent,g,mat);
 // Waistband stays fixed, hem deforms with fabric below it.
 edge(parent,trim,g,0,sides,.007);
 const bandGeometry=clothGeometry([[waist+.015,.208,.160,0],[waist-.031,.217,.166,0]],{rows:4,sides,folds:0});
 shell(parent,bandGeometry,trim);
 // A narrow turned hem follows the final two rings as the skirt drapes.
 // It is a separate surface so it can use the existing trim material without
 // changing the silhouette or the leg-clearance calculation.
 const hemPositions=new Float32Array((sides+1)*2*3),hemIndices=[];
 for(let col=0;col<sides;col++){const a=col,b=col+sides+1;hemIndices.push(a,a+1,b,a+1,b+1,b);}
 const hemGeometry=new THREE.BufferGeometry();
 hemGeometry.setAttribute('position',new THREE.BufferAttribute(hemPositions,3));hemGeometry.setIndex(hemIndices);
 const hemMesh=shell(parent,hemGeometry,trim);hemMesh.name='skirt-hem';
 const base=new Float32Array(g.attributes.position.array),p=g.attributes.position;
 function updateHem(){
  const hp=hemGeometry.attributes.position;
  for(let col=0;col<=sides;col++){
   const last=rows*(sides+1)+col,previous=last-sides-1;
   for(let axis=0;axis<3;axis++){
    const end=p.array[last*3+axis],above=p.array[previous*3+axis];
    hp.array[col*3+axis]=mix(end,above,.55);
    hp.array[((sides+1)+col)*3+axis]=end;
   }
   // Lift the facing slightly above the cloth to avoid depth fighting.
   for(const index of [col,sides+1+col]){
    const x=hp.getX(index),z=hp.getZ(index),radius=Math.hypot(x,z)||1;
    hp.setX(index,x+.0015*x/radius);hp.setZ(index,z+.0015*z/radius);
   }
  }
  hp.needsUpdate=true;hemGeometry.computeVertexNormals();hemGeometry.computeBoundingSphere();
 }
 updateHem();
 const directions=Array.from({length:sides+1},(_,i)=>[Math.sin(i%sides/sides*TAU),Math.cos(i%sides/sides*TAU)]);
 const hips=[{x:-.118,y:1.58,z:0},{x:.118,y:1.58,z:0}];
 function legSection(y,hip,knee,ankle){
   const thigh=!ankle||y>=knee.y;
   const start=thigh?hip:knee,end=thigh?knee:ankle;
   const travel=Math.max(.12,start.y-end.y),t=Math.min(1,Math.max(0,(start.y-y)/travel));
   const side=end.x-start.x,forward=end.z-start.z;
   const radius=thigh?mix(.128,.096,t):mix(.096,.063,t);
   return {x:mix(start.x,end.x,t),z:mix(start.z,end.z,t),side:side/travel,forward:forward/travel,radius};
 }
 function reach(leg,dx,dz){
   const slope=Math.min(1.45,Math.abs(leg.side*dx+leg.forward*dz));
   return leg.x*dx+leg.z*dz+leg.radius*Math.sqrt(1+slope*slope);
 }
 return {mesh:skirt,leftEdgeAt(y){
   const ring=sides+1,end=rows*ring;
   if(y>p.getY(0)||y<p.getY(end))return null;
   let prev=0;
   for(let row=1;row<=rows;row++){
    const at=row*ring;
    if(y>=p.getY(at)){
     const fraction=(p.getY(prev)-y)/(p.getY(prev)-p.getY(at));
     return mix(p.getX(prev+sides*.75),p.getX(at+sides*.75),fraction);
    }
    prev=at;
   }
   return null;
 },update(left,right,leftFoot,rightFoot){
   // Account for the whole tilted leg cross-section at each ring. Testing
   // the front and sides independently leaves the diagonal panels exposed.
   for(let row=1;row<=rows;row++){
    const i=row*(sides+1),y=base[i*3+1];
    const leftLeg=legSection(y,hips[0],left,leftFoot),rightLeg=legSection(y,hips[1],right,rightFoot);
    const release=smooth(Math.min(1,(waist-y)/.13));
    for(let col=0;col<=sides;col++){
     const index=i+col,x=base[index*3],z=base[index*3+2];
     const [dx,dz]=directions[col];
     const clearance=Math.max(reach(leftLeg,dx,dz),reach(rightLeg,dx,dz))+.012;
     const drape=Math.max(0,clearance-x*dx-z*dz)*release;
     p.setXYZ(index,x+dx*drape,base[index*3+1],z+dz*drape);
    }
   }
   p.needsUpdate=true;clothNormals(g,rows,sides);g.computeBoundingSphere();updateHem();
 }};
}

// An open-front coat is one continuous tailored surface: curved collar,
// overlapping panel edges, flared hem and pose-compatible separate sleeves.
// Corsetry is cut as a fitted, curved textile shell with princess seams and a
// sweetheart neckline. It is not a flattened graphic or a primitive cylinder.
export function editorialBodice(parent,material,trim,skin,{fit=0,waist=1,length=0,fold=0,neckline=0}={}){
 const scale=1+fit*.16, bottom=1.69-length*.22;
 const torso=clothGeometry([[2.33,.105,.105,0],[2.28,.21,.13,0],[2.20,.275,.16,.012],[2.10,.229,.159,.010],[2.04,.18,.12,0],[1.92,.145*waist,.11,0],[bottom,.145,.105,0]],{rows:40,sides:96,folds:0});
 shell(parent,torso,skin);
 const profile=[[2.12,.259*scale,.19*scale,.016],[2.05,.253*scale,.188*scale,.007],[1.96,.218*scale,.168*scale,0],[1.85,.192*scale*waist,.154*scale,0],[bottom,.236*scale,.177*scale,.001]];
 const g=clothGeometry(profile,{rows:44,sides:96,folds:.009+Math.max(0,fold)*.008,phase:1.3}),p=g.attributes.position;
 for(let row=0;row<=44;row++)for(let c=0;c<=96;c++){const i=row*97+c,a=c/96*TAU,front=Math.max(0,Math.cos(a)),cup=Math.sin(a*2)**2;const y=p.getY(i)+Math.pow(1-row/44,5)*(neckline===2?.018:neckline===3?-.06*front:front*(.075*cup-.024));p.setY(i,y);}
 clothNormals(g,44,96);shell(parent,g,material);edge(parent,trim,g,0,96,.005);edge(parent,trim,g,44,96,.004);
 for(const c of [0,12,24,48,72,84,96])seam(parent,trim,g,c,44,96);
 const gold=new THREE.MeshPhysicalMaterial({color:'#f9d8a4',roughness:.25,metalness:.7});
 for(let row=6;row<38;row+=6){const a=row*97, b=(row+4)*97;const y=p.getY(a),y2=p.getY(b),z=p.getZ(a)+.009,z2=p.getZ(b)+.009;stitch(parent,gold,[[-.025,y,z],[.025,y2,z2]],.003);stitch(parent,gold,[[.025,y,z],[-.025,y2,z2]],.003);}
 return g;
}
export function editorialCoat(parent,material,trim,{fold=0,fit=0,length=0}={}){
 const rows=48,sides=84,pos=[],uv=[],ix=[];
 const profile=[[2.20,.24,.16,-.015],[2.10,.40,.25,-.015],[1.98,.40,.28,-.025],[1.75,.37,.29,-.025],[1.53,.45,.32,-.025],[1.25,.53,.37,-.020],[.89-length*.19,.59,.39,-.025]];
 for(let r=0;r<=rows;r++){
  const t=r/rows,[y,w,d,z]=section(profile,t);const opening=.76+Math.pow(t,.72)*.16;
  for(let c=0;c<=sides;c++){
   const a=opening+(TAU-2*opening)*c/sides,front=Math.cos(a),side=Math.sin(a);
   const wave=(.012+.007*fold)*Math.sin(a*10+t*13)+.013*Math.sin(a*4-t*10)*Math.sin(Math.PI*t);
   const collar=.04*Math.pow(1-t,4)*Math.sin(c/sides*Math.PI);
   pos.push(side*(w*(1+fit*.13)+wave),y+collar+.016*t*t*Math.sin(a*7),z+front*(d+wave*.6));
   uv.push(c/sides,1-t);
   if(r<rows&&c<sides){const j=r*(sides+1)+c,k=j+sides+1;ix.push(j,j+1,k,j+1,k+1,k);}
  }
 }
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals();
 const m=shell(parent,geo,material);
 for(const col of [0,sides]){const p=geo.attributes.position,points=[];for(let r=0;r<=rows;r++){const i=r*(sides+1)+col;points.push([p.getX(i),p.getY(i),p.getZ(i)]);}stitch(parent,trim,points,.024);}
 return m;
}
// Fine curved fibers grow from vertices of the authored garment surface,
// rather than from separate round masses.
export function coatFuzz(mesh,color,count=18000){
 const p=mesh.geometry.attributes.position,n=mesh.geometry.attributes.normal,seed=mesh.geometry.index.array,mat=new THREE.MeshStandardMaterial({color,roughness:.94});
 const strand=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0,0,0),new THREE.Vector3(.12,.04,.46),new THREE.Vector3(.34,.12,.72)]),3,.052,3,false);
 const f=new THREE.InstancedMesh(strand,mat,count),dummy=new THREE.Object3D(),norm=new THREE.Vector3(),pos=new THREE.Vector3(),A=new THREE.Vector3(),B=new THREE.Vector3(),C=new THREE.Vector3(),up=new THREE.Vector3(0,0,1);
 let state=1713;const rand=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
 for(let i=0;i<count;i++){const j=Math.floor(rand()*(seed.length/3))*3,a=seed[j],b=seed[j+1],c=seed[j+2];let u=rand(),v=rand();if(u+v>1){u=1-u;v=1-v;}const w=1-u-v;
  norm.set(0,0,0).addScaledVector(A.fromBufferAttribute(n,a),w).addScaledVector(B.fromBufferAttribute(n,b),u).addScaledVector(C.fromBufferAttribute(n,c),v).normalize();
  pos.set(0,0,0).addScaledVector(A.fromBufferAttribute(p,a),w).addScaledVector(B.fromBufferAttribute(p,b),u).addScaledVector(C.fromBufferAttribute(p,c),v);
  dummy.position.copy(pos).addScaledVector(norm,.002);dummy.quaternion.setFromUnitVectors(up,norm);dummy.rotateZ(rand()*TAU);const l=.022+rand()*.026;dummy.scale.set(.021,.019,l);dummy.updateMatrix();f.setMatrixAt(i,dummy.matrix);let shade=.91+rand()*.09;f.setColorAt(i,new THREE.Color(shade,shade*.99,shade));
 }
 f.instanceMatrix.needsUpdate=true;f.instanceColor.needsUpdate=true;f.castShadow=false;f.receiveShadow=true;mesh.add(f);
}
