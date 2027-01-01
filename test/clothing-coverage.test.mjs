import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';import {defaultLook} from '../public/studio.js';import {bootShaftHeight,topHem,legCoverage,exposedMidriff} from '../src/clothing-coverage.js';import {makeMidriff,makeTop} from '../src/garments.js';import {makeFootwear} from '../src/accessories.js';
import {necklaceChainPoints} from '../src/necklace-fit.js';
import {makeHandbag} from '../src/accessories.js';
test('the neutral handbag handle stays centered at the grip for any skirt',()=>{
 const grip=[-.3,1.45,.1];
 for(const bottom of [0,3,4,5]){
  const bag=makeHandbag(new THREE.Group(),grip,{...defaultLook,bag:1,bottom});
  const {grasp,handleTop}=bag.userData.skirtFit;
  assert.ok(bag.position.clone().add(handleTop).distanceTo(grasp)<1e-9);
  assert.equal(grasp.x,grip[0]);
 }
});
test('cropped garments expose a connected midriff and higher boots remove only covered leg surfaces',()=>{const hip=[.12,1.58,0],knee=[.14,.91,.015],ankle=[.19,.29,.1],high={...defaultLook,shoes:3,bootHeightMorph:20,bottom:4},low={...high,bootHeightMorph:0};const a=legCoverage(low,hip,knee,ankle),b=legCoverage(high,hip,knee,ankle);assert.ok(a.lower(.09,.06));assert.equal(b.lower(.09,.06),null);assert.equal(b.kneeVisible,false);assert.ok(b.upper(.125,.084).point[1]>knee[1]);const group=new THREE.Group(),skin=new THREE.MeshStandardMaterial({color:'#b88976'});assert.equal(makeMidriff(group,skin,{...defaultLook,topLengthMorph:20}),null);const belly=makeMidriff(group,skin,{...defaultLook,top:6,topLengthMorph:0,bottom:4});assert.ok(belly);assert.ok(exposedMidriff({...defaultLook,top:6,topLengthMorph:0}));assert.ok(Array.from(belly.geometry.attributes.position.array).every(Number.isFinite));const upper=new THREE.Group(),lower=new THREE.Group();makeFootwear(lower,ankle,1,high,{upper,hip,knee});assert.ok(upper.getObjectByName('articulated-upper-boot'));for(const mesh of [upper,lower])mesh.traverse(x=>{if(x.isMesh)assert.ok(Array.from(x.geometry.attributes.position.array).every(Number.isFinite));});});
test('coverage tracks each boot height and exposed midriff band across garment controls',()=>{
 const hip=[.12,1.58,0],knee=[.14,.91,.015],ankle=[.19,.29,.1];
 for(const shoes of [0,3,8])for(const bootHeightMorph of [0,10,13,20]){
  const look={...defaultLook,shoes,bootHeightMorph},c=legCoverage(look,hip,knee,ankle);
  assert.ok(Math.abs(c.top-(ankle[1]+bootShaftHeight(look)))<1e-9);
  for(const part of [c.upper(.125,.084),c.lower(.083,.055)])if(part)assert.ok(part.point[1]>=c.top-.019-1e-9,'visible leg ends within the boot rim overlap');
 }
 for(const top of [0,3,5,6])for(const bottom of [0,4])for(const topLengthMorph of [0,10,20]){
  const look={...defaultLook,top,bottom,topLengthMorph},span=exposedMidriff(look);
  if(span){assert.ok(span.upper>span.lower);assert.ok(Math.abs(span.upper-topHem(look)-.014)<1e-9);}
 }
});
test('covered midriff ring stays inside a close-fit cropped hoodie at maximum folds',()=>{
 for(const waist of [.69,1,1.31]){
  const group=new THREE.Group(),cloth=new THREE.MeshStandardMaterial(),skin=new THREE.MeshStandardMaterial();
  const top=makeTop(group,cloth,cloth,{kind:6,fit:-1,length:-1,waist,fold:1});
  const midriff=makeMidriff(group,skin,{...defaultLook,top:6,bottom:4,topLengthMorph:0},{waist});
  const a=top.geometry.attributes.position,b=midriff.geometry.attributes.position;
  for(let i=0;i<73;i++)assert.ok(Math.hypot(a.getX(30*73+i),a.getZ(30*73+i))-Math.hypot(b.getX(i),b.getZ(i))>.001,'skin remains inside hem');
 }
});
test('necklace chains clear sampled front surfaces of tops at fit extremes',()=>{
 for(const kind of [0,1,2,3,4,6,7,8,9])for(const fit of [-1,1]){
  const group=new THREE.Group(),cloth=new THREE.MeshStandardMaterial();
  const top=makeTop(group,cloth,cloth,{kind,fit,length:0,waist:1,fold:1});group.updateMatrixWorld(true);
  for(const [depth,radius,thick] of [[.10,.006,false],[.15,.008,true]]){
   const curve=new THREE.CatmullRomCurve3(necklaceChainPoints(depth,thick).map(p=>new THREE.Vector3(...p)));
   for(let i=0;i<=100;i++){
    const p=curve.getPoint(i/100),hits=new THREE.Raycaster(new THREE.Vector3(p.x,p.y,1),new THREE.Vector3(0,0,-1)).intersectObject(top).filter(h=>h.point.z>0);
    if(hits.length)assert.ok(p.z-radius-hits[0].point.z>=.008,`top ${kind}, fit ${fit}, depth ${depth}, t=${i/100}`);
   }
  }
 }
});
