# Reusable garment mesh evaluation

MakeHuman's bundled MHCLO clothing assets are a potential CC0 source according
to its [license](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md).
That license distinguishes bundled assets from third-party downloads, whose
individual licenses must be checked. Its [clothing format](https://github.com/makehumancommunity/mpfb2/blob/master/docs/ui/create_assets/makeclothes.md)
uses a mesh and a mapping to the MakeHuman base body for fitting and weights.

Influenca instead generates garments around its own doll proportions and
articulated limbs, including procedural fit, length, skirt clearance and body
coverage. A MakeHuman garment would need retopology or a new fitting and skinning
pipeline, pose and morph validation, and specific cropped-top and boot occlusion
tests before it could replace these surfaces. The license alone does not establish
visual or technical suitability. No external mesh is included; retain the
existing procedural garments until a particular asset passes that evaluation.
