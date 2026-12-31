import * as THREE from 'three';
import {validPet} from '../public/pets.js';

const coats={Cream:'#e8d5b4',Brown:'#855941',Black:'#302b2a',Grey:'#99969a',Ginger:'#c67e42'};

// Original low-poly placeholder geometry; all dimensions are in scene units.
export function createPet(pet){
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
