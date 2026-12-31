/* Closed, curated choices. This module is shared by the client and the server. */
export const firstNames = Object.freeze(['Avery','Bella','Chloe','Daisy','Ella','Florence','Gia','Ivy','Jasmine','Kai','Lila','Luna','Maya','Mila','Nia','Nova','Olive','Poppy','Quinn','Riley','Rosie','Sage','Skye','Zara','Ari','Cleo','Eden','Remi','Suki','Tess']);
export const lastNames = Object.freeze(['Bloom','Vale','Rose','Reed','Moon','Frost','Hart','Lane','Pearl','Day','Wren','Star','Clair','Brook','Swan','Luxe','Belle','Dove','June','Violet','Ray','Marsh','Plum','Iris','Lake','Jade','West','Opal','Stone','Snow']);
export const bioChoices = Object.freeze(['A little bit of sparkle.','Fashion is my playground.','Creating colourful looks.','Always trying a new style.','Studio days are my favourite.','I love a good outfit challenge.','Making my own runway magic.','Finding inspiration in colours.','Collecting cute accessories.','Style, smiles and creativity.','One look at a time.','Designing my dream wardrobe.']);
export const captionChoices = Object.freeze(['Today’s little outfit moment.','Ready for the runway!','A new look, a new mood.','Feeling extra sparkly today.','A little colour makes everything brighter.','Studio day!','My favourite accessories together.','A dreamy fashion moment.','A colourful little adventure.','Let’s try a new look.','This outfit makes me smile.','Editorial of the day!','All dressed up for the daily brief.','Making magic in my wardrobe.','Soft shades and shiny details.','My style, my creativity.']);
export const commentChoices = Object.freeze(['Great look!','Love this outfit!','Such a pretty colour combination!','Amazing styling!','So creative!','Those accessories are adorable!','You matched the brief beautifully!','What a lovely photo!','I like the colours!','Your style is so fun!','Wonderful work!','That is such a cool pose!','Great idea!','The details are so pretty!','This makes me smile!','Keep creating!','Beautiful lighting!','Nice choice of accessories!','Fantastic outfit!','Love the sparkle!']);
export const photoFilters = Object.freeze(['Original','Gloss','Dream','Editorial','Sunset','Noir','Vintage','Silk','Rose haze','Golden hour','Soft film','Frost','Runway','Ink']);
export const photoEffects = Object.freeze(['None','Sparkles','Soft glow','Film grain','Vignette','Heart bokeh']);
export const photoFinishes = Object.freeze(['Natural photo','Magazine finish']);
export const lightPresets = Object.freeze(['Editorial','Golden hour','Soft pink','Runway','Moody']);
export function nameFor(first,last) { return firstNames[first]+' '+lastNames[last]; }
export function safeName(name) {
 const [first,last,...rest] = String(name).split(' ');
 return !rest.length && firstNames.includes(first) && lastNames.includes(last) ? name : null;
}
export function fallbackName(id) {
 const str=String(id);let n=0;for(const c of str)n=(n*31+c.charCodeAt(0))>>>0;
 return nameFor(n%firstNames.length,Math.floor(n/firstNames.length)%lastNames.length);
}
export function handleFor(name,id) {
 return name.toLowerCase().replace(' ','_')+'_'+String(id).replace(/[^a-z0-9]/gi,'').slice(0,8).toLowerCase();
}
