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
function clothGeometry(profile,{rows=30,sides=72,pleats=0,folds=.012,hem=.0,phase=0,neck=0}={}){
 const positions=[],uv=[],indices=[];
 for(let i=0;i<=rows;i++){
  const t=i/rows,[y,a,b,z]=section(profile,t);
  for(let j=0;j<=sides;j++){
   const theta=j/sides*TAU,c=Math.cos(theta),s=Math.sin(theta);
   // Gentle fabric tension folds plus optional pressed longitudinal pleats.
   const wave=Math.sin(theta*7+t*8+phase)*.47+Math.sin(theta*11-t*13+phase)*.29+Math.sin(theta*3+t*17)*.24;
   const pleat=pleats*(.14+.86*t)*(.63*Math.sin(theta*18)+.25*Math.sin(theta*36));
   const ridge=folds*(.35+.65*Math.sin(Math.PI*t))*wave+pleat;
   const front=Math.max(0,c);
   const neckDrop=neck*Math.pow(front,5)*Math.pow(1-t,5);
   positions.push(s*(a+ridge),y-neckDrop+hem*Math.pow(t,8)*Math.sin(theta*8+phase),z+c*(b+ridge*.72));
   uv.push(j/sides,1-t);
   if(i<rows&&j<sides){const n=i*(sides+1)+j,next=n+sides+1;indices.push(n,n+1,next,n+1,next+1,next);}
  }
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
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
function seam(parent,material,geometry,column,rows=30,sides=72){
 const p=geometry.attributes.position,points=[];
 for(let i=0;i<=rows;i++){const j=i*(sides+1)+column;points.push([p.getX(j),p.getY(j),p.getZ(j)]);}
 return stitch(parent,material,points,.003);
}
// Only the uncovered belly band is built; covered torso regions never poke
// through cropped/long tops or the waistband. A small navel indentation is
// part of the smooth body surface, not an extra object.
export function makeMidriff(parent,skin,look,{waist=1,hipRatio=1}={}){
 const span=exposedMidriff(look);if(!span)return null;const {lower,upper}=span,height=upper-lower,w=.195*waist;
 const g=clothGeometry([[upper,w,.145,0],[upper-height*.30,w*.96,.139,.002],[lower+height*.32,w*.97,.145,.004],[lower,.205*hipRatio,.151,0]],{rows:22,sides:72,folds:0});
 if(height>.15){const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(z>0)p.setZ(i,z-.009*Math.exp(-Math.pow(x/.021,2)-Math.pow((y-(lower+height*.42))/.018,2)));}g.computeVertexNormals();}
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
 geometry.computeVertexNormals();geometry.computeBoundingSphere();const yoke=shell(parent,geometry,material);
 edge(parent,trim,geometry,0,sides,.005);
 // Restrained fly seam rather than an imposed round silhouette.
 seam(parent,trim,geometry,0,rows,sides);
 return yoke;
}
export function makeTop(parent,mat,trim,{kind=0,fit=0,length=0,waist=1,fold=0,neckline=0}={}){
 const loose=1+fit*.19, bottomY=Math.min(1.98,1.73-length*.23-(kind===5?.16:0)+(kind===6?.10:0));
 const profile=[[2.31,.127,.122,0],[2.26,.242,.158,.01],[2.18,.28*loose,.182*loose,.016],[2.05,.24*loose,.177*loose,.005],[Math.max(1.90,bottomY+.035),.215*loose*waist,.158*loose,.003],[bottomY,.24*loose,.164*loose,0]];
 const neck=[.022,.015,.06,.12,.045,0][neckline]??.025;
 const g=clothGeometry(profile,{folds:Math.max(.006,.016+.012*fold),neck,phase:kind*.7,hem:.006});
 const top=shell(parent,g,mat);
 edge(parent,trim,g,0,72,.008);edge(parent,trim,g,30,72,.007);
 seam(parent,trim,g,18);seam(parent,trim,g,54);
 if([0,1,4,5,8].includes(kind)){
   seam(parent,trim,g,0);seam(parent,trim,g,36);
   const front=(x,y,extra=.012)=>{
     // Read the local front surface from the garment profile, at the actual
     // tailoring point. This makes lapels and pockets follow changes of fit.
     let nearest=profile[0],distance=Infinity;
     for(let i=0;i<=120;i++){const q=section(profile,i/120),d=Math.abs(q[0]-y);if(d<distance){distance=d;nearest=q;}}
     return nearest[3]+nearest[2]*Math.sqrt(Math.max(.08,1-(x/nearest[1])**2))+extra;
   };
   const lapelMat=mat.clone();lapelMat.color.multiplyScalar(.82);lapelMat.roughness=.63;lapelMat.side=THREE.DoubleSide;
   const buttonMat=new THREE.MeshPhysicalMaterial({color:'#d4b082',roughness:.42,metalness:.52});
   for(const side of [-1,1]){
     const points=[[side*.145,2.28],[side*.06,2.17],[side*.125,2.14],[side*.06,1.92],[side*.201,2.10],[side*.15,2.17]];
     const shape=new THREE.Shape();points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
     const geo=new THREE.ShapeGeometry(shape),p=geo.attributes.position;
     for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i);p.setZ(i,front(x,y,.021));}
     geo.computeVertexNormals();shell(parent,geo,lapelMat);
     stitch(parent,trim,[...points,points[0]].map(([x,y])=>[x,y,front(x,y,.025)]),.003);
     const py=Math.max(bottomY+.065,1.84);
     stitch(parent,trim,[[side*.112,py,front(side*.112,py,.012)],[side*.20,py+.015,front(side*.20,py+.015,.014)]],.009);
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
export function makeSkirt(parent,mat,trim,{length=.42,flare=0,fold=0,kind=3}={}){
 const spread=1+flare*.40,pleats=kind===5?.027:kind===6?.017:.009;
 const waist=1.66,hem=waist-length;
 const profile=[[waist,.205,.157,0],[waist-length*.13,.238,.182,0],[waist-length*.42,.289*spread,.222*spread,0],[waist-length*.72,.33*spread,.256*spread,0],[hem,.36*spread,.279*spread,0]];
 const g=clothGeometry(profile,{rows:34,sides:96,pleats:pleats*(1+fold*.6),folds:.01+.006*fold,hem:.013,phase:kind*.47});
 const skirt=shell(parent,g,mat);
 // Waistband stays fixed, hem deforms with fabric below it.
 edge(parent,trim,g,0,96,.011);
 const bandGeometry=clothGeometry([[waist+.015,.207,.159,0],[waist-.045,.218,.167,0]],{rows:4,sides:96,folds:0});
 shell(parent,bandGeometry,trim);
 const base=new Float32Array(g.attributes.position.array),p=g.attributes.position;
 return {mesh:skirt,update(left,right){
   // Follow lateral leg separation and knee-forward motion without reconstructing
   // the mesh. Keep the waist pinned; the hem stretches/drapes around the pose.
   const spreadX=Math.min(.40,Math.max(0,(Math.abs(left.x-right.x)-.28)*.55));
   const front=Math.min(.48,Math.max(0,Math.max(left.z,right.z)-.025)*.64);
   const centerX=Math.max(-.20,Math.min(.20,(left.x+right.x)*.36));
   for(let i=0;i<p.count;i++){
    const x=base[i*3],y=base[i*3+1],z=base[i*3+2],t=Math.floor(i/97)/34,w=t*t;
    p.setXYZ(i,x*(1+spreadX*w/.32)+centerX*w,y+front*w*.28,z+front*w*(.40+.6*Math.max(0,z/.28)));
   }
   p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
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
 g.computeVertexNormals();shell(parent,g,material);edge(parent,trim,g,0,96,.005);edge(parent,trim,g,44,96,.004);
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
