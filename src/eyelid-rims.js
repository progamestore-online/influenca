import {faceSurface} from './editorial-brows.js';
// Trace the actual projected opening in the deformed authored mesh. In an
// eye hole the skin depth is absent; around it skin occludes the eye surface.
// Use the skin just OUTSIDE the opening to seat the roots on the eyelid (not
// the potentially recessed sclera). This also follows authored blink targets.
export function traceVisibleRims(points,skinIndices,eyeIndices){
 const skin=faceSurface(points,skinIndices),eye=faceSurface(points,eyeIndices);
 const ids=[...new Set(eyeIndices)],sides=[];
 for(const sign of [-1,1]){
  const selected=ids.filter(i=>sign*points[i*3]>0),xv=selected.map(i=>sign*points[i*3]),yv=selected.map(i=>points[i*3+1]);
  const xmin=Math.min(...xv),xmax=Math.max(...xv),ymin=Math.min(...yv)-.012,ymax=Math.max(...yv)+.012;
  const visible=(x,y)=>{const z=eye(x,y,-Infinity);return Number.isFinite(z)&&z>skin(x,y,-Infinity)+.00015;};
  const upper=[],lower=[];
  for(let k=0;k<=64;k++){
   const x=sign*(xmin+(xmax-xmin)*k/64);let bottom,top;
   for(let y=ymin;y<=ymax;y+=.0014)if(visible(x,y)){if(bottom===undefined)bottom=y;top=y;}
   if(bottom===undefined||top-bottom<.001)continue;
   const edge=(y,dir)=>{let inside=y,outside=y+dir*.0014;for(let j=0;j<8;j++){const m=(inside+outside)/2;if(visible(x,m))inside=m;else outside=m;}
    // Root is just on the skin side of the lid. Some outer corners require
    // a small outward search because the eyeball is recessed behind the lid.
    let vy=outside,z=skin(x,vy,-Infinity);
    for(let n=1;n<=6&&!Number.isFinite(z);n++){vy=outside+dir*n*.00045;z=skin(x,vy,-Infinity);}
    if(!Number.isFinite(z)){vy=inside;z=eye(x,inside,-.1);}
    return {p:[x,vy,z+.0002],fitted:true};
   };
   upper.push(edge(top,1));lower.push(edge(bottom,-1));
  }
  sides.push(upper.length>=4?{upper,lower}:null);
 }
 return sides;
}
