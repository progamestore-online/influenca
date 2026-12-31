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

export function currentBrief(now = Date.now()) {
  const day = Math.floor(now / 86400000);
  const brief = briefs[day % briefs.length];
  return { ...brief, id: String(day), closes: (day + 1) * 86400000 };
}

export function scoreBrief(brief, look, shot, venue = false) {
  const selections = { ...look, ...shot };
  if (venue) { delete selections.scene; delete selections.car; }
  return brief.criteria.reduce((score, [key, value]) => score + (selections[key] === value ? 25 : 0), 0);
}

export function creatorTier(points) {
  if (points >= 900) return 'Cover Star';
  if (points >= 450) return 'Headliner';
  if (points >= 200) return 'Featured Creator';
  if (points >= 75) return 'Rising Creator';
  return 'New Face';
}
