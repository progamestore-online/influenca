import * as THREE from 'three';
import {morph,lookColor} from '../public/studio.js';
import {fittedEyeAnchor,sweepHair} from './editorial-lashes.js';
import roots from './character-data/brow-roots.js';
/** Sample the actual sculpted face triangles, not approximate floating tubes. */
export function faceSurface(p,indices){
 const cells=new Map(),cell=.045,key=(x,y)=>Math.floor(x/cell)+':'+Math.floor(y/cell);
 for(let i=0;i<indices.length;i+=3){const ids=[indices[i]*3,indices[i+1]*3,indices[i+2]*3],v=ids.map(j=>[p[j],p[j+1],p[j+2]]);if(Math.max(...v.map(q=>q[1]))<-.35||Math.max(...v.map(q=>q[2]))<-.18)continue;const minX=Math.floor(Math.min(...v.map(q=>q[0]))/cell),maxX=Math.floor(Math.max(...v.map(q=>q[0]))/cell),minY=Math.floor(Math.min(...v.map(q=>q[1]))/cell),maxY=Math.floor(Math.max(...v.map(q=>q[1]))/cell);for(let x=minX;x<=maxX;x++)for(let y=minY;y<=maxY;y++){const k=x+':'+y,a=cells.get(k)??[];a.push(v);cells.set(k,a);}}
 return (x,y,fallback)=>{let best=-Infinity;for(const [a,b,c] of cells.get(key(x,y))??[]){const den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(den)<1e-9)continue;const u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/den,w=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/den,v=1-u-w;if(u>=-.006&&w>=-.006&&v>=-.006)best=Math.max(best,u*a[2]+w*b[2]+v*c[2]);}return Number.isFinite(best)?best:fallback;};
}
export function browMeshes(parent,base,points,indices,look,fittedRoots=roots){
 if(look.browShape===7)return [];
 const skin=faceSurface(points,indices),shape=look.browShape??0,length=1+morph(look,'browLengthMorph')*.32,thick=.015*(1+morph(look,'browThicknessMorph')*.75)*([1,.90,.9,.83,1.45,1.18,.50][shape]??1),arch=([.016,-.008,.025,.004,.014,.011,.012][shape]??.009)+morph(look,'browArchMorph')*.028,tail=morph(look,'browTailMorph')*.027,spacing=morph(look,'browSpacingMorph')*.028,density=.5+.5*(1+morph(look,'browDensityMorph'))*.72;
 const color=new THREE.Color(lookColor('browColor',look)??'#312326'),hairMat=new THREE.MeshStandardMaterial({color,roughness:.74,side:THREE.DoubleSide}),skinMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86,side:THREE.DoubleSide});const patchPos=[],patchCol=[],patchIdx=[],hairPos=[],hairIdx=[];
 for(let side=0;side<2;side++){
  const sign=side===0?-1:1,a=fittedRoots[side].map(r=>fittedEyeAnchor(r,base,points)),curve=new THREE.CatmullRomCurve3(a),center=curve.getPoint(.5);
  const centerAt=t=>{const q=curve.getPoint(t);q.x=center.x+(q.x-center.x)*length+sign*spacing;q.y+=.022+arch*Math.sin(Math.PI*t)+tail*t*t; q.z=skin(q.x,q.y-2.8,q.z-.325)+.325+.0018;return q;};
  const half=t=>thick*(.34+.66*Math.sin(Math.PI*Math.min(1,t+.20)))*Math.pow(Math.max(.015,1-t),.46);
  const sample=(t,offset,forward=0)=>{const q=centerAt(Math.max(0,Math.min(1,t)));q.y+=offset;q.z=skin(q.x,q.y-2.8,q.z-.325)+.325+.0025+forward;return q;};
  const start=patchPos.length/3,n=48;
  for(let j=0;j<=n;j++){const t=j/n,w=half(t);for(const u of [-1,0,1]){const q=sample(t,w*u);patchPos.push(...q.toArray());const shade=(.82+.16*density)*(.76+.24*Math.sin(Math.PI*Math.max(.12,t))) * (u===0?.90:1.17);const c=color.clone().multiplyScalar(shade).lerp(new THREE.Color(lookColor('skin',look)),(.1+Math.max(0,1-density)*.28)*(u===0?.6:1));patchCol.push(c.r,c.g,c.b);}if(j<n){const x=start+j*3;patchIdx.push(x,x+3,x+1,x+1,x+3,x+4,x+1,x+4,x+2,x+2,x+4,x+5);}}
  const count=Math.round(32+density*38);
  for(let j=0;j<count;j++){const t=.025+.95*j/count,w=half(t),spread=.7+.3*Math.sin(j*2.2),root=sample(t,-w*spread,.001),dt=.016+.018*t,tip=sample(t+dt,w*(.45+.48*Math.sin(j*1.7)),.0018),p1=root.clone().lerp(tip,.32).add(new THREE.Vector3(-sign*.002,.001,.001)),p2=root.clone().lerp(tip,.72).add(new THREE.Vector3(sign*.002,.001,.001));sweepHair(hairPos,hairIdx,new THREE.CubicBezierCurve3(root,p1,p2,tip),.0011*(shape===4?1.25:1),5);}
 }
 const mesh=(pos,index,material,colors,name)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));if(colors)g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(index);g.computeVertexNormals();const m=new THREE.Mesh(g,material);m.name=name;parent.add(m);return m;};
 return [mesh(patchPos,patchIdx,skinMat,patchCol,'eyebrow-shape'),mesh(hairPos,hairIdx,hairMat,null,'eyebrow-hairs')];
}
