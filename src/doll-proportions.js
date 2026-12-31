import {morph} from '../public/studio.js';
// Authored clothing and joint coordinates never change. These whole section
// transforms preserve fitted garments, elbow articulation and boot coverage.
const styles=[
 {head:1.19,bodyWidth:.98,torso:.95,legs:.98,hands:.95}, // Fashion doll
 {head:1,bodyWidth:1,torso:1,legs:1,hands:1},             // Classic model
 {head:1.38,bodyWidth:.94,torso:.89,legs:.93,hands:.90},  // Cute doll
 {head:1.08,bodyWidth:1.03,torso:1.06,legs:.98,hands:.98}, // Anime figure: longer, balanced torso from clothed donor
];
export function dollProportions(look={},product=false){
 const s=styles[product?1:look.proportionStyle??0]??styles[0];
 if(product)return {...s,neckFit:1};
 const head=s.head*(1+morph(look,'headSizeMorph')*.15),torso=s.torso*(1+morph(look,'torsoLengthMorph')*.13),
 hands=s.hands*(1+morph(look,'handSizeMorph')*.15);
 return {...s,head,torso,hands,neckFit:s.bodyWidth/head};
}
// The new neck loft is built from the intact jaw boundary, then gently
// tapered to these independently fitted radii. No source jaw vertices are
// contracted, preventing folds or a creased ring beneath the chin.
export function neckRadii(rx,rz,fit=1){return [rx*fit*.94,rz*fit*.94];}
