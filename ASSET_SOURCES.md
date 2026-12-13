# ASSET_SOURCES

Todas las texturas y el HDRI de este proyecto se descargaron de bibliotecas públicas con licencia **CC0 1.0 (dominio público)**. Las URLs son las que devolvieron las APIs oficiales en el momento de la descarga (13-dic-2026):
- Poly Haven: `https://api.polyhaven.com/files/<id>` (licencia: https://polyhaven.com/license)
- ambientCG: `https://ambientcg.com/api/v2/full_json?id=<id>&include=downloadData` (licencia: https://docs.ambientcg.com/license/)

## Estructura

- `assets-src/textures/<ruta>/<id>/` — archivos **originales** sin modificar (diff, nor_gl, rough, ao, disp; opacity en hojas).
- `public/textures/<ruta>/<id>/` — versión **runtime** generada por `tools/pack_textures.py`:
  - `diff.jpg` albedo, cargado como **SRGBColorSpace**.
  - `nor_gl.jpg` normal OpenGL, **lineal** (NoColorSpace).
  - `arm.jpg` empaquetado lineal: **R = AO, G = roughness, B = altura/displacement**. Reduce de 5 a 3 descargas por material.
  - `opacity.jpg` (solo hojas), lineal.
- `public/hdri/` — HDRI del entorno.

## Texturas

| Material / uso | Asset | Biblioteca | Licencia | Resolución | Mapas | Archivos runtime |
|---|---|---|---|---|---|---|
| Madera interior/natural envejecida de la lancha (piso, bancos), muelles | [Weathered Brown Planks](https://polyhaven.com/a/weathered_brown_planks) (`weathered_brown_planks`) | Poly Haven | CC0 | 2K | diff, nor_gl, rough, ao, disp | `public/textures/boat/wood/weathered_brown_planks/` |
| Natural Wood: madera clara con veta (bancos, costillas) | [Wood Planks](https://polyhaven.com/a/wood_planks) (`wood_planks`) | Poly Haven | CC0 | 2K | diff, nor_gl, rough, ao, disp | `public/textures/boat/wood/wood_planks/` |
| Aged White Paint: casco superior marfil desgastado | [Distressed Painted Planks](https://polyhaven.com/a/distressed_painted_planks) (`distressed_painted_planks`) | Poly Haven | CC0 | 2K | diff, nor_gl, rough, ao, disp | `public/textures/boat/painted-hull/distressed_painted_planks/` |
| Turquoise Painted Wood: casco inferior turquesa (re-tintado) | [Green Rough Planks](https://polyhaven.com/a/green_rough_planks) (`green_rough_planks`) | Poly Haven | CC0 | 2K | diff, nor_gl, rough, ao, disp | `public/textures/boat/painted-hull/green_rough_planks/` |
| Natural Linen: tela doblada | [Rough Linen](https://polyhaven.com/a/rough_linen) (`rough_linen`) | Poly Haven | CC0 | 1K | diff, nor_gl, rough, ao, disp | `public/textures/boat/fabric/rough_linen/` |
| Aged Metal: linterna y herrajes | [Green Metal Rust](https://polyhaven.com/a/green_metal_rust) (`green_metal_rust`) | Poly Haven | CC0 | 1K | diff, nor_gl, rough, ao, disp | `public/textures/boat/metal/green_metal_rust/` |
| Tropical Sand: playa seca (también la arena sumergida de las islas) | [Sand 03](https://polyhaven.com/a/sand_03) (`sand_03`) | Poly Haven | CC0 | 2K | diff, nor_gl, rough, ao, disp | `public/textures/island/sand/sand_03/` |
| *(descartada)* primera prueba de arena seca: se veía como barro agrietado. Original conservado en `assets-src/`, no se usa ni se publica | [Sand 01](https://polyhaven.com/a/sand_01) (`sand_01`) | Poly Haven | CC0 | 2K | diff, nor_gl, rough, ao, disp | — |
| Wet Sand: franja mojada de la orilla | [Damp Beach Sand](https://polyhaven.com/a/damp_beach_sand) (`damp_beach_sand`) | Poly Haven | CC0 | 2K | diff, nor_gl, rough, ao, disp | `public/textures/island/wet-sand/damp_beach_sand/` |
| Underwater Sand: fondo marino | [Dense Sand](https://polyhaven.com/a/dense_sand) (`dense_sand`) | Poly Haven | CC0 | 1K | diff, nor_gl, rough, ao, disp | `public/textures/island/sand/dense_sand/` |
| Coastal Rock: rocas y escalones | [Rock Boulder Dry](https://polyhaven.com/a/rock_boulder_dry) (`rock_boulder_dry`) | Poly Haven | CC0 | 2K | diff, nor_gl, rough, ao, disp | `public/textures/island/rock/rock_boulder_dry/` |
| Suelo con hojarasca en el interior de la isla | [Leafy Grass](https://polyhaven.com/a/leafy_grass) (`leafy_grass`) | Poly Haven | CC0 | 1K | diff, nor_gl, rough, ao, disp | `public/textures/island/soil/leafy_grass/` |
| Tronco de palmera | [Palm Tree Bark](https://polyhaven.com/a/palm_tree_bark) (`palm_tree_bark`) | Poly Haven | CC0 | 1K | diff, nor_gl, rough, ao, disp | `public/textures/island/wood/palm_tree_bark/` |
| Palm Thatch: techos de las chozas | [Thatch Roof Angled](https://polyhaven.com/a/thatch_roof_angled) (`thatch_roof_angled`) | Poly Haven | CC0 | 1K | diff, nor_gl, rough, ao, disp | `public/textures/island/thatch/thatch_roof_angled/` |
| Hemp Rope: cuerda trenzada de la lancha | [Rope 001](https://ambientcg.com/view?id=Rope001) (`Rope001`) | ambientCG | CC0 | 1K | Color, NormalGL, Roughness, Displacement (sin AO en el set) | `public/textures/boat/rope/Rope001/` |
| Tropical Foliage: hojas de arbustos y plantas | [Leaf 001](https://ambientcg.com/view?id=Leaf001) (`Leaf001`) | ambientCG | CC0 | 1K | Color, NormalGL, Roughness, AO, Opacity, Displacement | `public/textures/island/foliage/Leaf001/` |
| Tropical Foliage: plantas pequeñas de hoja lanceolada | [Leaf 002](https://ambientcg.com/view?id=Leaf002) (`Leaf002`) | ambientCG | CC0 | 1K | Color, NormalGL, Roughness, Opacity, Displacement | `public/textures/island/foliage/Leaf002/` |

## HDRI

El `.hdr` original se conserva en `assets-src/hdri/`. En runtime se usa el mismo dato RGBE guardado sin pérdida en un PNG RGBA (R,G,B = mantisa, A = exponente), porque el hosting del artifact no sirve archivos `.hdr`. `TextureManager._loadRGBEPng` lo decodifica a half-float (v = m·2^(e−136), recortado a 65000 por el disco solar). Con otra extensión, `loadHDRI` usa `RGBELoader` normal.

| Uso | Asset | Biblioteca | Licencia | Resolución | Archivo |
|---|---|---|---|---|---|
| Iluminación ambiental (IBL) y reflejos | [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) | Poly Haven | CC0 | 2K HDR | `assets-src/hdri/kloofendal_48d_partly_cloudy_puresky_2k.hdr` (original) → `public/hdri/kloofendal_48d_partly_cloudy_puresky_2k.rgbe.png` (runtime) |

## URLs exactas de descarga

Copiadas de las respuestas de las APIs, una por mapa original:

**weathered_brown_planks** (2k)
- diff: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/weathered_brown_planks/weathered_brown_planks_diff_2k.jpg
- nor_gl: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/weathered_brown_planks/weathered_brown_planks_nor_gl_2k.jpg
- rough: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/weathered_brown_planks/weathered_brown_planks_rough_2k.jpg
- ao: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/weathered_brown_planks/weathered_brown_planks_ao_2k.jpg
- disp: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/weathered_brown_planks/weathered_brown_planks_disp_2k.jpg

**wood_planks** (2k)
- diff: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/wood_planks/wood_planks_diff_2k.jpg
- nor_gl: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/wood_planks/wood_planks_nor_gl_2k.jpg
- rough: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/wood_planks/wood_planks_rough_2k.jpg
- ao: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/wood_planks/wood_planks_ao_2k.jpg
- disp: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/wood_planks/wood_planks_disp_2k.jpg

**distressed_painted_planks** (2k)
- diff: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/distressed_painted_planks/distressed_painted_planks_diff_2k.jpg
- nor_gl: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/distressed_painted_planks/distressed_painted_planks_nor_gl_2k.jpg
- rough: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/distressed_painted_planks/distressed_painted_planks_rough_2k.jpg
- ao: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/distressed_painted_planks/distressed_painted_planks_ao_2k.jpg
- disp: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/distressed_painted_planks/distressed_painted_planks_disp_2k.jpg

**green_rough_planks** (2k)
- diff: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/green_rough_planks/green_rough_planks_diff_2k.jpg
- nor_gl: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/green_rough_planks/green_rough_planks_nor_gl_2k.jpg
- rough: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/green_rough_planks/green_rough_planks_rough_2k.jpg
- ao: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/green_rough_planks/green_rough_planks_ao_2k.jpg
- disp: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/green_rough_planks/green_rough_planks_disp_2k.jpg

**rough_linen** (1k)
- diff: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rough_linen/rough_linen_diff_1k.jpg
- nor_gl: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rough_linen/rough_linen_nor_gl_1k.jpg
- rough: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rough_linen/rough_linen_rough_1k.jpg
- ao: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rough_linen/rough_linen_ao_1k.jpg
- disp: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rough_linen/rough_linen_disp_1k.jpg

**green_metal_rust** (1k)
- diff: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/green_metal_rust/green_metal_rust_diff_1k.jpg
- nor_gl: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/green_metal_rust/green_metal_rust_nor_gl_1k.jpg
- rough: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/green_metal_rust/green_metal_rust_rough_1k.jpg
- ao: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/green_metal_rust/green_metal_rust_ao_1k.jpg
- disp: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/green_metal_rust/green_metal_rust_disp_1k.jpg

**sand_03** (2k)
- diff: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/sand_03/sand_03_diff_2k.jpg
- nor_gl: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/sand_03/sand_03_nor_gl_2k.jpg
- rough: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/sand_03/sand_03_rough_2k.jpg
- ao: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/sand_03/sand_03_ao_2k.jpg
- disp: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/sand_03/sand_03_disp_2k.jpg

**sand_01** (2k, descartada)
- diff: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/sand_01/sand_01_diff_2k.jpg
- nor_gl: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/sand_01/sand_01_nor_gl_2k.jpg
- rough: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/sand_01/sand_01_rough_2k.jpg
- ao: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/sand_01/sand_01_ao_2k.jpg
- disp: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/sand_01/sand_01_disp_2k.jpg

**damp_beach_sand** (2k)
- diff: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/damp_beach_sand/damp_beach_sand_diff_2k.jpg
- nor_gl: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/damp_beach_sand/damp_beach_sand_nor_gl_2k.jpg
- rough: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/damp_beach_sand/damp_beach_sand_rough_2k.jpg
- ao: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/damp_beach_sand/damp_beach_sand_ao_2k.jpg
- disp: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/damp_beach_sand/damp_beach_sand_disp_2k.jpg

**dense_sand** (1k)
- diff: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/dense_sand/dense_sand_diff_1k.jpg
- nor_gl: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/dense_sand/dense_sand_nor_gl_1k.jpg
- rough: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/dense_sand/dense_sand_rough_1k.jpg
- ao: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/dense_sand/dense_sand_ao_1k.jpg
- disp: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/dense_sand/dense_sand_disp_1k.jpg

**rock_boulder_dry** (2k)
- diff: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/rock_boulder_dry/rock_boulder_dry_diff_2k.jpg
- nor_gl: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/rock_boulder_dry/rock_boulder_dry_nor_gl_2k.jpg
- rough: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/rock_boulder_dry/rock_boulder_dry_rough_2k.jpg
- ao: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/rock_boulder_dry/rock_boulder_dry_ao_2k.jpg
- disp: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/rock_boulder_dry/rock_boulder_dry_disp_2k.jpg

**leafy_grass** (1k)
- diff: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/leafy_grass/leafy_grass_diff_1k.jpg
- nor_gl: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/leafy_grass/leafy_grass_nor_gl_1k.jpg
- rough: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/leafy_grass/leafy_grass_rough_1k.jpg
- ao: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/leafy_grass/leafy_grass_ao_1k.jpg
- disp: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/leafy_grass/leafy_grass_disp_1k.jpg

**palm_tree_bark** (1k)
- diff: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/palm_tree_bark/palm_tree_bark_diff_1k.jpg
- nor_gl: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/palm_tree_bark/palm_tree_bark_nor_gl_1k.jpg
- rough: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/palm_tree_bark/palm_tree_bark_rough_1k.jpg
- ao: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/palm_tree_bark/palm_tree_bark_ao_1k.jpg
- disp: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/palm_tree_bark/palm_tree_bark_disp_1k.jpg

**thatch_roof_angled** (1k)
- diff: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/thatch_roof_angled/thatch_roof_angled_diff_1k.jpg
- nor_gl: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/thatch_roof_angled/thatch_roof_angled_nor_gl_1k.jpg
- rough: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/thatch_roof_angled/thatch_roof_angled_rough_1k.jpg
- ao: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/thatch_roof_angled/thatch_roof_angled_ao_1k.jpg
- disp: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/thatch_roof_angled/thatch_roof_angled_disp_1k.jpg

**Rope001** (1K-JPG): https://ambientcg.com/get?file=Rope001_1K-JPG.zip

**Leaf001** (1K-JPG): https://ambientcg.com/get?file=Leaf001_1K-JPG.zip

**Leaf002** (1K-JPG): https://ambientcg.com/get?file=Leaf002_1K-JPG.zip

**HDRI**: https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/kloofendal_48d_partly_cloudy_puresky_2k.hdr

## Ajustes de color aplicados en el shader (no en los archivos)

- `rough_linen` es azul en origen: el preset *Natural Linen* lo desatura y lo tiñe a lino crudo.
- `green_rough_planks` (verde) → *Turquoise Painted Wood*: desaturado y teñido al turquesa apagado de la referencia (#79C5B9 / #477F79).
- `distressed_painted_planks` → *Aged White Paint*: aclarado hacia marfil.
- `sand_03` → *Tropical Sand*: aclarado (×5.2, calibrado por luminancia media) y desaturado hacia arena coral clara.
- `green_metal_rust` → *Aged Metal*: oscurecido y desaturado (latón/hierro envejecido).

## Agua

`public/textures/water/` queda vacío a propósito: la cáustica y las normales del agua son procedurales (GLSL, `src/water/shaders/`), animadas y sin repetición visible. Una textura de cáusticas sería una regresión respecto al sistema actual.
