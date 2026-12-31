// Serialize complete look writes, while merging only the fields the user
// actually changed. A slow network must not swallow later slider selections.
export function createProfileEdits({read,save,onDraft,onBusy,onError,onSettled}){
 let pending={},preview={},active={},running;
 const has=patch=>Object.keys(patch).length>0;
 const publish=()=>onDraft(has(active)||has(pending)||has(preview)?{...read(),...active,...pending,...preview}:undefined);
 async function drain(){
  while(has(pending)){
   active=pending;pending={};
   try{await save({...read(),...active});}
   catch(error){
    // Never replay a stale complete look after a conflict or failed save.
    pending={};preview={};onError(error);break;
   }finally{active={};publish();}
  }
 }
 return {
  preview(key,value){preview[key]=value;publish();},
  clearPreview(){preview={};publish();},
  commit(key,value){
   delete preview[key];pending[key]=value;publish();
   if(!running){
    onBusy(true);
    running=Promise.resolve().then(drain).finally(()=>{running=undefined;onBusy(false);publish();onSettled();});
   }
   return running;
  },
  get busy(){return Boolean(running);},
  wait(){return running??Promise.resolve();}
 };
}
