/**
 * TextureConfig — catálogo de sets PBR reales (ver ASSET_SOURCES.md).
 *
 * Cada set vive en public/textures/<path>/ con:
 *   diff.jpg    albedo            -> SRGBColorSpace
 *   nor_gl.jpg  normal (OpenGL)   -> NoColorSpace (lineal)
 *   arm.jpg     R=AO G=rough B=height -> NoColorSpace (lineal)
 *   opacity.jpg (opcional)        -> NoColorSpace (lineal)
 *
 * `meanLum` = luminancia media lineal del albedo (medida; las hojas solo dentro de la opacidad).
 * `size` = tamaño real en metros que cubre la textura (de los metadatos de la
 * biblioteca). Con UVs en metros, la escala correcta es 1/size.
 */
export const TEXTURE_ROOT = 'textures/';

export const MAP_COLOR_SPACE = {
  diff: 'srgb',
  nor_gl: 'linear',
  arm: 'linear',
  opacity: 'linear',
};

export const TEXTURE_SETS = {
  weatheredWood:   { path: 'boat/wood/weathered_brown_planks',              size: 1.8,  res: '2k', meanLum: 0.081, source: 'Poly Haven' },
  naturalWood:     { path: 'boat/wood/wood_planks',                         size: 1.5,  res: '2k', meanLum: 0.1149, source: 'Poly Haven' },
  paintedPlanks:   { path: 'boat/painted-hull/distressed_painted_planks',   size: 1.6,  res: '2k', meanLum: 0.1965, source: 'Poly Haven' },
  greenPlanks:     { path: 'boat/painted-hull/green_rough_planks',          size: 1.5,  res: '2k', meanLum: 0.1462, source: 'Poly Haven' },
  linen:           { path: 'boat/fabric/rough_linen',                       size: 0.27, res: '1k', meanLum: 0.3962, source: 'Poly Haven' },
  rustyMetal:      { path: 'boat/metal/green_metal_rust',                   size: 1.0,  res: '1k', meanLum: 0.0659, source: 'Poly Haven' },
  rope:            { path: 'boat/rope/Rope001',                             size: 0.5,  res: '1k', meanLum: 0.157, source: 'ambientCG' },
  sand:            { path: 'island/sand/sand_03',                           size: 2.0,  res: '2k', meanLum: 0.121, source: 'Poly Haven' },
  wetSand:         { path: 'island/wet-sand/damp_beach_sand',               size: 2.0,  res: '2k', meanLum: 0.1219, source: 'Poly Haven' },
  seabedSand:      { path: 'island/sand/dense_sand',                        size: 1.8,  res: '1k', meanLum: 0.227, source: 'Poly Haven' },
  rock:            { path: 'island/rock/rock_boulder_dry',                  size: 1.8,  res: '2k', meanLum: 0.3454, source: 'Poly Haven' },
  soil:            { path: 'island/soil/leafy_grass',                       size: 2.0,  res: '1k', meanLum: 0.2399, source: 'Poly Haven' },
  palmBark:        { path: 'island/wood/palm_tree_bark',                    size: 1.3,  res: '1k', meanLum: 0.2948, source: 'Poly Haven' },
  thatch:          { path: 'island/thatch/thatch_roof_angled',              size: 0.54, res: '1k', meanLum: 0.0837, source: 'Poly Haven' },
  leafBroad:       { path: 'island/foliage/Leaf001',                        size: 0.3,  res: '1k', meanLum: 0.2046, source: 'ambientCG', opacity: true },
  leafLance:       { path: 'island/foliage/Leaf002',                        size: 0.3,  res: '1k', meanLum: 0.3085, source: 'ambientCG', opacity: true },
};

/**
 * HDRI: el .hdr original (Radiance RGBE) está en assets-src/hdri/. En runtime se
 * usa el MISMO dato RGBE guardado sin pérdida en un PNG RGBA (R,G,B = mantisa,
 * A = exponente), porque el visor de artifacts no sirve archivos .hdr.
 * TextureManager.loadHDRI decodifica ambos formatos.
 */
export const HDRI = {
  path: 'hdri/kloofendal_48d_partly_cloudy_puresky_2k.rgbe.png',
  source: 'Poly Haven',
};

/** Anisotropía máxima pedida (se limita a lo que soporte la GPU). */
export const MAX_ANISOTROPY = 8;
