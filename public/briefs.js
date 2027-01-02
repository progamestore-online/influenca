export const briefs = [
  { title: 'Red After Dark', description: 'A statement coat, a rooftop arrival and a car worth turning around for.', criteria: [
    ['top', 0, 'Cherry jacket'], ['scene', 1, 'Rooftop'], ['car', 1, 'Bordeaux GT'], ['frame', 1, 'Wide framing'],
  ] },
  { title: 'The Detail Edit', description: 'Shoot an accessories editorial where every detail earns its place.', criteria: [
    ['nails', 2, 'Chrome nails'], ['bag', 2, 'Silver mini bag'], ['accessory', 2, 'Gold hoops'], ['frame', 2, 'Detail framing'],
  ] },
  { title: 'Private Viewing', description: 'Make an entrance at the gallery and give the camera a knowing look.', criteria: [
    ['top', 1, 'Ink blazer'], ['scene', 2, 'Gallery'], ['phone', 2, 'Pearl Flip'], ['pose', 1, 'Phone pose'],
  ] },
  { title: 'Country Club Exit', description: 'Give a classic white look a sunset backdrop and a clean getaway.', criteria: [
    ['bottom', 2, 'Ivory trousers'], ['bag', 1, 'Saddle bag'], ['car', 2, 'Ivory Roadster'], ['scene', 1, 'Rooftop'],
  ] },
  { title: 'Electric Blue', description: 'Shoot a street-style feature with saturated tailoring and polished accessories.', criteria: [
    ['top', 4, 'Blue jacket'], ['nails', 3, 'Black lacquer nails'], ['accessory', 4, 'Tennis necklace'], ['pose', 2, 'Over the shoulder'],
  ] },
];

const dayMs = 86400000;

// The template id identifies a theme; the event id identifies one UTC day.
export const runwayEvents = [
  {id:'neon-catwalk',theme:'Neon Catwalk',motion:'Catwalk & Turn',criteria:[['top',4,'Blue jacket'],['nails',3,'Black lacquer nails'],['frame',1,'Wide framing'],['light','Runway','Runway lighting']]},
  {id:'midnight-couture',theme:'Midnight Couture',motion:'360° Spin',criteria:[['top',1,'Ink blazer'],['bottom',2,'Ivory trousers'],['frame',1,'Wide framing'],['light','Moody','Moody lighting']]},
  {id:'streetwear-spin',theme:'Streetwear Spin',motion:'360° Spin',criteria:[['top',0,'Cherry jacket'],['bag',2,'Silver mini bag'],['scene',1,'Rooftop'],['frame',1,'Wide framing']]},
  {id:'pop-dance-showcase',theme:'Pop Dance Showcase',motion:'Pop Dance',criteria:[['topColor',5,'Mint top color'],['bottomColor',6,'Ivory bottom color'],['frame',1,'Wide framing'],['light','Soft pink','Soft pink lighting']]},
  {id:'couture-twirl',theme:'Couture Twirl',motion:'Step & Twirl',criteria:[['bottom',4,'Rose satin skirt'],['bottomFabric',2,'Satin bottom fabric'],['neckline',2,'Square neckline'],['frame',1,'Wide framing']]},
];

export function currentRunwayEvent(now = Date.now()) {
  const day = Math.floor(now / dayMs);
  const event = runwayEvents[((day % runwayEvents.length) + runwayEvents.length) % runwayEvents.length];
  return {...event, templateId:event.id, id:String(day), closes:(day + 1) * dayMs};
}

export function scoreRunwayEntry(entry, event) {
  return scoreBrief(event, entry?.look ?? {}, entry?.shot ?? {}, false, entry?.style ?? {});
}
// Keep the brief already issued on release day valid through its UTC close.
const newRotationDay = Date.UTC(2027, 0, 1) / dayMs;

const editorialRotation = [
  { category: 'Color story', title: 'The Mint Edit', description: 'Put cool greens and silver together in a pale studio light.', criteria: [
    ['topColor', 5, 'Mint top color'], ['bottomColor', 6, 'Ivory bottom color'], ['bag', 2, 'Silver mini bag'], ['light', 'Soft pink', 'Soft pink lighting'],
  ] },
  { category: 'Silhouette', title: 'The Long Line', description: 'Build a crisp silhouette and show it from head to toe.', criteria: [
    ['top', 1, 'Ink blazer'], ['bottom', 2, 'Ivory trousers'], ['neckline', 4, 'Collared neckline'], ['frame', 1, 'Wide framing'],
  ] },
  { category: 'Accessories', title: 'Hearts and Chrome', description: 'Frame a close-up around jewelry, a matching lip and a polished manicure.', criteria: [
    ['earrings', 3, 'Heart drops'], ['necklace', 2, 'Heart pendant'], ['nails', 2, 'Chrome nails'], ['frame', 2, 'Detail framing'],
  ] },
  { category: 'Photography', title: 'A Moody Close-Up', description: 'Use lighting, framing and a filter to shape the mood.', criteria: [
    ['light', 'Moody', 'Moody lighting'], ['filter', 'Noir', 'Noir filter'], ['effect', 'Vignette', 'Vignette effect'], ['frame', 2, 'Detail framing'],
  ] },
  { category: 'Location', title: 'Gallery Opening', description: 'Give a gallery arrival an editorial look.', criteria: [
    ['scene', 2, 'Gallery location'], ['phone', 2, 'Pearl Flip'], ['top', 1, 'Ink blazer'], ['pose', 1, 'Phone pose'],
  ] },
  { category: 'Color story', title: 'Lilac After Hours', description: 'Style a single lilac accent against darker tailoring.', criteria: [
    ['top', 1, 'Ink blazer'], ['bottomColor', 3, 'Lilac bottom color'], ['nailColor', 3, 'Lilac nail color'], ['light', 'Runway', 'Runway lighting'],
  ] },
  { category: 'Silhouette', title: 'Satin and Structure', description: 'Balance a satin skirt with a fitted neckline and clean framing.', criteria: [
    ['bottom', 4, 'Rose satin skirt'], ['bottomFabric', 2, 'Satin bottom fabric'], ['neckline', 2, 'Square neckline'], ['frame', 1, 'Wide framing'],
  ] },
  { category: 'Accessories', title: 'A Pearl Moment', description: 'Style pearls and a small bag for the camera.', criteria: [
    ['earrings', 1, 'Pearl studs'], ['necklace', 1, 'Pearl collar'], ['bag', 2, 'Silver mini bag'], ['frame', 2, 'Detail framing'],
  ] },
  { category: 'Photography', title: 'Soft Focus', description: 'Make a romantic portrait with light and a soft finish.', criteria: [
    ['light', 'Golden hour', 'Golden hour lighting'], ['filter', 'Dream', 'Dream filter'], ['effect', 'Soft glow', 'Soft glow effect'], ['frame', 2, 'Detail framing'],
  ] },
  { category: 'Location', ...briefs[0] },
];

export function currentBrief(now = Date.now()) {
  const day = Math.floor(now / dayMs);
  const brief = day < newRotationDay
    ? briefs[day % briefs.length]
    : editorialRotation[(day - newRotationDay) % editorialRotation.length];
  return { ...brief, id: String(day), closes: (day + 1) * dayMs };
}

export function briefCameraSetup(brief) {
  const shot={},style={};
  for(const [key,value] of brief.criteria){
    if(key==='frame'||key==='pose')shot[key]=value;
    if(['light','filter','effect'].includes(key))style[key]=value;
  }
  return {shot,style};
}

export function matchedBriefCriteria(brief, look, shot, venue = false, style = {}) {
  const selections = { ...look, ...shot, ...style };
  if (venue) { delete selections.scene; delete selections.car; }
  return brief.criteria.map(([key, value]) => selections[key] === value);
}

export function scoreBrief(brief, look, shot, venue = false, style = {}) {
  return matchedBriefCriteria(brief, look, shot, venue, style)
    .reduce((score, matched) => score + (matched ? 25 : 0), 0);
}

export const briefBadges = [
  { title: 'First Editorial', goal: 'Enter a daily brief', field: 'entries', target: 1 },
  { title: 'Perfect Match', goal: 'Score 100 on a daily brief', field: 'perfect', target: 1 },
  { title: 'Portfolio Builder', goal: 'Enter 5 daily briefs', field: 'entries', target: 5 },
];

export function creatorTier(points) {
  if (points >= 900) return 'Cover Star';
  if (points >= 450) return 'Headliner';
  if (points >= 200) return 'Featured Creator';
  if (points >= 75) return 'Rising Creator';
  return 'New Face';
}
