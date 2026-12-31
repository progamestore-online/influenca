// Pet choices are finite so that profiles never accept arbitrary text or uploads.
export const petChoices={
  species:['Dog','Cat'],
  breed:{Dog:['Shiba','Pug'],Cat:['Shorthair','Longhair']},
  name:['Mochi','Coco','Luna','Pip','Peaches','Biscuit'],
  coat:['Cream','Brown','Black','Grey','Ginger'],
  pattern:['Solid','Patches','Tuxedo'],
  size:['Small','Medium'],
  accessory:['None','Collar','Bandana']
};

export function validPet(pet){
  if(!pet||typeof pet!=='object'||Array.isArray(pet))return false;
  const keys=['species','breed','name','coat','pattern','size','accessory'];
  return Object.keys(pet).length===keys.length&&keys.every(key=>Object.hasOwn(pet,key))&&
    petChoices.species.includes(pet.species)&&petChoices.breed[pet.species].includes(pet.breed)&&
    keys.slice(2).every(key=>petChoices[key].includes(pet[key]));
}

export const petPositions={beside:'Beside me',feet:'At my feet',lap:'On my lap'};
export const petPoses={standing:'Standing',sitting:'Sitting',camera:'Look at camera'};
export const defaultPetCapture=Object.freeze({position:'beside',pose:'standing'});

export function petCanSitOnLap(shot,kind='photo'){
  const manual=shot?.manual;
  return shot?.pose===3 && manual?.leftLegForward>=40 && manual.rightLegForward>=40 &&
    manual.leftKnee>=35 && manual.rightKnee>=35 && (kind==='photo'||!shot.motion);
}

export function validPetCapture(capture,shot,kind){
  return Boolean(capture && typeof capture==='object' && !Array.isArray(capture) &&
    Object.keys(capture).length===2 && Object.hasOwn(petPositions,capture.position) &&
    Object.hasOwn(petPoses,capture.pose) &&
    (capture.position!=='lap'||(capture.pose==='sitting'&&petCanSitOnLap(shot,kind))));
}
