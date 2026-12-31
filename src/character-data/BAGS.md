# Recolorable handbag body donors

This project uses three brand-free CC0 original body shapes, verified and rendered from their actual downloaded GLBs:
- [Mint Black Leather Handbag](https://mint.gg/free-3d-models/black-leather-handbag), 5,609 retained triangles after extracting the structured shell.
- [Grab3D Handbag](https://grab3d.com/models/props/handbag/), 2,660 retained triangles after sub-mesh component separation; body and flap retained independently.
- [Mint Canvas Tote Bag](https://mint.gg/free-3d-models/canvas-tote-bag), 4,328 retained triangles after extracting the soft tote shell.

All three original publishers expressly allow commercial use, modification and redistribution under CC0 1.0. Original textures, handles, prefabricated metal locks, marks and accessories are not bundled. Instead, locally authored trims (including handles, pearl and chain wristlets, clasps, zipper, metal studs, piping and quilt relief) remain individually editable. Source vertices are normalized to runtime bag-morph coordinates. A lightweight generic padded-envelope clutch and cherry-shaped purse are independently authored.

Recreate the generated modules by downloading the source GLBs from the model pages, saving them as `black-leather-handbag.glb`, `grab-handbag.glb`, and `canvas-tote-bag.glb`, and running:

    python3 scripts/import-bag-donors.py <directory>

The importer verifies the exact original SHA256s before reading anything. No external fetch occurs at game runtime.
