// Versioned, bounded adjustments for game-generated photos. Older recipes omit this.
export const gradeKeys=Object.freeze(['intensity','crop','perspective','exposure','brightness','contrast','structure','highlights','shadows','warmth','tint','highlightTint','shadowTint','saturation','fade','sharpen','vignette','focus']);
export const defaultGrade=Object.freeze(Object.fromEntries(gradeKeys.map(key=>[key,key==='intensity'?100:0])));
export function validGrade(value){
 return !!value&&typeof value==='object'&&!Array.isArray(value)&&value.version===1&&
  Object.keys(value).every(key=>key==='version'||gradeKeys.includes(key))&&gradeKeys.every(key=>Number.isInteger(value[key])&&value[key]>=(key==='intensity'?0:-100)&&value[key]<=100);
}
export function gradePixels(pixels,original,width,height,grade){
 if(!validGrade(grade))return;
 const mix=grade.intensity/100,exposure=2**(grade.exposure/200),brightness=grade.brightness*.25,contrast=1+grade.contrast/150,saturation=1+grade.saturation/150,fade=Math.max(0,grade.fade)/100;
 const filtered=new Uint8ClampedArray(pixels),base=new Uint8ClampedArray(original),zoom=1+Math.max(0,grade.crop)/250;
 for(let i=0;i<pixels.length;i+=4){
  const pixel=i/4,x=(pixel%width)/(width-1||1)-.5,yy=Math.floor(pixel/width)/(height-1||1)-.5;
  const px=Math.max(0,Math.min(width-1,Math.round((x/zoom*(1+yy*grade.perspective/500)+.5)*(width-1)))),py=Math.max(0,Math.min(height-1,Math.round((yy/zoom+.5)*(height-1))));
  const at=(py*width+px)*4;
  const focus=Math.max(0,grade.focus)/100*Math.max(0,Math.min(1,(x*x+yy*yy)*4)),detail=(grade.sharpen+grade.structure*.5)/300;
  const sample=channel=>{const center=base[at+channel]+(filtered[at+channel]-base[at+channel])*mix;if(!detail&&!focus)return center;const sampleAt=n=>base[n+channel]+(filtered[n+channel]-base[n+channel])*mix;const avg=(sampleAt(Math.max(0,at-4))+sampleAt(Math.min(filtered.length-4,at+4))+sampleAt(Math.max(0,at-width*4))+sampleAt(Math.min(filtered.length-4,at+width*4)))/4;return center+(center-avg)*detail+(avg-center)*focus;};
  let r=sample(0),g=sample(1),b=sample(2);
  const y=.2126*r+.7152*g+.0722*b,shadow=(1-y/255)**2*grade.shadows*.22,highlight=(y/255)**2*grade.highlights*.18;
  const split=(y/255)**2*grade.highlightTint*.12+(1-y/255)**2*grade.shadowTint*.12;
  const adjust=v=>(((v*exposure+brightness+shadow+highlight-128)*contrast+128)*(1-fade*.15)+fade*12);
  r=adjust(y+(r-y)*saturation)+grade.warmth*.18+grade.tint*.08+split;
  g=adjust(y+(g-y)*saturation)-grade.tint*.12;
  b=adjust(y+(b-y)*saturation)-grade.warmth*.18+grade.tint*.08-split;
  const vig=Math.max(0,Math.min(1,1-grade.vignette/100*Math.min(1,(x*x+yy*yy)*1.5)));
  pixels[i]=Math.max(0,Math.min(255,r*vig));pixels[i+1]=Math.max(0,Math.min(255,g*vig));pixels[i+2]=Math.max(0,Math.min(255,b*vig));
 }
}
