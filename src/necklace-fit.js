// Issue #35: the thin chain's sampled minimum was -0.0008 against a top.
// Moving the chain 0.009 forward gives at least 0.0082 in that sample.
export function necklaceChainPoints(depth,thick=false){
 // Issue #35: the longer second chain intersects the sampled loose hoodie
 // by 0.0356. Lift its central controls while retaining its neck anchors.
 const lift=thick?.055:0;
 return [[-.10,2.34,.124],[-.06,2.34-depth*.7,.169+lift],[0,2.34-depth,.209+lift],[.06,2.34-depth*.7,.169+lift],[.10,2.34,.124]];
}
