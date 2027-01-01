import assert from 'node:assert/strict';
import {test, mock} from 'node:test';
import {existsSync,readFileSync} from 'node:fs';
import {getPgsVenueCatalogue,pgsVenueCatalogueConfig} from '../public/pgs-venue-catalogue.js';

test('catalogue remains empty and makes no requests even when enabled',()=>{
 const fetchMock=mock.method(globalThis,'fetch',()=>{throw new Error('unexpected request')});
 try{
  for(const options of [undefined,{enabled:false},{enabled:true}]){
   assert.deepEqual(getPgsVenueCatalogue(options),{items:[],status:'pending-platform-contract'});
  }
  assert.equal(fetchMock.mock.callCount(),0);
 }finally{fetchMock.mock.restore()}
});

test('catalogue feature flag documents the blocker and cannot be changed',()=>{
 assert.deepEqual(pgsVenueCatalogueConfig,{enabled:false,blockedReason:'pending-platform-contract'});
 assert.equal(Object.isFrozen(pgsVenueCatalogueConfig),true);
});

test('catalogue declaration stays outside the public release asset directory',()=>{
 const declaration=new URL('../types/pgs-venue-catalogue.d.ts',import.meta.url);
 assert.equal(existsSync(new URL('../public/pgs-venue-catalogue.d.ts',import.meta.url)),false);
 assert.match(readFileSync(declaration,'utf8'),/export interface PgsVenueCatalogueResult/);
 assert.ok(readFileSync(new URL('../public/pgs-venue-catalogue.js',import.meta.url),'utf8').includes("import('../types/pgs-venue-catalogue.js').PgsVenueCatalogueResult"));
});
