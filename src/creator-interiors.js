import * as THREE from 'three';
import manifest from '../public/creator-venues.json';
import {validateVenueManifest,VENUE_SCHEMA} from '../public/venue-assets.js';

const TAU=Math.PI*2;
const venueAssets=validateVenueManifest(manifest)?new Map(manifest.assets.map(a=>[a.id+':'+a.revision,a])):new Map();
const cube=new THREE.BoxGeometry(1,1,1);
const ball=new THREE.SphereGeometry(1,24,16);
const cylinder=new THREE.CylinderGeometry(1,1,1,24);
const torus=new THREE.TorusGeometry(1,.05,8,32);
export const interiorSharedGeometries=[cube,ball,cylinder,torus];
function surface(color,finish){
 const f={matte:[.78,0,.03],wood:[.66,0,.09],marble:[.38,.05,.3],metal:[.26,.72,.4],velvet:[.88,0,.02],glass:[.18,.35,.65]}[finish];
 return new THREE.MeshPhysicalMaterial({color,roughness:f[0],metalness:f[1],clearcoat:f[2],clearcoatRoughness:.24, ...(finish==='velvet'?{sheen:1,sheenColor:color,sheenRoughness:.82}:{})});
}
function add(group,geo,mat,at,size,rotation){
 const m=new THREE.Mesh(geo,mat);m.position.set(...at);if(size)m.scale.set(...size);if(rotation)m.rotation.set(...rotation);m.castShadow=true;m.receiveShadow=true;group.add(m);return m;
}
const box=(g,m,p,s)=>add(g,cube,m,p,s);
const ell=(g,m,p,s)=>add(g,ball,m,p,s);
const cyl=(g,m,p,s)=>add(g,cylinder,m,p,s);
function line(g,m,pts,r){
 const c=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p)));return add(g,new THREE.TubeGeometry(c,Math.max(12,pts.length*4),r,8,false),m,[0,0,0]);
}
function primitive(scene,o,mat){
 const g=new THREE.Group();g.position.set(...o.at);g.scale.set(...o.size);g.rotation.set(...(o.rotation??[0,0,0]).map(d=>d*Math.PI/180));scene.add(g);
 const metal=()=>surface('#c8aa77','metal'),ivory=()=>surface('#fff0d9','matte');
 switch(o.shape){
  case 'box':box(g,mat,[0,0,0],[1,1,1]);break;
  case 'sphere':ell(g,mat,[0,0,0],[.5,.5,.5]);break;
  case 'cylinder':cyl(g,mat,[0,0,0],[.5,1,.5]);break;
  case 'torus':add(g,torus,mat,[0,0,0],[.5,.5,.5]);break;
  case 'mesh':{const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(o.vertices,3));geom.setIndex(o.triangles);geom.computeVertexNormals();add(g,geom,mat,[0,0,0]);break;}
  case 'arch':{
    const pts=[[-.42,-.5,0],[-.42,.12,0]];
    for(let i=0;i<=16;i++){const a=Math.PI-i*Math.PI/16;pts.push([.42*Math.cos(a),.12+.38*Math.sin(a),0]);}
    pts.push([.42,-.5,0]);line(g,mat,pts,.043);
    const inner=metal();line(g,inner,pts.map(p=>[p[0]*.94,p[1],.27]),.012);
    break;
  }
  case 'column':{
    cyl(g,mat,[0,-.02,0],[.36,.87,.36]);box(g,mat,[0,-.48,0],[.96,.04,.96]);box(g,mat,[0,.47,0],[.98,.065,.98]);
    for(const y of [-.43,.42])cyl(g,mat,[0,y,0],[.48,.045,.48]);
    const trim=metal();for(let i=0;i<12;i++){const a=i*TAU/12;line(g,trim,[[.37*Math.cos(a),-.39,.37*Math.sin(a)],[.37*Math.cos(a),.39,.37*Math.sin(a)]],.008);}break;
  }
  case 'window':{
    const frame=metal();box(g,mat,[0,0,0],[.96,.96,.28]);for(const x of [-.48,0,.48])box(g,frame,[x,0,.33],[.025,1,.05]);for(const y of [-.48,-.12,.29,.48])box(g,frame,[0,y,.33],[1,.018,.05]);break;
  }
  case 'sofa':{
    const trim=metal();box(g,mat,[0,-.16,0],[.90,.22,.80]);ell(g,mat,[0,.01,-.32],[.49,.34,.18]);
    for(const x of [-.37,.37])ell(g,mat,[x,.02,.03],[.14,.25,.43]);
    for(const x of [-.23,.23])ell(g,mat,[x,-.02,.09],[.225,.11,.29]);
    for(const x of [-.37,.37])for(const z of [-.29,.29])cyl(g,trim,[x,-.40,z],[.035,.19,.035]);
    for(let i=0;i<7;i++)ell(g,trim,[(i-3)*.105,.17,-.17],[.013,.020,.018]);
    break;
  }
  case 'table':{
    cyl(g,mat,[0,.42,0],[.48,.09,.48]);cyl(g,mat,[0,-.02,0],[.07,.80,.07]);cyl(g,metal(),[0,-.43,0],[.30,.05,.30]);break;
  }
  case 'lamp':{
    const trim=metal(),light=surface('#ffe4b5','matte');cyl(g,trim,[0,-.06,0],[.055,.74,.055]);cyl(g,trim,[0,-.46,0],[.24,.055,.24]);ell(g,light,[0,.27,0],[.28,.24,.28]);add(g,new THREE.CylinderGeometry(.19,.47,.30,24,1,true),mat,[0,.25,0]);break;
  }
  case 'chandelier':{
    const bulb=surface('#ffe7ba','matte');bulb.emissive.set('#ffd28a');bulb.emissiveIntensity=.45;
    cyl(g,mat,[0,.32,0],[.027,.34,.027]);ell(g,mat,[0,.05,0],[.08,.16,.08]);
    for(let i=0;i<8;i++){const a=i*TAU/8,x=Math.cos(a)*.35,z=Math.sin(a)*.35;
      line(g,mat,[[0,.03,0],[x*.60,-.12,z*.60],[x,-.02,z],[x,.14,z]],.018);
      ell(g,bulb,[x,.17,z],[.035,.075,.035]);cyl(g,mat,[x,.095,z],[.047,.035,.047]);
      ell(g,bulb,[x*.66,-.29,z*.66],[.025,.067,.025]);
    }
    ell(g,bulb,[0,-.34,0],[.044,.11,.044]);break;
  }
  case 'plant':{
    const pot=surface('#bb9370','metal');cyl(g,pot,[0,-.32,0],[.28,.35,.28]);
    for(let i=0;i<12;i++){const a=i*2.39996,y=.15+.23*Math.sin(i*1.1),x=.32*Math.cos(a),z=.32*Math.sin(a);line(g,mat,[[0,-.17,0],[x*.45,y*.6,z*.45],[x,y,z]],.012);ell(g,mat,[x,y,z],[.11,.035,.18],[0,a,.4]);}break;
  }
  case 'rug':{
    box(g,mat,[0,0,0],[1,.8,1]);const trim=metal();
    for(const x of [-.47,.47])box(g,trim,[x,.48,0],[.028,.08,.95]);for(const z of [-.47,.47])box(g,trim,[0,.48,z],[.95,.08,.028]);
    for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++){const deco=ell(g,trim,[i*.12,.50,j*.17],[.038,.07,.05]);deco.rotation.y=.5;}break;
  }
 }
}
export function authoredVenue(ref){
 if(!ref||ref.schema!==VENUE_SCHEMA||!Number.isInteger(ref.revision))return undefined;
 return venueAssets.get(ref.id+':'+ref.revision);
}
export function renderCreatorInterior(scene,asset){
 scene.background=new THREE.Color(asset.background);
 const palette=new Map();
 for(const object of asset.objects){const key=object.color+object.finish;let mat=palette.get(key);if(!mat){mat=surface(object.color,object.finish);palette.set(key,mat);}primitive(scene,object,mat);}
 for(const l of asset.lighting??[]){const light=new THREE.PointLight(l.color,l.intensity,l.distance,2);light.position.set(...l.at);scene.add(light);}
}
