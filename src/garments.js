import * as THREE from 'three';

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
export function makeTop(parent,mat,trim,{kind=0,fit=0,length=0,waist=1,fold=0,neckline=0}={}){
 const loose=1+fit*.19, bottomY=1.73-length*.23-(kind===5?.16:0)+(kind===6?.10:0);
 const profile=[[2.31,.127,.122,0],[2.26,.242,.158,.01],[2.18,.28*loose,.182*loose,.016],[2.05,.24*loose,.177*loose,.005],[1.90,.215*loose*waist,.158*loose,.003],[bottomY,.24*loose,.164*loose,0]];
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
export function makeSleeve(parent,mat,trim,a,b,{start=.11,end=.085,fit=0,fold=0,phase=0,cuff=false}={}){
 const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),delta=B.clone().sub(A),length=delta.length();
 const k=1+fit*.33;
 const p=[[0,start*k,start*k*.92,0],[length*.18,start*k*.99,start*k*.94,0],[length*.54,mix(start,end,.5)*k,mix(start,end,.5)*k*.95,0],[length*.86,end*k*1.08,end*k,0],[length,end*k,end*k*.93,0]];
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
