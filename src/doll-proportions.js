import {morph} from '../public/studio.js';
// Authored clothing and joint coordinates never change. These whole section
// transforms preserve fitted garments, elbow articulation and boot coverage.
const styles=[
 {head:1.29,bodyWidth:.91,torso:.90,legs:.94,hands:.89}, // Fashion doll
 {head:1,bodyWidth:1,torso:1,legs:1,hands:1},             // Classic model
 {head:1.48,bodyWidth:.88,torso:.83,legs:.88,hands:.84},  // Cute doll
];
export function dollProportions(look={},product=false){
 const s=styles[product?1:look.proportionStyle??0]??styles[0];
 if(product)return {...s,neckFit:1};
 const head=s.head*(1+morph(look,'headSizeMorph')*.15),torso=s.torso*(1+morph(look,'torsoLengthMorph')*.13),
 hands=s.hands*(1+morph(look,'handSizeMorph')*.15);
 return {...s,head,torso,hands,neckFit:s.bodyWidth/head};
}
// Face and hair may grow around the neck anchor, but its base remains narrow
// and enters the torso, independent of head size and shoulder presets.
export function fitDollNeck(position,fit=1){
 if(fit===1)return position;
 for(let i=0;i<position.length;i+=3){
  const y=position[i+1],t=Math.max(0,Math.min(1,(-y-.37)/.19)),blend=t*t*(3-2*t),scale=1+(fit-1)*blend;
  position[i]*=scale;position[i+2]=(position[i+2]+.325)*scale-.325;
 }
 return position;
}
