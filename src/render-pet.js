import * as THREE from 'three';
import {defaultPetCapture,validPet} from '../public/pets.js';
import catData from './character-data/pet-cat.js';
import dogData from './character-data/pet-dog.js';
import {smoothSeamNormals} from './mesh-normals.js';

const coats={Cream:'#e8d5b4',Brown:'#855941',Black:'#302b2a',Grey:'#99969a',Ginger:'#c67e42'};

// Preserve the appearance of recipes published before selectable capture poses.
export function createLegacyPet(pet){
 if(!validPet(pet))return null;
 const root=new THREE.Group(),coat=new THREE.MeshStandardMaterial({color:coats[pet.coat],roughness:.9}),dark=new THREE.MeshStandardMaterial({color:'#292126',roughness:.8}),accent=new THREE.MeshStandardMaterial({color:'#d45b80',roughness:.8});
 const ball=(x,y,z,sx,sy,sz,material=coat)=>{const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),material);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);root.add(mesh);return mesh;};
 const cat=pet.species==='Cat';
 ball(0,.27,0,.24,.19,.31);ball(0,.48,.19,.18,.17,.16);
 for(const x of [-.15,.15])for(const z of [-.19,.18])ball(x,.12,z,.065,.12,.07);
 for(const x of [-.12,.12]){
  if(cat||pet.breed==='Shiba'){const ear=new THREE.Mesh(new THREE.ConeGeometry(.075,.16,8),coat);ear.position.set(x,.64,.18);root.add(ear);}
  else ball(x,.47,.16,.08,.14,.08);
  ball(x*.65,.51,.33,.022,.025,.015,dark);
 }
 ball(0,.43,.35,cat?.045:.08,.04,.035,dark);
 const tail=ball(0,.36,-.32,.045,.045,.18);tail.rotation.x=-.7;root.userData.tail=tail;
 if(pet.accessory!=='None'){const collar=new THREE.Mesh(new THREE.TorusGeometry(.15,.018,6,16),accent);collar.rotation.x=Math.PI/2;collar.position.set(0,.37,.17);root.add(collar);}
 if(pet.pattern!=='Solid')ball(.12,.29,.05,.125,.105,.16,new THREE.MeshStandardMaterial({color:'#f0e5d2',roughness:.9}));
 if(pet.breed==='Longhair')ball(0,.27,-.02,.27,.21,.32);
 root.scale.setScalar(pet.size==='Small'?.8:1);
 return root;
}

const decode=encoded=>Uint8Array.from(atob(encoded),character=>character.charCodeAt(0));
function donor(data){
 const positions=new Int16Array(decode(data.positions).buffer);
 return {positions,indices:new Uint16Array(decode(data.indices).buffer),
  colors:decode(data.colors),tailWeights:decode(data.tailWeights),tailPivot:new THREE.Vector3(...data.tailPivot)};
}
const models={Cat:donor(catData),Dog:donor(dogData)};
const shade=new THREE.Color();
const softStep=(min,max,value)=>THREE.MathUtils.smoothstep(value,min,max);

export function createPet(pet,pose='standing'){
 if(!validPet(pet))return null;
 const cat=pet.species==='Cat',source=models[pet.species],count=source.positions.length/3;
 const positions=new Float32Array(count*3),colors=new Float32Array(count*3),morphs=[new Float32Array(count*3),new Float32Array(count*3)];
 const root=new THREE.Group(),base=new THREE.Color(coats[pet.coat]),light=new THREE.Color('#fff2dd');
 const pug=pet.breed==='Pug',longhair=pet.breed==='Longhair',sitting=pose==='sitting';
 const pivot=source.tailPivot;
 for(let i=0;i<count;i++){
  const at=i*3;
  let x=source.positions[at]/16000,y=source.positions[at+1]/16000,z=source.positions[at+2]/16000;
  const head=softStep(.09,.3,z)*softStep(.23,.40,y),body=softStep(.08,.19,y)*(1-softStep(.14,.30,z));
  if(pug){x*=1+head*.22;z-=Math.max(0,z-.16)*head*.46;y-=head*Math.max(0,y-.45)*.30;}
  if(longhair){x*=1+.22*body;y+=.035*body;}
  const hind=1-softStep(-.22,.095,z);
  if(sitting){
   const fold=softStep(.035,.245,y)*hind;
   y-=fold*.125;
   z+=hind*(1-softStep(.06,.24,y))*.09;
  }
  positions.set([x,y,z],at);
  const rgb=source.colors.subarray(at,at+3);
  const luminance=(rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722)/255;
  const detail=luminance<.18||rgb[0]>rgb[1]*1.48&&rgb[1]<115||rgb[1]>rgb[0]*1.3;
  if(detail)shade.setRGB(rgb[0]/255,rgb[1]/255,rgb[2]/255,THREE.SRGBColorSpace);
  else{
   const tuxedo=pet.pattern==='Tuxedo'&&((z>.12&&y<.35&&Math.abs(x)<.10)||y<.045);
   const patches=pet.pattern==='Patches'&&((x>.03&&z>.16&&y>.37)||(x<-.025&&z<-.13&&y>.15));
   shade.copy(tuxedo||patches?light:base).multiplyScalar(.72+.34*luminance);
  }
  colors.set([shade.r,shade.g,shade.b],at);
  const tailWeight=source.tailWeights[i]/255;
  for(const [m,angle] of [[morphs[0],.24],[morphs[1],-.24]]){
   const tx=x-pivot.x,tz=z-pivot.z,cos=Math.cos(angle),sin=Math.sin(angle);
   m[at]=(cos*tx+sin*tz-tx)*tailWeight;
   m[at+2]=(cos*tz-sin*tx-tz)*tailWeight;
  }
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
 geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
 geometry.setIndex(new THREE.BufferAttribute(source.indices,1));
 geometry.morphAttributes.position=morphs.map(values=>new THREE.BufferAttribute(values,3));
 geometry.morphTargetsRelative=true;
 smoothSeamNormals(geometry);
 const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78}));
 mesh.name=cat?'cat-donor':'dog-donor';mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
 root.userData.animal=mesh;
 const dark=new THREE.MeshPhysicalMaterial({color:'#302329',roughness:.25,clearcoat:.55});
 const glint=new THREE.MeshBasicMaterial({color:'#ffeddc'});
 const orb=new THREE.SphereGeometry(1,10,8);
 const front=(x,y)=>{
  let result=-Infinity;
  for(let i=0;i<positions.length;i+=3){
   const dx=positions[i]-x,dy=positions[i+1]-y;
   const distance=Math.hypot(dx,dy);
   if(distance<.074)result=Math.max(result,positions[i+2]-distance*.48);
  }
  return Number.isFinite(result)?result:.21;
 };
 const feature=(x,y,z,sx,sy,sz,material)=>{
  const part=new THREE.Mesh(orb,material);
  part.position.set(x,y,z);part.scale.set(sx,sy,sz);root.add(part);
 };
 const eyeY=cat?.405:pug?.443:.456,eyeX=cat?.073:.067;
 for(const sign of [-1,1]){
  const x=sign*eyeX,z=front(x,eyeY);
  feature(x,eyeY,z,.024,.026,.014,dark);
  feature(x-.006,eyeY+.008,z+.011,.006,.007,.004,glint);
 }
 const noseY=eyeY-(cat?.069:.086);
 feature(0,noseY,front(0,noseY)+.012,cat?.020:.032,.015,.016,dark);

 if(pet.accessory!=='None'){
  const material=new THREE.MeshStandardMaterial({color:'#b63569',roughness:.72,side:THREE.DoubleSide});
  const collar=new THREE.Mesh(new THREE.TorusGeometry(cat?.089:.112,.011,6,20),material);
  collar.rotation.x=Math.PI/2;collar.position.set(0,cat?.26:.33,cat?.175:.14);root.add(collar);
  if(pet.accessory==='Bandana'){
   const fabric=new THREE.Shape();
   fabric.moveTo(-.078,.021);fabric.quadraticCurveTo(0,.041,.078,.021);fabric.lineTo(.009,-.092);fabric.closePath();
   const scarf=new THREE.Mesh(new THREE.ShapeGeometry(fabric),material);
   scarf.position.copy(collar.position);scarf.position.z+=cat?.083:.104;root.add(scarf);
  }
 }
 root.scale.setScalar(pet.size==='Small'?.82:1);
 return root;
}

export function createPetSeat(){
 const seat=new THREE.Group();
 const velvet=new THREE.MeshStandardMaterial({color:'#9c657f',roughness:.91});
 const metal=new THREE.MeshStandardMaterial({color:'#c49b6a',metalness:.6,roughness:.32});
 const add=(geometry,material,x,y,z)=>{
  const mesh=new THREE.Mesh(geometry,material);
  mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;seat.add(mesh);
 };
 add(new THREE.CylinderGeometry(.38,.37,.09,28),velvet,0,0,0);
 for(const sign of [-1,1])for(const front of [-1,1]){
  add(new THREE.CylinderGeometry(.025,.032,.77,10),metal,.245*sign,-.42,.20*front);
 }
 return seat;
}

const knee=new THREE.Vector3(),otherKnee=new THREE.Vector3(),waist=new THREE.Vector3();
export function animatePet(pet,doll,cam,capture=defaultPetCapture,time=0){
 const animal=pet.userData.animal;
 if(!animal)return;
 const wave=Math.sin(time*4);
 animal.morphTargetInfluences[0]=Math.max(0,wave);
 animal.morphTargetInfluences[1]=Math.max(0,-wave);
 const rig=doll.userData.rig;
 rig.leftKnee.getWorldPosition(knee);
 rig.rightKnee.getWorldPosition(otherKnee);
 if(capture.position==='lap'){
  rig.waist.getWorldPosition(waist);
  pet.position.copy(knee).add(otherKnee).multiplyScalar(.5).lerp(waist,.23);
  pet.position.y+=.085;
  pet.position.z+=.10;
  pet.rotation.y=doll.rotation.y-.30;
 }else{
  // Avoid the moving knee/shoe envelope. The feet placement stays in front.
  const outer=Math.max(knee.x,otherKnee.x);
  if(capture.position==='feet')pet.position.set(Math.max(.47,outer+.22),0,Math.max(.72,knee.z+.44,otherKnee.z+.44));
  else pet.position.set(Math.max(1.02,outer+.49),0,.32);
  pet.rotation.y=capture.position==='feet'?-.27:-.45;
 }
 if(capture.pose==='camera')pet.rotation.y=Math.atan2(cam.position.x-pet.position.x,cam.position.z-pet.position.z);
}
