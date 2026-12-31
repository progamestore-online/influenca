// Render one visible product per frame using the shared 3D renderer. Cache a
// bounded number of immutable product images so filters do not rebuild meshes.
export function createProductThumbnails({lookup,render,limit=40,attribute='data-product-thumb',datasetKey='productThumb'}){
 const cache=new Map();let observer,queue=[],frame=0,generation=0;
 const stop=()=>{generation++;observer?.disconnect();observer=undefined;queue=[];if(frame)cancelAnimationFrame(frame);frame=0;};
 function pump(token){
  frame=0;if(token!==generation)return;
  const canvas=queue.shift();
  if(canvas?.isConnected){
   const id=canvas.dataset[datasetKey],item=lookup(id),key=item&&JSON.stringify([id,item.slot,item.design,canvas.width,canvas.height]);
   if(item){
    const hit=cache.get(key);
    if(hit){canvas.getContext('2d').drawImage(hit,0,0,canvas.width,canvas.height);cache.delete(key);cache.set(key,hit);canvas.dataset.rendered='true';}
    else if(render(canvas,item.slot,item.design)){
     const copy=document.createElement('canvas');copy.width=canvas.width;copy.height=canvas.height;copy.getContext('2d').drawImage(canvas,0,0);cache.set(key,copy);
     if(cache.size>limit)cache.delete(cache.keys().next().value);canvas.dataset.rendered='true';
    }else canvas.dataset.rendered='false';
   }
  }
  if(queue.length)frame=requestAnimationFrame(()=>pump(token));
 }
 return {stop,start(root){
  stop();const token=generation;
  const add=canvas=>{queue.push(canvas);if(!frame)frame=requestAnimationFrame(()=>pump(token));};
  const canvases=[...root.querySelectorAll(`canvas[${attribute}]`)];
  if(typeof IntersectionObserver==='function'){
   observer=new IntersectionObserver(entries=>{if(token!==generation)return;for(const e of entries)if(e.isIntersecting){observer.unobserve(e.target);add(e.target);}}, {rootMargin:'120px'});
   canvases.forEach(c=>observer.observe(c));
  }else canvases.forEach(add);
 }};
}
