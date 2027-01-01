// The central catalogue contract is not available yet. This module is not wired
// into discovery or Studio; the existing static venue manifest remains in use.
export const pgsVenueCatalogueConfig=Object.freeze({
 enabled:false,
 blockedReason:'pending-platform-contract'
});

/**
 * Placeholder only: even an explicit opt-in cannot activate a transport before
 * the verified contract, validation and privacy requirements are implemented.
 * @param {{enabled?: boolean}} [options]
 * @returns {import('../types/pgs-venue-catalogue.js').PgsVenueCatalogueResult}
 */
export function getPgsVenueCatalogue({enabled=false}={}){
 void enabled;
 return {items:[],status:'pending-platform-contract'};
}
