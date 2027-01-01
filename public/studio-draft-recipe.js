import {clothes, defaultLook, expressionControls, motions, poseControls, shapeControls, shots} from './studio.js';
import {captionChoices, lightPresets, photoEffects, photoFilters, photoFinishes} from './safe-content.js';
import {validPetCapture} from './pets.js';
import {gradeKeys, validGrade} from './photo-grade.js';

export const studioDraftLimit=20;
export const draftUuid=value=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
export const sameDraftLook=(a,b)=>!!a&&!!b&&Object.keys(defaultLook).every(key=>a[key]===b[key]);
const record=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
const keysWithin=(value,keys)=>record(value)&&Object.keys(value).every(key=>keys.includes(key));
const int=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max;
const lookKeys=Object.keys(defaultLook), morphKeys=Object.keys(shapeControls), expressionKeys=Object.keys(expressionControls);
const poseKeys=Object.keys(poseControls);
const photoKeys=['outfitId','look','shot','photoStyle','effect','light','finish','kind','requestId','petRevision','petCapture','grading','revisions','venue','outfitWizardStage','outfitWizardTab','outfitWizardAdjustment','name','caption','tagItems'];

function validPose(value){
  return keysWithin(value,poseKeys)&&poseKeys.every(key=>int(value[key],poseControls[key].min,poseControls[key].max));
}
function validShot(shot){
  return keysWithin(shot,['pose','frame','motion','manual','turn','sequence','expression','easing','loop'])&&
    Object.entries(shots).every(([key,values])=>int(shot[key],0,values.length-1))&&
    (shot.motion===undefined||int(shot.motion,0,motions.length-1))&&
    (shot.turn===undefined||int(shot.turn,-180,180))&&(shot.manual===undefined||validPose(shot.manual))&&
    (shot.easing===undefined||['smooth','linear'].includes(shot.easing))&&(shot.loop===undefined||typeof shot.loop==='boolean')&&
    (shot.sequence===undefined||Array.isArray(shot.sequence)&&shot.sequence.length<=3&&shot.sequence.every(validPose))&&
    (shot.expression===undefined||keysWithin(shot.expression,expressionKeys)&&expressionKeys.every(key=>int(shot.expression[key],0,20)));
}
function validPhoto(photo,top){
  if(!keysWithin(photo,top?[...photoKeys,'photos','photoIndex']:photoKeys))return false;
  return (photo.outfitId==='current'||draftUuid(photo.outfitId))&&keysWithin(photo.look,lookKeys)&&
    Object.entries(clothes).every(([key,options])=>int(photo.look[key],0,options.length-1))&&
    morphKeys.every(key=>int(photo.look[key],0,20))&&validShot(photo.shot)&&
    ['photo','clip'].includes(photo.kind)&&draftUuid(photo.requestId)&&
    photoFilters.includes(photo.photoStyle)&&photoEffects.includes(photo.effect)&&lightPresets.includes(photo.light)&&
    (photo.finish===undefined||photo.kind==='photo'&&photoFinishes.includes(photo.finish))&&validGrade(photo.grading)&&
    keysWithin(photo.revisions,['outfit'])&&int(photo.revisions.outfit,photo.outfitId==='current'?0:1,photo.outfitId==='current'?0:Number.MAX_SAFE_INTEGER)&&
    (photo.venue==null||typeof photo.venue==='string'&&/^[a-zA-Z0-9_-]{1,60}$/.test(photo.venue))&&
    (photo.petRevision===undefined?photo.petCapture===undefined:int(photo.petRevision,1,Number.MAX_SAFE_INTEGER)&&validPetCapture(photo.petCapture,photo.shot,photo.kind))&&
    ['Shoot','Edit','Share'].includes(photo.outfitWizardStage)&&['Filter','Adjust'].includes(photo.outfitWizardTab)&&gradeKeys.includes(photo.outfitWizardAdjustment)&&
    (photo.name===undefined||['Current look','My look','Everyday','Editorial','Party','Dreamy','Sporty'].includes(photo.name))&&
    (photo.caption===undefined||int(photo.caption,0,captionChoices.length-1))&&(photo.tagItems===undefined||typeof photo.tagItems==='boolean');
}

export function validStudioDraftRecipe(recipe){
  return validPhoto(recipe,true)&&
    (recipe.photos===undefined||recipe.kind==='photo'&&Array.isArray(recipe.photos)&&recipe.photos.length<=4&&recipe.photos.every(photo=>
      validPhoto(photo,false)&&photo.kind==='photo'&&photo.outfitId===recipe.outfitId&&photo.revisions.outfit===recipe.revisions.outfit&&sameDraftLook(photo.look,recipe.look)))&&
    (recipe.photoIndex===undefined||int(recipe.photoIndex,0,(recipe.photos?.length??0)-1));
}
