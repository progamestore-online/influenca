import * as THREE from 'three';
import {lookColor,morph} from '../public/studio.js';
import {fittedEyeAnchor} from './editorial-lashes.js';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
// Shared liner construction: both faces use the same controllable mesh
// following their actual fitted eyelid anchors. The contour is never a
// detached, pre-painted image on one face model.
export function renderFittedLiner(parent,base,p,roots,skin,look){
 const meshes=[],style=look.eyeLiner??0,strength=clamp((look.linerStrengthMorph??10)/20*1.6),lowerStyle=look.lowerLiner??0,lowerStrength=clamp((look.lowerLinerStrengthMorph??10)/20*1.6);
 const v=k=>morph(look,k),offset=.325,oy=2.8;
 const project=(q,baseZ,forward=.003)=>{const z=skin(q.x,q.y-oy,baseZ-offset);q.z=Math.max(baseZ-.003,z+offset)+forward;return q;};
 for(let side=0;side<2;side++){
  const sign=side===0?-1:1,up=new THREE.CatmullRomCurve3(roots[side].upper.map(a=>fittedEyeAnchor(a,base,p))),dn=new THREE.CatmullRomCurve3(roots[side].lower.map(a=>fittedEyeAnchor(a,base,p)));
  const create=(pos,idx,key,color,opacity)=>{if(!pos.length)return;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color,roughness:.69,transparent:opacity<.98,opacity,side:THREE.DoubleSide,depthWrite:opacity>.97,polygonOffset:true,polygonOffsetFactor:-1}));m.name=key+'-'+side;parent.add(m);meshes.push(m);};
  const strip=(pos,idx,curve,from,to,width,dir,inside=0,lift=0)=>{const N=48,start=pos.length/3;for(let i=0;i<=N;i++){const t=from+(to-from)*i/N,q=curve.getPoint(t),w=width(t);const a=q.clone(),b=q.clone();a.y-=dir*inside*w;a.y+=dir*lift;b.y+=dir*(w+lift);project(a,q.z,.002);project(b,q.z,.0025);pos.push(...a.toArray(),...b.toArray());if(i<N){let n=start+2*i;idx.push(n,n+1,n+2,n+1,n+3,n+2);}}};
  if(style!==3&&strength>.02){const pos=[],ix=[],baseW=([.020,.008,.032,0,.005,.010,.018,.014,.027][style]??.018)*(1+v('linerThicknessMorph')*.70)*strength,inner=.18+.35*(1+v('linerInnerCornerMorph'))/2;
   const width=t=>baseW*(inner+(1-inner)*Math.pow(Math.sin(Math.PI*clamp(t*.90+.025)),.7))*(style===7?.55+.65*t:1);
   strip(pos,ix,up,.01,.99,width,1,.18);
   if([0,2,5,6,7,8].includes(style)){
    const outer=up.getPoint(.985),innerP=up.getPoint(.74),wing=(style===2?.073:style===7?.075:.053)*(1+v('linerWingLengthMorph')*.90)*strength,rise=(style===7?.012:.03)+v('linerWingAngleMorph')*.034;
    const tip=outer.clone().add(new THREE.Vector3(sign*wing,rise*strength,0)),back=innerP.clone().add(new THREE.Vector3(0,width(.74),0));project(tip,outer.z,.003);project(back,innerP.z,.003);const end=outer.clone();project(end,outer.z,.003);const k=pos.length/3;pos.push(...innerP.clone().add(new THREE.Vector3(0,0,.003)).toArray(),...back.toArray(),...tip.toArray(),...end.toArray());ix.push(k,k+1,k+2,k,k+2,k+3);
   }
   if(style===5||style===6)strip(pos,ix,up,style===5?.08:.40,.95,t=>.0045*strength*(.35+.65*Math.sin(Math.PI*t)),1,0,baseW+.014);
   if(style===8)strip(pos,ix,up,.20,.97,t=>.005*strength,1,0,baseW+.002);
   create(pos,ix,'editorial-eyeliner',lookColor('eyeLinerColor',look)??'#211925',style===8?strength*.80:Math.min(1,strength+.18));
  }
  if(lowerStyle>0&&lowerStrength>.02){const pos=[],ix=[],extent=clamp(.55+v('lowerLinerLengthMorph')*.4,.10,1),from=lowerStyle===1?1-extent*.50:Math.max(0,1-extent*1.65),w=([0,.009,.012,.004,.018][lowerStyle]??.012)*(1+v('lowerLinerThicknessMorph')*.8)*lowerStrength;strip(pos,ix,dn,from,.985,t=>w*(.28+.72*Math.sin(Math.PI*t*.86)),-1,lowerStyle===3?1.4:.08);create(pos,ix,'editorial-lower-liner',lookColor('lowerLinerColor',look)??'#211925',lowerStyle===4?lowerStrength*.72:Math.min(1,lowerStrength+.22));}
 }
 return meshes;
}
