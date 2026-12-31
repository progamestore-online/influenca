import {shapeGroups} from './studio.js';

export const editorModes = {
  Character: {
    Body: ['proportionStyle', 'bodyStyle', 'skin'],
    Face: ['faceModel', 'faceShape'],
    Eyes: ['eyeColor', 'eyeSize', 'eyeShape', 'eyeSpacing'],
    Nose: [],
    Mouth: [],
    Expression: [],
  },
  Beauty: {
    Hair: ['hairstyle', 'hair', 'fringe', 'headwear'],
    Brows: ['browShape', 'browColor'],
    Lashes: ['lashStyle', 'lashColor'],
    'Lower lashes': ['lowerLashStyle', 'lowerLashColor'],
    Makeup: ['eyeShadow', 'blush', 'freckles'],
    Eyeliner: ['eyeLiner', 'eyeLinerColor', 'lowerLiner', 'lowerLinerColor'],
    Lips: ['lipColor', 'lipFinish', 'lipLiner', 'lipLinerColor'],
    Nails: ['nails', 'nailColor', 'nailShape', 'nailFinish'],
  },
  Wardrobe: {
    Outfit: ['top', 'bottom', 'topColor', 'bottomColor'],
    Garments: [],
    Details: ['topFabric', 'bottomFabric', 'topPrint', 'bottomPrint', 'sleeveCut', 'neckline', 'skirtLength', 'legFit', 'trimColor'],
    Shoes: ['shoes', 'shoeColor', 'shoeMaterial', 'shoeToe', 'shoeHardware'],
    Bags: ['bag', 'bagColor', 'bagMaterial', 'bagPrint', 'bagLock'],
    Glasses: ['glasses', 'glassesColor', 'glassesLens'],
    Jewelry: ['earrings', 'earringColor', 'necklace', 'necklaceColor', 'accessory'],
    Other: ['phone', 'extra'],
  },
};

export function editorControls(mode, group) {
  return [...(editorModes[mode]?.[group] ?? []), ...Object.keys(shapeGroups[group] ?? {})];
}
