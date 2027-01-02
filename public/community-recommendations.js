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
 * Local proposal for a future trusted reader, not an established platform contract.
 * @typedef {{sourceGame:string, sourcePostId:string, sourcePostRoute:string,
 * approvalToken:string, withdrawalSignal:boolean, reviewedCaption:string,
 * reviewedAlias:string, contentClass:'character-content-object', eligible:boolean}} RecommendationRecord
 */
const boundedText=(value,max)=>typeof value==='string'&&value.trim().length>0&&value.length<=max;
export function validateRecommendation(record){
  const reject=reason=>({eligible:false,reason});
  if(!record||typeof record!=='object'||Array.isArray(record))return reject('invalid-record');
  if(record.eligible!==true||!boundedText(record.approvalToken,512))return reject('missing-approval');
  if(record.withdrawalSignal!==false)return reject('withdrawn-or-unknown');
  if(!boundedText(record.reviewedCaption,200)||!boundedText(record.reviewedAlias,80))return reject('missing-review');
  if(record.contentClass!=='character-content-object')return reject('unsupported-content');
  if(record.sourceGame!=='canvas-club'||typeof record.sourcePostId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(record.sourcePostId))return reject('unsupported-source');
  const expected='https://canvas-club.progamestore.online/?drawing='+record.sourcePostId;
  if(record.sourcePostRoute!==expected)return reject('invalid-route');
  return {eligible:true,reason:'valid-shape'};
}

// Only an injected trusted reader and verifier may supply candidates. There is
// deliberately no production reader or implicit trust in a caller's token.
export async function readRecommendations({enabled=false,reader,verify,seenExternalIds=[],watermark,timeoutMs=3000,warn=console.warn}={}){
  if(!enabled||typeof reader!=='function'||typeof verify!=='function')return [];
  const controller=new AbortController();let timer;
  try{
    const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new Error('timeout'));},timeoutMs);});
    const candidates=await Promise.race([Promise.resolve().then(()=>reader({signal:controller.signal,watermark})),timeout]);
    if(!Array.isArray(candidates))throw new Error('invalid response');
    const seen=new Set(seenExternalIds),result=[];
    for(const record of candidates.slice(0,200)){
      if(!validateRecommendation(record).eligible)continue;
      const id=record.sourceGame+':'+record.sourcePostId;
      if(seen.has(id)||verify(record)!==true)continue;
      seen.add(id);
      result.push({id:'external:'+id,kind:'external',sourceGame:record.sourceGame,sourcePostId:record.sourcePostId,sourcePostRoute:record.sourcePostRoute,reviewedCaption:record.reviewedCaption,reviewedAlias:record.reviewedAlias});
    }
    return result;
  }catch{warn('Community recommendations unavailable.');return [];}
  finally{clearTimeout(timer);}
}

export function renderExternalRecommendation(item){
  const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  if(!item||item.kind!=='external'||item.sourceGame!=='canvas-club'||typeof item.sourcePostId!=='string'||
     !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(item.sourcePostId)||
     item.sourcePostRoute!=='https://canvas-club.progamestore.online/?drawing='+item.sourcePostId||
     !boundedText(item.reviewedCaption,200)||!boundedText(item.reviewedAlias,80))return '';
  return `<article class="post rec-card--external" data-post="${escape(item.id)}"><div class="post-header">From Canvas Club</div><div class="post-body"><p>${escape(item.reviewedCaption)}</p><p>${escape(item.reviewedAlias)}</p><a href="${escape(item.sourcePostRoute)}">Open post</a></div></article>`;
}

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
