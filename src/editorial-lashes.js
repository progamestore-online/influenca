import * as THREE from 'three';
import {morph,lookColor} from '../public/studio.js';
import roots from './character-data/lash-roots.js';

/** Fit the licensed eyelid rim anchors with the same edited face vertex deltas. */
export function fittedEyeAnchor(anchor,base,points){const p=new THREE.Vector3(...anchor.p);if(!anchor.fitted)for(let j=0;j<3;j++){const i=anchor.refs[j]*3,w=anchor.weights[j];p.x+=(points[i]-base[i])*w;p.y+=(points[i+1]-base[i+1])*w;p.z+=(points[i+2]-base[i+2])*w;}p.y+=2.8;p.z+=.325;return p;}
function strand(positions,indices,p0,p1,p2,p3,radius){sweepHair(positions,indices,new THREE.CubicBezierCurve3(p0,p1,p2,p3),radius);}
export function sweepHair(positions,indices,path,radius,n=9,taper=t=>.025+.975*Math.pow(1-t,1.35)){
 const sides=5,offset=positions.length/3;
 for(let r=0;r<=n;r++){const t=r/n,center=path.getPoint(t),axis=path.getTangent(t).normalize(),u=new THREE.Vector3(0,0,1).cross(axis).normalize();if(u.lengthSq()<.01)u.set(1,0,0);const v=axis.clone().cross(u).normalize(),rad=radius*taper(t);for(let j=0;j<sides;j++){const a=j/sides*Math.PI*2,q=center.clone().addScaledVector(u,Math.cos(a)*rad).addScaledVector(v,Math.sin(a)*rad);positions.push(q.x,q.y,q.z);if(r<n){const a=offset+r*sides+j,b=offset+r*sides+(j+1)%sides,c=a+sides,d=b+sides;indices.push(a,b,c,b,d,c);}}}
}
/** Upper and lower lash sections share the fitted lid rim, but each has
 * independent style, strand geometry and material. Existing slider IDs remain. */
export function lashGeometry(base,points,look,section='all',fittedRoots=roots){
 const pos=[],ix=[];
 for(const upper of [true,false]){
  if(section==='upper'&&!upper||section==='lower'&&upper)continue;
  const style=upper?(look.lashStyle??0):(look.lowerLashStyle??0);
  // Legacy "No lashes" also hides lower lashes until an explicit independent
  // style is chosen. The user can then wear only the lower lash set.
  if(upper?style===6:style===5||(style===0&&look.lashStyle===6))continue;
  const prefix=upper?'lash':'lowerLash';
  const length=upper?( .062+morph(look,'lashLengthMorph')*.035)*([1,.72,1.32,1.13,1.08,1.25][style]??1):
    .048*((look.lowerLashMorph??10)/20)*([1,.70,1.13,1.40,1.10][style]??1);
  const density=upper?Math.max(5,(22+morph(look,'lashDensityMorph')*11)*([1,.72,1.10,1,.86,1.15][style]??1)):
    Math.max(3,(12+morph(look,'lowerLashDensityMorph')*8)*([1,.7,1.15,1.04,.85][style]??1));
  const count=Math.round(density),thickness=(upper?.0041:.0025)*(1+morph(look,prefix+'ThicknessMorph')*.65),
  curl=.5+morph(look,prefix+'CurlMorph')*.40,fan=(.37+morph(look,prefix+'FanMorph')*.30)*(upper&&style===3?1.5:1),
  line=upper?.0012+Math.max(0,morph(look,'lashLineMorph')+1)*.0010:.0032*((look.lowerLashLineMorph??10)/20);
  for(let side=0;side<2;side++){
   const sign=side===0?-1:1,curve=new THREE.CatmullRomCurve3(fittedRoots[side][upper?'upper':'lower'].map(r=>fittedEyeAnchor(r,base,points)));
   if(line>.00005){const rim=curve.getPoints(40).map(v=>v.add(new THREE.Vector3(0,0,.00065)));sweepHair(pos,ix,new THREE.CatmullRomCurve3(rim),line*(upper&&style===3?1.35:1),42,t=>.2+.8*Math.pow(Math.sin(Math.PI*t),.35));}
   if(length<.001)continue;
   for(let i=0;i<count;i++){
    const t=.03+.94*i/Math.max(1,count-1),origin=curve.getPoint(t);origin.z+=.00065;
    const envelope=(upper?.53:.34)+(upper?.47:.66)*Math.sin(Math.PI*t),winged=upper?(style===3?.68+.65*t:style===0?.73+.52*t:1):.62+.54*t,
    doll=upper?(style===5?.72+.36*Math.sin(Math.PI*t):1):(style===3?(i%3===1?1.30:.81):1),
    wispy=(upper?style===4:style===4)?(i%3===0?1.25:.66):.93+.11*Math.sin(i*2.4);
    const len=length*envelope*winged*doll*wispy,vertical=upper?1:-1,sweep=sign*(t-.36)*fan*len*2.05;
    const p1=origin.clone().add(new THREE.Vector3(sweep*.12,vertical*len*(.08+.16*curl),len*.29)),
      p2=origin.clone().add(new THREE.Vector3(sweep*.42,vertical*len*(.52+.22*curl),len*(.54-.26*curl))),
      p3=origin.clone().add(new THREE.Vector3(sweep,vertical*len*(.69+.43*curl),len*(.50-.40*curl)));
    strand(pos,ix,origin,p1,p2,p3,thickness*(style===4&&i%3===0?1.16:1));
    if((upper&&style!==1&&(i%3===0||style===2||style===5))||(!upper&&style===2&&i%3===1)){
     const q=origin.clone().add(new THREE.Vector3(sign*.002,0,0));strand(pos,ix,q,q.clone().lerp(p1,.70),q.clone().lerp(p2,.72).add(new THREE.Vector3(sign*.004,0,0)),q.clone().lerp(p3,.78).add(new THREE.Vector3(sign*.006,0,0)),thickness*.67);
    }
   }
  }
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(ix);if(pos.length){g.computeVertexNormals();g.computeBoundingSphere();}return g;
}
export function renderEditorialLashes(parent,base,points,look,fittedRoots=roots){
 const meshes=[];
 for(const section of ['upper','lower']){
  const geometry=lashGeometry(base,points,look,section,fittedRoots);if(!geometry.attributes.position.count){geometry.dispose();continue;}
  const color=section==='lower'&&look.lowerLashColor>0?lookColor('lowerLashColor',look):lookColor('lashColor',look);
  const material=new THREE.MeshStandardMaterial({color:color??'#231822',roughness:.63,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(geometry,material);mesh.name=section==='upper'?'editorial-eyelashes':'editorial-lower-lashes';parent.add(mesh);meshes.push(mesh);
 }
 return meshes;
}
