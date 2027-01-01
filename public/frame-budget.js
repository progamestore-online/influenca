// Limit decorative clip previews; capture and recording retain their own timing.
export function createFrameBudget(interval = 1000 / 30) {
 let last = -Infinity;
 return now => {
  if (!Number.isFinite(now) || now - last < interval) return false;
  last = now;
  return true;
 };
}

export function createFrameQueue(run, schedule = requestAnimationFrame, cancel = cancelAnimationFrame) {
 const pending = new Set();
 let frame;
 function requestFrame(){
  if(frame===undefined&&pending.size)frame=schedule(pump);
 }
 function pump(){
  frame=undefined;
  const item=pending.values().next();
  if(item.done)return;
  pending.delete(item.value);
  try{run(item.value);}finally{requestFrame();}
 }
 return {
  add(item){pending.add(item);requestFrame();},
  remove(item){pending.delete(item);},
  clear(){pending.clear();if(frame!==undefined)cancel(frame);frame=undefined;},
 };
}
