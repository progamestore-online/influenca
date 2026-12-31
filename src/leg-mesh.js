import * as THREE from 'three';
// One continuous skinned surface through the knee instead of three colliding
// cylinders/spheres. The existing thigh and knee transform are the bones.
export function legSurface(start,knee,end,thighRadius,calfRadius){
 const A=new THREE.Vector3(...start),B=new THREE.Vector3(...knee),C=new THREE.Vector3(...end);
 const L=A.distanceTo(B),R=B.distanceTo(C),total=L+R,rows=54,sides=32,pos=[],ix=[],bones=[],weights=[];
 const center=d=>d<=L?A.clone().lerp(B,L?d/L:1):B.clone().lerp(C,R?(d-L)/R:1);
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 for(let j=0;j<=rows;j++){
  const d=total*j/rows,centerAt=center(d),tangent=center(Math.min(total,d+.026)).sub(center(Math.max(0,d-.026))).normalize(),u=new THREE.Vector3(1,0,0).projectOnPlane(tangent).normalize(),v=tangent.clone().cross(u).normalize(),t=d<=L?d/Math.max(.00001,L):(d-L)/Math.max(.00001,R);
  const thigh=Math.max(.04,THREE.MathUtils.lerp(thighRadius,.084,t)*(1+.07*Math.sin(Math.PI*t))),calf=Math.max(.035,THREE.MathUtils.lerp(.084,calfRadius,t)*(1+.15*Math.sin(Math.PI*t)));
  const radius=d<=L?thigh:calf,w=smooth((d-L+.11)/.22);
  for(let k=0;k<sides;k++){const theta=k/sides*Math.PI*2,p=centerAt.clone().addScaledVector(u,Math.cos(theta)*radius).addScaledVector(v,Math.sin(theta)*radius*.92);pos.push(...p.toArray());bones.push(0,1,0,0);weights.push(1-w,w,0,0);if(j<rows){const a=j*sides+k,b=j*sides+(k+1)%sides;ix.push(a,b,a+sides,b,b+sides,a+sides);}}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(bones,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere();return g;
}
export function fittedSkinLeg(parent,material,root,thighPivot,kneePivot,start,knee,end,thighRadius,calfRadius){
 const mesh=new THREE.SkinnedMesh(legSurface(start,knee,end,thighRadius,calfRadius),material);
 mesh.name='continuous-skin-leg';mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;parent.add(mesh);
 root.updateMatrixWorld(true);mesh.bind(new THREE.Skeleton([thighPivot,kneePivot]));mesh.normalizeSkinWeights();return mesh;
}
