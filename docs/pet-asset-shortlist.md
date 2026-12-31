# Photo companions

Influenca uses Quaternius's [Cat](https://poly.pizza/m/qKICY6xla2) and
[Dog](https://poly.pizza/m/2kUk0QqpCg) from the
[Ultimate Animated Animal Pack](https://quaternius.com/packs/ultimateanimatedanimals.html).
The creator and both listings identify these assets as CC0. The source GLB
links and pinned SHA-256 digests are:

| Species | Source | SHA-256 | Triangles |
| --- | --- | --- | ---: |
| Cat | [GLB](https://static.poly.pizza/67f5e3fe-37ee-4c86-95c8-d269d8c9f8ba.glb) | `842c5f96c480b9a7800994345ed83be5e9ba5fc8e18be633f2b7cfe09cf8fef7` | 2,448 |
| Dog | [GLB](https://static.poly.pizza/de55d76a-f578-4979-97ff-2a62edac32f3.glb) | `4beaff05eca771dab58479316e410a721e5c04660169e5b6e231839855bbec2d` | 3,604 |

Run `node scripts/import-pet-donors.mjs cat.glb dog.glb` to regenerate the
packed geometry. The importer bakes the original bind pose, softens coincident silhouette vertices, samples the
512×512 source atlas into vertex colors, and retains the tail's skin weights.
Influenca ships roughly 116 KiB of encoded geometry across both species and
renders one indexed body per captured pet. Breed settings reshape these meshes.
Sitting, palette changes, accessories, and tail motion are authored in game.

Studio allows pet placement beside the creator, at their feet, or on their lap
in a compatible seated pose. The lap position requires a sitting pet and,
in clips, a still pose. Each included capture saves a private profile snapshot
into its public post recipe together with the chosen position and pose. The
existing recipe format remains playable, with the original procedural pet for
posts created before capture poses were available.
