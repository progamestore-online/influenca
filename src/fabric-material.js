import * as THREE from 'three';

// Keep these indices aligned with the saved wardrobe fabric choices.
const finishes = [
 {roughness:.35, metalness:.08, clearcoat:.32, clearcoatRoughness:.20},
 {roughness:.88, specularIntensity:.34, bump:.005, fibreContrast:26},
 {roughness:.23, specularIntensity:.95, clearcoat:.32, clearcoatRoughness:.25, anisotropy:.69},
 {roughness:.94, specularIntensity:.20, sheen:1, sheenRoughness:.82, bump:.003, fibreContrast:31},
 {roughness:.81, specularIntensity:.32, sheen:.50, sheenRoughness:.68, bump:.014, fibreContrast:95},
 {roughness:.74, specularIntensity:.44, bump:.009, fibreContrast:64},
 {roughness:.26, metalness:.67, clearcoat:.42, clearcoatRoughness:.25},
];

const tileSize = 64;
const wave = (value, period) => .5 + .5 * Math.cos(value * Math.PI * 2 / period);
const relief = {
 // Plain weave alternates which of the two yarns sits above the other.
 1: (x, y) => ((x >> 3) + (y >> 3)) % 2 ? 86 + 96 * wave(x, 8) + 20 * wave(y, 8) : 86 + 96 * wave(y, 8) + 20 * wave(x, 8),
 // Fine, irregular velvet pile. Larger features come from grazing-angle sheen.
 3: (x, y) => 108 + ((Math.imul(x + 1, 109) ^ Math.imul(y + 1, 313)) & 63),
 4: (x, y) => {
  const loop = Math.abs(x % 16 - 8) - (2 + 5 * wave(y + 8, 16));
  return 82 + 138 * Math.exp(-(loop ** 2) / 4);
 },
 // Raised diagonal twill with small crosswise fibres.
 5: (x, y) => 86 + 92 * wave(x - 2 * y, 16) + 24 * wave(y, 4),
};
const fabricMaps = new Map();

function textileMap(pixels) {
 const texture = new THREE.DataTexture(pixels, tileSize, tileSize);
 texture.userData.sharedFabricMap = true;
 texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
 texture.repeat.set(5, 4);
 texture.magFilter = THREE.LinearFilter;
 texture.minFilter = THREE.LinearMipmapLinearFilter;
 texture.generateMipmaps = true;
 texture.needsUpdate = true;
 return texture;
}

function fabricTextures(fabric, contrast) {
 if (fabricMaps.has(fabric)) return fabricMaps.get(fabric);
 const reliefPixels = new Uint8Array(tileSize * tileSize * 4);
 const yarnPixels = new Uint8Array(reliefPixels.length);
 const height = relief[fabric];
 for (let y = 0; y < tileSize; y++) for (let x = 0; x < tileSize; x++) {
  const offset = (y * tileSize + x) * 4;
  const level = height(x, y);
  reliefPixels[offset] = reliefPixels[offset + 1] = reliefPixels[offset + 2] = Math.round(level);
  yarnPixels[offset] = yarnPixels[offset + 1] = yarnPixels[offset + 2] = Math.round(255 - contrast * (220 - level) / 155);
  reliefPixels[offset + 3] = yarnPixels[offset + 3] = 255;
 }
 const maps = {bumpMap:textileMap(reliefPixels), map:textileMap(yarnPixels)};
 fabricMaps.set(fabric, maps);
 return maps;
}

export function makeFabricMaterial(color, fabric) {
 const {bump, fibreContrast, ...finish} = finishes[fabric] ?? finishes[0];
 const material = new THREE.MeshPhysicalMaterial({color, ...finish});
 material.userData.photoFabric = fabric;
 if (bump) {
  material.setValues(fabricTextures(fabric, fibreContrast));
  material.bumpScale = bump;
 }
 if (material.sheen) material.sheenColor.set(color).lerp(new THREE.Color('#fff1ed'), .28);
 return material;
}

export function softenFabricForPhoto(material) {
 // Close crops and strong lights otherwise magnify the bump gradient at UV seams.
 if (material.bumpMap) material.bumpScale *= .45;
}
