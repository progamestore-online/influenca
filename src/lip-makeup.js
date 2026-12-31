import {lookColor} from '../public/studio.js';
export function lipFinish(look){const style=look.lipFinish??0,g=(look.lipGlossMorph??10)/20;return {gloss:g*([1,.52,.06,.83,.95][style]??1),opacity:(look.lipOpacityMorph??10)/20*1.55,metalness:style===3?.34:style===4?.12:0};}
export function lipOutlineColor(look){return look.lipLinerColor?lookColor('lipLinerColor',look):look.lipColor?lookColor('lipColor',look):'#a2445e';}
