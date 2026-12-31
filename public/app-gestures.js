// WebKit can ignore viewport scaling restrictions. Cancel its pinch gestures,
// but not single-finger scrolling or native UI taps. The canvas owns pointer
// gestures and applies its independent model zoom; keyboard zoom still works.
export function preventPageZoom(event){
 if(event.type==='gesturestart'||event.type==='gesturechange'||event.type==='gestureend'||(event.type==='touchmove'&&event.touches?.length>1)){
  if(event.cancelable)event.preventDefault();
 }
}
export function installPageZoomGuard(doc){
 for(const type of ['gesturestart','gesturechange','gestureend','touchmove'])doc.addEventListener(type,preventPageZoom,{passive:false,capture:true});
}
