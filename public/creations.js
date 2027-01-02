// Shared fixed creative-game catalogue. User-created public content is a bounded
// recipe, never arbitrary text, uploads, URLs, addresses or a real business.
import {clothes,shopPrice,shapeControls,shapeNeutral} from './studio.js';
export const brandWords=['Cherry','Petal','Moon','Star','Cloud','Velvet','Rose','Pixel','Pearl','Bloom','Sugar','Dream','Luna','Lilac','Sky','Ribbon'];
export const brandEndings=['Studio','Label','Atelier','House','Collective','Boutique','Club','Designs'];
export const lookbookSeasons=['Spring','Summer','Autumn','Winter'];
export const lookbookThemes=['Velvet','Pearl','Bloom','Star'];
export const lookbookEndings=['Capsule','Edit','Collection'];
export const lookbookLimit=20;
export const brandStyles=['Cute','Chic','Sporty','Vintage','Dreamy','Bold','Classic'];
export const venueWords=['Cherry','Rose','Moon','Petal','Cloud','Pearl','Luna','Star','Bloom','Lilac','Velvet','Dream'];
export const venueEndings=['Café','Coffee Bar','Tea Room','Garden Café','Fashion Lounge'];
export const designSlots=Object.freeze({
 top:['top','topColor','topFabric','topPrint','sleeveCut','neckline','trimColor','topFitMorph','topLengthMorph','sleeveWidthMorph','sleeveLengthMorph','topFoldMorph'],
 bottom:['bottom','bottomColor','bottomFabric','bottomPrint','skirtLength','legFit','skirtFlareMorph','skirtHemMorph','bottomFoldMorph','pantWidthMorph'],
 shoes:['shoes','shoeColor','shoeMaterial','shoeToe','shoeHardware','shoeWidthMorph','shoeLengthMorph','heelHeightMorph','shoeArchMorph','soleHeightMorph','bootHeightMorph','strapWidthMorph'],bag:['bag','bagColor','bagMaterial','bagPrint','bagLock','bagWidthMorph','bagHeightMorph','bagDepthMorph','bagHandleMorph','bagShapeMorph'],
 glasses:['glasses','glassesColor','glassesLens','frameSizeMorph','frameWidthMorph','frameThicknessMorph','templeLengthMorph'],
 earrings:['earrings','earringColor','earringSizeMorph','earringDropMorph'],necklace:['necklace','necklaceColor','necklaceLengthMorph','pendantSizeMorph'],
});
export const collectionLimit=120;
export const savedCollectionLimit=120;
export const designCategoryLabels={top:'Tops',bottom:'Bottoms',shoes:'Shoes',bag:'Bags',glasses:'Glasses',earrings:'Earrings',necklace:'Necklaces'};
export const designColors={top:'topColor',bottom:'bottomColor',shoes:'shoeColor',bag:'bagColor',glasses:'glassesColor',earrings:'earringColor',necklace:'necklaceColor'};
const noneForDesign={bag:[0],glasses:[0,4],earrings:[0,5],necklace:[0,4]};
export const venueOptions=Object.freeze({
 wall:[['Blush pink','#edc1d6'],['Lilac','#cab8e7'],['Mint','#b4d4c5'],['Ivory','#efd8be'],['Sky blue','#b2c8e2'],['Mocha','#b99b8c']],
 floor:[['Marble','#e1ced5'],['Oak','#bd926f'],['Checkerboard','#d6c7de'],['Terrazzo','#d8b8bd']],
 furniture:[['Bistro tables','#d5aab4'],['Velvet booths','#c386aa'],['Cozy stools','#b59ec9'],['Garden chairs','#99be9d']],
 decor:[['Flowers','#e08bae'],['Plants','#719968'],['Stars','#d1a522'],['Books','#94738d'],['Hearts','#d69eb2']],
 lighting:[['Warm lights','#f7ce98'],['Pink lights','#f3accd'],['Soft white','#faf0dd'],['Lavender lights','#d2b7f4']],
 counter:[['Marble','#f1e3da'],['Oak','#a68061'],['Pink tiles','#d8a9bf'],['Lilac tiles','#c3ace1']],
 layout:[['Corner café','#e5cedf'],['Window café','#d7c9e5'],['Open lounge','#d6e4dc']],
});
export const defaultVenue=Object.freeze(Object.fromEntries(Object.keys(venueOptions).map(k=>[k,0])));
export function optionsForDesign(key){return (clothes[key]??[]).map(([label,color],index)=>({label,color,index})).filter(o=>!shopPrice(key,o.index)&&!noneForDesign[key]?.includes(o.index));}
export function validIndex(list,value){return Number.isInteger(value)&&value>=0&&value<list.length;}
export function brandName(first,last){return brandWords[first]+' '+brandEndings[last];}
export function venueName(first,last){return venueWords[first]+' '+venueEndings[last];}
export function normalizeDesign(slot,input){
 if(typeof slot!=='string'||!Object.hasOwn(designSlots,slot)||!input||typeof input!=='object'||Array.isArray(input))return null;
 const allowed=designSlots[slot];if(Object.keys(input).some(key=>!allowed.includes(key)))return null;
 const entries=Object.fromEntries(allowed.map(key=>[key,input[key]??(Object.hasOwn(shapeControls,key)?shapeNeutral:['shoeMaterial','shoeToe','shoeHardware','bagMaterial','bagPrint','bagLock'].includes(key)?0:undefined)]));
 if(noneForDesign[slot]?.includes(entries[slot])||allowed.some(key=>Object.hasOwn(shapeControls,key)?!Number.isInteger(entries[key])||entries[key]<0||entries[key]>20:!validIndex(clothes[key],entries[key])||shopPrice(key,entries[key])))return null;
 return entries;
}
export function normalizeVenue(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==Object.keys(venueOptions).length)return null;
 if(Object.entries(venueOptions).some(([key,list])=>!validIndex(list,input[key])))return null;
 return Object.fromEntries(Object.keys(venueOptions).map(key=>[key,input[key]]));
}
export function designName(slot,design){
 const key=designColors[slot],color=clothes[key]?.[design[key]]?.[0];
 return (color&&color!=='Original'?color+' ':'')+clothes[slot][design[slot]][0];
}

