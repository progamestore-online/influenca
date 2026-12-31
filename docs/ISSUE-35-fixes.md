# Issue 35 fit work in progress

The contact sheets compare baseline `080606cff6c667798906eb6d03c8ef73b9a1990e`
with the working tree. Each shows one synthetic outfit in four poses and three
views at 390 × 844; they are not an exhaustive collision audit.

## Measured changes

- With the close-fitting cropped hoodie, maximum folds and neutral waist, the
  minimum radial difference sampled at the top hem and covered midriff ring was
  **−0.00055** units before and **+0.00242** after recessing the covered skin
  ring by 0.003. This is a sampled ring comparison, not a complete surface or
  animated collision test. The exposed midriff and garment hem remain.
- At the narrowest sleeve setting, the nominal sleeve rim radius was **0.0402**
  versus a **0.043** wrist radius before the minimum opening was applied. The
  new nominal minimum is **0.052** at the wrist and **0.066** at a raised hem;
  the regression test checks the generated elliptical, folded rim against the
  respective **0.043** wrist and **0.057** exposed-forearm radii.
- In the default full-sleeve bracelet configuration, the bracelet is centered
  0.035 from the wrist and the hem is now pulled back by 0.085. The bracelet's
  nominal inner radius is 0.05481; the interpolated forearm radius at that
  position is about 0.04876, a nominal 0.00605 clearance. This is not a
  full posed-mesh intersection measurement.
- For the 0.006-radius necklace chain at neutral length, sampling its curve
  against the front surfaces of nine generated tops at two fit extremes and
  maximum folds found a worst clearance of approximately **−0.0008** before.
  Shifting the chain forward 0.009 gives at least **0.0082** in those samples.
  This does not test the thicker second chain, neckline trim, body, or all
  necklace lengths and poses.
- For the thicker 0.008-radius second chain at neutral length, the worst sampled
  clearance was **−0.0356** units against top 6 at maximum fit and folds.
  Lifting its three central controls by 0.055 while retaining the neck anchors
  gives a minimum **+0.0218** across the same nine tops and two fit extremes.
  Other necklace lengths, neckline trim, body and poses are not covered.

## Other changes

- Boots that cross the knee now create a thigh-attached upper shaft even when
  the crossing is less than 0.02 units. A test checks its knee anchor during
  runway motion; it does not prove full boot occlusion in all poses.
- The bracelet follows the wrist instead of the torso. A bare short-sleeve elbow
  uses skin material instead of garment material. Runway/editorial motion
  offsets are applied once rather than twice.

## Placement adjustments and outstanding checks

The selected down, bob, braid and curly hair styles now have a 0.025-unit
upward root offset. This moves the complete authored hair, including its fitted
hairline; a position test verifies the offset but does not measure collar
intersections or establish visual fit across face shapes.

Bags worn with bottoms 3 or 4 now move 0.06 units outward in the hand's local
coordinates. This also moves the handle 0.06 units from its prior grip position;
the test verifies placement, not surface clearance or finger contact. Other
skirts and posed intersections still need visual and surface-level checks.

Full finger self-intersection and necklace/body clearances have not been
measured across the required poses and body variations. The existing tests and
contact sheets do not establish zero clipping.

The distal portions of the four non-thumb fingers were grouped by dominant
skinning weight and compared using lateral vertex bounds. In the neutral-sized
hand, their minimum sampled gap is approximately 0.00421 units in the bag grip;
the relaxed and phone grips also exceed 0.004. No finger geometry was changed.
These bounds exclude the shared palm and finger roots and do not prove that the
entire hand mesh is free of intersections.

The diagnostic `node scripts/measure-bag-extent.mjs` compares bag and skirt
extents in lower-body coordinates at rest, with maximum hip and skirt flare.
For skirt 6 and bag 1, the estimated handle grip has x = −0.2218, while the
skirt's overall minimum x is −0.6307; a ±0.03 vertical slice around the grip
has minimum x = −0.4278. An overall AABB-side requirement would move the grip
at least 0.4189 units to the left for a 0.01 gap, detaching it from the hand.
These AABB comparisons do not measure actual surface penetration. A targeted
pose-aware solution still needs surface-level clearance and grip checks.
