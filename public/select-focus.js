// On touch browsers, focusing a newly rendered select can reopen the native
// picker immediately after the user's choice. Preserve keyboard focus only
// on fine-pointer layouts; let mobile selections dismiss normally.
const touchPicker=()=>globalThis.matchMedia('(pointer: coarse)').matches;
export function releaseTouchSelect(select,isTouch=touchPicker()){
 if(isTouch)select.blur();
}
export function restoreSelectFocus(select,isTouch=touchPicker()){
 if(!isTouch)select?.focus({preventScroll:true});
}
