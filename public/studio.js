export const clothes = {
  top: [['Cherry jacket', '#bd2937'], ['Ink blazer', '#272831'], ['Lime knit', '#acbb56'], ['Cream tee', '#efe1ca'], ['Blue jacket', '#345eb6'], ['Cherry couture coat', '#df76a7'], ['Cropped hoodie','#c8a4ea'], ['Puff blouse','#f7d6e8'], ['Denim jacket','#6687ab'], ['Ruffle blouse','#f5e0ba']],
  bottom: [['Black trousers', '#34303a'], ['Indigo jeans', '#525877'], ['Ivory trousers', '#e2d5b9'], ['Lilac skirt', '#ad91ba'], ['Rose satin skirt', '#db76a6'], ['Pleated mini','#bda9e0'], ['Tulle midi','#edb8dd'], ['Wide trousers','#9b88af'], ['Denim shorts','#6691b3']],
  shoes: [['Black boots', '#28242a'], ['White sneakers', '#f0ebe0'], ['Red flats', '#a62c3e'], ['Pink platform boots', '#da71ac'], ['Mary Janes','#ad5f85'], ['Silver heels','#c5bcd7'], ['Pastel trainers','#d4b0e5'], ['Ankle-strap pumps','#9b3151'], ['Platform buckle boots','#59456b'], ['Contrast high-top trainers','#e9ddd3']],
  accessory: [['None', '#0000'], ['Black shades', '#242126'], ['Gold hoops', '#ecad49'], ['Silk scarf', '#92708c'], ['Tennis necklace', '#e5d6b9'], ['Gold watch', '#daa94f'], ['Heart shades', '#bd3673']],
  nails: [['Natural', '#d79483'], ['Cherry gloss', '#a6193c'], ['Chrome', '#c8dce8'], ['Black lacquer', '#241c2c'], ['French tips', '#f7e4dd']],
  phone: [['None', '#0000'], ['Onyx Pro', '#302c36'], ['Pearl Flip', '#e7d8ca'], ['Violet Max', '#9d7cb2']],
  bag: [['None', '#0000'], ['Saddle bag', '#8d4b35'], ['Silver mini bag', '#b5b5c4'], ['Quilted tote', '#302733'], ['Cherry clutch', '#a62d4b'],['Pearl evening clutch','#efd9e4'],['Couture top handle','#d88aa8'],['Chain shoulder bag','#70446d']],
  car: [['None', '#0000'], ['Bordeaux GT', '#872a42'], ['Ivory Roadster', '#e8d8b6'], ['Onyx Coupé', '#312d3b'], ['Silver Touring', '#9a9cac'], ['Rose GT', '#d577b2']],
  extra: [['Polished', '#e8b7d4'], ['Playful', '#d595c9'], ['Dramatic', '#b497e3'], ['Maximal', '#a871d0']],
  hairstyle: [['Long', '#473344'], ['Bun', '#926784'], ['Bob', '#423237'], ['Ponytail','#473344'], ['Twin buns','#473344'], ['Two braids','#473344'], ['Curly hair','#473344'], ['Short crop','#473344'], ['Long straight','#473344'],['Editorial waves','#473344'],['Sleek high ponytail','#473344'],['Sculpted long bob','#473344'],['Sculpted curls','#473344']],
  hair: [['Espresso', '#302123'], ['Copper', '#8d462d'], ['Blonde', '#d4a764'], ['Black', '#221c20'], ['Rose pink','#dc88ac'], ['Lilac','#a28ac7'], ['Silver','#b7b4c0'], ['Chestnut','#75503e'], ['Auburn','#923d2b'], ['Midnight blue','#405372'], ['Honey blonde','#ddba84']],
  skin: [['Warm beige', '#c98b6b'], ['Deep brown', '#855037'], ['Golden tan', '#a76d4c'], ['Fair', '#eab598'], ['Porcelain','#f3d1bb'], ['Rich mahogany','#643e32'], ['Olive warm','#be936f']],
  scene: [['Studio', '#e7c1df'], ['Rooftop', '#f1bbcc'], ['Gallery', '#cbbcec'], ['Hotel entrance', '#d6bba0'], ['Boulevard', '#a9b2c6']]
};
const item=(name,color='#e5d7eb')=>[name,color];
const choices=(...names)=>names.map(name=>item(name));
const palette=[item('Original','#0000'),item('Blush pink','#ef9fc6'),item('Cherry red','#ad244b'),item('Lilac','#b39adc'),item('Sky blue','#92b9e6'),item('Mint','#8dc3a8'),item('Ivory','#eee1cb'),item('Black','#332737'),item('Gold','#d9b46e'),item('Silver','#b9bac8'),item('Plum','#70446d'),item('Coral','#e48e82'),item('Navy','#40547b'),item('Peach','#f0bca6')];
const fabrics=choices('Original','Cotton','Satin','Velvet','Knit','Denim','Metallic');
const prints=choices('Original','Stripes','Polka dots','Hearts','Stars','Gingham','Flowers','Checkerboard');
export const advancedChoices={
 bodyStyle:choices('Regular frame','Petite frame','Tall frame','Fuller frame'),
 proportionStyle:choices('Fashion doll','Classic model','Cute doll','Anime figure'),
 faceModel:choices('Anime sculpt','Editorial sculpt','Anime rig'),
 faceShape:choices('Classic','Round','Oval','Heart shape','Soft square'),
 eyeSize:choices('Classic','Small','Big','Extra big'),eyeShape:choices('Classic','Round','Almond','Upturned','Sleepy'),
 eyeSpacing:choices('Classic','Close','Wide'),
 eyeColor:[item('Original','#9a684b'),item('Dark brown','#4f2e2b'),item('Hazel','#977a43'),item('Green','#558558'),item('Blue','#5c8fc5'),item('Grey','#9b9cae'),item('Violet','#9b79c9'),item('Aqua','#499caa')],
 browShape:choices('Classic','Straight','Arched','Soft','Bold','Feathered brows','Fine brows','No brows'),
 browColor:[item('Original','#201223'),item('Espresso','#473344'),item('Copper','#8d462d'),item('Blonde','#c59a62'),item('Rose pink','#ce84a7')],
 lashStyle:choices('Classic','Natural','Long lashes','Winged','Wispy lashes','Doll lashes','No lashes'),
 lowerLashStyle:choices('Match upper','Natural lower lashes','Defined lower lashes','Doll lower lashes','Wispy lower lashes','No lower lashes'),
 lowerLashColor:[item('Match upper','#241a20'),item('Black','#241a20'),item('Espresso','#51332e'),item('Soft brown','#855c47'),item('Rose pink','#ac6687'),item('Plum','#70436b')],
 lashColor:[item('Black','#241a20'),item('Espresso','#51332e'),item('Soft brown','#855c47'),item('Rose pink','#ac6687'),item('Plum','#70436b')],
 noseShape:choices('Classic','Button','Soft oval','Small'),
 mouthShape:choices('Classic','Small','Smile','Heart shape','Full'),
 lipColor:[item('Original','#bd497a'),item('Rosy','#d36f98'),item('Cherry red','#ac264d'),item('Peach','#e6a083'),item('Plum','#773a70'),item('Nude','#bc837b'),item('Hot pink','#e53b91'),item('Berry','#a3265e'),item('Coral','#e86b67'),item('Wine','#76294d'),item('Soft rose','#cb8290')],
 nailColor:palette,nailShape:choices('Natural round','Oval nails','Square nails','Almond nails','Stiletto nails','Coffin nails'),nailFinish:choices('Original','Glossy polish','Satin polish','Matte polish','Chrome polish','Pearl shimmer'),
 lipFinish:choices('Glossy','Satin','Matte','Metallic','Clear shimmer'),lipLiner:choices('None','Soft outline','Defined outline','Ombre outline'),lipLinerColor:[item('Match lips','#0000'),item('Rose','#ac536a'),item('Cocoa','#764839'),item('Wine','#76294d'),item('Nude','#b47b72')],
 eyeShadow:[item('Rose glow','#b56779'),item('Peach shimmer','#c9856a'),item('Plum smoke','#785270'),item('Cocoa shadow','#87574c'),item('Lilac shadow','#9d79b2'),item('No shadow','#0000')],
 eyeLiner:choices('Winged liner','Soft liner','Bold cat eye','No liner','Classic thin','Graphic crease','Double wing','Siren','Smoky'),
 eyeLinerColor:[item('Black','#211925'),item('Cocoa','#68414a'),item('Burgundy','#742b42'),item('Navy','#34416a'),item('Emerald','#236b54'),item('Plum','#673657'),item('Ivory','#f4e9d9'),item('Silver','#b9bac8'),item('Gold','#d9b46e')],
 lowerLiner:choices('None','Outer third','Full','Waterline','Smoky'),lowerLinerColor:[item('Black','#211925'),item('Cocoa','#68414a'),item('Burgundy','#742b42'),item('Navy','#34416a'),item('Emerald','#236b54'),item('Plum','#673657'),item('Ivory','#f4e9d9'),item('Silver','#b9bac8'),item('Gold','#d9b46e')],
 blush:choices('Original','Soft pink','Peach','Bold blush','None'),freckles:choices('None','Light freckles','Star freckles'),fringe:choices('Original','Full fringe','Side fringe','Curtain bangs'),
 headwear:choices('Original','Hair bow','Beret','Tiara','Headband','Cat ears','None','Pearl hair pins','Star hair clip'),earrings:choices('Original','Pearl studs','Star drops','Heart drops','Gold hoops','None','Pearl drop earrings','Sunburst earrings'),
 necklace:choices('Original','Pearl collar','Heart pendant','Gold chain','None','Layered chains','Pearl pendant'),glasses:choices('Original','Round glasses','Heart shades','Black shades','None','Cat-eye glasses','Rectangular glasses','Aviator glasses','Oval glasses','Oversized shades','Crystal butterfly','Pearl cat-eye','Sculpted hexagon','Double-bridge aviator','Marquise rimless'),
 shoeMaterial:choices('Original','Smooth leather','Patent leather','Suede','Satin','Metallic'), shoeToe:choices('Original','Rounded toe','Pointed toe','Square toe'), shoeHardware:choices('Original','Plain','Buckles','Laces','Ankle straps'),
 bagMaterial:choices('Original','Smooth leather','Patent leather','Suede','Satin','Metallic'),bagPrint:choices('Original','Quilted','Croc texture','Contrast piping'),bagLock:choices('Original','Square clasp','Round clasp','Turn lock','No clasp','Double ring clasp'),
 glassesColor:palette, glassesLens:choices('Original','Clear lenses','Rose lenses','Smoke lenses','Amber lenses'),
 earringColor:palette,necklaceColor:palette,
 topColor:palette,bottomColor:palette,shoeColor:palette,bagColor:palette,trimColor:palette,
 topFabric:fabrics,bottomFabric:fabrics,topPrint:prints,bottomPrint:prints,
 sleeveCut:choices('Original','Short sleeve','Puff sleeve','Long sleeve','Sleeveless'),
 neckline:choices('Original','Crew neck','Square neck','V-neck','Collared','High neck'),
 skirtLength:choices('Original','Mini','Midi','Maxi'),legFit:choices('Original','Slim','Wide leg','Flared'),
};
Object.assign(clothes,advancedChoices);
// Neutral is the centre of each continuous, fictional character morph. IDs
// remain stable and are saved alongside old preset IDs (never measurements).
export const shapeGroups=Object.freeze({
 Body:{headSizeMorph:'Head size',torsoLengthMorph:'Torso length',handSizeMorph:'Hand size',heightMorph:'Height',widthMorph:'Body width',shoulderMorph:'Shoulder width',waistMorph:'Waist width',hipMorph:'Hip width',legMorph:'Leg length',armMorph:'Arm width'},
 Hair:{hairVolumeMorph:'Hair volume',hairLengthMorph:'Hair length',hairShineMorph:'Hair shine'},
 Face:{faceWidthMorph:'Face width',faceLengthMorph:'Face length',jawMorph:'Jaw width',cheekMorph:'Cheeks',chinMorph:'Chin length',earMorph:'Ear size'},
 Eyes:{eyeWidthMorph:'Eye width',eyeHeightMorph:'Eye openness',eyeSpacingMorph:'Eye spacing',eyeTiltMorph:'Eye tilt'},
 Brows:{browMorph:'Brow height',browAngleMorph:'Brow angle',browLengthMorph:'Brow length',browThicknessMorph:'Brow thickness',browArchMorph:'Brow arch',browTailMorph:'Brow tail',browSpacingMorph:'Brow spacing',browDensityMorph:'Brow fullness'},
 Lashes:{lashLengthMorph:'Lash length',lashDensityMorph:'Lash density',lashThicknessMorph:'Lash thickness',lashCurlMorph:'Lash curl',lashFanMorph:'Lash fan',lashLineMorph:'Lash line'},
 'Lower lashes':{lowerLashMorph:'Lower lash length',lowerLashDensityMorph:'Lower lash density',lowerLashThicknessMorph:'Lower lash thickness',lowerLashCurlMorph:'Lower lash curl',lowerLashFanMorph:'Lower lash fan',lowerLashLineMorph:'Lower lash line'},
 Nose:{noseWidthMorph:'Nose width',noseLengthMorph:'Nose length',noseDepthMorph:'Nose projection',noseTipMorph:'Nose tip'},
 Mouth:{mouthWidthMorph:'Mouth width',upperLipMorph:'Upper lip fullness',lowerLipMorph:'Lower lip fullness',mouthPositionMorph:'Mouth position'},
 Makeup:{eyeShadowStrengthMorph:'Shadow intensity',blushStrengthMorph:'Blush intensity',highlightMorph:'Highlighter'},
 Eyeliner:{linerStrengthMorph:'Liner intensity',linerThicknessMorph:'Liner thickness',linerWingLengthMorph:'Wing length',linerWingAngleMorph:'Wing angle',linerInnerCornerMorph:'Inner corner',lowerLinerThicknessMorph:'Lower thickness',lowerLinerLengthMorph:'Lower length',lowerLinerStrengthMorph:'Lower intensity'},
 Nails:{nailLengthMorph:'Nail length',nailWidthMorph:'Nail width'},
 Lips:{lipGlossMorph:'Lip gloss',lipOpacityMorph:'Lip opacity',lipLinerStrengthMorph:'Lip liner intensity'},
 Expression:{smileMorph:'Smile',mouthOpenMorph:'Mouth opening',squintMorph:'Eye expression',browLiftMorph:'Brow expression'},
 Shoes:{shoeWidthMorph:'Shoe width',shoeLengthMorph:'Shoe length',heelHeightMorph:'Heel height',shoeArchMorph:'Shoe arch',soleHeightMorph:'Sole thickness',bootHeightMorph:'Boot height',strapWidthMorph:'Strap width'},
 Bags:{bagWidthMorph:'Bag width',bagHeightMorph:'Bag height',bagDepthMorph:'Bag depth',bagHandleMorph:'Handle length',bagShapeMorph:'Bag roundness'},
 Jewelry:{earringSizeMorph:'Earring size',earringDropMorph:'Earring drop',necklaceLengthMorph:'Necklace length',pendantSizeMorph:'Pendant size'},
 Glasses:{frameSizeMorph:'Frame size',frameWidthMorph:'Frame width',frameThicknessMorph:'Frame thickness',templeLengthMorph:'Temple length'},
 Garments:{topFitMorph:'Top fit',topLengthMorph:'Top length',sleeveWidthMorph:'Sleeve width',sleeveLengthMorph:'Sleeve length',topFoldMorph:'Top folds',skirtFlareMorph:'Skirt flare',skirtHemMorph:'Skirt length',bottomFoldMorph:'Fabric folds',pantWidthMorph:'Trouser width'},
});
export const shapeControls=Object.freeze(Object.assign({},...Object.values(shapeGroups)));
export const expressionControls=shapeGroups.Expression;
export const shapeNeutral=10;
export const neutralShape=()=>Object.fromEntries(Object.keys(shapeControls).map(k=>[k,shapeNeutral]));
export const expressionFor=(look,shot={})=>Object.fromEntries(Object.keys(expressionControls).map(k=>[k,shot.expression?.[k]??look[k]??shapeNeutral]));
export const morph=(look,k)=>((Number.isFinite(look[k])?look[k]:shapeNeutral)-shapeNeutral)/10;
export const clampShape=value=>Math.min(20,Math.max(0,Math.round(Number(value)||0)));
export const advancedLookKeys=Object.freeze([...Object.keys(advancedChoices),...Object.keys(shapeControls)]);
export const defaultLook = {...Object.fromEntries(Object.keys(clothes).map(key => [key, 0])),...neutralShape()};
// Stored photos before these options existed depict the previous sculpt and
// proportions. Live profiles use the latest defaults; historical photos do not.
export function storedPhotoLook(look){return {...look,proportionStyle:look?.proportionStyle??1,faceModel:look?.faceModel??1};}
export function lookColor(key,look){
 const override={top:'topColor',bottom:'bottomColor',shoes:'shoeColor',bag:'bagColor'}[key];
 if(override&&look[override]>0)return clothes[override][look[override]]?.[1]??clothes[key][look[key]]?.[1]??clothes[key][0][1];
 return (clothes[key]?.[look[key]]??clothes[key]?.[0])?.[1];
}
/* New pieces only; all pre-existing choices remain free and retain their IDs. */
export const shopItems=Object.freeze([
 ...[6,7,8,9].map((index,i)=>({key:'top',index,price:[45,50,65,55][i]})),
 ...[5,6,7,8].map((index,i)=>({key:'bottom',index,price:[40,65,55,35][i]})),
 ...[4,5,6].map((index,i)=>({key:'shoes',index,price:[35,50,40][i]})),
]);
export const itemKey=(key,index)=>key+':'+index;
export const shopPrice=(key,index)=>shopItems.find(i=>i.key===key&&i.index===index)?.price??0;
export const poseControls=Object.freeze({
 leftArm:{min:-25,max:150},rightArm:{min:-25,max:150},leftElbow:{min:-25,max:125},rightElbow:{min:-25,max:125},
 leftLeg:{min:-35,max:65},rightLeg:{min:-35,max:65},leftKnee:{min:0,max:65},rightKnee:{min:0,max:65},
 headTilt:{min:-35,max:35},headTurn:{min:-50,max:50},waist:{min:-25,max:25},
 leftArmForward:{min:-60,max:130},rightArmForward:{min:-60,max:130},leftElbowBend:{min:0,max:125},rightElbowBend:{min:0,max:125},
 leftWrist:{min:-70,max:70},rightWrist:{min:-70,max:70},leftLegForward:{min:-45,max:65},rightLegForward:{min:-45,max:65},
 headNod:{min:-35,max:35},waistTurn:{min:-40,max:40},waistLean:{min:-25,max:25}
});
export const legacyPoseKeys=Object.freeze(['leftArm','rightArm','leftElbow','rightElbow','leftLeg','rightLeg','leftKnee','rightKnee','headTilt','headTurn','waist']);
export const neutralPose=()=>Object.fromEntries(Object.keys(poseControls).map(key=>[key,0]));
export const motions=Object.freeze(['Still','Wave','Runway turn','Peace pose','Fashion sway','Custom sequence','Runway stroll','Editorial glance','Catwalk & Turn','360° Spin','Pop Dance','Step & Twirl']);
// Presets are ordinary manual recipes: old numeric pose IDs and saved posts remain unchanged.
export const fashionPoses=Object.freeze([
 {name:'Sitting', joints:{leftLegForward:50,rightLegForward:50,leftKnee:55,rightKnee:55,waistLean:5}},
 {name:'Looking back', joints:{waistTurn:-25,headTurn:45,headTilt:5}},
 {name:'Over shoulder', joints:{waistTurn:25,headTurn:-40,headTilt:-6}},
 {name:'Walking', joints:{leftLegForward:25,rightLegForward:-20,leftKnee:12,rightKnee:8,leftArmForward:-12,rightArmForward:15}},
 {name:'Handbag', joints:{leftArm:12,leftElbowBend:25,leftWrist:10,waist:5}},
 {name:'Phone', joints:{rightArm:35,rightArmForward:40,rightElbowBend:75,rightWrist:-10,headTilt:6}},
 {name:'Hand on hip', joints:{rightArm:35,rightElbow:55,waist:-5}}
]);
// The added loops are periodic and begin at neutral, so a clip joins smoothly.
export function fashionMotion(motion,time){
 const phase=2*Math.PI*((Number.isFinite(time)?time:0)/2.6);
 const s=Math.sin(phase), shift=(1-Math.cos(phase))/2;
 if(motion===6)return {waist:4*s,headTurn:5*s,leftLegForward:14*s,rightLegForward:-14*s,leftArmForward:-8*s,rightArmForward:8*s,leftWrist:5*s,rightWrist:-5*s};
 if(motion===7)return {waist:5*s,waistTurn:8*s,headTurn:-12*s,headTilt:5*shift,leftArm:7*shift,rightArm:9*shift,leftWrist:8*s,rightWrist:-8*s};
 if(motion===8){const p=((time/2.6)%1+1)%1, active=Math.min(1,p/.05,Math.max(0,(.38-p)/.05))+Math.min(1,Math.max(0,(p-.55)/.05),Math.max(0,(.93-p)/.05)), stride=Math.sin(phase*3)*active;return {waist:6*stride,waistTurn:5*stride,headTurn:8*s,leftLegForward:25*stride,rightLegForward:-25*stride,leftKnee:18*Math.max(0,stride),rightKnee:18*Math.max(0,-stride),leftArmForward:-18*stride,rightArmForward:18*stride,leftElbowBend:8*shift,rightElbowBend:8*shift};}
 if(motion===9)return {leftArm:55*shift,rightArm:55*shift,leftElbowBend:30*shift,rightElbowBend:30*shift,headTurn:12*s,headTilt:4*s,waistTurn:5*s};
 if(motion===10){const beat=Math.sin(2*phase),off=Math.sin(2*phase-Math.PI/3)-Math.sin(-Math.PI/3);return {waist:10*s,waistTurn:12*beat,waistLean:6*off,headTilt:8*s,headNod:6*beat,leftArm:24*shift+18*s,rightArm:24*shift-18*s,leftElbowBend:25*shift,rightElbowBend:25*shift,leftLeg:10*s,rightLeg:-10*s,leftKnee:14*Math.max(0,beat),rightKnee:14*Math.max(0,-beat)};}
 if(motion===11)return {leftArm:100*shift,rightArm:100*shift,leftElbowBend:25*shift,rightElbowBend:25*shift,leftLegForward:20*s,rightLegForward:-20*s,rightKnee:25*shift,waist:5*s,headTurn:10*s,headTilt:5*s};
 return {};
}
// Root offsets are measured in scene units; yaw is in radians and wraps at one turn.
export function fashionRootMotion(motion,time){
 const p=((Number.isFinite(time)?time:0)/2.6%1+1)%1, a=2*Math.PI*p;
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 if(motion===8){const out=smooth(p/.38),back=smooth((p-.55)/.38);return {x:.06*Math.sin(4*a),y:.025*(1-Math.cos(4*a)),z:.35*(out-back),yaw:Math.PI*(smooth((p-.38)/.17)+smooth((p-.93)/.07))};}
 if(motion===9)return {x:0,y:.025*(1-Math.cos(2*a)),z:0,yaw:2*Math.PI*smooth(p)};
 if(motion===10)return {x:.16*Math.sin(a),y:.035*(1-Math.cos(4*a)),z:.06*Math.sin(2*a),yaw:.15*Math.sin(a)};
 if(motion===11)return {x:.12*Math.sin(a),y:.025*(1-Math.cos(4*a)),z:.12*Math.sin(a),yaw:2*Math.PI*smooth((p-.35)/.4)};
 return {x:0,y:0,z:0,yaw:0};
}
export const timelineEasings=Object.freeze(['smooth','linear']);
// Legacy sequences use smooth interpolation and do not interpolate last-to-first.
export function sequencePose(frames, time, easing='smooth', loop=false){
 if(!Array.isArray(frames)||frames.length<2||frames.length>3)return neutralPose();
 const progress=Math.max(0,Math.min(1,Number.isFinite(time)?time:0));
 const segments=loop?frames.length:frames.length-1, position=progress*segments;
 const index=Math.min(segments-1,Math.floor(position)), fraction=position-index;
 const f=easing==='linear'?fraction:fraction*fraction*(3-2*fraction);
 const a=frames[index],b=frames[(index+1)%frames.length];
 return Object.fromEntries(Object.keys(poseControls).map(key=>{
   const x=Number(a?.[key]),y=Number(b?.[key]);
   return [key,(Number.isFinite(x)?x:0)*(1-f)+(Number.isFinite(y)?y:0)*f];
 }));
}

export function clampPose(key,value){const p=poseControls[key];return p?Math.min(p.max,Math.max(p.min,Math.round(Number(value)||0))):0;}


export const shots = {
  pose: ['Editorial', 'Phone pose', 'Over the shoulder', 'Manual'],
  frame: ['Full outfit', 'Wide', 'Detail'],
};
export const defaultShot = { pose: 0, frame: 0, manual:neutralPose(), motion:1 };

export function draw(canvas, look, time = 0, shot = defaultShot) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const color = key => lookColor(key,look);
  const extra = look.extra ?? 0;
  const sparkle = (x, y, radius, opacity = 1) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(radius / 10, radius / 10);
    ctx.globalAlpha = opacity;
    shape('#fff4fa', 'M0 -10 Q1 -1 10 0 Q1 1 0 10 Q-1 1 -10 0 Q-1 -1 0 -10 Z');
    ctx.restore();
  };
  const shape = (fill, path) => {
    ctx.fillStyle = fill;
    ctx.fill(new Path2D(path));
  };
  const ellipse = (fill, x, y, rx, ry) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.save();
  ctx.scale(w / 450, h / 560);
  const background = ctx.createLinearGradient(0, 0, 450, 560);
  background.addColorStop(0, color('scene'));
  background.addColorStop(1, '#fff4e9');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 450, 560);
  shape('#ffffff35', 'M33 410 V165 C33 10 222 10 222 165 V410 Z');
  shape('#7b4e3835', 'M0 438 L450 400 V560 H0 Z');
  for (let n = 0; n < 8; n++) {
    shape('#fff3', `M${n * 89 - 60} 560 L${n * 72} 415 L${n * 72 + 2} 415 L${n * 89 - 55} 560 Z`);
  }
  if (look.scene === 1) {
    shape('#674e605c', 'M0 378 V280 H45 V311 H88 V260 H140 V351 H350 V284 H396 V320 H450 V432 Z');
    shape('#fbdfaa', 'M355 130 a32 32 0 1 0 1 0 Z');
  }
  if (look.scene === 3 || look.scene === 4) {
    shape('#56485d55', 'M19 75 H432 V400 H19 Z');
    shape('#f1ddc9', 'M48 394 V155 Q48 86 125 86 Q201 86 201 155 V394 Z M252 394 V155 Q252 86 330 86 Q406 86 406 155 V394 Z');
    shape('#3e35444c', 'M64 390 V160 Q64 103 125 103 Q185 103 185 160 V390 Z M268 390 V160 Q268 103 330 103 Q390 103 390 160 V390 Z');
    shape('#fff4', 'M54 193 H396 V198 H54 Z M54 258 H396 V263 H54 Z M54 330 H396 V335 H54 Z');
  }
  if (look.scene === 2) {
    shape('#504565', 'M307 112 H398 V250 H307 Z');
    shape('#d6aa94', 'M314 119 H391 V243 H314 Z');
    shape('#86566f', 'M320 230 L380 130 L376 220 Z');
  }
  if (look.car) {
    ctx.save();
    ctx.translate(225, 422);
    ctx.scale(1 + extra * .045, 1 + extra * .15);
    ctx.translate(-225, -445);
    ellipse('#2d253549', 226, 488, 213, 19);
    const touring = look.car === 4;
    const roadster = look.car === 2;
    shape('#231e2b', 'M18 448 Q26 428 55 421 L91 409 H355 Q405 413 432 438 L434 469 H15 Z');
    shape(color('car'), `M15 446 Q25 422 76 410 L118 ${roadster ? 400 : 366} Q137 ${touring ? 344 : 349} 186 ${touring ? 346 : 351} H275 Q320 354 351 391 L410 409 Q432 417 438 445 L430 465 H18 Z`);
    shape('#342b3c', `M94 405 L130 ${roadster ? 392 : 370} Q148 357 185 357 H272 Q309 363 336 396 Z`);
    shape('#c6d6df77', 'M147 367 L181 362 H263 Q296 369 322 390 H133 Z');
    shape('#ffffff42', 'M29 440 Q94 410 367 420 Q402 423 427 442 L421 446 Q345 423 32 444 Z');
    shape('#fff3c5', 'M396 424 L425 431 L430 440 L400 436 Z');
    shape('#d74d6d', 'M17 435 L45 427 L42 438 L15 444 Z');
    for (const x of [83, 365]) {
      ellipse('#251f2c', x, 463, 35, 34);
      ellipse('#ada9b0', x, 463, 22, 22);
      ellipse('#4e4854', x, 463, 16, 16);
      shape('#d9d4db', `M${x-3} 443 H${x+3} V483 H${x-3} Z M${x-20} 460 H${x+20} V466 H${x-20} Z`);
    }
    for (let n = 0; n <= extra; n++) sparkle(338 + n * 18, 370 - n * 8, 8 + n * 3);
    ctx.restore();
  }
  if (shot.frame === 1) {
    ctx.translate(75, 116);
    ctx.scale(.69, .69);
  } else if (shot.frame === 2) {
    ctx.scale(1.65, 1.65);
    ctx.translate(-89, -32);
  }
  if (shot.pose === 2) {
    ctx.translate(447, 0);
    ctx.scale(-1, 1);
  }
  ellipse('#51363438', 232, 515, 94, 13);
  if(shot.motion>=8&&shot.motion<=11){
    const root=fashionRootMotion(shot.motion,time), pose=fashionMotion(shot.motion,time);
    ctx.translate(root.x*95,-root.y*95-root.z*18);
    ctx.translate(229,310);ctx.rotate((pose.waist||0)*Math.PI/500);ctx.scale(.35+.65*Math.abs(Math.cos(root.yaw)),1);ctx.translate(-229,-310);
  }else ctx.translate(Math.sin(time * 2.7) * 5, Math.sin(time * 2.7) * 2);
  const skin = color('skin');
  const hair = color('hair');
  const top = color('top');
  const bottom = color('bottom');
  const shoe = color('shoes');
  if (look.hairstyle === 1) {
    ellipse(hair, 247, 60, 18, 16);
    shape(hair, 'M190 109 C181 58 274 44 271 112 L260 139 H202 Z');
  } else if (look.hairstyle === 2) {
    shape(hair, 'M190 103 C180 60 263 46 269 91 L278 137 Q228 152 182 137 Z');
  } else {
    shape(hair, 'M191 107 C183 70 204 58 231 60 C264 59 275 84 271 119 L280 164 Q254 177 225 157 Q192 176 177 158 Z');
  }
  shape(skin, 'M211 132 L249 132 L250 167 L267 177 L226 216 L194 177 L211 163 Z');
  if(shot.motion>=8&&shot.motion<=11){
    const pose=fashionMotion(shot.motion,time),skirt=[3,4,5,6].includes(look.bottom);
    if(skirt)shape(bottom,'M192 314 H261 L275 421 H177 Z');
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=skirt?22:28;ctx.strokeStyle=skirt?skin:bottom;
    for(const [x,side] of [[206,-1],[246,1]]){
      const leg=pose[side<0?'leftLegForward':'rightLegForward']||0,knee=pose[side<0?'leftKnee':'rightKnee']||0;
      const hipY=skirt?419:327,kneeX=x+leg*.48,kneeY=skirt?451:409,footX=kneeX+side*knee*.32,footY=505-Math.max(0,knee)*.5;
      ctx.beginPath();ctx.moveTo(x,hipY);ctx.lineTo(kneeX,kneeY);ctx.lineTo(footX,footY);ctx.stroke();
      ellipse(shoe,footX+side*6,footY,20,8);
    }
    ctx.restore();
  }else{
  shape(bottom, [3,4,5,6].includes(look.bottom)
    ? 'M192 314 H261 L275 421 H177 Z'
    : 'M193 311 L262 312 L269 372 L256 486 H228 L226 389 L215 486 H187 L182 367 Z');
  if ([3,4,5,6].includes(look.bottom)) shape(skin, 'M190 420 H220 L215 488 H191 Z M235 420 H262 L258 488 H237 Z');
  if (look.shoes === 1) {
    shape(shoe, 'M187 486 H216 L218 505 Q196 513 164 509 V502 Z M234 486 H261 L272 498 L284 502 V509 H232 Z');
    shape('#b5b8b4', 'M164 506 Q196 508 218 502 V508 Q194 513 164 511 Z M232 504 H284 V511 H232 Z');
  } else if (look.shoes === 2) {
    shape(shoe, 'M186 490 Q204 503 215 491 L217 507 Q189 513 171 509 Q167 502 186 490 Z M233 490 Q251 499 262 490 L280 504 Q283 512 232 511 Z');
  } else {
    shape(shoe, 'M188 480 H216 L218 507 Q203 515 167 510 Q165 501 188 490 Z M233 480 H261 L267 496 Q289 502 281 511 H233 Z');
  }
  }
  const tee = look.top === 3;
  shape(skin, 'M176 194 L198 197 L176 262 L160 313 L145 306 L151 252 Z M260 197 L274 181 Q291 204 302 256 L279 302 L261 293 L274 251 Z');
  if (tee) {
    shape(top, 'M208 167 Q227 195 248 167 L275 179 L290 218 L267 226 L258 210 L262 320 Q229 333 190 322 L192 215 L177 231 L157 217 L177 182 Z');
    shape('#6857483f', 'M208 167 Q227 195 248 167 L251 176 Q229 207 205 175 Z');
  } else {
    const longer = look.top === 0 || look.top === 1;
    shape(top, `M204 166 L227 183 L252 166 L274 175 Q293 200 302 256 L279 302 L261 293 L274 251 L263 222 L265 ${longer ? 345 : 313} Q223 ${longer ? 358 : 324} 186 ${longer ? 348 : 314} L192 224 L176 261 L163 309 L143 301 L151 252 L176 185 Z`);
    if (look.top === 2) {
      shape('#56683266', 'M204 166 Q227 187 252 166 L258 171 Q228 198 198 171 Z M187 305 Q221 316 265 307 L265 313 Q221 327 186 314 Z');
      shape('#ffffff24', 'M208 217 H211 V305 H208 Z M225 216 H228 V311 H225 Z M242 215 H245 V307 H242 Z');
    } else {
      shape('#ffffff30', 'M204 166 L227 183 L252 166 L262 181 L235 230 L232 336 H228 L224 232 L193 182 Z');
      shape('#13102135', 'M263 222 L263 323 L246 327 L252 263 Z M176 184 L189 190 L166 259 L152 266 Z');
      if (look.top !== 4) {
        ellipse('#e2b98f', 235, 259, 2.5, 2.5);
        ellipse('#e2b98f', 235, 286, 2.5, 2.5);
      } else {
        shape('#e5d4c4', 'M197 245 H215 V249 H197 Z M237 245 H254 V249 H237 Z');
      }
    }
  }
  shape(skin, 'M143 301 L163 309 L156 332 Q148 344 142 332 Z M261 293 L279 301 L268 323 Q255 329 252 317 Z');
  ctx.save();
  ctx.translate(229, 151);
  ctx.scale(1.18 + extra * .058, 1.12 + extra * .06);
  ctx.translate(-229, -151);
  ellipse(skin, 195, 111, 7, 11);
  ellipse(skin, 263, 111, 7, 11);
  shape(skin, 'M194 96 C198 66 257 63 264 99 L260 124 Q251 148 230 152 Q208 149 197 126 Z');
  shape(hair, 'M190 110 Q182 69 221 62 Q268 56 271 109 Q253 104 235 79 Q218 104 190 110 Z');
  for (const eye of [213, 247]) {
    ellipse('#402238', eye, 110, 7.2 + extra * .6, 8.9 + extra * .7);
    ellipse('#fff9f8', eye, 111, 5.4 + extra * .5, 7.2 + extra * .7);
    ellipse('#563148', eye + 1, 111, 4.6 + extra * .4, 6.9 + extra * .6);
    ellipse('#fffaf9', eye - 1, 108, 1.65, 1.9);
    ellipse('#fff9f8', eye + 3.3, 114, .8, .8);
  }
  ellipse('#e767955e', 204, 122, 6, 3.2);
  ellipse('#e767955e', 254, 122, 6, 3.2);
  shape('#a23e50', 'M220 130 Q231 124 240 130 Q231 138 220 130 Z');
  if (look.accessory === 1) {
    shape('#ef9cb9', 'M194 105 Q208 101 225 106 H234 Q251 101 266 106 L258 123 Q245 128 234 112 H225 Q215 128 201 122 Z');
    shape(color('accessory'), 'M198 107 Q210 103 226 110 Q215 125 204 119 Z M233 110 Q251 103 262 108 L256 119 Q245 126 233 110 Z');
    shape('#fff6', 'M206 107 L218 107 L209 118 L205 115 Z M244 107 L254 107 L246 118 L243 115 Z');
  }
  if (look.accessory === 2) {
    ellipse(color('accessory'), 195, 124, 4 + extra * 1.3, 6 + extra * 1.8);
    ellipse(color('accessory'), 264, 124, 4 + extra * 1.3, 6 + extra * 1.8);
    sparkle(267, 123, 3 + extra * 2);
  }
  ctx.restore();
  if(shot.motion>=8&&shot.motion<=11){
    const pose=fashionMotion(shot.motion,time);
    ctx.save();ctx.lineCap='round';ctx.lineWidth=13;ctx.strokeStyle=skin;
    for(const [x,side] of [[185,-1],[270,1]]){const arm=pose[side<0?'leftArm':'rightArm']||0,forward=pose[side<0?'leftArmForward':'rightArmForward']||0;ctx.beginPath();ctx.moveTo(x,190);ctx.lineTo(x+side*(25+arm*.55),275-forward*.45-arm*.4);ctx.stroke();}
    ctx.restore();
  }
  if (shot.pose === 1 && look.phone) {
    shape(top, 'M267 195 Q292 205 294 229 L314 174 L328 180 L302 251 Q291 265 278 252 L266 234 Z');
    shape(skin, 'M312 176 L315 158 Q328 150 336 165 L328 182 Z');
  }
  if (look.accessory === 3) {
    shape(color('accessory'), 'M207 158 Q227 174 251 157 L256 169 L241 180 L254 216 L238 227 L228 181 Q208 180 200 169 Z');
  }
  if (look.accessory === 4) {
    shape('#f9e9c0', 'M206 155 Q228 179 252 155 Q230 186 207 160 Z');
    ellipse('#fff9e7', 229, 172, 3, 4);
  }
  if (look.accessory === 5) shape(color('accessory'), 'M142 300 L159 305 L157 314 L142 309 Z');
  if (look.phone) {
    const [x, y] = shot.pose === 1 ? [318, 145] : [259, 298];
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1 + extra * .11, 1 + extra * .065);
    ctx.translate(-x, -y);
    ctx.fillStyle = '#211e27';
    ctx.beginPath();
    ctx.roundRect(x, y, 20, 34, 4);
    ctx.fill();
    ctx.fillStyle = color('phone');
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, 18, 32, 4);
    ctx.fill();
    ellipse('#312d3b', x + 5, y + 6, 2.4, 2.4);
    ellipse('#312d3b', x + 11, y + 6, 2.4, 2.4);
    if (look.phone === 2) shape('#847a80', `M${x+1} ${y+16} h18 v2 h-18 Z`);
    if (extra) sparkle(x + 16, y + 26, extra * 3);
    ctx.restore();
  }
  if (look.nails) {
    for (let finger = 0; finger < 4; finger++) {
      ellipse(color('nails'), 144 + finger * 2.7, 328 + finger, 1.5 + extra * .32, 2.5 + extra * .65);
      const raised = shot.pose === 1 && look.phone;
      ellipse(color('nails'), (raised ? 321 : 255) + finger * 2.7, (raised ? 162 : 319) + finger, 1.5 + extra * .32, 2.5 + extra * .65);
    }
  }
  if (look.bag && look.bag !== 4) {
    shape('#513442', 'M272 175 L278 179 L236 297 L231 294 Z');
    ctx.save();
    ctx.translate(239, 278);
    ctx.scale(1 + extra * .15, 1 + extra * .13);
    ctx.translate(-239, -278);
    shape(color('bag'), look.bag === 3 ? 'M208 273 H263 L259 331 H212 Z' : 'M223 275 Q248 271 259 285 L256 323 Q227 332 216 317 Z');
    shape('#f5dfaa', 'M231 294 H244 V300 H231 Z');
    if (extra) sparkle(247, 296, extra * 4);
    ctx.restore();
  }
  if (look.bag === 4) {
    shape(color('bag'), 'M132 310 L170 300 L176 320 L135 333 Z');
    shape('#e8c7a0', 'M134 313 L170 302 L171 305 L135 316 Z');
  }
  for (let n = 0; n < extra * 3; n++) {
    const x = 116 + (n * 43) % 235;
    const y = 100 + (n * 79) % 340;
    sparkle(x, y, 7 + (n * 3) % 10, .7 + .25 * Math.sin(time * 4 + n));
  }
  ctx.restore();
}

export async function captureClip(canvas, look, shot, render = draw) {
  if (!window.MediaRecorder || !canvas.captureStream) throw new Error('Clip capture is unavailable in this browser. You can still take photos.');
  const stream = canvas.captureStream(24);
  const mimeType = ['video/webm', 'video/mp4'].find(type => MediaRecorder.isTypeSupported(type));
  if (!mimeType) {
    stream.getTracks().forEach(track => track.stop());
    throw new Error('This browser cannot record a supported clip format.');
  }
  try {
    const recorder = new MediaRecorder(stream, { mimeType });
    const chunks = [];
    const finished = new Promise((resolve, reject) => {
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      recorder.onerror = () => reject(new Error('Recording failed.'));
    });
    recorder.start();
    const start = performance.now();
    for (let elapsed = 0; elapsed < 2600;) {
      elapsed = await new Promise(resolve => requestAnimationFrame(now => resolve(now - start)));
      render(canvas, look, elapsed / 1000, shot);
    }
    if (recorder.state !== 'inactive') recorder.stop();
    return await finished;
  } finally {
    stream.getTracks().forEach(track => track.stop());
    render(canvas, look, 0, shot);
  }
}
