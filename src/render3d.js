import * as THREE from 'three';
import {makeTop,makeSleeve,makeSkirt,makeTrouserYoke,editorialCoat,editorialBodice,coatFuzz,makeMidriff} from './garments.js';
import {makeFabricMaterial,softenFabricForPhoto} from './fabric-material.js';
import {makeFootwear,makeHandbag,makeEyewear} from './accessories.js';
import {necklaceChainPoints} from './necklace-fit.js';
import {legCoverage} from './clothing-coverage.js';
import {makeEditorialHead} from './editorial-face.js';
import {makeVroidHead} from './vroid-face.js';
import {makeAnatomicalHand} from './anatomical-hands.js';
import {fittedSkinLeg} from './leg-mesh.js';
import {renderAuthoredLongHair} from './editorial-hair.js';
import {authoredVenue,renderCreatorInterior,interiorSharedGeometries} from './creator-interiors.js';
import {venueOptions,normalizeVenue} from '../public/creations.js';
import { renderMagazine } from './photo-finish.js';
import { renderFinish } from './render-finish.js';
import {animatePet,createLegacyPet,createPet,createPetSeat} from './render-pet.js';
import { lightSettings } from './render-lighting.js';
import { smoothPhotoMesh } from './photo-mesh.js';
import { dollProportions } from './doll-proportions.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clothes, defaultLook, defaultShot, lookColor, morph, expressionFor, sequencePose, fashionMotion, fashionRootMotion, draw as drawFlat } from '../public/studio.js';
export { photoFilters, photoEffects, lightPresets, photoFinishes } from '../public/safe-content.js';
import {applyEditorialPreset,gradePixels,validGrade} from '../public/photo-grade.js';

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
function sculptLimb(parent,material,a,b,start,end,kind='leg'){
 const A=V(...a),B=V(...b),axis=B.clone().sub(A),len=axis.length(),points=[];
 const profile=kind==='calf'?[[0,1],[.13,1.08],[.35,1.12],[.55,1.02],[.78,.90],[1,1]]:kind==='arm'?[[0,1],[.16,1.07],[.45,1.01],[.72,.97],[1,1]]:[[0,1],[.15,1.06],[.34,1.07],[.60,1.04],[.84,.94],[1,1]];
 for(let i=0;i<=48;i++){const t=i/48;let j=profile.findIndex(x=>x[0]>=t);if(j<1)j=1;const f=(t-profile[j-1][0])/(profile[j][0]-profile[j-1][0]),k=f*f*(3-2*f),bulge=THREE.MathUtils.lerp(profile[j-1][1],profile[j][1],k);points.push(new THREE.Vector2(THREE.MathUtils.lerp(start,end,t)*bulge,t*len));}
 const g=new THREE.LatheGeometry(points,48);g.scale(1,1,kind==='arm'?.87:.91);const m=mesh(parent,g,material,A.toArray());m.quaternion.setFromUnitVectors(V(0,1,0),axis.normalize());return m;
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
function fabricSurface(color,fabric=0,pattern=0){
 const m=makeFabricMaterial(color,fabric);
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
 const m=surface(color,.95,0,.01);m.bumpMap=plushTexture;m.bumpScale=.007;m.sheen=1;m.sheenColor.set('#ef8cb6');m.sheenRoughness=.60;return m;
}
// Small instanced tufts follow the curved jacket rather than painting a flat texture.
function plushVolume(parent,material,pos,scale,rotation=[0,0,0],density=600){
 const g=new THREE.Group();g.position.set(...pos);g.rotation.set(...rotation);parent.add(g);
 ell(g,material,[0,0,0],scale);
 density*=6;
 const tuftPath=new THREE.CatmullRomCurve3([V(0,0,0),V(.12,.02,.35),V(.30,.12,.58)]);
 const fiberGeo=new THREE.TubeGeometry(tuftPath,3,.055,3,false);
 const fibers=new THREE.InstancedMesh(fiberGeo,surface(material.color,.86,0,.025),density);
 fibers.castShadow=false;fibers.receiveShadow=true;
 const dummy=new THREE.Object3D(),dir=new THREE.Vector3(),q=new THREE.Quaternion();
 for(let i=0;i<density;i++){
    const t=(i+.5+.35*Math.sin(i*9.17))/density,y=1-2*t,r=Math.sqrt(Math.max(0,1-y*y)),phi=i*2.39996323+.08*Math.sin(i*31.7),x=r*Math.cos(phi),z=r*Math.sin(phi);
    dir.set(x/scale[0],y/scale[1],z/scale[2]).normalize();
    dummy.position.set(x*scale[0],y*scale[1],z*scale[2]).addScaledVector(dir,.005);
    q.setFromUnitVectors(V(0,0,1),dir);dummy.quaternion.copy(q);
    const v=.94+.06*Math.sin(i*17.41),l=.014+.009*(.5+.5*Math.sin(i*8.13));
    dummy.scale.set(.025*v,.020*v,l);dummy.updateMatrix();fibers.setMatrixAt(i,dummy.matrix);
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
function hairStyle(root,look,faceCenter,proportions){
 const hair=surface(selected('hair',look),.42,0,.27);
 const reflected=new THREE.Color(selected('hair',look)).lerp(new THREE.Color('#a28c79'),.09);
 const shine=surface(reflected,.48,0,.25), dark=surface(new THREE.Color(selected('hair',look)).multiplyScalar(.67),.35);
 const [x,y,z]=faceCenter;
 const hairRoot=new THREE.Group();hairRoot.name='collar-clearance-hair';
 root.add(hairRoot);
 renderAuthoredLongHair(hairRoot,look,proportions?.head??1,proportions?.bodyWidth??1);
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
 if(look.headwear===3){const m=surface('#f6d295',.18,.78,.65),lift=look.hairstyle>=9?.085+Math.max(0,morph(look,'hairVolumeMorph'))*.025:0,front=look.hairstyle>=9?.10:0;line(root,m,[[-.28,y+.25+lift,z+.17+front],[0,y+.41+lift,z+.24+front],[.28,y+.25+lift,z+.17+front]],.023);for(let i=-2;i<=2;i++)ell(root,m,[i*.073,y+.32+.04*(2-Math.abs(i))+lift,z+.24+front],[.029,.07,.022]);}
 if(look.headwear===4)line(root,surface('#e1b7e5',.28),[[-.43,y+.12,z+.05],[-.28,y+.36,z+.13],[0,y+.45,z+.11],[.28,y+.36,z+.13],[.43,y+.12,z+.05]],.045);
 if(look.headwear===5)for(let side of [-1,1]){mesh(root,new THREE.ConeGeometry(.13,.28,3),surface('#ad79b0'),[side*.28,y+.49,z+.01],[1,1,.45],[0,0,side*-.22]);mesh(root,new THREE.ConeGeometry(.08,.18,3),surface('#f5b4d5'),[side*.28,y+.49,z+.048],[1,1,.35],[0,0,side*-.22]);}
 if(look.headwear===7){const m=surface('#e9d8c3',.2,.15,.5);for(let i=0;i<4;i++)ell(root,m,[x-.32+i*.045,y+.30+i*.022,z+.29],[.025,.025,.018]);}
 if(look.headwear===8){const m=surface('#e3b963',.22,.7,.5);for(let i=0;i<5;i++){const a=i*Math.PI*2/5;line(root,m,[[x-.29,y+.31,z+.30],[x-.29+Math.cos(a)*.075,y+.31+Math.sin(a)*.075,z+.30]],.012);}}
}
function markProduct(parent,from,slot,active,exclude=[]){
 if(active!==slot)return;
 for(const child of parent.children.slice(from))child.traverse(o=>{if(o.isMesh&&!exclude.includes(o.material))o.userData.productSlot=slot;});
}
export function createCharacter(scene,look,shot,productSlot=null){
 const root=new THREE.Group(); scene.add(root);
 const v=k=>morph(look,k),expression=expressionFor(look,shot),ex=k=>morph(expression,k),proportions=dollProportions(look,Boolean(productSlot));root.userData.proportions=proportions;root.userData.handPreviewSide=look.bag>0&&!look.phone?'right':'left';
 const shoulderFactor=(1+v('shoulderMorph')*.25)*proportions.bodyWidth,hipFactor=(1+v('hipMorph')*.25)*proportions.bodyWidth,legFactor=(1+v('legMorph')*.18)*proportions.legs;
 const heightFactor=1+v('heightMorph')*.18,widthFactor=1+v('widthMorph')*.24;
 const lowerBody=new THREE.Group();root.add(lowerBody);lowerBody.scale.set(hipFactor,legFactor,proportions.bodyWidth);const rig={};root.userData.rig=rig;const trunk=pivot(root,[0,1.6,0]);rig.waist=trunk.joint;const body=new THREE.Group();trunk.content.add(body);body.scale.set(shoulderFactor,1,proportions.bodyWidth);trunk.joint.scale.y=proportions.torso;trunk.joint.position.y+=1.6*(legFactor-1);const headPivot=pivot(trunk.content,[0,2.42,0]);rig.headTilt=headPivot.joint;rig.headTurn=headPivot.joint;const neckRoot=headPivot.content;
 // Keep the neck and articulated pivot full size, while the head and all its
 // accessories share a proportional transform. This avoids oversized toy heads.
 const headRoot=new THREE.Group(),headX=.84*proportions.head*([1,1.08,.95,1.03,1.05][look.faceShape]??1)*(1+v('faceWidthMorph')*.28),headY=.75*proportions.head/proportions.torso*([1,.94,1.07,.98,.96][look.faceShape]??1)*(1+v('faceLengthMorph')*.23);
 headRoot.scale.set(headX,headY,.77*proportions.head);
 headRoot.position.set(0,2.48*(1-headY)+.012-(proportions.head-1)*.13-(look.faceModel===2?.065:0),0);neckRoot.add(headRoot);root.userData.profileHead=headRoot;
 const skin=surface(selected('skin',look),.73,0,.035), skinWarm=surface(new THREE.Color(selected('skin',look)).lerp(new THREE.Color('#c48776'),.18),.78,0,.015);
 const white=surface('#eee5dd',.42,0,.14), black=surface('#302520',.65,0,.03), iris=surface(selected('eyeColor',look),.35,0,.28), pupil=surface('#201b18',.26,0,.30);
 const gold=surface('#ffd18a',.20,.94,.5), silver=surface('#dbdcef',.18,.9,.55), pearl=surface('#fff0dd',.20,.25,.75);
 const topColor=selected('top',look), bottomColor=selected('bottom',look);
 const couture=look.top===5;
 const coatMaterial=couture?plushMaterial(look.topColor?topColor:'#ce4b86'):null;
 const top=fabricSurface(couture&&!look.topColor?'#b94380':topColor,look.topFabric||([2,6].includes(look.top)?4:look.top===8?5:look.top===5?2:1),look.topPrint);
 const trim=surface(look.trimColor?selected('trimColor',look):new THREE.Color(topColor).lerp(new THREE.Color('#fff3ec'),.27),.71,0,.04);
 const bottom=fabricSurface(bottomColor,look.bottomFabric||(look.bottom===1||look.bottom===8?5:look.bottom===4?2:1),look.bottomPrint);
 const faceWidth=[1,1.13,.89,1.05,1.11][look.faceShape]??1,faceHeight=[1,.93,1.10,.97,.96][look.faceShape]??1;
 const brow=look.browColor?surface(selected('browColor',look),.3):black;
 const blushMat=look.blush===0?skinWarm:surface(['#c96f86','#e9a1b2','#df946c','#dc699d','#c96f86'][look.blush],.54);
 const eyeScale=[1,.83,1.12,1.28][look.eyeSize]??1,eyeVertical=[1,1.15,.82,.91,.63][look.eyeShape]??1,spacing=([1,.82,1.19][look.eyeSpacing]??1)*(1+v('eyeSpacingMorph')*.27);
 const feature=(origin,scale,tilt=0)=>{const p=pivot(headRoot,origin);p.joint.scale.set(...scale);p.joint.rotation.z=tilt;return p.content;};

 // The sculpted CC0 mesh and real shape targets are separate from the outfit renderer.
 const head=[0,2.78,.025];
 if(!productSlot)(look.faceModel===2?makeVroidHead:makeEditorialHead)(headRoot,look,shot,proportions.neckFit);
 if(!productSlot||productSlot==='hairstyle'||productSlot==='extra'){const hairStart=headRoot.children.length;hairStyle(headRoot,look,head,proportions);markProduct(headRoot,hairStart,productSlot,productSlot);}
 // Head rotates slightly as a single pose; model clothes are layered silhouettes.
 const waistFactor=1+v('waistMorph')*.31;if(couture)editorialBodice(body,top,trim,skin,{fit:v('topFitMorph'),length:v('topLengthMorph'),waist:waistFactor,fold:v('topFoldMorph'),neckline:look.neckline});else makeTop(body,top,trim,{kind:look.top,fit:v('topFitMorph'),length:v('topLengthMorph'),waist:waistFactor,fold:v('topFoldMorph'),neckline:look.neckline});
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
   // Continuous open-panel tailored coat, with fine fibers anchored to its surface.
   const cuff=surface('#c76091',.85,0,.04), coat=editorialCoat(body,coatMaterial,cuff,{fold:v('topFoldMorph'),fit:v('topFitMorph'),length:v('topLengthMorph')});
   coatFuzz(coat,coatMaterial.color,17000);
   for(const side of [-1,1])for(const [x,y,z,a] of [[.34,2.04,.195,.95],[.31,1.73,.21,.95],[.40,1.44,.22,1.03],[.42,1.05,.26,1.05]])cherryPin(body,side*x,y,z,a);

 }
 markProduct(body,0,'top',productSlot,[skin]);
 const skirt=[3,4,5,6].includes(look.bottom),shorts=look.bottom===8;
 makeMidriff(body,skin,look,{waist:waistFactor,hipRatio:hipFactor/shoulderFactor});
 let fabricSkirt;
 if(skirt){
   const baseLength=look.skirtLength===1?.30:look.skirtLength===2?.64:look.skirtLength===3?1.02:look.bottom===6?.67:.42;
   const length=Math.max(.28,Math.min(1.16,baseLength+v('skirtHemMorph')*.27));
   fabricSkirt=makeSkirt(lowerBody,bottom,trim,{length,flare:v('skirtFlareMorph'),fold:v('bottomFoldMorph'),kind:look.bottom});
   root.userData.skirt=fabricSkirt;root.userData.lowerBody=lowerBody;
 } else makeTrouserYoke(lowerBody,bottom,trim,{width:1+v('pantWidthMorph')*.28,shorts});
 markProduct(lowerBody,0,'bottom',productSlot,[skin]);
 const hipY=1.58;
 for(let side of [-1,1]){
   const hip=[side*.118,hipY,0], knee=[side*(shot.pose===2?.11:.14),.91,side===1?.015:-.025], ankle=[side*(shot.pose===2?.15:.19),.29,side===1?.10:-.04];
   const label=side===-1?'left':'right',leg=pivot(lowerBody,hip),shin=pivot(leg.content,knee);
   rig[label+'Leg']=leg.joint;rig[label+'Knee']=shin.joint;
   const upper=leg.content,lower=shin.content,pant=skirt?skin:bottom;
   if(fabricSkirt)(fabricSkirt.ankles??=[]).push({group:lower,point:new THREE.Vector3(...ankle)});
   const wide=(look.legFit===2||look.bottom===7?1.5:look.legFit===1?.78:1)*(1+v('pantWidthMorph')*.28),flare=look.legFit===3?1.8*(1+v('pantWidthMorph')*.28):wide;
   const coverage=legCoverage(look,hip,knee,ankle);
   if(shorts||skirt){
     const start=shorts?hip.map((x,i)=>x*.55+knee[i]*.45):hip;
     if(shorts){const end=coverage.part(hip,start,.125,.10);if(end)makeSleeve(upper,bottom,trim,hip,end.point,{start:.125,end:end.radius,fold:v('bottomFoldMorph'),cuff:true});}
     const exposed=coverage.part(start,knee,shorts?.095:.125,.084),calf=coverage.lower(.083,.055);
     if(exposed&&calf&&coverage.kneeVisible)fittedSkinLeg(lowerBody,skin,root,leg.joint,shin.joint,start,knee,calf.point,shorts?.095:.125,calf.radius);
     else {if(exposed)sculptLimb(upper,skin,start,exposed.point,shorts?.095:.125,exposed.radius);if(calf)sculptLimb(lower,skin,knee,calf.point,.083,calf.radius,'calf');}
   }else{
     const thigh=coverage.upper(.126*wide,.09*wide),calf=coverage.lower(.09*wide,.069*flare);
     if(thigh){makeSleeve(upper,pant,trim,hip,thigh.point,{start:.126*wide,end:thigh.radius,fold:v('bottomFoldMorph'),phase:side});if(thigh.point[1]<1.5)line(upper,trim,[[hip[0]+side*.07,1.5,.07],[thigh.point[0]+side*.055,thigh.point[1]+.018,.07]],.006);}
     if(coverage.kneeVisible)ell(lower,pant,knee,[.092*wide,.08,.085*wide]);
     if(calf){makeSleeve(lower,pant,trim,knee,calf.point,{start:.09*wide,end:calf.radius,fold:v('bottomFoldMorph'),phase:side+.7,cuff:!coverage.shaft});if(calf.point[1]<.89)line(lower,trim,[[knee[0]+side*.055,.90,.07],[calf.point[0]+side*.025,calf.point[1]+.018,.06]],.006);}
   }
   markProduct(upper,0,'bottom',productSlot,[skin]);
   const lowerStart=lower.children.length,upperStart=upper.children.length;makeFootwear(lower,ankle,side,look,{knee,hip,upper,skin:productSlot?null:skin});
   markProduct(lower,lowerStart,'shoes',productSlot);markProduct(upper,upperStart,'shoes',productSlot);
 }
 // Bent arms built from posed joints, glossy cuffs and fingers instead of flat limbs.
 for(let side of [-1,1]){
   const shoulder=[side*.275,2.14,0], raised=side===1 && shot.pose===1;
   const elbow=raised?[.40,1.94,.11]:[side*.37,1.79,.06];
   const wrist=raised?[.42,2.43,.31]:shot.pose===2?[side*.25,1.64,.22]:[side*.31,1.41,.17];
   const label=side===-1?'left':'right',arm=pivot(body,shoulder),fore=pivot(arm.content,elbow),upper=arm.content,lower=fore.content;
   rig[label+'Arm']=arm.joint;rig[label+'Elbow']=fore.joint;arm.joint.scale.x=1+v('armMorph')*.33;arm.joint.scale.z=1+v('armMorph')*.33;
   const short=look.sleeveCut===1||look.sleeveCut===2||look.sleeveCut===4;
   const bare=short||(!look.sleeveCut&&look.top===3);
   if(!couture)ell(upper,look.sleeveCut===4?skin:top,[shoulder[0],shoulder[1]-.035,shoulder[2]],[.108,.145,.112],[0,0,side*.16]);
   if(look.sleeveCut===2||look.top===7)ell(upper,top,[side*.315,1.98,.01],[.127,.17,.13],[0,0,side*.24]);

   const sleeveFit=v('sleeveWidthMorph'),sleeveLength=v('sleeveLengthMorph');
   if(couture&&look.sleeveCut===0){
     const u=makeSleeve(upper,coatMaterial,coatMaterial,shoulder,elbow,{start:.155,end:.195,puff:.075,fit:sleeveFit,fold:v('topFoldMorph'),phase:side});
     const l=makeSleeve(lower,coatMaterial,coatMaterial,elbow,wrist,{start:.197,end:.132,puff:.065,fit:sleeveFit,fold:v('topFoldMorph'),phase:side+.8,cuff:true});
     coatFuzz(u,coatMaterial.color,2500);coatFuzz(l,coatMaterial.color,2300);
   }
   else if(look.sleeveCut===4){sculptLimb(upper,skin,shoulder,elbow,.103,.083,'arm');sculptLimb(lower,skin,elbow,wrist,.074,.043,'arm');}
   else {
     const end=bare?shoulder.map((x,i)=>x+(elbow[i]-x)*(.50+sleeveLength*.23)):elbow;
     makeSleeve(upper,top,trim,shoulder,end,{start:.115,end:bare?.096:.091,fit:sleeveFit,fold:v('topFoldMorph'),phase:side,cuff:bare});
     if(bare){segment(upper,skin,end,elbow,.09,.083);sculptLimb(lower,skin,elbow,wrist,.074,.043,'arm');}
     else {
       const armLength=V(...wrist).distanceTo(V(...elbow));
       const braceletInset=side===-1&&look.accessory===5?.085:0;
       const hemFraction=Math.min(1-Math.max(0,-sleeveLength)*.35,1-braceletInset/armLength);
       const hem=elbow.map((x,i)=>x+(wrist[i]-x)*hemFraction);
       ell(lower,top,elbow,[.092,.081,.092]);
       // Clear the .043 wrist or the .057 exposed forearm at a raised hem,
       // including the ellipse and fabric folds at the edge.
       const clearance=hemFraction<1?.066:.052;
       const cuffRadius=Math.max(.060,clearance/(1+sleeveFit*.33));
       const forearmSleeve=makeSleeve(lower,top,trim,elbow,hem,{start:.09,end:cuffRadius,fit:sleeveFit,fold:v('topFoldMorph'),phase:side+.6,cuff:true});forearmSleeve.name=label+'-forearm-sleeve';
       if(hemFraction<1)segment(lower,skin,hem,wrist,.057,.043);
     }
   }
   if(!couture){const elbowCover=ell(lower,bare?skin:top,elbow,[.081,.08,.080]);elbowCover.name=label+'-elbow-cover';}
   markProduct(upper,0,'top',productSlot,[skin]);
   const wristPivot=pivot(lower,wrist),handRoot=wristPivot.content;rig[label+'Wrist']=wristPivot.joint;
   if(side===-1&&look.accessory===5){
     const axis=V(...elbow).sub(V(...wrist)).normalize(),center=V(...wrist).addScaledVector(axis,.035);
     const bracelet=ring(handRoot,silver,center.toArray(),.058);
     bracelet.name='wrist-bracelet';
     bracelet.quaternion.setFromUnitVectors(V(0,0,1),axis);
   }
   const held=side===1&&look.phone>0?'phone':side===-1&&look.bag>0?'bag':'none';
   const fittedHand=makeAnatomicalHand(handRoot,skin,wrist,elbow,side,look,proportions.hands,held);
   wristPivot.joint.userData.updateHand=fittedHand.updateWrist;
   const grip=fittedHand.grip;
   if(side===1 && look.phone>0){const ph=surface(selected('phone',look),.20,.32,.8);box(handRoot,ph,[grip[0]+.026,grip[1]+.015,grip[2]+.032],[.126,.206,.022],[0,0,-.18]);box(handRoot,black,[grip[0]+.026,grip[1]+.015,grip[2]+.046],[.108,.182,.008],[0,0,-.18]);}
   if(side===-1&&look.bag>0){const at=handRoot.children.length;root.userData.handbag=makeHandbag(handRoot,[grip[0],grip[1]-.012,grip[2]-.021],look);markProduct(handRoot,at,'bag',productSlot);}
 }
 // Game accessory selections; each uses the same character identity.
 const glassesStart=headRoot.children.length;
 if(look.glasses===2||(look.glasses===0&&look.accessory===6)){makeEyewear(headRoot,{...look,glasses:2},faceWidth,spacing);if(look.earrings===0&&look.accessory===6)for(let s of [-1,1])cherryPin(headRoot,s*.411,2.60,.14,.65);}
 else if(look.glasses===0&&look.accessory===1)makeEyewear(headRoot,{...look,glasses:3},faceWidth,spacing);
 else if(look.glasses>0)makeEyewear(headRoot,look,faceWidth,spacing);

 markProduct(headRoot,glassesStart,'glasses',productSlot);
 const earringsStart=headRoot.children.length;
 const earringMetal=look.earringColor?surface(lookColor('earringColor',look),.22,.68,.35):gold;
 const earringScale=1+v('earringSizeMorph')*.45,drop=.066*(1+v('earringDropMorph')*.65);
 const hoops=look.earrings===4||(look.earrings===0&&![1,6].includes(look.accessory)&&(look.accessory===2||look.extra>=1));
 for(const side of [-1,1]){
   const x=side*(productSlot==='earrings'?.155:look.faceModel===2?.325:.411),y=look.faceModel===2&&!productSlot?2.65:2.615,z=look.faceModel===2&&!productSlot?-.015:.15;
   if(hoops){ring(headRoot,earringMetal,[x,y-drop*.5,z],.067*earringScale);continue;}
   if(look.earrings===6){ell(headRoot,earringMetal,[x,y,z],[.022*earringScale,.022*earringScale,.015]);line(headRoot,earringMetal,[[x,y-.02,z],[x,y-drop,z]],.006);ell(headRoot,look.earringColor?earringMetal:pearl,[x,y-drop-.025*earringScale,z],[.029*earringScale,.038*earringScale,.024*earringScale]);continue;}
   if(look.earrings===7){ell(headRoot,earringMetal,[x,y,z],[.024*earringScale,.024*earringScale,.015]);for(let i=0;i<8;i++){const a=i*Math.PI/4;line(headRoot,earringMetal,[[x+Math.cos(a)*.028*earringScale,y+Math.sin(a)*.028*earringScale,z],[x+Math.cos(a)*.065*earringScale,y+Math.sin(a)*.065*earringScale,z]],.006);}continue;}
   if(look.earrings<1||look.earrings>3)continue;
   ell(headRoot,look.earrings===1&&!look.earringColor?pearl:earringMetal,[x,y,z],[.038*earringScale,.038*earringScale,.025*earringScale]);
   if(look.earrings>1){
     line(headRoot,earringMetal,[[x,y-.02,z],[x,y-drop,z]],.008);
     let shape;
     if(look.earrings===2){shape=new THREE.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.035:.071,px=Math.cos(a)*r,py=Math.sin(a)*r;if(i===0)shape.moveTo(px,py);else shape.lineTo(px,py);}shape.closePath();}
     else shape=heartShape();
     mesh(headRoot,new THREE.ExtrudeGeometry(shape,{depth:.02,bevelEnabled:true,bevelSize:.005,bevelThickness:.005,bevelSegments:2}),look.earrings===3&&!look.earringColor?surface('#d992b8',.22,.3,.7):earringMetal,[x,y-drop-.026,z],[earringScale*(look.earrings===3?.38:.72),earringScale*(look.earrings===3?.38:.72),earringScale]);
   }
 }
 markProduct(headRoot,earringsStart,'earrings',productSlot);
 const necklaceStart=body.children.length,necklaceMetal=look.necklaceColor?surface(lookColor('necklaceColor',look),.22,.65,.45):gold;
 const length=1+v('necklaceLengthMorph')*.58,pendantScale=1+v('pendantSizeMorph')*.48;
 if(look.necklace===1||(look.necklace===0&&(look.accessory===4||look.extra>=2||couture))) {for(let i=0;i<17;i++){let a=(i-8)*Math.PI/17;ell(body,look.necklaceColor?necklaceMetal:pearl,[.114*Math.sin(a),2.34-.039*length*Math.cos(a),.090+.045*Math.cos(a)],[.019,.019,.019]);}}
 if(look.necklace===2||look.necklace===3){
   const y=2.34-.10*length,chain=new THREE.CatmullRomCurve3([V(-.10,2.34,.115),V(-.06,y+.035,.175),V(0,y,.20),V(.06,y+.035,.175),V(.10,2.34,.115)]);for(let i=0;i<=22;i++){const t=i/22,point=chain.getPointAt(t),tan=chain.getTangentAt(t);ring(body,necklaceMetal,point.toArray(),.013,[0,i%2?Math.PI*.43:0,Math.atan2(tan.y,tan.x)]);}
   if(look.necklace===2)mesh(body,new THREE.ShapeGeometry(heartShape(),20),look.necklaceColor?necklaceMetal:surface('#e0a0c5',.19,.25,.8),[0,y-.02,.21],[.4*pendantScale,.4*pendantScale,1]);
 }
 if(look.necklace===5||look.necklace===6){
   line(body,necklaceMetal,necklaceChainPoints(.10*length),.006);
   if(look.necklace===5)line(body,necklaceMetal,necklaceChainPoints(.15*length,true),.008);
   else ell(body,look.necklaceColor?necklaceMetal:pearl,[0,2.34-.10*length-.025*pendantScale,.214],[.025*pendantScale,.034*pendantScale,.018*pendantScale]);
 }
 markProduct(body,necklaceStart,'necklace',productSlot);
 if(look.accessory===3){ring(body,surface('#e8a1c9',.35,.05,.3),[0,2.34,.02],.12,[Math.PI/2,0,0]);line(body,trim,[[.07,2.30,.1],[.14,2.2,.15],[.22,2.12,.10]],.045);}
 const scales=[[1,1],[.94,.94],[.96,1.08],[1.08,.98]][look.bodyStyle]??[1,1];root.scale.set(scales[0]*widthFactor,scales[1]*heightFactor,scales[0]*widthFactor);root.userData.heightRatio=scales[1]*heightFactor*(1+(legFactor-1)*.40+(proportions.torso-1)*.22+(proportions.head-1)*.22);
 // Head proportions can change independently of the fitted wardrobe.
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
// Modular, original cafÃ© interior. Every recipe comes from the finite game palette.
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
 // An inviting cafÃ© counter with glass pastry case, cups and coffee machine.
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
let renderer, environment, bundle, rendererUnavailable=false;
const interruptedPreviews=new Map();

function restorePreviews(){
 disposeBundle();
 environment?.dispose();
 environment=undefined;
 const previews=[...interruptedPreviews];
 interruptedPreviews.clear();
 for(const [canvas, redraw] of previews){
  if(canvas.isConnected&&redraw())canvas.dispatchEvent(new Event('previewrestored',{bubbles:true}));
 }
}

function getRenderer(){
 if(rendererUnavailable)throw new Error('3D unavailable');
 if(!renderer){
  try{
   renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
  }catch(error){
   rendererUnavailable=true;
   throw error;
  }
  renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.87;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.domElement.addEventListener('webglcontextrestored',restorePreviews);
 }
 if(renderer.getContext().isContextLost())throw new Error('3D context lost');
 if(!environment){
  const pmrem=new THREE.PMREMGenerator(renderer);
  const room=new RoomEnvironment();
  try{
   environment=pmrem.fromScene(room,.04);
  }finally{
   room.dispose();
   pmrem.dispose();
  }
 }
 return renderer;
}
function makeScene(look,shot,style){
 const scene=new THREE.Scene();scene.background=new THREE.Color('#f6dce8');scene.environment=environment.texture;scene.environmentIntensity=.50;
 const ownerScene=style.venueScene??authoredVenue(style.venueAsset),venue=normalizeVenue(style.venue);if(ownerScene)renderCreatorInterior(scene,ownerScene);else if(venue)createVenueSet(scene,venue);else createSet(scene,look);const doll=createCharacter(scene,look,shot);if(style.emptyVenue)doll.visible=false;
 const pet=style.pet?(style.petCapture?createPet(style.pet,style.petCapture.pose):createLegacyPet(style.pet)):null;
 if(pet){pet.position.set(.65,0,.25);scene.add(pet);}
 const petSeat=pet&&style.petCapture?.position==='lap'?createPetSeat():null;
 if(petSeat){
  const height=doll.userData.heightRatio;
  doll.position.y=-.57*height;
  petSeat.position.set(0,.83*height,-.13);
  petSeat.scale.setScalar(height);
  scene.add(petSeat);
 }
 const hemi=new THREE.HemisphereLight('#fff1e4','#9c8284',.43);scene.add(hemi);
 const [keyColor,rimColor,intensity]=lightSettings[style.light]??lightSettings.Editorial;
 const key=new THREE.DirectionalLight(keyColor,intensity);key.position.set(-3,6,5);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-4;key.shadow.camera.right=4;key.shadow.camera.top=4;key.shadow.camera.bottom=-3;key.shadow.bias=-.00025;key.shadow.normalBias=.018;key.shadow.radius=4;scene.add(key);
 const fill=new THREE.DirectionalLight('#f5f0ee',.65);fill.position.set(3.5,2.5,5);scene.add(fill);
 const rim=new THREE.DirectionalLight(rimColor,1.15);rim.position.set(2,4,-3);scene.add(rim);
 const frame=pet?1:shot.frame;
 const cam=new THREE.PerspectiveCamera(style.emptyVenue?39:frame===2?45:frame===1?28:32,450/560,.1,45);const h=style.emptyVenue?1:doll.userData.heightRatio;
 if(style.emptyVenue){cam.position.set(0,2.1,6.8);cam.lookAt(0,1.5,-.6);}
 else if(frame===2){cam.position.set(.15,2.32*h,2.75*h);cam.lookAt(0,2.23*h,0);}
 else if(pet&&style.petCapture){
  const targetY=petSeat?1.30:1.49;
  cam.position.set(petSeat?.10:.37,(targetY+.58)*h,Math.max(7.55,7.25*h));
  cam.lookAt(petSeat?.08:.38,targetY*h,.05);
 }
 else if(frame===1){cam.position.set(.18,2.1*h,6.5*h);cam.lookAt(0,1.7*h,-.1);}
 else {cam.position.set(.16,1.94*h,5.18*h);cam.lookAt(0,1.68*h,.01);}
 if(style.finish==='Magazine finish'&&!style.profileFocus){
  // Model a soft studio key and separation/rim light instead of
  // flooding the front with flat brightness. Retain the chosen light colour.
  scene.environmentIntensity=.48;hemi.intensity=.35;
  key.position.set(-3.3,4.8,2.8);key.intensity*=.88;
  fill.position.set(3,2.7,4.5);fill.intensity=.90;
  rim.position.set(2.6,3.6,-2.3);rim.intensity=1.75;
  const bounce=new THREE.DirectionalLight('#ffe2d5',.22);bounce.position.set(0,.5,3);scene.add(bounce);
  key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.010;
  // The low-resolution bump texel derivatives exaggerate individual
  // triangles at photo resolution. Preserve the imported colour/alpha
  // texture but use smoother, broader anisotropic hair highlights.
  const fabrics=new Set();
  doll.traverse(o=>{
   if(o.userData.photoRetouch==='hair'){
    const refined=o.userData.liveHairSubdivided?null:smoothPhotoMesh(o.geometry);if(refined){o.geometry.dispose();o.geometry=refined;}
    o.material.bumpScale=.00035;o.material.roughness=.58;o.material.clearcoat=.03;o.material.anisotropy=.48;
   }
   if(o.userData.photoRetouch==='skin'){
    o.material.roughness=.57;o.material.clearcoat=.08;o.material.specularIntensity=.43;
   }
   if(o.material?.userData?.photoFabric!==undefined)fabrics.add(o.material);
  });
  fabrics.forEach(softenFabricForPhoto);
 }
 return {scene,doll,cam,pet,petSeat,key:JSON.stringify([look,shot.pose,shot.frame,shot.expression??null,style.light,style.venue??null,style.venueAsset??null,style.venueScene??null,Boolean(style.emptyVenue),Boolean(style.profileFocus),style.finish??null,style.pet??null,style.petCapture??null]),base:doll.rotation.y};
}
function disposeScene(scene){
 const materials=new Set(),geos=new Set([...Object.values(geometry),...interiorSharedGeometries]);
 scene.traverse(o=>{if(o.isLight&&o.shadow)o.shadow.dispose();if(o.isInstancedMesh)o.dispose();if(o.isSkinnedMesh)o.skeleton.dispose();if(o.isMesh){if(!geos.has(o.geometry))o.geometry.dispose();materials.add(o.material);}});
 materials.forEach(m=>{if(m.map&&m.map!==plushTexture&&!m.map.userData.sharedFabricMap)m.map.dispose();m.dispose();});if(scene.background?.isTexture)scene.background.dispose();
}
function disposeBundle(){if(bundle){disposeScene(bundle.scene);bundle=null;}
}
const filterCSS={ Original:'none',Gloss:'saturate(1.25) contrast(1.07) brightness(1.04)',Dream:'saturate(.88) brightness(1.12) contrast(.90)',Editorial:'contrast(1.18) saturate(.83)',Sunset:'sepia(.21) saturate(1.24) brightness(1.08)',Noir:'grayscale(1) contrast(1.18)',Vintage:'sepia(.38) saturate(.88) contrast(.92)',Silk:'saturate(.96) contrast(1.02)', 'Rose haze':'saturate(.90) brightness(1.05)', 'Golden hour':'sepia(.12) saturate(1.1)', 'Soft film':'contrast(.94) saturate(.90)',Frost:'saturate(.88) contrast(1.06)',Runway:'saturate(1.15) contrast(1.08)',Ink:'grayscale(1) contrast(1.12)' };
function composite(canvas,source,style){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 const graded=validGrade(style.grade),deterministic=graded&&style.grade.version===2;
 ctx.save();
 try{
  ctx.clearRect(0,0,w,h);ctx.filter=deterministic?'none':filterCSS[style.filter]??'none';ctx.drawImage(source,0,0,w,h);ctx.filter='none';
  if(deterministic){
    const image=ctx.getImageData(0,0,w,h),original=new Uint8ClampedArray(image.data);
    applyEditorialPreset(image.data,style.filter);gradePixels(image.data,original,w,h,style.grade);ctx.putImageData(image,0,0);
  }
  // Blend a controlled pigment overlay so the effect works even where canvas.filter is unsupported.
  const overlays={Gloss:['#ed83b9',.11],Dream:['#e6cbff',.15],Editorial:['#5780b0',.05],Sunset:['#ef9864',.13],Vintage:['#c99a70',.17],'Rose haze':['#efb7c9',.10],'Golden hour':['#eab97f',.09],'Soft film':['#ddd0c3',.08],Frost:['#9fbad0',.07]};
  if(!deterministic&&overlays[style.filter]){const [hex,a]=overlays[style.filter];ctx.fillStyle=hex;ctx.globalAlpha=a;ctx.fillRect(0,0,w,h);ctx.globalAlpha=1;}
  if(!deterministic&&(style.filter==='Noir'||style.filter==='Ink') && !('filter' in ctx)){const d=ctx.getImageData(0,0,w,h);for(let i=0;i<d.data.length;i+=4){const y=.2126*d.data[i]+.7152*d.data[i+1]+.0722*d.data[i+2];d.data[i]=d.data[i+1]=d.data[i+2]=y;}ctx.putImageData(d,0,0);}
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
  if(graded&&!deterministic){
    const base=document.createElement('canvas');base.width=w;base.height=h;const original=base.getContext('2d',{willReadFrequently:true});original.drawImage(source,0,0,w,h);
    const image=ctx.getImageData(0,0,w,h);gradePixels(image.data,original.getImageData(0,0,w,h).data,w,h,style.grade);ctx.putImageData(image,0,0);
  }
 }finally{ctx.restore();}
}
const radians=d=>d*Math.PI/180;
export function animateDoll(b,shot,time,turn){
 const rig=b.doll.userData.rig;
 let m=shot.pose===3?(shot.manual??{}):{};
 if(shot.motion===5&&time>0&&shot.sequence?.length>=2){
   m=sequencePose(shot.sequence,time/2.6,shot.easing,shot.loop===true);
 }
 if(shot.motion>=6&&time>0){const delta=fashionMotion(shot.motion,time);m={...m};for(const [key,value] of Object.entries(delta))m[key]=Number(m[key]||0)+value;}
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
 rig.waist.rotation.z=radians(waist+(shot.pose===0?3:0));rig.waist.rotation.y=radians(v('waistTurn'));rig.waist.rotation.x=radians(v('waistLean'));
 rig.headTilt.rotation.x=radians(v('headNod'));
 rig.leftArm.rotation.x=radians(-v('leftArmForward'));rig.rightArm.rotation.x=radians(-v('rightArmForward'));
 rig.leftElbow.rotation.x=radians(-v('leftElbowBend'));rig.rightElbow.rotation.x=radians(-v('rightElbowBend'));
 rig.leftWrist.rotation.z=radians(v('leftWrist'));rig.rightWrist.rotation.z=radians(v('rightWrist'));
 for(const joint of [rig.leftWrist,rig.rightWrist])joint.userData.updateHand?.(joint.quaternion);
 rig.leftLeg.rotation.x=radians(-v('leftLegForward'));rig.rightLeg.rotation.x=radians(-v('rightLegForward'));
 if(shot.motion>=8&&shot.motion<=11){
  const root=fashionRootMotion(shot.motion,time);
  if(!b.motionOrigin)b.motionOrigin=b.doll.position.clone();
  b.doll.position.set(b.motionOrigin.x+root.x,b.motionOrigin.y+root.y,b.motionOrigin.z+root.z);
  b.doll.rotation.y=b.base+spin+turn+root.yaw;
 }else{
  if(b.motionOrigin){b.doll.position.copy(b.motionOrigin);delete b.motionOrigin;}
  b.doll.rotation.y=b.base+slow*.095+spin+turn;
 }
 const hair=b.doll.userData.motionHair??=b.doll.getObjectByName('collar-clearance-hair');
 if(hair){const sway=shot.motion===9?Math.sin(time/2.6*Math.PI*2):0;hair.position.x=.018*sway;hair.position.z=.012*sway;}
 const skirt=b.doll.userData.skirt,lowerBody=b.doll.userData.lowerBody;
 if(skirt&&lowerBody){
   b.doll.updateMatrixWorld(true);
   const left=lowerBody.worldToLocal(rig.leftKnee.getWorldPosition(new THREE.Vector3())),right=lowerBody.worldToLocal(rig.rightKnee.getWorldPosition(new THREE.Vector3()));
   const [leftFoot,rightFoot]=skirt.ankles.map(({group,point})=>lowerBody.worldToLocal(group.localToWorld(point.clone())));
   skirt.update(left,right,leftFoot,rightFoot);
   const bag=b.doll.userData.handbag;
   if(bag){
    const {grasp,handleTop,width,height}=bag.userData.skirtFit;
    const point=grasp.clone();point.y-=handleTop.y-height*.35;
    lowerBody.worldToLocal(bag.parent.localToWorld(point));
    const edge=skirt.leftEdgeAt(point.y);
    const swing=edge===null?0:Math.min(.48,Math.max(0,(point.x+width*.48-edge+.012)/handleTop.y));
    bag.rotation.z=-swing;
    bag.position.copy(grasp).sub(handleTop.clone().applyQuaternion(bag.quaternion));
   }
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
// Responsive dressing-room-only camera framing. Capture cameras and immutable
// post recipes remain unchanged. Fit the real character to the viewport aspect.
function frameProfile(b,mode,zoom=1,pan={x:0,y:0}){
 const doll=b.doll,cam=b.cam,rig=doll.userData.rig,head=doll.userData.profileHead;
 doll.updateMatrixWorld(true);const h=doll.userData.heightRatio||1,center=new THREE.Vector3();let height,width;
 if(mode==='full'){const box=new THREE.Box3().setFromObject(doll),size=box.getSize(new THREE.Vector3());box.getCenter(center);height=size.y*1.065;width=Math.max(size.x,size.z)*1.10;center.z=0;}
 else if(mode==='face'||mode==='hair'){if(head)head.localToWorld(center.set(0,mode==='face'?2.79:2.62,.04));else center.set(0,(mode==='face'?2.78:2.6)*h,0);height=(mode==='face'?.82:1.42)*h*(doll.userData.proportions?.head??1);width=(mode==='face'?.74:1.22)*h*(doll.userData.proportions?.head??1);}
 else if(mode==='shoes'){const a=rig.leftKnee.getWorldPosition(new THREE.Vector3()),c=rig.rightKnee.getWorldPosition(new THREE.Vector3());center.copy(a.add(c).multiplyScalar(.5));center.y-=.52*h;center.z=0;height=1.04*h;width=1.03*h;}
 else if(mode==='bag'||mode==='hands'){const joint=mode==='hands'&&doll.userData.handPreviewSide==='right'?rig.rightWrist:rig.leftWrist;center.copy(joint.getWorldPosition(new THREE.Vector3()));center.y-=mode==='bag'?.15*h:.080*h;height=(mode==='bag'?1.24:.48)*h;width=(mode==='bag'?1.12:.44)*h;}
 else{center.copy(rig.waist.getWorldPosition(new THREE.Vector3()));center.y+=.34*h;center.z=0;height=1.9*h;width=1.4*h;}
 const span=Math.max(height,width/Math.max(.25,cam.aspect)),dist=span/(2*Math.tan(THREE.MathUtils.degToRad(cam.fov/2)))+.16*h;
 const viewH=2*dist*Math.tan(THREE.MathUtils.degToRad(cam.fov/2));center.x+=Math.max(-.9,Math.min(.9,pan.x||0))*viewH*cam.aspect;center.y+=Math.max(-.9,Math.min(.9,pan.y||0))*viewH;cam.position.set(center.x,center.y,center.z+dist/Math.max(.65,Math.min(2.6,zoom)));cam.lookAt(center);cam.updateMatrixWorld(true);
}
/** Draw one actual three-dimensional frame into the same capture surface used by Profile, Studio and shared recipe posts. */
export function drawPhoto(canvas,input,time=0,shot=defaultShot,style={}){
 if(!canvas)return false;
 interruptedPreviews.delete(canvas);
 canvas.dataset.renderFinish='natural';
 const look={...defaultLook,...input};
 const cleanStyle={filter:'Original',effect:'None',light:'Editorial',...style};
 if(cleanStyle.venueAsset&&!authoredVenue(cleanStyle.venueAsset)){
   canvas.dataset.renderFinish='fallback';
   const c=canvas.getContext('2d');c.fillStyle='#e9dce8';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#6d526d';c.font='20px sans-serif';c.textAlign='center';c.fillText('Venue unavailable',canvas.width/2,canvas.height/2);return false;
 }
 try {
  const r=getRenderer(),key=JSON.stringify([look,shot.pose,shot.frame,shot.expression??null,cleanStyle.light,cleanStyle.venue??null,cleanStyle.venueAsset??null,cleanStyle.venueScene??null,Boolean(cleanStyle.emptyVenue),Boolean(cleanStyle.profileFocus),cleanStyle.finish??null,cleanStyle.pet??null,cleanStyle.petCapture??null]);
  if(!bundle||bundle.key!==key){disposeBundle();bundle=makeScene(look,shot,cleanStyle);}
  if(r.domElement.width!==canvas.width||r.domElement.height!==canvas.height){r.setSize(canvas.width,canvas.height,false);}
  bundle.cam.aspect=canvas.width/canvas.height;bundle.cam.updateProjectionMatrix();
  const posedShot=bundle.petSeat?{...shot,manual:{...shot.manual,leftLegForward:75,rightLegForward:75,leftKnee:62,rightKnee:62}}:shot;
  animateDoll(bundle,posedShot,time,(cleanStyle.previewTurn||0)+radians(shot.turn??0));
  if(bundle.petSeat)bundle.petSeat.rotation.y=bundle.doll.rotation.y;
  if(bundle.pet){
   if(cleanStyle.petCapture)animatePet(bundle.pet,bundle.doll,bundle.cam,cleanStyle.petCapture,time);
   else if(bundle.pet.userData.tail)bundle.pet.userData.tail.rotation.z=Math.sin(time*3)*.15;
  }
  if(cleanStyle.profileFocus)frameProfile(bundle,cleanStyle.profileFocus,cleanStyle.profileZoom,cleanStyle.profilePan);
  const finished=cleanStyle.finish==='Magazine finish'&&!cleanStyle.profileFocus&&time===0&&renderMagazine(r,bundle,canvas.width,canvas.height);
  if(!finished)r.render(bundle.scene,bundle.cam);
  if(r.getContext().isContextLost())throw new Error('3D context lost');
  canvas.dataset.renderFinish=renderFinish(cleanStyle.finish==='Magazine finish',!cleanStyle.profileFocus&&time===0,finished);
  composite(canvas,r.domElement,cleanStyle);
  return true;
 } catch {
  canvas.dataset.renderFinish='fallback';
  if(canvas.isConnected&&renderer?.getContext().isContextLost()){
   interruptedPreviews.set(canvas,()=>drawPhoto(canvas,input,time,shot,style));
  }
  const tmp=document.createElement('canvas');tmp.width=canvas.width;tmp.height=canvas.height;
  drawFlat(tmp,look,time,shot);composite(canvas,tmp,cleanStyle);
  return false;
 }
}

// All filter swatches use the same pose, lighting, and ungraded pixels.
export function drawFilterPreviews(previews,look,shot,style){
 const first=previews[0]?.canvas;
 if(!first)return;
 const source=document.createElement('canvas');
 source.width=first.width;source.height=first.height;
 drawPhoto(source,look,0,shot,{...style,filter:'Original',effect:'None',grade:undefined});
 for(const {canvas,filter} of previews){
  composite(canvas,source,{...style,filter});
  canvas.dataset.renderFinish=source.dataset.renderFinish;
 }
}

// Render the real wearable meshes, isolated from the mannequin and set.
export function drawBrandProduct(canvas,slot,input){
 if(!canvas)return false;
 let scene;
 try{
  const r=getRenderer(),look={...defaultLook,...input};
  scene=new THREE.Scene();scene.background=new THREE.Color('#f3e8e7');scene.environment=environment.texture;scene.environmentIntensity=.7;
  const root=createCharacter(scene,look,defaultShot,slot);root.rotation.set(0,0,0);root.updateMatrixWorld(true);
  const bounds=new THREE.Box3();let count=0;
  root.traverse(o=>{if(o.isMesh){o.visible=o.userData.productSlot===slot;if(o.visible){bounds.union(new THREE.Box3().setFromObject(o));count++;}}});
  if(!count||bounds.isEmpty())return false;
  const center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
  const span=Math.max(size.x,size.y,size.z,.001)*1.30,aspect=canvas.width/canvas.height;
  const cam=new THREE.OrthographicCamera(-span*.5*Math.max(1,aspect),span*.5*Math.max(1,aspect),span*.5*Math.max(1,1/aspect),-span*.5*Math.max(1,1/aspect),.001,20);
  const angle=slot==='shoes'?2.05:['glasses','earrings','necklace'].includes(slot)?.08:.27;
  cam.position.copy(center).add(new THREE.Vector3(angle*span,(slot==='shoes'?.28:.12)*span,2*span));cam.lookAt(center);
  scene.add(new THREE.HemisphereLight('#ffffff','#b8a6a1',1.5));
  const key=new THREE.DirectionalLight('#fff9f4',3.4);key.position.set(-3,5,5);scene.add(key);
  const fill=new THREE.DirectionalLight('#ffffff',1.5);fill.position.set(3,0,4);scene.add(fill);
  r.setSize(canvas.width,canvas.height,false);r.render(scene,cam);
  if(r.getContext().isContextLost())return false;
  canvas.getContext('2d').drawImage(r.domElement,0,0,canvas.width,canvas.height);return true;
 }catch{return false;}finally{if(scene)disposeScene(scene);}
}


// A single, on-demand scene for the selected wardrobe item. Thumbnails continue
// to use the shared capture renderer and never create interactive contexts.
export function createClosetViewer(canvas, slot, input, tryOn, onError, pet){
 let r, scene, model, frame=0, disposed=false, failed=false;
 const pointers=new Map();
 try {
  r=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'low-power'});
  r.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  r.outputColorSpace=THREE.SRGBColorSpace;
  scene=new THREE.Scene();scene.background=new THREE.Color('#f3e8e7');
  const center=new THREE.Vector3(),size=new THREE.Vector3();
  let span;
  function replaceModel(look,companion){
   if(model){scene.remove(model);disposeScene(model);}
   model=new THREE.Group();scene.add(model);
   const character=createCharacter(model,{...defaultLook,...look},defaultShot,tryOn?undefined:slot);
   character.rotation.set(0,0,0);
   if(tryOn&&companion){const petModel=createPet(companion,'standing');petModel.position.set(.86,0,.16);model.add(petModel);}
   model.updateMatrixWorld(true);
   const bounds=new THREE.Box3();
   model.traverse(o=>{if(o.isMesh){if(!tryOn)o.visible=o.userData.productSlot===slot;if(o.visible)bounds.union(new THREE.Box3().setFromObject(o));}});
   if(bounds.isEmpty())throw new Error('Item geometry unavailable');
   bounds.getCenter(center);bounds.getSize(size);span=Math.max(size.x,size.y,size.z,.001)*1.35;
  }
  replaceModel(input,pet);
  const cam=new THREE.OrthographicCamera(-1,1,1,-1,.001,span*30);
  scene.add(new THREE.HemisphereLight('#ffffff','#b8a6a1',1.5));
  const key=new THREE.DirectionalLight('#fff9f4',3.4);key.position.set(-3,5,5);scene.add(key);
  const fill=new THREE.DirectionalLight('#ffffff',1.5);fill.position.set(3,0,4);scene.add(fill);
  let yaw=0,pitch=.08,zoom=1,panX=0,panY=0;
  const fail=message=>{if(disposed||failed)return;failed=true;cancelAnimationFrame(frame);frame=0;onError(message);};
  const schedule=()=>{if(!frame&&!disposed&&!failed&&!document.hidden)frame=requestAnimationFrame(render);};
  const viewHeight=aspect=>Math.max(size.y,Math.hypot(size.x,size.z)/aspect)*1.20;
  function render(){
   frame=0;if(disposed||failed||!canvas.isConnected||document.hidden)return;
   if(!canvas.clientWidth||!canvas.clientHeight)return;
   try {
   if(r.getContext().isContextLost())throw new Error('Graphics context lost');
   const w=canvas.clientWidth,h=canvas.clientHeight,aspect=w/h;
   r.setSize(w,h,false);const half=viewHeight(aspect)/2/zoom;
   cam.left=-half*aspect;cam.right=-cam.left;cam.top=half;cam.bottom=-half;cam.far=span*30;cam.updateProjectionMatrix();
   const target=center.clone();
   const right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
   const up=new THREE.Vector3(-Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch),-Math.cos(yaw)*Math.sin(pitch));
   target.addScaledVector(right,panX).addScaledVector(up,panY);
   cam.position.copy(target).add(new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(span*3));cam.lookAt(target);r.render(scene,cam);
   if(r.getContext().isContextLost())throw new Error('Graphics context lost');
   canvas.dataset.camera=JSON.stringify({yaw,pitch,zoom,panX,panY});
   }catch{fail('3D preview unavailable. Retry to reopen it.');}
  }
  function zoomAt(factor,x,y){
   const old=zoom;zoom=Math.max(.5,Math.min(5,zoom*factor));
   const rect=canvas.getBoundingClientRect(), aspect=rect.width/rect.height;
   const dx=(x-rect.left)/rect.width-.5,dy=.5-(y-rect.top)/rect.height;
   const height=viewHeight(aspect);
   panX+=dx*height*aspect*(1/old-1/zoom);panY+=dy*height*(1/old-1/zoom);schedule();
  }
  const down=e=>{e.preventDefault();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});};
  const move=e=>{if(!pointers.has(e.pointerId))return;e.preventDefault();const before=[...pointers.values()].map(p=>({...p}));pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});const after=[...pointers.values()];
   const rect=canvas.getBoundingClientRect(),distancePerPixel=viewHeight(rect.width/rect.height)/rect.height/zoom;
   if(after.length===1){const dx=after[0].x-before[0].x,dy=after[0].y-before[0].y;if(e.buttons===2||e.shiftKey){panX-=dx*distancePerPixel;panY+=dy*distancePerPixel;}else{yaw-=dx*.01;pitch=Math.max(-1.5,Math.min(1.5,pitch+dy*.01));}schedule();}
   else if(after.length===2){const dist=a=>Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);const mid=a=>({x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2});const a=mid(before),b=mid(after);panX-=(b.x-a.x)*distancePerPixel;panY+=(b.y-a.y)*distancePerPixel;zoomAt(dist(after)/Math.max(1,dist(before)),b.x,b.y);}
  };
  const up=e=>pointers.delete(e.pointerId);
  const wheel=e=>{e.preventDefault();zoomAt(Math.exp(-e.deltaY*.001),e.clientX,e.clientY);};
  const menu=e=>e.preventDefault();
  const lost=e=>{e.preventDefault();fail('3D preview lost its graphics context. Retry to reopen it.');};
  const foreground=()=>{if(!document.hidden)schedule();};
  canvas.addEventListener('contextmenu',menu);canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('wheel',wheel,{passive:false});canvas.addEventListener('webglcontextlost',lost);
  const resize=new ResizeObserver(schedule);resize.observe(canvas);document.addEventListener('visibilitychange',foreground);window.addEventListener('pageshow',foreground);schedule();
  return {update(look,companion){if(!disposed&&!failed){try{replaceModel(look,companion);schedule();}catch{fail('3D preview unavailable. Retry to reopen it.');}}},reset(){if(disposed||failed)return false;yaw=0;pitch=.08;zoom=1;panX=0;panY=0;schedule();return true;},dispose(){if(disposed)return;disposed=true;cancelAnimationFrame(frame);resize.disconnect();document.removeEventListener('visibilitychange',foreground);window.removeEventListener('pageshow',foreground);canvas.removeEventListener('contextmenu',menu);canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);canvas.removeEventListener('wheel',wheel);canvas.removeEventListener('webglcontextlost',lost);disposeScene(scene);r.dispose();r.forceContextLoss();}};
 }catch(error){if(scene)disposeScene(scene);if(r)r.dispose();onError('3D preview unavailable. Retry to reopen it.');return null;}
}
