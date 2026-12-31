import * as THREE from 'three';
import {morph,lookColor} from '../public/studio.js';
import donor from './character-data/vroid-hand.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),from=x=>V(...x);
const decode=(s,Type)=>new Type(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
const src=decode(donor.positions,Int16Array),norm=decode(donor.normals,Int16Array),ji=decode(donor.joints,Uint8Array),wi=decode(donor.weights,Uint8Array),indices=decode(donor.index,Uint16Array);
const rest=Array.from({length:donor.count},(_,i)=>V(src[i*3]/60000,src[i*3+1]/60000,src[i*3+2]/60000));
const normals=rest.map((_,i)=>V(norm[i*3]/32767,norm[i*3+1]/32767,norm[i*3+2]/32767).normalize());
const bones=donor.bones.map(from);
const fingers=[{start:1,name:'index'},{start:5,name:'little'},{start:9,name:'middle'},{start:13,name:'ring'},{start:17,name:'thumb'}];
const skinGeo=new THREE.BufferGeometry();
skinGeo.setAttribute('position',new THREE.Float32BufferAttribute(rest.flatMap(p=>p.toArray()),3));skinGeo.setIndex(Array.from(indices));skinGeo.computeVertexNormals();
const rayMesh=new THREE.Mesh(skinGeo,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
const ray=new THREE.Raycaster();
function surfaceAt(q){
 ray.set(q.clone().add(V(0,0,.06)),V(0,0,-1));
 const hits=ray.intersectObject(rayMesh);
 return hits.find(h=>Math.abs(h.point.z-q.z)<.035)?.point??null;
}
const nailAnchors=fingers.map(({start,name})=>{
 const base=bones[start+2],tip=bones[start+3],axis=tip.clone().sub(base).normalize(),len=tip.distanceTo(base);
 const transverse=V(-axis.y,axis.x,0).normalize();
 const center=base.clone().lerp(tip,.48),dist=rest.map((p,i)=>({p,i})).filter(({p,i})=>{
  const u=p.clone().sub(base).dot(axis);return u>len*.26&&u<len*.66&&[...ji.slice(i*4,i*4+4)].some(j=>j===start+2)&&p.distanceTo(center)<.027;
 });
 const radii=dist.map(({p})=>Math.abs(p.clone().sub(center).dot(transverse))).sort((a,b)=>a-b);
 const half=Math.max(.0045,Math.min(.0108,(radii[Math.floor(radii.length*.88)]??.009)*.78));
 return {start,name,base,tip,axis,len,transverse,half};
});
function nailMaterials(look,skin){
 const finish=look.nailFinish??0,style=look.nails??0;
 const color=look.nailColor>0?lookColor('nailColor',look):lookColor('nails',look);
 const natural=style===0&&!look.nailColor, french=style===4;
 const naturalShade=skin.color.clone().lerp(new THREE.Color('#e6adad'),natural?.32:.44);const shade=(french&&!look.nailColor)||natural?naturalShade:color;
 const opts=finish===1?[.23,.04,.92]:finish===2?[.42,.02,.28]:finish===3?[.82,0,.04]:finish===4?[.19,.83,.68]:finish===5?[.30,.25,.67]:style===2?[.17,.79,.62]:natural?[.44,.02,.22]:[.21,.04,.86];
 const material=new THREE.MeshPhysicalMaterial({color:'#ffffff',vertexColors:true,roughness:opts[0],metalness:opts[1],clearcoat:opts[2],clearcoatRoughness:.15,side:THREE.DoubleSide});
 return {material,shade:new THREE.Color(shade),tip:new THREE.Color(french?'#fff5ee':shade)};
}
function nailOutline(t,shape){
 const cuticle=.84*Math.sin(Math.PI*.5*Math.min(1,t/.22))+.16;
 if(t<.22)return cuticle;
 const a=(t-.22)/.78;
 if(shape===1)return Math.max(.08,Math.sin(Math.PI*.5*(1-a))**.44);
 if(shape===2)return a<.90?1:Math.max(.36,1-(a-.90)*5);
 if(shape===3)return Math.max(.04,1-a**1.3);
 if(shape===4)return Math.max(.02,1-a*.99);
 if(shape===5)return 1-a*.33;
 return a<.63?1:Math.max(.08,Math.sqrt(Math.max(0,1-((a-.63)/.37)**2)));
}
function boneTransforms(pose){
 const transforms=[new THREE.Matrix4()];
 for(const {start,name} of fingers){
  const isThumb=name==='thumb';
  const angles=pose==='bag'?(isThumb?[13,25,18]:[26,52,34]):pose==='phone'?(isThumb?[22,31,16]:[12,26,18]):isThumb?[3,5,8]:[5,9,9];
  for(let b=0;b<4;b++){
   const i=start+b,parent=b?transforms[i-1]:transforms[0],pivot=bones[i];
   const dir=bones[Math.min(start+3,i+1)].clone().sub(pivot);
   const axis=dir.cross(V(0,0,-1)).normalize(),r=new THREE.Matrix4();
   if(b<3)r.makeRotationAxis(axis,THREE.MathUtils.degToRad(angles[b]));
   if(isThumb&&b===0)r.premultiply(new THREE.Matrix4().makeRotationZ(THREE.MathUtils.degToRad(pose==='bag'?38:pose==='phone'?30:24)));
   transforms[i]=parent.clone().multiply(new THREE.Matrix4().makeTranslation(...pivot.toArray())).multiply(r).multiply(new THREE.Matrix4().makeTranslation(...pivot.clone().negate().toArray()));
  }
 }
 return transforms;
}
function transformedSkin(pose,side,size){
 const ts=boneTransforms(pose),p=[],n=[],face=Array.from(indices);
 for(let i=0;i<rest.length;i++){
  const v=V(),no=V();let wtotal=0;
  for(let j=0;j<4;j++){
   const weight=wi[i*4+j]/255; if(!weight)continue;
   const t=ts[ji[i*4+j]]??ts[0];v.addScaledVector(rest[i].clone().applyMatrix4(t),weight);no.addScaledVector(normals[i].clone().transformDirection(t),weight);wtotal+=weight;
  }
  if(wtotal>0){v.divideScalar(wtotal);no.normalize();}else{v.copy(rest[i]);no.copy(normals[i]);}
  const blend=THREE.MathUtils.smoothstep(v.y,-.026,.03),fit=1+(1/size-1)*blend;
  v.x*=fit*(1+.12*blend)*side;v.z*=fit*(1+.62*blend);no.x*=side;no.normalize();
  p.push(...v.toArray());n.push(...no.toArray());
 }
 if(side<0)for(let i=0;i<face.length;i+=3)[face[i+1],face[i+2]]=[face[i+2],face[i+1]];
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));geo.setIndex(face);
 return {geo,ts};
}
let nailCacheKey='',nailCache=new Map();
function makeNail(anchor,ts,side,look,materials){
 const {base,axis,len,transverse,half,start,name}=anchor,shape=look.nailShape??0,value=(morph(look,'nailLengthMorph')+1)*.5;
 const extension=.0015+value*value*.022+([0,.003,.004,.008,.014,.010][shape]??0)*value;
 const cut=.15*len,naturalLen=.80*len,plateLength=naturalLen+extension;
 const width=half*(1+morph(look,'nailWidthMorph')*.18),rows=14,cols=8,positions=[],faces=[];
 const tform=ts[start+2],cacheKey=[shape,look.nailLengthMorph??10,look.nailWidthMorph??10].join('/');
 if(cacheKey!==nailCacheKey){nailCacheKey=cacheKey;nailCache=new Map();}
 let points=nailCache.get(name);
 if(!points){points=[];
 for(let r=0;r<=rows;r++){
  const t=r/rows,along=cut+t*plateLength;
  const aw=nailOutline(t,shape),limit=Math.min(along,len*.91);
  for(let c=0;c<=cols;c++){
   const u=c/cols*2-1,center=base.clone().addScaledVector(axis,limit);
   let q=center.clone().addScaledVector(transverse,u*width*aw);
   let p=surfaceAt(q);if(!p){q=center.clone().addScaledVector(transverse,u*width*aw*.70);p=surfaceAt(q);}
   if(!p){p=surfaceAt(center)??center.clone().add(V(0,0,.007));p.addScaledVector(transverse,u*width*aw);}
   p.addScaledVector(axis,Math.max(0,along-limit));
   p.z+=.0019+.0009*(1-u*u)+Math.max(0,along-limit)*.12;
   points.push(p.toArray());
  }
 }nailCache.set(name,points);}
 for(const a of points){const p=from(a).applyMatrix4(tform);p.x*=side;positions.push(...p.toArray());}
 for(let r=0;r<rows;r++){
  for(let c=0;c<cols;c++){
   const a=r*(cols+1)+c,b=a+1,d=a+cols+1,e=d+1;
   faces.push(a,d,b,b,d,e);
  }
 }
 // Add a thin plate edge underneath the outline, rather than a flat painted patch.
 const outer=[...Array.from({length:cols+1},(_,c)=>c),...Array.from({length:rows},(_,r)=>(r+1)*(cols+1)+cols),...Array.from({length:cols},(_,c)=>rows*(cols+1)+cols-1-c),...Array.from({length:rows-1},(_,r)=>(rows-1-r)*(cols+1))];
 const fromEdge=positions.length/3;
 for(const i of outer){const p=from(points[i]).add(V(0,0,-.0017)).applyMatrix4(tform);p.x*=side;positions.push(...p.toArray());}
 for(let i=0;i<outer.length;i++){let j=(i+1)%outer.length;faces.push(outer[i],fromEdge+i,outer[j],outer[j],fromEdge+i,fromEdge+j);}
 if(side<0)for(let i=0;i<faces.length;i+=3)[faces[i+1],faces[i+2]]=[faces[i+2],faces[i+1]];
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(faces);geo.computeVertexNormals();
 const colors=[], tipStart=Math.floor(rows*(naturalLen*.78/plateLength));
 for(let i=0;i<positions.length/3;i++){const row=Math.floor((i<fromEdge?i:outer[i-fromEdge])/(cols+1));colors.push(...(look.nails===4&&row>=tipStart?materials.tip:materials.shade).toArray());}
 geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.clearGroups();
 const mesh=new THREE.Mesh(geo,materials.material);mesh.name='manicure-'+name;mesh.castShadow=true;mesh.receiveShadow=true;return mesh;
}

// Imported connected five-finger skin is deformed once per look. Wrist joints,
// adjustable hand-size and unscaled held props remain separate.
export function makeAnatomicalHand(parent,skin,wrist,elbow,side,look,size,held='none'){
 const pose=held==='bag'?'bag':held==='phone'?'phone':'relaxed';
 const g=new THREE.Group();g.name='anatomical-hand';g.position.set(...wrist);
 const axis=from(wrist).sub(from(elbow)).normalize();
 g.quaternion.setFromUnitVectors(V(0,-1,0),axis);
 if(held==='phone')g.rotateY(Math.PI*.78);
 g.scale.setScalar(size);parent.add(g);
 const {geo,ts}=transformedSkin(pose,side,size);
 const hand=new THREE.Mesh(geo,skin);hand.name='licensed-five-finger-hand';hand.castShadow=true;hand.receiveShadow=true;g.add(hand);
 // Anchor the hand's proximal cuff to the forearm across animated wrist
 // rotations, blending into the actual donor wrist and palm; no toy-ball
 // seam or floating cuff. Only the small proximal band is touched per frame.
 const neutral=geo.attributes.position.array.slice(),neutralNormals=geo.attributes.normal.array.slice();
 const proximal=[];for(let i=0;i<neutral.length;i+=3){const weight=THREE.MathUtils.smoothstep(neutral[i+1],-.035,.019);if(weight>0)proximal.push([i,weight]);}
 const inverseHand=g.quaternion.clone().invert(),identity=new THREE.Quaternion(),temp=new THREE.Quaternion(),rotation=new THREE.Quaternion();
 let last=new THREE.Quaternion(2,0,0,0);
 const updateWrist=q=>{
  if(last.equals(q))return;last.copy(q);
  rotation.copy(inverseHand).multiply(q.clone().invert()).multiply(g.quaternion);
  for(const [i,w] of proximal){temp.copy(identity).slerp(rotation,w);V(neutral[i],neutral[i+1],neutral[i+2]).applyQuaternion(temp).toArray(geo.attributes.position.array,i);V(neutralNormals[i],neutralNormals[i+1],neutralNormals[i+2]).applyQuaternion(temp).toArray(geo.attributes.normal.array,i);}
  geo.attributes.position.needsUpdate=true;geo.attributes.normal.needsUpdate=true;geo.computeBoundingSphere();
 };
 const mats=nailMaterials(look,skin);
 for(const a of nailAnchors)g.add(makeNail(a,ts,side,look,mats));
 const anchor=held==='bag'?V(0,-.115,-.013):held==='phone'?V(0,-.068,-.016):V(0,-.075,0);
 const grip=anchor.multiplyScalar(size).applyQuaternion(g.quaternion).add(from(wrist));
 return {group:g,grip:grip.toArray(),orientation:g.quaternion.clone(),pose,updateWrist};
}
