import {drawPhoto} from './render3d.js';
import {defaultLook,defaultShot} from './studio.js';
import {validateVenueAsset,sceneName} from './venue-assets.js';
const status=document.querySelector('#status'),design=document.querySelector('#design'),canvas=document.querySelector('#scene'),revision=document.querySelector('#revision'),signin=document.querySelector('#signin');
let selected=new URL(location.href).searchParams.get('asset'),current,rotation=0,drawing=false;
signin.href='https://auth.progamestore.online/login?redirect='+encodeURIComponent(location.href);
function draw(){if(!current)return;drawPhoto(canvas,defaultLook,0,{...defaultShot,frame:1,turn:rotation},{venueScene:current,emptyVenue:true});}
async function get(path){const response=await fetch('/api/creative'+path,{cache:'no-store'});if(!response.ok)throw new Error(String(response.status));return response.json();}
async function refresh(){
 if(drawing||document.hidden)return;drawing=true;
 try{
 const {drafts}=await get('');
 const old=selected;selected=drafts.some(a=>a.id===selected)?selected:drafts[0]?.id;
 const key=drafts.map(a=>a.id+':'+a.revision).join('|');
 if(design.dataset.key!==key){design.replaceChildren(...drafts.map(a=>new Option(a.name,a.id)));design.dataset.key=key;}
 if(selected)design.value=selected;
 if(!selected){canvas.hidden=true;revision.textContent='';status.textContent='Ask ChatGPT to create a venue through Pro Game Store MCP.';return;}
 const {asset}=await get('?asset='+encodeURIComponent(selected));
 if(!validateVenueAsset(asset))throw Error('Invalid design');
 canvas.hidden=false;
 if(!current||current.id!==asset.id||current.revision!==asset.revision||old!==selected){current=asset;draw();revision.textContent=sceneName(asset)+' · Revision '+asset.revision;}
 status.textContent='Private design · updates live from ChatGPT';signin.hidden=true;
 }catch(e){current=undefined;canvas.hidden=true;revision.textContent='';design.replaceChildren();delete design.dataset.key;status.textContent=e.message==='401'?'Sign in to view your private drafts.':'Cannot load your designs right now.';signin.hidden=e.message!=='401';}
 finally{drawing=false;}
}
design.addEventListener('change',()=>{selected=design.value;current=undefined;refresh();});
let drag;
canvas.addEventListener('pointerdown',e=>{drag=e.clientX;canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{if(drag===undefined)return;rotation+=(e.clientX-drag)*.5;drag=e.clientX;draw();});
for(const event of ['pointerup','pointercancel'])canvas.addEventListener(event,()=>drag=undefined);
refresh();setInterval(refresh,2200);
