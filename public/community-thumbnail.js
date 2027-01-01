export async function captureCommunityThumbnail(draft,drawPhoto,studioRecipeStyle) {
 const first=draft.photos?.length>=2?draft.photos[0]:null;
 const source=document.createElement('canvas');source.width=720;source.height=896;
 const style=first?studioRecipeStyle(first,draft.petProfile):draft.style;
 if(!drawPhoto(source,first?first.look:draft.look,0,first?first.shot:draft.shot,style))return undefined;
 const small=document.createElement('canvas');small.width=103;small.height=128;
 small.getContext('2d').drawImage(source,0,0,small.width,small.height);
 const blob=await new Promise(resolve=>small.toBlob(resolve,'image/jpeg',0.7));
 if(!blob||blob.type!=='image/jpeg'||blob.size>32768)return undefined;
 const bytes=new Uint8Array(await blob.arrayBuffer());
 let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);
 return btoa(binary);
}
