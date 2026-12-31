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
