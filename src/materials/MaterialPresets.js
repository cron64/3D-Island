/**
 * MaterialPresets — valores por defecto de cada preset global.
 *
 * Claves:
 *   textureSet   id de TextureConfig (mapas reales: albedo, normal, AO, roughness, height)
 *   color        tinte multiplicado sobre el albedo graduado
 *   saturation   0 = gris, 1 = original (se aplica al albedo ANTES del tinte)
 *   brightness   multiplicador del albedo, calibrado con la luminancia media lineal
 *                de cada textura (TextureConfig.meanLum) para llegar a un albedo objetivo
 *   roughness    multiplicador del mapa de roughness (canal G del ARM)
 *   metalness    valor uniforme
 *   normalScale  intensidad del normal map
 *   aoIntensity  intensidad del mapa AO (canal R del ARM)
 *   envIntensity intensidad de la iluminación del entorno (HDRI)
 *   tileSize     metros que cubre una repetición de la textura (UVs en metros)
 *   projection   'uv' (UVs de la geometría) | 'triplanar' (coordenadas de mundo)
 *   alphaTest, side, transparent  para hojas / tela
 *
 * Los ajustes de color de cada preset están documentados en ASSET_SOURCES.md.
 */
export const MATERIAL_PRESETS = {
  'Weathered Wood': {
    textureSet: 'weatheredWood', color: '#ffffff', saturation: 0.85, brightness: 1.5,
    roughness: 1.0, metalness: 0, normalScale: 1.0, aoIntensity: 1.0, envIntensity: 1.0, tileSize: 1.8,
  },
  'Natural Wood': {
    textureSet: 'naturalWood', color: '#ead6b6', saturation: 0.72, brightness: 1.7,
    roughness: 0.95, metalness: 0, normalScale: 1.0, aoIntensity: 1.0, envIntensity: 1.0, tileSize: 1.5,
  },
  'Aged White Paint': {
    textureSet: 'paintedPlanks', color: '#f5e8cb', saturation: 0.3, brightness: 2.4,
    roughness: 0.9, metalness: 0, normalScale: 0.9, aoIntensity: 1.0, envIntensity: 1.0, tileSize: 1.6,
  },
  'Turquoise Painted Wood': {
    textureSet: 'greenPlanks', color: '#b4dcc3', saturation: 0.12, brightness: 3.1,
    roughness: 0.85, metalness: 0, normalScale: 0.9, aoIntensity: 1.0, envIntensity: 1.0, tileSize: 1.5,
  },
  'Tropical Sand': {
    textureSet: 'sand', color: '#f7eedb', saturation: 0.35, brightness: 5.2,
    roughness: 1.0, metalness: 0, normalScale: 0.8, aoIntensity: 0.8, envIntensity: 1.0, tileSize: 2.4,
  },
  'Wet Sand': {
    textureSet: 'wetSand', color: '#efe2c6', saturation: 0.45, brightness: 3.1,
    roughness: 0.6, metalness: 0, normalScale: 0.8, aoIntensity: 0.8, envIntensity: 1.0, tileSize: 2.4,
  },
  'Underwater Sand': {
    textureSet: 'seabedSand', color: '#f2ead3', saturation: 0.35, brightness: 2.7,
    roughness: 1.0, metalness: 0, normalScale: 0.9, aoIntensity: 0.8, envIntensity: 1.0, tileSize: 2.5,
  },
  'Coastal Rock': {
    textureSet: 'rock', color: '#f2efe8', saturation: 0.35, brightness: 1.05,
    roughness: 1.0, metalness: 0, normalScale: 1.6, aoIntensity: 1.0, envIntensity: 1.0, tileSize: 3.0,
    projection: 'triplanar',
  },
  'Tropical Foliage': {
    textureSet: 'leafBroad', color: '#ffffff', saturation: 1.05, brightness: 1.0,
    roughness: 0.8, metalness: 0, normalScale: 0.8, aoIntensity: 0.6, envIntensity: 1.0, tileSize: 1,
    alphaTest: 0.45, side: 'double',
  },
  'Aged Metal': {
    textureSet: 'rustyMetal', color: '#d9b48a', saturation: 0.35, brightness: 5.5,
    roughness: 0.8, metalness: 0.6, normalScale: 1.0, aoIntensity: 1.0, envIntensity: 1.2, tileSize: 0.5,
  },
  'Natural Linen': {
    textureSet: 'linen', color: '#eadfc4', saturation: 0.0, brightness: 1.5,
    roughness: 1.0, metalness: 0, normalScale: 1.6, aoIntensity: 1.0, envIntensity: 1.0, tileSize: 0.27,
    side: 'double',
  },
  'Hemp Rope': {
    textureSet: 'rope', color: '#f6e3c0', saturation: 0.75, brightness: 2.3,
    roughness: 1.0, metalness: 0, normalScale: 1.2, aoIntensity: 1.0, envIntensity: 1.0, tileSize: 1,
  },
  'Palm Thatch': {
    textureSet: 'thatch', color: '#ecd29c', saturation: 0.5, brightness: 4.5,
    roughness: 1.0, metalness: 0, normalScale: 1.3, aoIntensity: 1.0, envIntensity: 1.0, tileSize: 0.9,
    side: 'double',
  },
  // ---- presets auxiliares de las islas
  'Palm Bark': {
    textureSet: 'palmBark', color: '#e9dcc6', saturation: 0.6, brightness: 1.0,
    roughness: 1.0, metalness: 0, normalScale: 1.2, aoIntensity: 1.0, envIntensity: 1.0, tileSize: 1.3,
  },
  'Forest Soil': {
    textureSet: 'soil', color: '#d6efb0', saturation: 0.9, brightness: 1.1,
    roughness: 1.0, metalness: 0, normalScale: 1.0, aoIntensity: 1.0, envIntensity: 1.0, tileSize: 2.5,
  },
  'Small Plants': {
    textureSet: 'leafLance', color: '#d9f0b0', saturation: 1.0, brightness: 1.0,
    roughness: 0.8, metalness: 0, normalScale: 0.8, aoIntensity: 0.6, envIntensity: 1.0, tileSize: 1,
    alphaTest: 0.45, side: 'double',
  },
};

export const PRESET_NAMES = Object.keys(MATERIAL_PRESETS);

/** Copia profunda de los valores por defecto (para "restaurar"). */
export const cloneDefaults = (name) => ({ ...MATERIAL_PRESETS[name] });
