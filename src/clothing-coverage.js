import {morph} from '../public/studio.js';
/** Garments define actual occlusion in character-local coordinates. */
export function bootShaftHeight(look){return [0,3,8].includes(look.shoes)?Math.max(.16,(look.shoes===3?.52:look.shoes===8?.36:.27)*(1+morph(look,'bootHeightMorph')*.65)):0;}
export function topHem(look){return look.top===5?1.69-morph(look,'topLengthMorph')*.22:Math.min(1.98,1.73-morph(look,'topLengthMorph')*.23+(look.top===6?.10:0));}
export function exposedMidriff(look){const lower=[3,4,5,6].includes(look.bottom)?1.66:1.74,upper=topHem(look);return upper>lower+.018?{lower:lower-.018,upper:upper+.014}:null;}
export function legCoverage(look,hip,knee,ankle){
 const shaft=bootShaftHeight(look),top=ankle[1]+shaft,trim=shaft?top-.018:ankle[1];
 const end=(start,finish,ra,rb)=>{if(trim>=start[1]-.002)return null;if(trim<=finish[1])return {point:finish,radius:rb};const t=(start[1]-trim)/(start[1]-finish[1]);return {point:start.map((x,i)=>x+(finish[i]-x)*t),radius:ra+(rb-ra)*t};};
 return {shaft,top,kneeVisible:!shaft||top<knee[1]-.025,lower:(ra,rb)=>end(knee,ankle,ra,rb),upper:(ra,rb)=>end(hip,knee,ra,rb),part:(a,b,ra,rb)=>end(a,b,ra,rb)};
}
