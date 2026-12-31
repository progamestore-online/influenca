# Mobile couture hairstyles
Four public-domain CC0 Mint hairstyle sources were downloaded, inspected and retargeted to the existing game head. Each GLB contains a separate Hair and reference Head; only Hair is extracted. The source hashes and original ring counts are pinned in import-hair-donors.py. Original sculpted lock curves and fitted caps are retained; cubic interpolation, transported cross-section frames, anisotropic strand textures, adjustable volume/length/shine, and a bounded under-volume make the result more suitable for interactive portraits. No source reference head or external runtime resources are included.

- [Long Wavy Hairstyle](https://mint.gg/free-3d-models/long-wavy-hairstyle)
- [High Ponytail Hairstyle](https://mint.gg/free-3d-models/high-ponytail-hairstyle)
- [Long Bob Hairstyle](https://mint.gg/free-3d-models/long-bob-hairstyle)
- [Short Curly Bob Hairstyle](https://mint.gg/free-3d-models/short-curly-bob-hairstyle)

Reproduce: python3 scripts/import-hair-donors.py /path/to/downloads
