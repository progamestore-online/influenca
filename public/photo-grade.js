// Versioned, bounded adjustments for game-generated photos. Older recipes omit this.
export const gradeKeys=Object.freeze(['intensity','crop','perspective','exposure','brightness','contrast','structure','highlights','shadows','warmth','tint','highlightTint','shadowTint','saturation','fade','sharpen','vignette','focus']);
export const defaultGrade=Object.freeze(Object.fromEntries(gradeKeys.map(key=>[key,key==='intensity'?100:0])));
export function validGrade(value){
 return !!value&&typeof value==='object'&&!Array.isArray(value)&&[1,2].includes(value.version)&&
  Object.keys(value).every(key=>key==='version'||gradeKeys.includes(key))&&gradeKeys.every(key=>Number.isInteger(value[key])&&value[key]>=(key==='intensity'?0:-100)&&value[key]<=100);
}
// These restrained transforms are applied only to versioned recipes. Legacy
// recipes keep their original canvas composition, including historical filters.
const presets=Object.freeze({
 Original:[1,1,0,0,0],Gloss:[1.08,1.05,4,3,0],Dream:[.91,.95,4,5,0],
 Editorial:[.90,1.09,-3,0,0],Sunset:[1.08,1.02,9,3,0],Noir:[0,1.10,0,0,0],
 Vintage:[.88,.96,7,4,0],Silk:[.97,1.02,0,1,0],'Rose haze':[.91,.96,3,5,2],
 'Golden hour':[1.04,1.02,8,2,0],'Soft film':[.91,.95,2,5,0],Frost:[.90,1.04,-7,1,0],
 Runway:[1.12,1.07,0,0,0],Ink:[0,1.08,0,1,0],
});
export function applyEditorialPreset(pixels,name){
 const [saturation,contrast,warmth,lift,tint]=presets[name]??presets.Original;
 for(let i=0;i<pixels.length;i+=4){
  const r=pixels[i],g=pixels[i+1],b=pixels[i+2],y=.2126*r+.7152*g+.0722*b;
  const common=(y-128)*contrast+128+lift;
  pixels[i]=Math.max(0,Math.min(255,common+(r-y)*saturation*contrast+warmth+tint));
  pixels[i+1]=Math.max(0,Math.min(255,common+(g-y)*saturation*contrast-tint));
  pixels[i+2]=Math.max(0,Math.min(255,common+(b-y)*saturation*contrast-warmth+tint));
 }
}
export function gradePixels(pixels,original,width,height,grade){
 if(!validGrade(grade))return;
 if(grade.version===1)return legacyGradePixels(pixels,original,width,height,grade);
 const mix=grade.intensity/100,exposure=2**(grade.exposure/200),brightness=grade.brightness*.25,contrast=1+grade.contrast/150,saturation=1+grade.saturation/150,fade=Math.max(0,grade.fade)/100;
 const filtered=new Uint8ClampedArray(pixels),base=original,zoom=1+Math.max(0,grade.crop)/250,detail=(grade.sharpen+grade.structure*.5)/300,focusStrength=Math.max(0,grade.focus)/100;
 const finishScale=1-fade*.15,finishLift=fade*12;
 for(let i=0;i<pixels.length;i+=4){
  const pixel=i/4,x=(pixel%width)/(width-1||1)-.5,yy=Math.floor(pixel/width)/(height-1||1)-.5;
  const px=Math.max(0,Math.min(width-1,Math.round((x/zoom*(1+yy*grade.perspective/500)+.5)*(width-1)))),py=Math.max(0,Math.min(height-1,Math.round((yy/zoom+.5)*(height-1))));
  const at=(py*width+px)*4;
  const focus=focusStrength*Math.max(0,Math.min(1,(x*x+yy*yy)*4));
  let r=base[at]+(filtered[at]-base[at])*mix,g=base[at+1]+(filtered[at+1]-base[at+1])*mix,b=base[at+2]+(filtered[at+2]-base[at+2])*mix;
  if(detail||focus){
   const neighbors=[Math.max(0,at-4),Math.min(filtered.length-4,at+4),Math.max(0,at-width*4),Math.min(filtered.length-4,at+width*4)];let ar=0,ag=0,ab=0;
   for(const n of neighbors){ar+=base[n]+(filtered[n]-base[n])*mix;ag+=base[n+1]+(filtered[n+1]-base[n+1])*mix;ab+=base[n+2]+(filtered[n+2]-base[n+2])*mix;}
   const strength=detail-focus;r+=(r-ar/4)*strength;g+=(g-ag/4)*strength;b+=(b-ab/4)*strength;
  }
  const y=.2126*r+.7152*g+.0722*b,shadow=(1-y/255)**2*grade.shadows*.22,highlight=(y/255)**2*grade.highlights*.18;
  const split=(y/255)**2*grade.highlightTint*.12+(1-y/255)**2*grade.shadowTint*.12;
  const common=((y*exposure+brightness+shadow+highlight-128)*contrast+128)*finishScale+finishLift;
  const colorScale=saturation*exposure*contrast*finishScale;
  r=common+(r-y)*colorScale+grade.warmth*.18+grade.tint*.08+split;
  g=common+(g-y)*colorScale-grade.tint*.12;
  b=common+(b-y)*colorScale-grade.warmth*.18+grade.tint*.08-split;
  const vig=Math.max(0,Math.min(1,1-grade.vignette/100*Math.min(1,(x*x+yy*yy)*1.5)));
  pixels[i]=Math.max(0,Math.min(255,r*vig));pixels[i+1]=Math.max(0,Math.min(255,g*vig));pixels[i+2]=Math.max(0,Math.min(255,b*vig));
 }
}

function legacyGradePixels(pixels,original,width,height,grade){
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
