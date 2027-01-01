import {draftUuid, studioDraftLimit, validStudioDraftRecipe} from './studio-draft-recipe.js';

export function createStudioDraftBuffer({storage, owner, send, onResult=()=>{}}){
  const records=new Map();
  let writes=Promise.resolve();
  const key=player=>'influenca.studio.pending.'+player;
  function read(player){
    if(!records.has(player)){
      let stored=[];
      try{stored=JSON.parse(storage.getItem(key(player))??'[]');}catch{}
      const entries=Array.isArray(stored)?stored.slice(0,studioDraftLimit).filter(entry=>
        draftUuid(entry?.id)&&Number.isSafeInteger(entry.updatedAt)&&Number.isSafeInteger(entry.revision)&&entry.revision>=0&&validStudioDraftRecipe(entry.recipe)&&
        (!entry.attempt||validStudioDraftRecipe(entry.attempt))):[];
      records.set(player,new Map(entries.map(entry=>[entry.id,entry])));
    }
    return records.get(player);
  }
  function persist(player){
    try{
      const entries=[...read(player).values()];
      if(entries.length)storage.setItem(key(player),JSON.stringify(entries));
      else storage.removeItem(key(player));
    }catch{}
  }
  function put(player,id,revision,recipe){
    if(player!==owner()||!draftUuid(id)||!validStudioDraftRecipe(recipe))return false;
    const pending=read(player),previous=pending.get(id);
    if(!previous&&pending.size>=studioDraftLimit)return false;
    pending.set(id,{...previous,id,revision:previous?.revision??revision,recipe:structuredClone(recipe),updatedAt:Date.now()});
    persist(player);
    return true;
  }
  function remove(player,id){
    read(player).delete(id);
    persist(player);
  }
  function pending(player){
    return player===owner()?[...read(player).values()]:[];
  }
  function flush(player,{keepalive=false}={}){
    writes=writes.then(async()=>{
      if(player!==owner())return;
      for(const {id} of pending(player)){
        while(player===owner()){
          const entry=read(player).get(id);
          if(!entry)break;
          const attempt=entry.attempt??entry.recipe;
          entry.attempt=attempt;
          persist(player);
          try{
            const result=await send({owner:player,id,revision:entry.revision,recipe:attempt},keepalive);
            if(result.id!==id||!Number.isSafeInteger(result.revision))throw new Error('Draft save unavailable.');
            const latest=read(player).get(id);
            if(latest&&latest.revision===entry.revision){
              if(JSON.stringify(latest.recipe)===JSON.stringify(attempt))remove(player,id);
              else{
                latest.revision=result.revision;
                delete latest.attempt;
                persist(player);
              }
            }
            onResult(player,id,result);
          }catch(error){
            onResult(player,id,null,error);
            break;
          }
        }
      }
    });
    return writes;
  }
  return {put,remove,pending,flush};
}
