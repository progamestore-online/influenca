import * as THREE from 'three';
import {smoothSeamNormals} from './mesh-normals.js';

// One conservative Loop subdivision, with spatial topology shared across UV
// seams. Keep UVs independent and do not modify the original authored mesh.
// Hair uses this for still photography only, not interactive preview.
export function smoothPhotoMesh(geometry,maxTriangles=18000){
 const p=geometry.attributes.position,uv=geometry.attributes.uv,ix=geometry.index;
 if(!p||!uv||!ix||ix.count/3>maxTriangles)return null;
 const groups=[],byPosition=new Map(),groupOf=[];
 const edgeKey=(a,b)=>a<b?a+':'+b:b+':'+a;
 for(let i=0;i<p.count;i++){
  const at=new THREE.Vector3().fromBufferAttribute(p,i),key=at.toArray().map(v=>Math.round(v*10000)).join(',');
  let group=byPosition.get(key);if(group===undefined){group=groups.length;byPosition.set(key,group);groups.push({at,neighbors:new Set(),border:new Set()});}groupOf[i]=group;
 }
 const edges=new Map();
 for(let k=0;k<ix.count;k+=3){
  const face=[ix.getX(k),ix.getX(k+1),ix.getX(k+2)].map(i=>groupOf[i]);
  if(new Set(face).size<3)continue;
  for(let j=0;j<3;j++){
   const a=face[j],b=face[(j+1)%3],opp=face[(j+2)%3],key=edgeKey(a,b);
   groups[a].neighbors.add(b);groups[b].neighbors.add(a);
   const e=edges.get(key)??{a,b,opposites:new Set()};e.opposites.add(opp);edges.set(key,e);
  }
 }
 for(const e of edges.values())if(e.opposites.size!==2){groups[e.a].border.add(e.b);groups[e.b].border.add(e.a);}
 const next=groups.map(g=>{
  const n=g.neighbors.size;if(n<3||g.border.size)return g.at.clone(); // preserve hairline, tips and open cards
  const beta=n===3?3/16:3/(8*n),v=g.at.clone().multiplyScalar(1-n*beta);
  for(const id of g.neighbors)v.addScaledVector(groups[id].at,beta);
  return g.at.clone().lerp(v,.76);
 });
 const pos=[],tex=[],idx=[],uvEdges=new Map();
 for(let i=0;i<p.count;i++){pos.push(...next[groupOf[i]].toArray());tex.push(uv.getX(i),uv.getY(i));}
 function midpoint(a,b){
  const key=edgeKey(a,b);if(uvEdges.has(key))return uvEdges.get(key);
  const A=groupOf[a],B=groupOf[b],edge=edges.get(edgeKey(A,B));
  const v=groups[A].at.clone().add(groups[B].at).multiplyScalar(.5);
  if(edge?.opposites.size===2){
   const q=v.clone().multiplyScalar(.75);for(const id of edge.opposites)q.addScaledVector(groups[id].at,.125);v.lerp(q,.76);
  }
  const i=pos.length/3;pos.push(...v.toArray());tex.push((uv.getX(a)+uv.getX(b))*.5,(uv.getY(a)+uv.getY(b))*.5);uvEdges.set(key,i);return i;
 }
 for(let k=0;k<ix.count;k+=3){const a=ix.getX(k),b=ix.getX(k+1),c=ix.getX(k+2),ab=midpoint(a,b),bc=midpoint(b,c),ca=midpoint(c,a);idx.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca);}
 const out=new THREE.BufferGeometry();out.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));out.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));out.setIndex(idx);smoothSeamNormals(out);out.computeBoundingSphere();return out;
}
