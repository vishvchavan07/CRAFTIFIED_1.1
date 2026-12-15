# CRAFTIFIED material sources

These locally packaged maps come from [Poly Haven](https://polyhaven.com/license) under CC0. The source file MD5 values were checked against the provider’s files endpoint before processing. The page makes no requests to the provider.

| Files | Source |
| --- | --- |
| oak | [Herringbone Parquet](https://polyhaven.com/a/herringbone_parquet) |
| stone | [Cobblestone Pavement](https://polyhaven.com/a/cobblestone_pavement) |
| lime | [Clay Plaster](https://polyhaven.com/a/clay_plaster) |
| square | [Piazza Bologni](https://polyhaven.com/a/piazza_bologni) |
| hall | [Entrance Hall](https://polyhaven.com/a/entrance_hall) |

Surface maps use the 1K diffuse, OpenGL normal and roughness files. Diffuse maps are 640px WebP, normal and roughness are 384px. Lime is desaturated and lightened for tinting. The two environment images are 512 × 256 tone-mapped panoramas for reflections.

The three transparent storefront shells are original Blender Cycles renders. Run the command below from the repository root with a new empty output directory. Encode each RGBA PNG to WebP at quality 90 without resizing. Keep category photos, links and labels separate in the HTML.

```sh
blender -b --factory-startup -P scripts/bake-quarter.py -- /tmp/craftified-facades
```
