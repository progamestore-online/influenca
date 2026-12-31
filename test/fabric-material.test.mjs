import assert from 'node:assert/strict';
import {test} from 'node:test';
import {clothes} from '../public/studio.js';
import {makeFabricMaterial, softenFabricForPhoto} from '../src/fabric-material.js';

test('saved fabric choices keep their IDs, dye and distinct material finishes', () => {
 const dye = '#ab568a';
 const names = clothes.topFabric.map(([name]) => name);
 assert.deepEqual(names, ['Original', 'Cotton', 'Satin', 'Velvet', 'Knit', 'Denim', 'Metallic']);
 const materials = names.map((name, id) => makeFabricMaterial(dye, id));
 materials.forEach((material, id) => {
  assert.equal(material.userData.photoFabric, id);
  assert.equal(material.color.getHexString(), dye.slice(1));
 });
 const [, cotton, satin, velvet, knit, denim, metallic] = materials;
 assert.ok(cotton.roughness > satin.roughness && satin.anisotropy > 0);
 assert.ok(velvet.sheen > knit.sheen && denim.sheen === 0);
 assert.ok(metallic.metalness > satin.metalness);
 const textured = [cotton, velvet, knit, denim];
 for (const material of textured) {
  const second = makeFabricMaterial(dye, material.userData.photoFabric);
  assert.equal(material.bumpMap, second.bumpMap);
  assert.equal(material.map, second.map);
  assert.equal(material.bumpMap.generateMipmaps, true);
  assert.equal(material.bumpMap.image.width, 64);
  assert.equal(material.map.userData.sharedFabricMap, true);
 }
 assert.equal(new Set(textured.map(material => material.bumpMap.image.data.join(','))).size, textured.length);
});

test('close-up photo finish softens texture relief while preserving reflections and sheen', () => {
 for (const id of [1, 2, 3, 4, 5, 6]) {
  const garment = makeFabricMaterial('#ab568a', id);
  const {bumpScale, roughness, sheen, anisotropy, metalness} = garment;
  softenFabricForPhoto(garment);
  assert.equal(garment.bumpScale, garment.bumpMap ? .45 * bumpScale : bumpScale);
  assert.deepEqual([garment.roughness, garment.sheen, garment.anisotropy, garment.metalness], [roughness, sheen, anisotropy, metalness]);
 }
});
