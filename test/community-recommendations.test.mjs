import assert from 'node:assert/strict';
import {test} from 'node:test';
import {CommunityRecommendations,communityRecommendationsConfig,useCommunityRecommendations} from '../public/community-recommendations.js';

// Synthetic contract-shaped data is not consumed before the platform contract exists.
const fixture={sourceRoute:'/synthetic/post/example',sourceIdentity:'synthetic:example',audienceApproved:true,reviewedCaption:'Example',reviewedAlias:'Example artist',withdrawn:false};

test('recommendations remain hidden at mobile widths while the contract is pending',()=>{
 for(const width of [320,390]){
  for(const enabled of [false,true]){
   assert.equal(CommunityRecommendations({enabled,viewportWidth:width,items:[fixture]}),'');
   assert.deepEqual(useCommunityRecommendations({enabled}),{items:[],status:'pending-platform-contract'});
  }
 }
 assert.deepEqual(useCommunityRecommendations(),{items:[],status:'pending-platform-contract'});
 assert.equal(CommunityRecommendations(),'');
});

test('recommendations config documents the platform blocker',()=>{
 assert.deepEqual(communityRecommendationsConfig,{enabled:false,blockedReason:'platform-issue-47'});
 assert.equal(Object.isFrozen(communityRecommendationsConfig),true);
});
