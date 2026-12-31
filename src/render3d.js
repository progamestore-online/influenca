import * as THREE from 'three';
import {makeTop,makeSleeve,makeSkirt} from './garments.js';
import {authoredVenue,renderCreatorInterior,interiorSharedGeometries} from './creator-interiors.js';
import {venueOptions,normalizeVenue} from '../public/creations.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clothes, defaultLook, defaultShot, lookColor, morph, expressionFor, draw as drawFlat } from '../public/studio.js';
export { photoFilters, photoEffects, lightPresets } from '../public/safe-content.js';

const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const geometry={ sphere:new THREE.SphereGeometry(1,48,32), box:new THREE.BoxGeometry(1,1,1), cylinder:new THREE.CylinderGeometry(1,1,1,40), torus:new THREE.TorusGeometry(1,.055,12,48), tuft:new THREE.SphereGeometry(1,7,5) };
function surface(color, roughness=.43, metalness=0, coat=.15){
 return new THREE.MeshPhysicalMaterial({color,roughness,metalness,clearcoat:coat,clearcoatRoughness:.2});
}
function mesh(parent, geo, mat, pos, scale, rotation){
 const m=new THREE.Mesh(geo,mat);m.position.set(...pos);if(scale)m.scale.set(...scale);if(rotation)m.rotation.set(...rotation);
 m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
const ell=(p,m,pos,scale,rot)=>mesh(p,geometry.sphere,m,pos,scale,rot);
const box=(p,m,pos,scale,rot)=>mesh(p,geometry.box,m,pos,scale,rot);
function line(p,mat,points,r=.012){
 const curve=new THREE.CatmullRomCurve3(points.map(a=>V(...a)));
 return mesh(p,new THREE.TubeGeometry(curve,Math.max(12,points.length*6),r,10,false),mat,[0,0,0]);
}
function segment(p,mat,a,b,ra,rb){
 const start=V(...a),end=V(...b),delta=end.clone().sub(start);
 const m=mesh(p,new THREE.CylinderGeometry(rb,ra,delta.length(),28),mat,start.clone().add(end).multiplyScalar(.5).toArray());
 m.quaternion.setFromUnitVectors(V(0,1,0),delta.normalize());return m;
}
function shapeLathe(p,m,points,position,scale){
 // Smooth a shaped silhouette with rounded transitions rather than cylindrical body pieces.
 const v=points.map(a=>new THREE.Vector2(a[0],a[1]));
 return mesh(p,new THREE.LatheGeometry(v,56),m,position,scale);
}
function roundedSquare(p,m,pos,w,h,d){
 return ell(p,m,pos,[w/2,h/2,d/2]);
}
function ring(p,m,pos,sz,rot=[0,0,0]){return mesh(p,geometry.torus,m,pos,[sz,sz,sz],rot);}
function selected(key,look){return lookColor(key,look);}
const weaveMaps=new Map();
function weaveTexture(fabric){
 if(weaveMaps.has(fabric))return weaveMaps.get(fabric);
 const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
 g.fillStyle='#999';g.fillRect(0,0,128,128);
 const pitch=fabric===4?6:3;
 for(let y=0;y<128;y+=pitch)for(let x=0;x<128;x+=pitch){
   const v=118+Math.round(42*(.5+.5*Math.sin(x*1.9+y*3.1)));
   g.fillStyle='rgb('+v+','+v+','+v+')';g.fillRect(x,y,pitch,1);
   g.fillStyle='#666';g.fillRect(x,y,1,pitch);
 }
 const tex=new THREE.CanvasTexture(c);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(5,4);weaveMaps.set(fabric,tex);return tex;
}
function fabricSurface(color,fabric=0,pattern=0){
 const finish=[[.35,.08,.32],[.84,0,.02],[.22,.03,.68],[.90,.01,.02],[.85,0,.02],[.70,.04,.05],[.22,.55,.72]][fabric]??[.35,.08,.32];
 const m=surface(color,...finish);if([1,3,4,5].includes(fabric)){m.bumpMap=weaveTexture(fabric);m.bumpScale=fabric===4?.015:.006;}
 if(fabric===3||fabric===4){m.sheen=1;m.sheenColor.set(color);m.sheenRoughness=.72;}
 if(pattern){
  const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
  g.fillStyle=color;g.fillRect(0,0,256,256);g.fillStyle=new THREE.Color(color).lerp(new THREE.Color('#fff0fa'),.7).getStyle();
  if(pattern===1||pattern===5){for(let i=0;i<256;i+=36){g.fillRect(i,0,14,256);if(pattern===5)g.fillRect(0,i,256,14);}}
  if(pattern===2||pattern===3||pattern===4||pattern===6)for(let x=20;x<256;x+=52)for(let y=20;y<256;y+=52){
    g.save();g.translate(x,y);g.beginPath();
    if(pattern===2)g.arc(0,0,7,0,2*Math.PI);
    if(pattern===3){g.moveTo(0,10);g.bezierCurveTo(-22,-5,-9,-20,0,-7);g.bezierCurveTo(9,-20,22,-5,0,10);}
    if(pattern===4){for(let n=0;n<10;n++){let a=n*Math.PI/5-Math.PI/2,r=n%2?5:12;g.lineTo(Math.cos(a)*r,Math.sin(a)*r);}g.closePath();}
    if(pattern===6)for(let n=0;n<5;n++){const a=n*Math.PI*2/5;g.moveTo(Math.cos(a)*7+5,Math.sin(a)*7);g.arc(Math.cos(a)*7,Math.sin(a)*7,5,0,2*Math.PI);}
    g.fill();g.restore();
  }
  if(pattern===7)for(let x=0;x<8;x++)for(let y=0;y<8;y++)if((x+y)%2===0)g.fillRect(x*32,y*32,32,32);
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(2,2);m.map=map;m.color.set('#ffffff');
 }
 return m;
}
// A pivot preserves every legacy global-coordinate mesh while allowing the
// renderer to turn that group in place, without rebuilding a scene per frame.
function pivot(parent,point){const joint=new THREE.Group(),content=new THREE.Group();joint.position.set(...point);content.position.set(...point.map(v=>-v));joint.add(content);parent.add(joint);return {joint,content};}

// A fixed, procedural textile, sampled on the actual 3D jacket. No generated feed images or uploads.
let plushTexture;
function plushMaterial(color='#ce4b86'){
 if(!plushTexture){
   const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');
   ctx.fillStyle='#c9c9c9';ctx.fillRect(0,0,256,256);let seed=321;
   const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   for(let i=0;i<5500;i++){const x=rand()*256,y=rand()*256,g=95+Math.floor(rand()*160);ctx.strokeStyle='rgb('+g+','+g+','+g+')';ctx.lineWidth=.5+rand();ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+3,y-2,x+4+rand()*4,y-5-rand()*4);ctx.stroke();}
   plushTexture=new THREE.CanvasTexture(c);plushTexture.wrapS=plushTexture.wrapT=THREE.RepeatWrapping;plushTexture.repeat.set(2,2);
 }
 const m=surface(color,.95,0,.01);m.bumpMap=plushTexture;m.bumpScale=.082;m.sheen=1;m.sheenColor.set('#ef8cb6');m.sheenRoughness=.60;return m;
}
// Small instanced tufts follow the curved jacket rather than painting a flat texture.
function plushVolume(parent,material,pos,scale,rotation=[0,0,0],density=600){
 const g=new THREE.Group();g.position.set(...pos);g.rotation.set(...rotation);parent.add(g);
 ell(g,material,[0,0,0],scale);
 const fibers=new THREE.InstancedMesh(geometry.tuft,surface(material.color,.99,0,0),density);
 fibers.castShadow=false;fibers.receiveShadow=true;
 const dummy=new THREE.Object3D(),dir=new THREE.Vector3(),q=new THREE.Quaternion();
 for(let i=0;i<density;i++){
    const t=(i+.5+.35*Math.sin(i*9.17))/density,y=1-2*t,r=Math.sqrt(Math.max(0,1-y*y)),phi=i*2.39996323+.08*Math.sin(i*31.7),x=r*Math.cos(phi),z=r*Math.sin(phi);
    dir.set(x/scale[0],y/scale[1],z/scale[2]).normalize();
    dummy.position.set(x*scale[0],y*scale[1],z*scale[2]).addScaledVector(dir,.005);
    q.setFromUnitVectors(V(0,0,1),dir);dummy.quaternion.copy(q);
    const v=.94+.06*Math.sin(i*17.41),l=.012+.006*(.5+.5*Math.sin(i*8.13));
    dummy.scale.set(.017*v,.011*v,l);dummy.updateMatrix();fibers.setMatrixAt(i,dummy.matrix);
    fibers.setColorAt(i,new THREE.Color().setRGB(v,v*.98,v*.99));
 }
 fibers.instanceMatrix.needsUpdate=true;if(fibers.instanceColor)fibers.instanceColor.needsUpdate=true;g.add(fibers);
 return g;
}
function cherryPin(parent,x,y,z,scale=1){
 const red=surface('#a8123b',.16,.08,.85),stem=surface('#867244',.43,.25),leaf=surface('#6a8149',.42,.1,.3);
 const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(scale);parent.add(g);
 ell(g,red,[-.045,-.06,0],[.058,.063,.053]);ell(g,red,[.055,-.069,.012],[.058,.063,.053]);
 line(g,stem,[[-.046,-.01,.015],[-.02,.07,.007],[.01,.10,.01]],.007);line(g,stem,[[.054,-.01,.025],[.036,.065,.02],[.01,.10,.01]],.007);
 ell(g,leaf,[.032,.096,.009],[.043,.014,.008],[0,0,-.32]);
}
function heartShape(){
 const s=new THREE.Shape();s.moveTo(0,-.108);s.bezierCurveTo(-.058,-.060,-.159,.012,-.146,.071);s.bezierCurveTo(-.133,.145,-.042,.144,0,.073);s.bezierCurveTo(.042,.144,.133,.145,.146,.071);s.bezierCurveTo(.159,.012,.058,-.060,0,-.108);return s;
}
function heartGlasses(root,gold){
 const glass=new THREE.MeshStandardMaterial({color:'#8c154b',roughness:.7,metalness:0,envMapIntensity:.1,transparent:true,opacity:.94});
 for(let side of [-1,1]){
    const x=side*.156,y=2.795,z=.402;
    mesh(root,new THREE.ShapeGeometry(heartShape(),32),glass,[x,y,z],[.90,.81,1],[0,side*.12,side*.11]);
    const pts=heartShape().getPoints(48).map(p=>[x+p.x*.91,y+p.y*.82,z+.007]);line(root,gold,pts,.009);
 }
 line(root,gold,[[-.025,2.83,.41],[0,2.85,.425],[.025,2.83,.41]],.009);
}
function hairStyle(root,look,faceCenter){
 const hair=surface(selected('hair',look),.85,0,.02);
 const reflected=new THREE.Color(selected('hair',look)).lerp(new THREE.Color('#a28c79'),.09);
 const shine=surface(reflected,.82,0,.01), dark=surface(new THREE.Color(selected('hair',look)).multiplyScalar(.67),.35);
 const [x,y,z]=faceCenter;
 // Continuous cap and back volume. Forehead stays visible; the swept part is modelled with many sculpted locks.
 ell(root,hair,[x,y+.09,z-.145],[.465,.49,.30]);
 if(look.hairstyle===1){
   ell(root,hair,[x,y+.53,z-.15],[.30,.29,.26]);
   for(let i=0;i<9;i++){let a=i*Math.PI*2/9;line(root,shine,[[x+.24*Math.cos(a),y+.51,z-.15+.20*Math.sin(a)],[x+.19*Math.cos(a+.7),y+.70,z-.15+.18*Math.sin(a+.7)],[x+.03,y+.79,z-.15]],.013);}
   const band=surface('#dba3c7',.22,.08,.6);ring(root,band,[x,y+.34,z-.13],.22,[Math.PI/2,0,0]);
 } else if(look.hairstyle>2){
   if(look.hairstyle===3){ell(root,hair,[x,y+.26,z-.29],[.28,.28,.26]);line(root,hair,[[x,y+.30,z-.30],[x+.08,y+.03,z-.48],[x+.24,y-.42,z-.47],[x+.31,y-.84,z-.36]],.16);}
   if(look.hairstyle===4)for(let side of [-1,1])ell(root,hair,[side*.35,y+.36,z-.08],[.25,.24,.21]);
   if(look.hairstyle===5)for(let side of [-1,1])for(let i=0;i<13;i++)ell(root,i%2?hair:shine,[side*(.40+.035*Math.sin(i*2)),y-.08-i*.074,z-.13],[.09-i*.003,.075,.075],[0,0,side*.38]);
   if(look.hairstyle===6)for(let j=0;j<32;j++){let a=j*2.399963,r=.24+.22*(j%5)/5;ell(root,j%4===0?shine:hair,[Math.sin(a)*r,y+.18-.025*j,z-.13+Math.cos(a)*.24],[.15,.16,.15]);}
   if(look.hairstyle===7){ell(root,hair,[x,y+.13,z-.14],[.45,.40,.25]);for(let i=0;i<14;i++)ell(root,i%4===0?shine:hair,[(i-6.5)*.051,y+.31+.06*Math.sin(i/5),z+.14],[.075,.12,.10],[0,0,.30]);}
   if(look.hairstyle===8){ell(root,hair,[x,y-.38,z-.25],[.53,.74,.28]);for(let side of [-1,1])for(let i=0;i<8;i++)line(root,i%3===0?shine:hair,[[side*(.22+i*.025),y+.28,z-.04],[side*.455,y-.14,z-.17],[side*(.45+i*.012),y-.53,z-.13],[side*(.40+i*.015),y-1.13,z-.14]],.050);}
 } else {
   let bottom=look.hairstyle===2?y-.43:y-1.12;
   ell(root,hair,[x,y-.30,z-.265],[look.hairstyle===2?.48:.56,look.hairstyle===2?.36:.74,.31]);
   for(let side of [-1,1]) for(let i=0;i<9;i++){
     const level=i/8, sx=side*(.28+.06*Math.sin(i*1.9)), depth=z-.18-level*.10;
     const pts=[[x+side*(.18+.16*level),y+.34-.05*level,z+.02],[x+side*(.40+.04*level),y+.06,depth+.20],[x+side*(.48+.015*i),y-.25,depth+.08], [x+side*(.35+.018*i),y-.43,depth+.13],[x+side*(.51+.015*i),bottom+.37+.025*i,depth+.05], [x+side*(.38+.03*Math.sin(i)),bottom+.21+.035*i,depth],[x+sx,bottom+.05+.032*i,depth-.04]];
     line(root,i%4===0?dark:hair,pts,.057-i*.0018);
     for(let strand=0;strand<3;strand++)line(root,shine,pts.map(([a,b,c])=>[a+side*(.013+strand*.008),b+.006,c+.052]),.0018);
   }
 }
 for(let side of [-1,1]){
   for(let i=0;i<10;i++){
     const t=i/9;
     let p=[[x+side*.03,y+.40,z+.12],[x+side*(.15+.06*t),y+.34-.09*t,z+.24],[x+side*(.32+.065*t),y+.23-.10*t,z+.23],[x+side*.405,y+.05-.085*t,z+.16]];
     line(root,i%3===0?shine:hair,p,.026+(1-t)*.013);
   }
 }
 // Glossy bow on the side for high-extra looks.
 if(look.fringe>0){for(let i=0;i<10;i++){const px=(i-4.5)*.065;if(look.fringe===3&&Math.abs(px)<.1)continue;line(root,hair,[[px,y+.34,z+.20],[px,y+.20,z+.31],[px+(look.fringe===2?.13:0),y+.08,z+.29]],.043);}}
 if(look.headwear===1 || (look.headwear===0&&(look.extra>0 || look.top===0 || look.top===5))){
   const ribbon=surface('#e976b2',.19,.10,.8), at=[x-.27,y+.36,z+.23];
   ell(root,ribbon,[at[0]-.105,at[1]+.045,at[2]],[.125,.065,.035],[0,0,.34]);
   ell(root,ribbon,[at[0]+.105,at[1]+.045,at[2]],[.125,.065,.035],[0,0,-.34]);
   ell(root,ribbon,at,[.045,.047,.035]);
   line(root,ribbon,[[at[0],at[1],at[2]],[at[0]-.07,at[1]-.12,at[2]+.02],[at[0]-.1,at[1]-.19,at[2]]],.025);
 }
 if(look.headwear===2)ell(root,surface('#8f5084',.76),[x-.09,y+.415,z-.06],[.44,.12,.34],[0,0,-.18]);
 if(look.headwear===3){const m=surface('#f6d295',.18,.78,.65);line(root,m,[[-.28,y+.25,z+.17],[0,y+.41,z+.24],[.28,y+.25,z+.17]],.023);for(let i=-2;i<=2;i++)ell(root,m,[i*.073,y+.32+.04*(2-Math.abs(i)),z+.24],[.029,.07,.022]);}
 if(look.headwear===4)line(root,surface('#e1b7e5',.28),[[-.43,y+.12,z+.05],[-.28,y+.36,z+.13],[0,y+.45,z+.11],[.28,y+.36,z+.13],[.43,y+.12,z+.05]],.045);
 if(look.headwear===5)for(let side of [-1,1]){mesh(root,new THREE.ConeGeometry(.13,.28,3),surface('#ad79b0'),[side*.28,y+.49,z+.01],[1,1,.45],[0,0,side*-.22]);mesh(root,new THREE.ConeGeometry(.08,.18,3),surface('#f5b4d5'),[side*.28,y+.49,z+.048],[1,1,.35],[0,0,side*-.22]);}
}
function createCharacter(scene,look,shot){
 const root=new THREE.Group(); scene.add(root);
 const v=k=>morph(look,k),expression=expressionFor(look,shot),ex=k=>morph(expression,k);
 const shoulderFactor=1+v('shoulderMorph')*.25,hipFactor=1+v('hipMorph')*.25,legFactor=1+v('legMorph')*.18;
 const heightFactor=1+v('heightMorph')*.18,widthFactor=1+v('widthMorph')*.24;
 const lowerBody=new THREE.Group();root.add(lowerBody);lowerBody.scale.set(hipFactor,legFactor,1);const rig={};root.userData.rig=rig;const trunk=pivot(root,[0,1.6,0]);rig.waist=trunk.joint;const body=trunk.content;body.scale.x=shoulderFactor;trunk.joint.position.y+=1.6*(legFactor-1);const headPivot=pivot(body,[0,2.42,0]);rig.headTilt=headPivot.joint;rig.headTurn=headPivot.joint;const neckRoot=headPivot.content;
 // Keep the neck and articulated pivot full size, while the head and all its
 // accessories share a proportional transform. This avoids oversized toy heads.
 const headRoot=new THREE.Group(),headX=.65*(1+v('faceWidthMorph')*.28)/shoulderFactor,headY=.68*(1+v('faceLengthMorph')*.23);
 headRoot.scale.set(headX,headY,.69);
 headRoot.position.set(0,2.48*(1-headY)+.035,0);neckRoot.add(headRoot);
 const skin=surface(selected('skin',look),.73,0,.035), skinWarm=surface(new THREE.Color(selected('skin',look)).lerp(new THREE.Color('#c48776'),.18),.78,0,.015);
 const white=surface('#eee5dd',.42,0,.14), black=surface('#302520',.65,0,.03), iris=surface(selected('eyeColor',look),.35,0,.28), pupil=surface('#201b18',.26,0,.30);
 const lipstick=surface(look.lipColor?selected('lipColor',look):look.nails===3?'#804654':'#ad746c',.55,0,.12), gold=surface('#ffd18a',.20,.94,.5), silver=surface('#dbdcef',.18,.9,.55), pearl=surface('#fff0dd',.20,.25,.75);
 const topColor=selected('top',look), bottomColor=selected('bottom',look);
 const couture=look.top===5;
 const top=fabricSurface(couture&&!look.topColor?'#b94380':topColor,look.topFabric||([2,6].includes(look.top)?4:look.top===8?5:look.top===5?2:1),look.topPrint);
 const trim=surface(look.trimColor?selected('trimColor',look):new THREE.Color(topColor).lerp(new THREE.Color('#fff3ec'),.27),.71,0,.04);
 const bottom=fabricSurface(bottomColor,look.bottomFabric||(look.bottom===1||look.bottom===8?5:look.bottom===4?2:1),look.bottomPrint);
 const faceWidth=[1,1.13,.89,1.05,1.11][look.faceShape]??1,faceHeight=[1,.93,1.10,.97,.96][look.faceShape]??1;
 const brow=look.browColor?surface(selected('browColor',look),.3):black;
 const blushMat=look.blush===0?skinWarm:surface(['#c96f86','#e9a1b2','#df946c','#dc699d','#c96f86'][look.blush],.54);
 const eyeScale=[1,.83,1.12,1.28][look.eyeSize]??1,eyeVertical=[1,1.15,.82,.91,.63][look.eyeShape]??1,spacing=([1,.82,1.19][look.eyeSpacing]??1)*(1+v('eyeSpacingMorph')*.27);
 const feature=(origin,scale,tilt=0)=>{const p=pivot(headRoot,origin);p.joint.scale.set(...scale);p.joint.rotation.z=tilt;return p.content;};

 // Natural fashion-character proportions and a continuous tapered facial contour.
 const head=[0,2.78,.025];
 // A single sculpted surface replaces separate cheek/chin spheres. The
 // lower face narrows smoothly, with a fuller cranium and subtle cheekbones.
 const faceGeo=new THREE.SphereGeometry(1,64,48), fp=faceGeo.attributes.position;
 for(let i=0;i<fp.count;i++){
   const x=fp.getX(i),y=fp.getY(i),z=fp.getZ(i);
   const jaw=y<0?1-(.25-v('jawMorph')*.20)*Math.pow(-y,1.35):1-.03*y;
   const cheek=1+(.055+v('cheekMorph')*.14)*Math.exp(-Math.pow((y+.20)/.27,2));
   const front=Math.max(0,z);
   const sockets=.019*Math.exp(-Math.pow((Math.abs(x)-.43)/.18,2)-Math.pow((y-.06)/.19,2));
   const cheekbone=.016*Math.exp(-Math.pow((Math.abs(x)-.50)/.24,2)-Math.pow((y+.22)/.22,2));
   const bridge=.023*Math.exp(-Math.pow(x/.16,2)-Math.pow((y+.10)/.31,2));
   fp.setXYZ(i,x*.388*faceWidth*jaw*cheek, y*.438*faceHeight+Math.min(0,y+.4)*v('chinMorph')*.10, z*.315+.045*Math.max(0,-y)+front*(cheekbone-sockets+bridge+.018*Math.exp(-Math.pow((y+.35)/.32,2))));
 }
 faceGeo.computeVertexNormals();mesh(headRoot,faceGeo,skin,head);
 ell(neckRoot,skin,[0,2.425,-.005],[.105,.175,.102]);
 for(let s of [-1,1]){
  ell(headRoot,skin,[s*.371*faceWidth,2.73,.012],[.050*(1+v('earMorph')*.5),.100*(1+v('earMorph')*.55),.043]);
  ell(headRoot,skinWarm,[s*.388*faceWidth,2.73,.045],[.022,.051,.015]);
 }
 for(let side of [-1,1]){
   const x=side*.153*spacing*faceWidth,y=2.802,ez=.014+Math.sqrt(Math.max(.30,1-(x/(.388*faceWidth))**2))*.315;
   if(look.blush>0&&look.blush!==4){const blush=surface(new THREE.Color(selected('skin',look)).lerp(blushMat.color,.24),.8,0,0);ell(headRoot,blush,[side*.218*faceWidth,2.716,.282],[.077,.032,.008],[0,side*.20,side*.15]);}
   const eyeRoot=feature([x,y,ez],[1+v('eyeWidthMorph')*.42,Math.max(.24,1+v('eyeHeightMorph')*.55+ex('squintMorph')*.42),1],side*v('eyeTiltMorph')*.36);
   ell(eyeRoot,white,[x,y,ez],[.091*eyeScale,.039*eyeScale*eyeVertical,.023],[0,side*.16,side*.08]);
   ell(eyeRoot,iris,[x-side*.006,y,ez+.021],[.039*eyeScale,.038*eyeScale,.010]);
   ell(eyeRoot,pupil,[x-side*.006,y,ez+.030],[.021*eyeScale,.023*eyeScale,.004]);
   ell(eyeRoot,white,[x-side*.014,y+.013,ez+.034],[.007,.008,.003]);
   ell(eyeRoot,white,[x+.009,y-.009,ez+.033],[.003,.004,.002]);
   line(eyeRoot,black,[[x-.091*eyeScale,y,ez-.010],[x-.049*eyeScale,y+.033*eyeVertical,ez+.018],[x,y+.043*eyeVertical,ez+.023],[x+.050*eyeScale,y+.032*eyeVertical,ez+.018],[x+.091*eyeScale,y,ez-.010]],.005);
   line(eyeRoot,skinWarm,[[x-.075,y-.014,ez+.008],[x,y-.039,ez+.020],[x+.075,y-.014,ez+.008]],.003);
   for(let j=0;j<([4,2,6,5][look.lashStyle]??4);j++){let k=x+side*(.030+j*.009);line(eyeRoot,black,[[k,y+.032,ez+.020],[k+side*.011,y+.048+j*.002,ez+.018]],.0028);}
   const arch=[.022,.003,.034,.014,.023][look.browShape]??.022;const browRoot=feature([x,y+.09,ez],[1,1,1],side*v('browAngleMorph')*.30);browRoot.parent.position.y+=v('browMorph')*.06+ex('browLiftMorph')*.05;line(browRoot,brow,[[x-.089,y+.091,ez-.035],[x-.026,y+.093+arch,ez-.014],[x+.045,y+.086+arch,ez-.018],[x+.088,y+.084,ez-.045]],look.browShape===4?.012:.008);
 }
 const noseRoot=feature([0,2.74,.32],[1+v('noseWidthMorph')*.53,1+v('noseLengthMorph')*.40,1+v('noseDepthMorph')*.64]);
 const ns=[1,.82,1.18,.70][look.noseShape]??1;ell(noseRoot,skin,[0,2.747,.328],[.036*ns,.085*ns,.035],[.08,0,0]);
 ell(noseRoot,skin,[0,2.681+v('noseTipMorph')*.03,.365],[.047*ns,.030*ns,.035]);
 for(let s of [-1,1]){ell(noseRoot,skin,[s*.034*ns,2.674+v('noseTipMorph')*.025,.355],[.024,.020,.022]);ell(noseRoot,skinWarm,[s*.028*ns,2.665+v('noseTipMorph')*.025,.378],[.010,.005,.005]);}
 const ms=([1,.78,1.17,.88,1.13][look.mouthShape]??1)*(1+v('mouthWidthMorph')*.48);
 const mouthY=2.60+v('mouthPositionMorph')*.045, smile=ex('smileMorph')*.043,open=Math.max(0,ex('mouthOpenMorph')*.05);
 const mouthRoot=feature([0,mouthY,.327],[1,1,1]);
 const upper=1+v('upperLipMorph')*.65,lower=1+v('lowerLipMorph')*.65;
 const lipPath=(offset,thick,material)=>line(mouthRoot,material,[[-.082*ms,mouthY+smile+offset*.12,.333],[-.040*ms,mouthY+smile*.23+offset,.349],[0,mouthY+offset*.75,.355],[.040*ms,mouthY+smile*.23+offset,.349],[.082*ms,mouthY+smile+offset*.12,.333]],thick);
 if(open>.002)ell(mouthRoot,surface('#583a38',.85,0,0),[0,mouthY-.008,.341],[.077*ms,open*.77,.014]);
 lipPath(.012+open*.27,.012*upper,lipstick);lipPath(-.013-open*.9,.013*lower,lipstick);
 if(open<.018)line(mouthRoot,surface('#765047',.75),[[-.075*ms,mouthY+smile,.342],[0,mouthY-.001,.360],[.075*ms,mouthY+smile,.342]],.003);
 if(look.freckles){const ink=surface('#a8665e',.6);for(let side of [-1,1])for(let i=0;i<7;i++){const fx=side*(.09+.027*i),fy=2.714+.019*Math.sin(i*2.3);ell(headRoot,ink,[fx,fy,.294],[look.freckles===2?.012:.007,look.freckles===2?.010:.006,.006]);}}
 hairStyle(headRoot,look,head);
 // Head rotates slightly as a single pose; model clothes are layered silhouettes.
 const waistFactor=1+v('waistMorph')*.31;makeTop(body,top,trim,{kind:look.top,fit:v('topFitMorph'),length:v('topLengthMorph'),waist:waistFactor,fold:v('topFoldMorph'),neckline:look.neckline});
 if(look.neckline===2){box(body,trim,[0,2.24,.162],[.26,.022,.021]);for(let side of [-1,1])box(body,trim,[side*.13,2.28,.15],[.025,.10,.023]);}
 if(look.neckline===3)line(body,trim,[[-.12,2.29,.145],[0,2.15,.195],[.12,2.29,.145]],.023);
 if(look.neckline===4||look.top===7||look.top===8)for(let side of [-1,1])ell(body,trim,[side*.092,2.26,.15],[.094,.031,.069],[0,0,side*-.4]);
 if(look.neckline===5)segment(body,top,[0,2.23,0],[0,2.38,0],.136,.126);
 if(look.top===6){ell(body,top,[0,2.31,-.10],[.22,.15,.18]);box(body,trim,[0,1.99,.15],[.22,.10,.032]);}
 if(look.top===9)for(let i=0;i<4;i++)ell(body,trim,[0,1.86+i*.09,.16],[.18,.028,.045]);
 if(look.top===2 || look.top===3){
   for(let i=0;i<10;i++){let x=(i-4.5)*.032;line(body,trim,[[x,1.76,.14],[x*1.1,1.95,.17],[x*1.25,2.22,.16]],.004);}
 }
 if(couture){
   // Structured satin top under an oversized, long textured faux-fur jacket.
   const fur=plushMaterial(look.topColor?topColor:'#ce4b86'), cuff=surface(look.trimColor?selected('trimColor',look):'#ed90bd',.92,0,0);
   for(let side of [-1,1]){
     plushVolume(body,fur,[side*.285,2.05,-.02],[.225,.29,.225],[0,0,-side*.19]);
     plushVolume(body,fur,[side*.345,1.67,-.025],[.235,.40,.24],[0,0,side*.10]);
     plushVolume(body,fur,[side*.32,1.31,-.07],[.255,.38,.23],[0,0,side*.18]);
     line(body,cuff,[[side*.13,2.25,.17],[side*.21,2.04,.25],[side*.17,1.82,.23]],.067);
     for(const [x,y,z,a] of [[.38,2.05,.20,.82],[.25,1.75,.21,.78],[.42,1.48,.15,.86],[.24,1.14,.13,.76]])cherryPin(body,side*x,y,z,a);
   }
   line(body,gold,[[0,2.18,.212],[0,1.91,.205],[0,1.75,.145]],.007);
 }
 const skirt=[3,4,5,6].includes(look.bottom),shorts=look.bottom===8;
 let fabricSkirt;
 if(skirt){
   const baseLength=look.skirtLength===1?.30:look.skirtLength===2?.64:look.skirtLength===3?1.02:look.bottom===6?.67:.42;
   const length=Math.max(.28,Math.min(1.16,baseLength+v('skirtHemMorph')*.27));
   fabricSkirt=makeSkirt(lowerBody,bottom,trim,{length,flare:v('skirtFlareMorph'),fold:v('bottomFoldMorph'),kind:look.bottom});
   root.userData.skirt=fabricSkirt;root.userData.lowerBody=lowerBody;
 } else ell(lowerBody,bottom,[0,1.58,0],[.24,.18,.17]);
 const hipY=1.58;
 for(let side of [-1,1]){
   const hip=[side*.118,hipY,0], knee=[side*(shot.pose===2?.11:.14),.91,side===1?.015:-.025], ankle=[side*(shot.pose===2?.15:.19),.29,side===1?.10:-.04];
   const label=side===-1?'left':'right',leg=pivot(lowerBody,hip),shin=pivot(leg.content,knee);
   rig[label+'Leg']=leg.joint;rig[label+'Knee']=shin.joint;
   const upper=leg.content,lower=shin.content,pant=skirt?skin:bottom;
   const wide=(look.legFit===2||look.bottom===7?1.5:look.legFit===1?.78:1)*(1+v('pantWidthMorph')*.28),flare=look.legFit===3?1.8*(1+v('pantWidthMorph')*.28):wide;
   if(shorts){const mid=hip.map((v,i)=>v*.55+knee[i]*.45);segment(upper,bottom,hip,mid,.125,.10);segment(upper,skin,mid,knee,.095,.084);ell(lower,skin,knee,[.091,.096,.08]);segment(lower,skin,knee,ankle,.083,.055);}
   else if(skirt){segment(upper,skin,hip,knee,.125,.084);ell(lower,skin,knee,[.091,.096,.08]);segment(lower,skin,knee,ankle,.083,.055);}
   else {
     makeSleeve(upper,pant,trim,hip,knee,{start:.126*wide,end:.09*wide,fold:v('bottomFoldMorph'),phase:side});
     ell(lower,pant,knee,[.092*wide,.08,.085*wide]);
     makeSleeve(lower,pant,trim,knee,ankle,{start:.09*wide,end:.069*flare,fold:v('bottomFoldMorph'),phase:side+.7,cuff:true});
   }
   if(!skirt&&!shorts){line(upper,trim,[[hip[0]+side*.07,1.5,.07],[knee[0]+side*.055,.95,.07]],.006);line(lower,trim,[[knee[0]+side*.055,.95,.07],[ankle[0]+side*.025,.29,.06]],.006);}
   const shoe=surface(selected('shoes',look),.55,.02,.19), sole=surface(look.shoes===1?'#e0dfea':'#6b3557',.37,.03,.4);
   if(look.shoes!==3){ell(lower,shoe,[ankle[0],.20,ankle[2]+.072],[.105,.15,.19]);
   ell(lower,sole,[ankle[0],.075,ankle[2]+.085],[.114,.066,.20]);}
   if(look.shoes===0){segment(lower,shoe,[ankle[0],.21,ankle[2]],[ankle[0],.52,ankle[2]],.095,.088);
     for(let i=0;i<3;i++){ring(lower,trim,[ankle[0],.28+i*.075,ankle[2]],.093,[Math.PI/2,0,0]);ell(lower,gold,[ankle[0]+side*.076,.28+i*.075,ankle[2]+.06],[.025,.026,.015]);}}
   else if(look.shoes===3){
       const boot=surface(look.shoeColor?selected('shoes',look):'#bc4f90',.25,.07,.42),metal=surface('#ffdcf0',.17,.73,.6);
       segment(lower,boot,[ankle[0],.22,ankle[2]],[ankle[0],.72,ankle[2]],.108,.114);
       box(lower,boot,[ankle[0],.105,ankle[2]+.085],[.23,.16,.35]);
       ell(lower,boot,[ankle[0],.198,ankle[2]+.088],[.119,.116,.186]);
       for(let i=0;i<4;i++){const y=.32+i*.09;ring(lower,metal,[ankle[0],y,ankle[2]],.111,[Math.PI/2,0,0]);box(lower,metal,[ankle[0]+side*.078,y,ankle[2]+.088],[.06,.049,.028]);}
     }
   else for(let i=0;i<3;i++)line(lower,trim,[[ankle[0]-.059,.255-i*.019,ankle[2]+.115+i*.029],[ankle[0]+.059,.255-i*.019,ankle[2]+.115+i*.029]],.0075);
 }
 // Bent arms built from posed joints, glossy cuffs and fingers instead of flat limbs.
 for(let side of [-1,1]){
   const shoulder=[side*.275,2.14,0], raised=side===1 && shot.pose===1;
   const elbow=raised?[.40,1.94,.11]:[side*.37,1.79,.06];
   const wrist=raised?[.42,2.43,.31]:shot.pose===2?[side*.25,1.64,.22]:[side*.31,1.41,.17];
   const label=side===-1?'left':'right',arm=pivot(body,shoulder),fore=pivot(arm.content,elbow),upper=arm.content,lower=fore.content;
   rig[label+'Arm']=arm.joint;rig[label+'Elbow']=fore.joint;arm.joint.scale.x=1+v('armMorph')*.33;arm.joint.scale.z=1+v('armMorph')*.33;
   const short=look.sleeveCut===1||look.sleeveCut===2||look.sleeveCut===4;
   ell(upper,look.sleeveCut===4?skin:top,[shoulder[0],shoulder[1]-.035,shoulder[2]],[.108,.145,.112],[0,0,side*.16]);
   if(look.sleeveCut===2||look.top===7)ell(upper,top,[side*.315,1.98,.01],[.127,.17,.13],[0,0,side*.24]);
   if(couture&&look.sleeveCut===0){const fur=plushMaterial(look.topColor?topColor:'#ce4b86');const mid=shoulder.map((v,i)=>(v+elbow[i])/2);plushVolume(upper,fur,mid,[.18,.24,.17],[0,0,side*.24],320);}
   const sleeveFit=v('sleeveWidthMorph'),sleeveLength=v('sleeveLengthMorph');
   if(look.sleeveCut===4){segment(upper,skin,shoulder,elbow,.103,.083);segment(lower,skin,elbow,wrist,.074,.049);}
   else {
     const bare=short||(!look.sleeveCut&&look.top===3),end=bare?shoulder.map((x,i)=>x+(elbow[i]-x)*(.50+sleeveLength*.23)):elbow;
     makeSleeve(upper,top,trim,shoulder,end,{start:.115,end:bare?.096:.091,fit:sleeveFit,fold:v('topFoldMorph'),phase:side,cuff:bare});
     if(bare){segment(upper,skin,end,elbow,.09,.083);segment(lower,skin,elbow,wrist,.074,.049);}
     else {
       const hem=elbow.map((x,i)=>x+(wrist[i]-x)*(1-Math.max(0,-sleeveLength)*.35));
       ell(lower,top,elbow,[.092,.081,.092]);
       makeSleeve(lower,top,trim,elbow,hem,{start:.09,end:.060,fit:sleeveFit,fold:v('topFoldMorph'),phase:side+.6,cuff:true});
       if(sleeveLength<0)segment(lower,skin,hem,wrist,.057,.049);
     }
   }
   ell(lower,short?skin:top,elbow,[.081,.08,.080]);
   const wristPivot=pivot(lower,wrist),handRoot=wristPivot.content;rig[label+'Wrist']=wristPivot.joint;
   const hand=[wrist[0],wrist[1]+(raised?.07:-.076),wrist[2]+.012];
   ell(handRoot,skin,hand,[.048,.084,.034]);
   const nail=surface(selected('nails',look),.19,.05,.95);
   for(let i=0;i<4;i++){const x=hand[0]+(i-1.5)*.018;ell(handRoot,skin,[x,hand[1]-.055,hand[2]+.012],[.012,.049,.015]);ell(handRoot,nail,[x,hand[1]-.081,hand[2]+.024],[.010,.020,.007]);}
   ell(handRoot,skin,[hand[0]-side*.044,hand[1]-.008,hand[2]+.018],[.016,.037,.018],[0,0,-side*.42]);
   if(side===1 && look.phone>0){const ph=surface(selected('phone',look),.20,.32,.8);box(handRoot,ph,[hand[0],hand[1]+.015,hand[2]+.046],[.126,.206,.022],[0,0,-.18]);box(handRoot,black,[hand[0],hand[1]+.015,hand[2]+.060],[.108,.182,.008],[0,0,-.18]);}
   if(side===-1&&look.bag>0){ const bm=surface(selected('bag',look),.24,.21,.66); const by=hand[1]-.23; roundedSquare(handRoot,bm,[hand[0],by,hand[2]+.02],.32,.27,.15);line(handRoot,bm,[[hand[0]-.10,by+.04,hand[2]],[hand[0]-.10,by+.22,hand[2]],[hand[0]+.10,by+.22,hand[2]],[hand[0]+.10,by+.04,hand[2]]],.023);box(handRoot,gold,[hand[0],by+.04,hand[2]+.10],[.075,.04,.02]);for(let n=-2;n<=2;n++)line(handRoot,trim,[[hand[0]+n*.035,by-.084,hand[2]+.073],[hand[0]+n*.035+.033,by+.075,hand[2]+.071]],.004);}
 }
 // Game accessory selections; each uses the same character identity.
 if(look.glasses===2||(look.glasses===0&&look.accessory===6)){heartGlasses(headRoot,gold);if(look.earrings===0&&look.accessory===6)for(let s of [-1,1])cherryPin(headRoot,s*.411,2.60,.14,.65);}
 else if(look.glasses===3||(look.glasses===0&&look.accessory===1)){
   for(let s of [-1,1]){
     const cx=s*.153, y=2.79,z=.399;
     ell(headRoot,surface('#5d2149',.13,.25,.9),[cx,y,z],[.141,.090,.022],[0,0,s*.11]);
     const pts=[];for(let i=0;i<=40;i++){let t=i/40*2*Math.PI;pts.push([cx+.146*Math.cos(t),y+.096*Math.sin(t),z+.012]);}line(headRoot,gold,pts,.010);
   }
   line(headRoot,gold,[[-.031,2.80,.4],[0,2.823,.414],[.031,2.80,.4]],.010);
 }
 if(look.glasses===1){for(let side of [-1,1])ring(headRoot,gold,[side*.155,2.79,.384],.123);line(headRoot,gold,[[-.035,2.79,.40],[0,2.81,.41],[.035,2.79,.4]],.008);}
 if(look.earrings===4||(look.earrings===0&&![1,6].includes(look.accessory)&&(look.accessory===2||look.extra>=1))){
   for(let s of [-1,1])ring(headRoot,gold,[s*.411,2.615,.12],.067);
 }
 for(let side of [-1,1])if(look.earrings>0&&look.earrings<4){ell(headRoot,look.earrings===1?pearl:gold,[side*.411,2.615,.15],[.038,.038,.025]);if(look.earrings>1)ell(headRoot,look.earrings===2?gold:surface('#d992b8'),[side*.411,2.54,.15],[.050,.065,.028]);}
 if(look.necklace===1||(look.necklace===0&&(look.accessory===4||look.extra>=2||couture))) {for(let i=0;i<17;i++){let a=(i-8)*Math.PI/17;ell(body,pearl,[.114*Math.sin(a),2.34-.039*Math.cos(a),.090+.045*Math.cos(a)],[.019,.019,.019]);}}
 if(look.accessory===3){ring(body,surface('#e8a1c9',.35,.05,.3),[0,2.34,.02],.12,[Math.PI/2,0,0]);line(body,trim,[[.07,2.30,.1],[.14,2.2,.15],[.22,2.12,.10]],.045);}
 if(look.accessory===5)ring(body,silver,[-.31,1.42,.17],.058,[Math.PI/2,0,0]);
 if(look.necklace===2||look.necklace===3){line(body,gold,[[-.10,2.34,.115],[0,2.24,.20],[.10,2.34,.115]],.014);if(look.necklace===2)mesh(body,new THREE.ShapeGeometry(heartShape(),20),surface('#e0a0c5',.19,.25,.8),[0,2.22,.21],[.4,.4,1]);}
 const scales=[[1,1],[.94,.94],[.96,1.08],[1.08,.98]][look.bodyStyle]??[1,1];root.scale.set(scales[0]*widthFactor,scales[1]*heightFactor,scales[0]*widthFactor);root.userData.heightRatio=scales[1]*heightFactor*(1+(legFactor-1)*.50);
 // Head size stays proportional across all body presets.
 root.rotation.y=shot.pose===2?-.43:shot.pose===1?.20:-.13;
 return root;
}
// Original, hand-authored exterior geometry: no generated images or external assets.
function rooftopSky(){
 const c=document.createElement('canvas');c.width=1024;c.height=512;const ctx=c.getContext('2d');
 const gradient=ctx.createLinearGradient(0,0,0,512);gradient.addColorStop(0,'#b898d1');gradient.addColorStop(.40,'#ecc0d8');gradient.addColorStop(.72,'#f7c7bb');gradient.addColorStop(1,'#e9b6b2');ctx.fillStyle=gradient;ctx.fillRect(0,0,1024,512);
 // Layer several elongated, translucent clouds into the fixed backdrop.
 for(let i=0;i<20;i++){const x=(Math.sin(i*41.7)*.5+.5)*1024,y=36+(Math.sin(i*83.61)*.5+.5)*310,r=70+(i%5)*22;ctx.save();ctx.translate(x,y);ctx.scale(1,.19+(i%4)*.033);const g=ctx.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,'#ffe3d49c');g.addColorStop(.55,'#ffd4da51');g.addColorStop(1,'#ffd4da00');ctx.fillStyle=g;ctx.fillRect(-r,-r,r*2,r*2);ctx.restore();}
 const glow=ctx.createRadialGradient(785,254,7,785,254,122);glow.addColorStop(0,'#fff5d5');glow.addColorStop(.22,'#fff0cdbe');glow.addColorStop(1,'#fff0cd00');ctx.fillStyle=glow;ctx.fillRect(660,128,250,250);
 const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;return tex;
}
function terraceStone(){
 const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d');ctx.fillStyle='#8b7382';ctx.fillRect(0,0,512,512);
 let seed=981;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let row=-1;row<9;row++)for(let col=-1;col<9;col++){const x=col*64+(row%2)*32,y=row*64,v=135+Math.floor(rand()*31);ctx.fillStyle='rgb('+(v+30)+','+(v+9)+','+(v+18)+')';ctx.beginPath();ctx.roundRect(x+1.5,y+1.5,61,61,4);ctx.fill();ctx.strokeStyle='#ddc0c055';ctx.lineWidth=1.4;ctx.stroke();
   for(let i=0;i<30;i++){ctx.fillStyle=rand()>.5?'#ffffff10':'#65495f12';ctx.fillRect(x+3+rand()*57,y+3+rand()*57,2+rand()*7,1+rand()*3);}
 }
 const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(7,7);
 const m=surface('#f0d7dc',.78,0,.1);m.map=tex;return m;
}
function mansard(parent,x,z,width,height,wall,roof,window,trim){
 box(parent,wall,[x,height/2,z],[width,height,.86]);
 box(parent,trim,[x,height-.06,z],[width+.06,.08,.95]);
 const g=new THREE.Group();g.position.set(x,height,z);parent.add(g);
 // Trapezoidal cross-section, extruded along the complete building depth.
 const shape=new THREE.Shape();shape.moveTo(-width*.51,0);shape.lineTo(width*.51,0);shape.lineTo(width*.40,.53);shape.lineTo(-width*.40,.53);shape.closePath();
 mesh(g,new THREE.ExtrudeGeometry(shape,{depth:.86,bevelEnabled:false}),roof,[0,0,-.43]);
 box(parent,trim,[x,height+.53,z],[width*.82,.045,.88]);
 for(let r=0;r<3;r++){
  const y=.26+(height-.38)*(r+.5)/3;
  for(let c=-1;c<=1;c++){const wx=x+c*width*.27,w=width*.18;
    box(parent,trim,[wx,y,z+.445],[w+.036,.31,.035]);box(parent,window,[wx,y,z+.471],[w,.255,.014]);box(parent,trim,[wx,y,z+.483],[.014,.25,.014]);box(parent,trim,[wx,y-.025,z+.483],[w,.016,.014]);box(parent,trim,[wx,y-.174,z+.47],[w+.085,.045,.08]);}
  box(parent,trim,[x,y-.21,z+.435],[width,.035,.04]);
 }
 for(let d=-1;d<=1;d++){
   const wx=x+d*width*.27;box(parent,wall,[wx,height+.19,z+.45],[width*.15,.26,.105]);box(parent,window,[wx,height+.18,z+.514],[width*.105,.18,.014]);box(parent,trim,[wx,height+.335,z+.49],[width*.20,.055,.15]);
 }
 box(parent,wall,[x-width*.30,height+.62,z-.12],[.10,.28,.13]);box(parent,trim,[x-width*.30,height+.76,z-.12],[.14,.04,.17]);
}
function ironTower(parent){
 const g=new THREE.Group();g.position.set(2.65,.8,-7.2);parent.add(g);g.scale.setScalar(.96);
 const iron=surface('#77616e',.56,.36,.12),dark=surface('#574757',.58,.22),levels=[[0,.90],[.75,.72],[1.49,.49],[2.14,.29],[2.87,.17],[3.55,.09],[4.23,.025]];
 for(let i=0;i<levels.length-1;i++){
  const [y,a]=levels[i],[yy,b]=levels[i+1];
  for(let sx of [-1,1])for(let sz of [-1,1]){
   segment(g,iron,[sx*a,y,sz*a*.60],[sx*b,yy,sz*b*.60],.036-.003*i,.028-.003*i);
   segment(g,dark,[sx*a,y,sz*a*.60],[-sx*b,yy,sz*b*.60],.013,.013);
   segment(g,dark,[sx*a,y,sz*a*.60],[sx*b,yy,-sz*b*.60],.012,.012);
  }
  if(i===1||i===3||i===5)box(g,iron,[0,yy,0],[b*2+.09,.065,b*1.24+.09]);
  else {for(let side of [-1,1]){segment(g,iron,[-a,y,side*a*.60],[a,y,side*a*.60],.012,.012);segment(g,iron,[side*a,y,-a*.60],[side*a,y,a*.60],.012,.012);}}
 }
 segment(g,iron,[0,4.19,0],[0,4.58,0],.026,.006);
 for(let side of [-1,1]){const pts=[];for(let i=0;i<=24;i++){const a=Math.PI*i/24;pts.push([.89*Math.cos(a),.72*Math.sin(a),side*.46]);}line(g,iron,pts,.021);}
}
function batchCityBoxes(city){
 // Hundreds of repeated architectural pieces become a handful of instanced draw calls.
 city.updateMatrixWorld(true);const materialGroups=new Map();
 city.traverse(o=>{if(o.isMesh&&o.geometry===geometry.box){const items=materialGroups.get(o.material)??[];items.push(o);materialGroups.set(o.material,items);}});
 const inv=city.matrixWorld.clone().invert();
 for(const [mat,items] of materialGroups){if(items.length<2)continue;const batch=new THREE.InstancedMesh(geometry.box,mat,items.length);batch.castShadow=false;batch.receiveShadow=false;
   items.forEach((o,i)=>{batch.setMatrixAt(i,inv.clone().multiply(o.matrixWorld));o.removeFromParent();});batch.instanceMatrix.needsUpdate=true;city.add(batch);}
}
function rooftop(scene,ivory,gold){
 scene.background=rooftopSky();
 const stone=terraceStone();box(scene,stone,[0,-.07,0],[14,.10,13]);
 // Foreground balustrade with shaped stone balusters and a long handrail.
 const rail=surface('#c7a49d',.64,0,.08),shadow=surface('#9a7b89',.66);
 box(scene,rail,[0,.07,-2.9],[12,.16,.30]);box(scene,rail,[0,.95,-2.9],[12,.14,.28]);
 for(let i=-10;i<=10;i++){const x=i*.52;shapeLathe(scene,rail,[[.105,0],[.09,.08],[.06,.17],[.083,.31],[.105,.46],[.062,.57],[.085,.68],[.11,.74]],[x,.13,-2.9],[1,1,1]);}
 for(let i of [-2,0,2]){box(scene,shadow,[i*2.55,.50,-2.89],[.23,.90,.35]);box(scene,rail,[i*2.55,.94,-2.89],[.38,.14,.46]);}
 const windows=surface('#473d58',.63,.08),trim=surface('#b89b98',.73),roof=surface('#52536f',.67,.08);
 const walls=['#ac868c','#b8979b','#ad8c9c','#be9790','#9b839a'].map(x=>surface(x,.72));
 const city=new THREE.Group();scene.add(city);
 for(let row=0;row<2;row++)for(let i=-3;i<=3;i++){const x=i*1.62+row*.81,z=-5.2-row*2.4,height=1.0+.58*(.5+.5*Math.sin(i*2.3+row*4));mansard(city,x,z,1.52,height,walls[(i+row+10)%5],roof,windows,trim);}
 batchCityBoxes(city);ironTower(scene);
 // Large hydrangea planters, sculpted from lightweight repeated blossoms.
 for(let side of [-1,1]){
   const g=new THREE.Group();g.position.set(side*(side<0?1.53:2.2),0,-.87);scene.add(g);
   shapeLathe(g,ivory,[[.17,0],[.23,.06],[.18,.13],[.19,.28],[.30,.47],[.33,.60],[.31,.65]],[0,0,0],[1,1,1]);
   ring(g,gold,[0,.64,0],.32,[Math.PI/2,0,0]);
   const leaf=surface('#617d56',.74,0,.1),petals=['#d46eaa','#e292bf','#d99abf','#bf75a2'].map(x=>surface(x,.62,0,.12));
   for(let i=0;i<13;i++){const a=i*2.399,y=.72+.22*(1-i/15),rad=.17+.08*(i%3)/3,xx=Math.cos(a)*rad,zz=Math.sin(a)*rad;segment(g,leaf,[0,.48,0],[xx,y,zz],.016,.008);ell(g,leaf,[xx*1.30,y-.06,zz*1.27],[.065,.036,.092],[0,a,.3]);
    for(let j=0;j<5;j++){const b=j*2.399;ell(g,petals[(i+j)%4],[xx+.052*Math.cos(b),y+.035*(j%2),zz+.052*Math.sin(b)],[.062,.053,.062]);}}
 }
}
function roundedCarBody(parent,mat,stations){
 const positions=[],indices=[],sides=36;
 // Smooth 3D body loft. Each station specifies longitudinal position, center height, half height and half width.
 for(let i=0;i<stations.length;i++){const [x,y,ry,rz]=stations[i];for(let j=0;j<sides;j++){
  const a=j/sides*Math.PI*2,sy=Math.sin(a),cz=Math.cos(a),p=.72;
  positions.push(x,y+Math.sign(sy)*Math.abs(sy)**p*ry,Math.sign(cz)*Math.abs(cz)**p*rz);
 }}
 for(let i=0;i<stations.length-1;i++)for(let j=0;j<sides;j++){const a=i*sides+j,b=i*sides+(j+1)%sides,c=(i+1)*sides+j,d=(i+1)*sides+(j+1)%sides;indices.push(a,c,b,b,c,d);}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();
 return mesh(parent,geo,mat,[0,0,0]);
}
function editorialCar(scene,look,ivory){
 const car=new THREE.Group();car.position.set(look.scene===1?.49:1.15,0,look.scene===1?-1.83:-1.17);car.rotation.y=-.52;car.scale.setScalar(look.scene===1?1.18:1.02);scene.add(car);
 const paint=surface(selected('car',look),.24,.36,.64),windows=surface('#51415e',.23,.35,.74),rubber=surface('#332933',.68),chrome=surface('#d0c6d3',.22,.88,.4),grille=surface('#362b3e',.52,.25,.12),tail=surface('#a62a53',.33,.05,.35);
 roundedCarBody(car,paint,[[-1.39,.36,.02,.05],[-1.34,.37,.13,.31],[-1.16,.36,.20,.46],[-.90,.37,.22,.51],[-.55,.37,.21,.50],[0,.38,.21,.50],[.45,.39,.21,.50],[.82,.38,.20,.48],[1.10,.37,.17,.44],[1.29,.33,.12,.31],[1.34,.34,.015,.02]]);
 roundedCarBody(car,windows,[[-.79,.59,.014,.29],[-.62,.66,.15,.37],[-.43,.72,.20,.39],[-.08,.74,.205,.39],[.27,.68,.15,.34],[.48,.58,.018,.30]]);
 ell(car,paint,[-.15,.89,0],[.43,.085,.375]);
 for(let side of [-1,1]){
    line(car,chrome,[[-.79,.585,side*.29],[-.50,.82,side*.34],[-.18,.88,side*.36],[.11,.82,side*.33],[.48,.585,side*.30]],.014);
    line(car,paint,[[.08,.57,side*.40],[.04,.72,side*.37],[-.02,.87,side*.35]],.024);
    line(car,chrome,[[-.61,.47,side*.49],[-.22,.47,side*.51],[.16,.47,side*.51],[.47,.45,side*.49]],.008);
    box(car,chrome,[-.21,.48,side*.515],[.13,.026,.028]);
    ell(car,paint,[.43,.62,side*.54],[.102,.042,.064]);ell(car,chrome,[.42,.63,side*.588],[.062,.024,.012]);
    ell(car,ivory,[1.16,.459,side*.32],[.135,.052,.130],[0,side*.18,0]);ell(car,tail,[-1.24,.43,side*.34],[.09,.052,.09]);
    for(let x of [-.86,.87]){
      mesh(car,geometry.cylinder,rubber,[x,.246,side*.48],[.245,.17,.245],[Math.PI/2,0,0]);
      mesh(car,geometry.cylinder,chrome,[x,.246,side*.575],[.17,.025,.17],[Math.PI/2,0,0]);
      mesh(car,geometry.cylinder,grille,[x,.246,side*.590],[.134,.01,.134],[Math.PI/2,0,0]);
      for(let k=0;k<8;k++){const a=k*Math.PI/4;segment(car,chrome,[x,.246,side*.600],[x+.124*Math.cos(a),.246+.124*Math.sin(a),side*.600],.010,.014);}
      ell(car,chrome,[x,.246,side*.605],[.041,.041,.014]);
    }
 }
 ell(car,grille,[1.307,.331,0],[.022,.105,.235]);ell(car,chrome,[1.321,.245,0],[.017,.021,.250]);
 for(let i=-3;i<=3;i++)line(car,chrome,[[1.326,.252,i*.057],[1.335,.331,i*.057],[1.326,.414,i*.050]],.006);
}
// Modular, original café interior. Every recipe comes from the finite game palette.
function createVenueSet(scene,design){
 const color=(key)=>venueOptions[key][design[key]][1],wall=surface(color('wall'),.68),floor=surface(color('floor'),.61),counter=surface(color('counter'),.4,.03,.25),furniture=surface(color('furniture'),.4),decor=surface(color('decor'),.55),gold=surface('#d0a87c',.3,.65,.3),ivory=surface('#fff4e9',.6);
 scene.background=new THREE.Color(color('wall'));
 const oak=surface('#956e50',.8),chips=[surface('#bd9db7',.8),surface('#f7e6df',.8)];
 box(scene,floor,[0,-.07,0],[20,.1,18]);box(scene,wall,[0,2.5,-3.0],[12,5.5,.2]);box(scene,wall,[-5.6,2.5,0],[.2,5.5,8]);box(scene,wall,[5.6,2.5,0],[.2,5.5,8]);
 // Each floor style has actual geometric detail, not a filter.
 for(let x=-7;x<=7;x++)for(let z=-5;z<=5;z++){
   if(design.floor===2&&((x+z)%2===0))box(scene,ivory,[x*.7,-.012,z*.7],[.69,.012,.69]);
   else if(design.floor===1)box(scene,oak,[x*.58,-.016,z*.7],[.018,.008,.68]);
   else if(design.floor===3){const m=chips[Math.abs(x+z)%2];ell(scene,m,[x*.65,-.012,z*.6],[.07,.009,.05]);}
 }
 const opposite=design.layout===1?-1:1;
 // An inviting café counter with glass pastry case, cups and coffee machine.
 const cx=opposite*2.0,cz=-1.8;
 box(scene,counter,[cx,.58,cz],[2.5,1.16,.85]);box(scene,ivory,[cx,1.18,cz],[2.58,.11,.93]);
 for(let k=-4;k<=4;k++)box(scene,gold,[cx+k*.25,.56,cz+.442],[.015,1.03,.016]);
 box(scene,surface('#907783',.25,.45,.6),[cx+.60,1.49,cz-.05],[.65,.48,.45]);
 for(let k=0;k<3;k++){const xx=cx-.64+k*.19;mesh(scene,geometry.cylinder,ivory,[xx,1.33,cz+.12],[.065,.10,.065]);ring(scene,ivory,[xx+.07,1.32,cz+.12],.041,[0,Math.PI/2,0]);}
 for(let k=0;k<4;k++){ell(scene,surface('#d69c77',.5),[cx-1.0+k*.13,1.29,cz+.23],[.065,.035,.065]);}
 // Window arches and a feature wall.
 for(const x of [-2.25,0,2.25]){
   if(Math.abs(x-cx)<.6)continue;
   const panel=surface(design.layout===1?'#b9d8e7':'#f2deeb',.5,.02,.16);
   box(scene,panel,[x,2.5,-2.85],[1.52,2.1,.08]);
   for(let k of [-1,1])box(scene,gold,[x+k*.77,2.5,-2.79],[.025,2.15,.025]);
   box(scene,gold,[x,2.45,-2.79],[1.52,.02,.025]);box(scene,gold,[x,2.5,-2.79],[.022,2.1,.02]);
 }
 for(let side of [-1,1]){
   const x=side*(design.layout===2?1.8:1.34),z=-.75;
   if(design.furniture===1){box(scene,furniture,[x,.37,z-1.1],[.95,.7,.65]);box(scene,furniture,[x,.88,z-1.45],[.95,.75,.2]);}
   if(design.furniture===2){for(let j of [-1,1]){mesh(scene,geometry.cylinder,gold,[x+j*.40,.39,z],[.025,.71,.025]);mesh(scene,geometry.cylinder,furniture,[x+j*.40,.76,z],[.16,.08,.16]);}}
   else{mesh(scene,geometry.cylinder,gold,[x,.45,z],[.032,.86,.032]);mesh(scene,geometry.cylinder,ivory,[x,.88,z],[.47,.065,.47]);
     for(let j of [-1,1]){mesh(scene,geometry.cylinder,furniture,[x+j*.5,.38,z+.2],[.21,.10,.21]);for(let k of [-1,1])box(scene,gold,[x+j*.5+k*.11,.17,z+.19],[.035,.34,.035]);if(design.furniture===3)box(scene,furniture,[x+j*.5,.69,z+.0],[.33,.40,.08]);}}
   // Decorations and pendant lamps use actual geometry.
   const lamp=surface(color('lighting'),.33,.05,.4);segment(scene,gold,[x,4.05,-.95],[x,3.25,-.95],.016,.016);ell(scene,lamp,[x,3.18,-.95],[.24,.15,.24]);ell(scene,ivory,[x,3.04,-.95],[.085,.034,.085]);
   if(design.decor===0||design.decor===1){shapeLathe(scene,counter,[[.13,0],[.18,.07],[.13,.30],[.17,.4]],[side*2.3,0,-.1],[1,1,1]);for(let k=0;k<6;k++){const a=k*2.4;segment(scene,surface('#759165',.7),[side*2.3,.3,-.1],[side*2.3+Math.cos(a)*.2,.65+k*.045,-.1+Math.sin(a)*.14],.012,.008);ell(scene,decor,[side*2.3+Math.cos(a)*.2,.65+k*.045,-.1+Math.sin(a)*.14],[.07,.09,.05]);}}
   if(design.decor===2||design.decor===4){for(let k=0;k<5;k++){const gx=side*(1.35+k*.17),gy=3.05+.18*Math.sin(k*1.9);if(design.decor===4)mesh(scene,new THREE.ShapeGeometry(heartShape(),20),decor,[gx,gy,-2.72],[.55,.55,1]);else{const star=new THREE.Shape();for(let n=0;n<10;n++){const a=n*Math.PI/5,r=n%2?.045:.10;n?star.lineTo(r*Math.cos(a),r*Math.sin(a)):star.moveTo(r*Math.cos(a),r*Math.sin(a));}star.closePath();mesh(scene,new THREE.ShapeGeometry(star),decor,[gx,gy,-2.72]);}}}
   if(design.decor===3){box(scene,ivory,[side*1.7,2,-2.66],[.8,.06,.25]);for(let k=0;k<6;k++)box(scene,surface(k%2?'#b27b92':'#8899b5',.6),[side*1.7-.29+k*.115,2.16,-2.62],[.10,.28,.17]);}
 }
 const ambient=new THREE.PointLight(color('lighting'),1.1,8,2);ambient.position.set(0,3.3,-1.3);scene.add(ambient);
}
function createSet(scene,look){
 const backdrop=surface(['#efd0e4','#c8afd1','#d5c2ec','#dbc4a8','#c0cde1'][look.scene]??'#ead1e5',.70,0,.06);
 const floor=surface(['#b891b5','#c0a3bd','#b9a4d6','#c49e85','#b0b2c3'][look.scene]??'#c2a6bf',.39,.05,.3);
 const ivory=surface('#fff0eb',.56),gold=surface('#e8c39d',.28,.65,.35);
 if(look.scene===1){rooftop(scene,ivory,gold);}
 else{
  box(scene,floor,[0,-.07,0],[24,.1,20]);
  box(scene,backdrop,[0,2.2,-2.1],[12,7,.20]);
  const panel=surface(new THREE.Color(backdrop.color).lerp(new THREE.Color('#ffffff'),.23),.46);
  for(let k=-2;k<=2;k++){
    box(scene,panel,[k*1.8,2,-1.96],[1.58,3.9,.08]);
    for(let j of [-1,1])box(scene,gold,[k*1.8+j*.78,1.95,-1.88],[.022,3.9,.026]);
    if(look.scene===0||look.scene===2){
      const pts=[];for(let i=0;i<=20;i++){let a=i*Math.PI/20;pts.push([k*1.8+.58*Math.cos(a),2.75+.67*Math.sin(a),-1.83]);}
      line(scene,gold,pts,.017);
      box(scene,ivory,[k*1.8-.58,1.35,-1.83],[.025,2.8,.04]);box(scene,ivory,[k*1.8+.58,1.35,-1.83],[.025,2.8,.04]);
    }
  }
  if(look.scene===4){
    for(let i=-6;i<=6;i++){let h=.8+.45*(Math.sin(i*14)+1);box(scene,surface(i%2?'#8f789a':'#a49cb9',.7),[i*.62,h/2,-1.62],[.58,h,.3]);}
    ell(scene,surface('#ffe3b7',.6),[2.3,3.0,-1.79],[.46,.46,.022]);
  }
  if(look.scene===2||look.scene===3)for(let side of [-1,1]){box(scene,ivory,[side*1.73,.40,-.62],[.55,.79,.5]);ell(scene,gold,[side*1.73,.91,-.60],[.22,.30,.19]);}
  for(let side of [-1,1]){
    const g=new THREE.Group();g.position.set(side*1.44,0,-.4);scene.add(g);
    shapeLathe(g,gold,[[.15,0],[.18,.07],[.14,.32],[.21,.5],[.18,.56]],[0,0,0],[1,1,1]);
    const flower=surface(side===1?'#e78db3':'#efa9d2',.49);
    for(let i=0;i<7;i++){const a=i*2.4,b=.65+i%3*.07,xx=.16*Math.cos(a),zz=.16*Math.sin(a);segment(g,surface('#7c985d',.7),[0,.45,0],[xx,b,zz],.019,.012);for(let j=0;j<5;j++){let z=j*2*Math.PI/5;ell(g,flower,[xx+.056*Math.cos(z),b+.04,zz+.056*Math.sin(z)],[.07,.043,.07]);}ell(g,gold,[xx,b+.07,zz],[.04,.025,.04]);}
  }
 }
 if(look.car>0)editorialCar(scene,look,ivory);
}
let renderer,envMap, bundle, failed=false;
function getRenderer(){
 if(renderer)return renderer;
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 const pmrem=new THREE.PMREMGenerator(renderer);
 const room=new RoomEnvironment();envMap=pmrem.fromScene(room,.04).texture;room.dispose();pmrem.dispose();
 renderer.domElement.addEventListener('webglcontextlost',()=>{failed=true;});
 return renderer;
}
function makeScene(look,shot,style){
 const scene=new THREE.Scene();scene.background=new THREE.Color('#f6dce8');scene.environment=envMap;scene.environmentIntensity=.65;
 const ownerScene=style.venueScene??authoredVenue(style.venueAsset),venue=normalizeVenue(style.venue);if(ownerScene)renderCreatorInterior(scene,ownerScene);else if(venue)createVenueSet(scene,venue);else createSet(scene,look);const doll=createCharacter(scene,look,shot);if(style.emptyVenue)doll.visible=false;
 const hemi=new THREE.HemisphereLight('#fff5ef','#a99b94',.75);scene.add(hemi);
 const lightSettings={Editorial:['#fff0df','#eadffc',2.6], 'Golden hour':['#ffc592','#f7bdd2',3.5], 'Soft pink':['#ffd4e8','#d8bbff',3.3],Runway:['#ffffff','#c6dbff',4.0],Moody:['#f9b8dc','#9c98ff',2.1]};
 const [keyColor,rimColor,intensity]=lightSettings[style.light]??lightSettings.Editorial;
 const key=new THREE.DirectionalLight(keyColor,intensity);key.position.set(-3.5,5.5,4.5);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-4;key.shadow.camera.right=4;key.shadow.camera.top=4;key.shadow.camera.bottom=-3;key.shadow.bias=-.00025;key.shadow.normalBias=.018;key.shadow.radius=4;scene.add(key);
 const fill=new THREE.DirectionalLight('#f2ece9',.85);fill.position.set(3,2,5);scene.add(fill);
 const rim=new THREE.DirectionalLight(rimColor,1.35);rim.position.set(2,4,-3);scene.add(rim);
 const cam=new THREE.PerspectiveCamera(39,450/560,.1,45);const h=style.emptyVenue?1:doll.userData.heightRatio;
 if(style.emptyVenue){cam.position.set(0,2.1,6.8);cam.lookAt(0,1.5,-.6);}
 else if(shot.frame===2){cam.position.set(.15,2.32*h,2.75*h);cam.lookAt(0,2.23*h,0);}
 else if(shot.frame===1){cam.position.set(.18,2.1*h,6.5*h);cam.lookAt(0,1.7*h,-.1);}
 else {cam.position.set(.16,1.94*h,5.18*h);cam.lookAt(0,1.68*h,.01);}
 return {scene,doll,cam,key:JSON.stringify([look,shot.pose,shot.frame,shot.expression??null,style.light,style.venue??null,style.venueAsset??null,style.venueScene??null,Boolean(style.emptyVenue)]),base:doll.rotation.y};
}
function disposeBundle(){
 if(!bundle)return;
 const materials=new Set(),geos=new Set([...Object.values(geometry),...interiorSharedGeometries]);
 bundle.scene.traverse(o=>{if(o.isLight&&o.shadow)o.shadow.dispose();if(o.isInstancedMesh)o.dispose();if(o.isMesh){if(!geos.has(o.geometry))o.geometry.dispose();materials.add(o.material);}});
 materials.forEach(m=>{if(m.map&&m.map!==plushTexture)m.map.dispose();m.dispose();});if(bundle.scene.background?.isTexture)bundle.scene.background.dispose();bundle=null;
}
const filterCSS={ Original:'none',Gloss:'saturate(1.25) contrast(1.07) brightness(1.04)',Dream:'saturate(.88) brightness(1.12) contrast(.90)',Editorial:'contrast(1.18) saturate(.83)',Sunset:'sepia(.21) saturate(1.24) brightness(1.08)',Noir:'grayscale(1) contrast(1.18)',Vintage:'sepia(.38) saturate(.88) contrast(.92)' };
function composite(canvas,source,style){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 ctx.save();ctx.clearRect(0,0,w,h);ctx.filter=filterCSS[style.filter]??'none';ctx.drawImage(source,0,0,w,h);ctx.filter='none';
 // Blend a controlled pigment overlay so the effect works even where canvas.filter is unsupported.
 const overlays={Gloss:['#ed83b9',.11],Dream:['#e6cbff',.15],Editorial:['#5780b0',.05],Sunset:['#ef9864',.13],Vintage:['#c99a70',.17]};
 if(overlays[style.filter]){const [hex,a]=overlays[style.filter];ctx.fillStyle=hex;ctx.globalAlpha=a;ctx.fillRect(0,0,w,h);ctx.globalAlpha=1;}
 if(style.filter==='Noir' && !('filter' in ctx)){const d=ctx.getImageData(0,0,w,h);for(let i=0;i<d.data.length;i+=4){const y=.2126*d.data[i]+.7152*d.data[i+1]+.0722*d.data[i+2];d.data[i]=d.data[i+1]=d.data[i+2]=y;}ctx.putImageData(d,0,0);}
 if(style.effect==='Vignette'||style.effect==='Soft glow'){
  const g=ctx.createRadialGradient(w*.5,h*.43,Math.min(w,h)*.11,w*.5,h*.43,h*.65);
  g.addColorStop(0,style.effect==='Soft glow'?'#fff9ed32':'#0000');g.addColorStop(1,style.effect==='Soft glow'?'#ffb4d647':'#2a10388c');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
 }
 if(style.effect==='Sparkles'||style.effect==='Heart bokeh'){
   for(let i=0;i<24;i++){
     const x=((Math.sin(i*682.1)*4375.49)%1+1)%1*w,y=((Math.sin(i*712.7)*2015.11)%1+1)%1*h;
     if(x>w*.28&&x<w*.72&&y>h*.17&&y<h*.65)continue;
     let r=(.008+((i%5)/550))*w;ctx.fillStyle=i%2?'#fff4efc9':'#ffd7ffb0';ctx.beginPath();
     if(style.effect==='Sparkles'){ctx.moveTo(x,y-r*1.7);ctx.quadraticCurveTo(x+.15*r,y,x+r,y);ctx.quadraticCurveTo(x,y+.15*r,x,y+r*1.7);ctx.quadraticCurveTo(x-.15*r,y,x-r,y);ctx.quadraticCurveTo(x,y-.15*r,x,y-r*1.7);}
     else {ctx.moveTo(x,y+r);ctx.bezierCurveTo(x-3*r,y-r,x-r,y-2*r,x,y-r/2);ctx.bezierCurveTo(x+r,y-2*r,x+3*r,y-r,x,y+r);}
     ctx.fill();
   }
 }
 if(style.effect==='Film grain'){
   ctx.globalAlpha=.16;for(let i=0;i<950;i++){const x=((Math.sin(i*91.5)*3311)%1+1)%1*w,y=((Math.sin(i*57.9)*6679)%1+1)%1*h;ctx.fillStyle=i%2?'#fff':'#30232c';ctx.fillRect(x,y,Math.max(1,w/450),Math.max(1,w/450));}ctx.globalAlpha=1;
 }
 ctx.restore();
}
const radians=d=>d*Math.PI/180;
function animateDoll(b,shot,time,turn){
 const rig=b.doll.userData.rig;
 let m=shot.pose===3?(shot.manual??{}):{};
 if(shot.motion===5&&time>0&&shot.sequence?.length>=2){
   const frames=shot.sequence,p=Math.min(frames.length-1,(time/2.6)*(frames.length-1)),i=Math.min(frames.length-2,Math.floor(p)),f=p-i;
   const smooth=f*f*(3-2*f);m=Object.fromEntries(Object.keys(frames[i]).map(k=>[k,Number(frames[i][k]||0)*(1-smooth)+Number(frames[i+1][k]||0)*smooth]));
 }
 const v=k=>Number(m[k]||0);
 const wave=shot.motion&&time>0?Math.sin(time/2.6*Math.PI):0, beat=Math.sin(time*7),slow=Math.sin(time*2.25);
 let left=v('leftArm'),right=v('rightArm'),le=v('leftElbow'),re=v('rightElbow'),ll=v('leftLeg'),rl=v('rightLeg'),lk=v('leftKnee'),rk=v('rightKnee'),tilt=v('headTilt'),head=v('headTurn'),waist=v('waist'),spin=0;
 if(shot.motion===1){right+=wave*80;re+=wave*(35+beat*20);tilt+=wave*8;}
 if(shot.motion===2){spin=wave*.70;ll+=wave*8;rl-=wave*8;lk+=wave*8;rk+=wave*8;left+=wave*12;right+=wave*15;}
 if(shot.motion===3){right+=wave*60;re+=wave*55;head+=wave*12;tilt-=wave*10;}
 if(shot.motion===4){left+=wave*(15+beat*9);right+=wave*(15-beat*9);waist+=wave*8*beat;tilt+=wave*8*beat;}
 rig.leftArm.rotation.z=radians(-left);rig.rightArm.rotation.z=radians(right);
 rig.leftElbow.rotation.z=radians(-le);rig.rightElbow.rotation.z=radians(re);
 rig.leftLeg.rotation.z=radians(-ll);rig.rightLeg.rotation.z=radians(rl);
 rig.leftKnee.rotation.x=radians(lk);rig.rightKnee.rotation.x=radians(rk);
 rig.headTilt.rotation.z=radians(tilt);rig.headTurn.rotation.y=radians(head);
 rig.waist.rotation.z=radians(waist);rig.waist.rotation.y=radians(v('waistTurn'));rig.waist.rotation.x=radians(v('waistLean'));
 rig.headTilt.rotation.x=radians(v('headNod'));
 rig.leftArm.rotation.x=radians(-v('leftArmForward'));rig.rightArm.rotation.x=radians(-v('rightArmForward'));
 rig.leftElbow.rotation.x=radians(-v('leftElbowBend'));rig.rightElbow.rotation.x=radians(-v('rightElbowBend'));
 rig.leftWrist.rotation.z=radians(v('leftWrist'));rig.rightWrist.rotation.z=radians(v('rightWrist'));
 rig.leftLeg.rotation.x=radians(-v('leftLegForward'));rig.rightLeg.rotation.x=radians(-v('rightLegForward'));
 b.doll.rotation.y=b.base+slow*.095+spin+turn;
 const skirt=b.doll.userData.skirt,lowerBody=b.doll.userData.lowerBody;
 if(skirt&&lowerBody){
   b.doll.updateMatrixWorld(true);
   const left=lowerBody.worldToLocal(rig.leftKnee.getWorldPosition(new THREE.Vector3())),right=lowerBody.worldToLocal(rig.rightKnee.getWorldPosition(new THREE.Vector3()));
   skirt.update(left,right);
 }
}
export function poseHandles(){
 if(!bundle)return {};
 bundle.doll.updateMatrixWorld(true);bundle.cam.updateMatrixWorld(true);
 const out={};for(const [key,joint] of Object.entries(bundle.doll.userData.rig)){
  if(key==='headTurn')continue;
  const p=joint.getWorldPosition(new THREE.Vector3()).project(bundle.cam);
  out[key]=[(p.x*.5+.5)*100,(-p.y*.5+.5)*100];
 }return out;
}
/** Draw one actual three-dimensional frame into the same capture surface used by Profile, Studio and shared recipe posts. */
export function drawPhoto(canvas,input,time=0,shot=defaultShot,style={}){
 if(!canvas)return false;
 const look={...defaultLook,...input};
 const cleanStyle={filter:'Original',effect:'None',light:'Editorial',...style};
 if(cleanStyle.venueAsset&&!authoredVenue(cleanStyle.venueAsset)){
   const c=canvas.getContext('2d');c.fillStyle='#e9dce8';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#6d526d';c.font='20px sans-serif';c.textAlign='center';c.fillText('Venue unavailable',canvas.width/2,canvas.height/2);return false;
 }
 try {
  if(failed)throw new Error('3D unavailable');
  const r=getRenderer(),key=JSON.stringify([look,shot.pose,shot.frame,shot.expression??null,cleanStyle.light,cleanStyle.venue??null,cleanStyle.venueAsset??null,cleanStyle.venueScene??null,Boolean(cleanStyle.emptyVenue)]);
  if(!bundle||bundle.key!==key){disposeBundle();bundle=makeScene(look,shot,cleanStyle);}
  if(r.domElement.width!==canvas.width||r.domElement.height!==canvas.height){r.setSize(canvas.width,canvas.height,false);}
  bundle.cam.aspect=canvas.width/canvas.height;bundle.cam.updateProjectionMatrix();
  animateDoll(bundle,shot,time,(cleanStyle.previewTurn||0)+radians(shot.turn??0));
  r.render(bundle.scene,bundle.cam);
  composite(canvas,r.domElement,cleanStyle);
  return true;
 } catch(error) {
  failed=true;
  const tmp=document.createElement('canvas');tmp.width=canvas.width;tmp.height=canvas.height;
  drawFlat(tmp,look,time,shot);composite(canvas,tmp,cleanStyle);
  return false;
 }
}
