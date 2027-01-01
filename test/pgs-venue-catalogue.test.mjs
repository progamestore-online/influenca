import assert from 'node:assert/strict';
import {test, mock} from 'node:test';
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
