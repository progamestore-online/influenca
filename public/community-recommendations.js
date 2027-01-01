// This contract is intentionally only a placeholder until platform issue #47
// supplies authoritative, revocable eligibility and exact-source signals.
/**
 * @typedef {Object} CommunityRecommendation
 * @property {string} sourceRoute Canonical route to the exact source post.
 * @property {string} sourceIdentity Identity of the source game and post.
 * @property {boolean} audienceApproved Authoritative audience approval.
 * @property {string} reviewedCaption Reviewed display caption.
 * @property {string} reviewedAlias Reviewed display alias.
 * @property {boolean} withdrawn Authoritative revocable withdrawal signal.
 */

export const communityRecommendationsConfig=Object.freeze({
  enabled:false,
  blockedReason:'platform-issue-47'
});

/**
 * @param {{enabled?: boolean}} [options]
 * @returns {{items: CommunityRecommendation[], status: 'pending-platform-contract'}}
 */
export function useCommunityRecommendations({enabled=false}={}){
  // Even an explicit opt-in cannot bypass the missing platform contract.
  void enabled;
  return {items:[],status:'pending-platform-contract'};
}

/** No markup or network activity is permitted while the contract is pending. */
export function CommunityRecommendations(options={}){
  useCommunityRecommendations(options);
  return '';
}
