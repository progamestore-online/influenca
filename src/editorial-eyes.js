import * as THREE from 'three';
import {fittedEyeAnchor} from './editorial-lashes.js';
import {faceSurface} from './editorial-brows.js';
import roots from './character-data/lash-roots.js';
import {lookColor,morph} from '../public/studio.js';
import {renderFittedLiner} from './editorial-liner.js';
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t);};
const curveFor=(side,part,base,p)=>new THREE.CatmullRomCurve3(roots[side][part].map(a=>fittedEyeAnchor(a,base,p)));
const build=(pos,idx,col,mat,name,parent)=>{
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));if(col)g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
 const mesh=new THREE.Mesh(g,mat);mesh.name=name;parent.add(mesh);return mesh;
};
// Genuine curved eyes fitted to the same sculpted eyelid anchors as the lashes.
// The almond-shaped lid is the silhouette, rather than a loose round eyeball
// protruding from the face; the iris is coloured onto the visible curved mesh.
export function renderDollEyes(parent,base,p,indices,look){
 const surfaces=[],skin=faceSurface(p,indices),iris=new THREE.Color(lookColor('eyeColor',look)??'#96634a'),white=new THREE.Color('#fff4f1'),dark=new THREE.Color('#251b21'),rim=iris.clone().multiplyScalar(.38);
 for(let side=0;side<2;side++){
  const sign=side===0?-1:1,up=curveFor(side,'upper',base,p),down=curveFor(side,'lower',base,p);
  const start=up.getPoint(0),end=up.getPoint(1),top=up.getPoint(.5),bottom=down.getPoint(.5),center=top.clone().lerp(bottom,.55);
  const width=Math.abs(end.x-start.x),height=Math.max(.012,top.y-bottom.y),radius=Math.max(.012,Math.min(width*.385,height*1.13)),cx=(start.x+end.x)*.5-sign*width*.025,cy=center.y+.003;
  const pos=[],col=[],idx=[],cols=58,rows=24;
  for(let i=0;i<=cols;i++){
   const u=i/cols,a=down.getPoint(u),b=up.getPoint(u);
   for(let j=0;j<=rows;j++){
    const v=j/rows,q=a.clone().lerp(b,v),bulge=Math.sin(Math.PI*u)*Math.sin(Math.PI*v);
    q.z+=.0015+.022*bulge;
    const x=(q.x-cx)/radius,y=(q.y-cy)/radius,r=Math.hypot(x,y),angle=Math.atan2(y,x);
    const shadow=.86+.14*Math.sin(Math.PI*v),c=white.clone().multiplyScalar(shadow);
    if(r<1.035){
     const radial=.61+.095*Math.sin(angle*37+r*12)+.07*Math.sin(angle*59-r*8),colored=iris.clone().multiplyScalar(radial*(1.04-.16*r));
     colored.lerp(rim,smooth(.75,1.02,r)*.85);
     colored.lerp(dark,1-smooth(.47,.57,r));
     c.lerp(colored,1-smooth(.95,1.035,r));
     const glint=Math.exp(-((x+.32)**2+(y-.34)**2)/.014),small=Math.exp(-((x-.28)**2+(y+.27)**2)/.006);c.lerp(white,Math.min(.92,glint*.85+small*.75));
    }
    pos.push(...q.toArray());col.push(c.r,c.g,c.b);
    if(i<cols&&j<rows){const k=i*(rows+1)+j,n=k+rows+1;if(sign>0)idx.push(k,n,k+1,k+1,n,n+1);else idx.push(k,k+1,n,k+1,n+1,n);}
   }
  }
  surfaces.push(build(pos,idx,col,new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.43,clearcoat:.14,clearcoatRoughness:.22,specularIntensity:.14,side:THREE.DoubleSide}),'fashion-eye-'+side,parent));

 }
 renderFittedLiner(parent,base,p,roots,skin,look);
 return surfaces;
}
