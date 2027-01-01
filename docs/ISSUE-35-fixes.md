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

## Follow-up fit checks

The hairline remains fitted to the head. Tapered clearance moves the lower
locks around the collar on jackets and high necklines. The regression compares
cap coordinates and the displacement of individual lower vertices.

Handbags pivot from the top of the handle. The angle uses the nearest ring of
the posed skirt and is capped at 0.48 radians. The regression measures the
distance between the handle and the grip across all four skirt cuts in the
sitting pose, including wide maxi silhouettes.

Finger separation is checked in relaxed, phone, and bag poses. Short-sleeve
elbows, wrist bracelets, and articulated tall boots have dedicated coverage
tests. The fit matrix covers representative silhouettes and poses. The
clearance remains an approximation for extreme combinations of morphs and
poses, and the browser checks use Chrome emulation.
