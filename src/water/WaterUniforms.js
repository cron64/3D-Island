import * as THREE from 'three';

/**
 * Paleta de referencia (sRGB). THREE.Color la convierte a espacio lineal,
 * que es el espacio en el que trabajan todos los shaders.
 */
export const WATER_PALETTE = {
  shallow: '#C1E2D7',
  turquoise: '#91D4C7',
  mid: '#79C5B9',
  deep: '#477F79',
  darkDeep: '#355F5C',
  highlight: '#E1F1DF',
};

/**
 * Parámetros editables (lil-gui). Son valores "humanos"; syncUniforms()
 * los copia a los uniforms en cada frame, así cualquier componente
 * (GUI, scripts, la futura lancha) solo toca este objeto.
 */
export function createWaterParams(overrides = {}) {
  return {
    // Water colors
    waterColor: '#F6FFFC',
    shallowWaterColor: WATER_PALETTE.shallow,
    turquoiseColor: WATER_PALETTE.turquoise,
    midWaterColor: WATER_PALETTE.mid,
    deepWaterColor: WATER_PALETTE.deep,
    darkDeepWaterColor: WATER_PALETTE.darkDeep,
    highlightColor: WATER_PALETTE.highlight,

    // Waves
    waveSpeed: 1.0,
    waveAmplitude: 0.07,
    waveFrequency: 1.0,
    waveDirection: 35, // grados
    waveScale: 1.0,
    waveSteepness: 0.35,
    shoreDamping: 0.3,

    // Caustics
    causticsIntensity: 1.6,
    causticsScale: 0.42,
    causticsSpeed: 0.55,
    causticsContrast: 1.6,
    causticsDistortion: 0.8,
    causticsDispersion: 0.18,
    causticsDepthFade: 0.07,

    // Transparency
    transparency: 0.82,
    refractionStrength: 0.45,
    reflectionStrength: 0.55,
    fresnelPower: 5.0,
    depthAbsorption: 0.3,
    edgeSoftness: 0.35,

    // Shoreline
    foamIntensity: 0.32,
    foamScale: 1.0,
    foamSpeed: 0.6,
    shorelineWidth: 1.6,
    wetSandWidth: 0.55,

    // Surface
    normalStrength: 0.8,
    detailScale: 1.0,
    roughness: 0.1,
    reflectivity: 0.02,
    sunSpecular: 1.0,

    // Debug: 0 final, 1 profundidad, 2 grosor, 3 normales, 4 espuma, 5 solo caústicas
    debugView: 0,
    ...overrides,
  };
}

/**
 * Uniforms compartidos entre: superficie del agua, mundo submarino,
 * islas (arena húmeda) y costa. Todos los materiales referencian
 * los MISMOS objetos {value}, así que un cambio se propaga a todo.
 */
export function createSharedUniforms() {
  return {
    // comunes
    uTime: { value: 0 },
    uWaterLevel: { value: 0 },
    uSunDirection: { value: new THREE.Vector3(0.35, 0.8, 0.45).normalize() },
    uSunColor: { value: new THREE.Color(1, 0.96, 0.88).multiplyScalar(2.6) },
    uAbsorptionCoeff: { value: new THREE.Vector3(1.0, 0.3, 0.36) },
    uDepthAbsorption: { value: 0.2 },

    // mapa de alturas (WaterDepth)
    uHeightMap: { value: null },
    uHeightMapMatrix: { value: new THREE.Matrix4() },
    uHasHeightMap: { value: 0 },

    // colores
    uWaterColor: { value: new THREE.Color() },
    uShallowColor: { value: new THREE.Color() },
    uTurquoiseColor: { value: new THREE.Color() },
    uMidColor: { value: new THREE.Color() },
    uDeepColor: { value: new THREE.Color() },
    uDarkDeepColor: { value: new THREE.Color() },
    uHighlightColor: { value: new THREE.Color() },

    // olas (WaterWaves rellena los arrays)
    uWaves: { value: [] },
    uWaveAmps: { value: [] },
    uShoreDamping: { value: 0.3 },
    uWaveLodStart: { value: 120 },
    uWaveLodEnd: { value: 700 },

    // caústicas
    uCausticsIntensity: { value: 1 },
    uCausticsScale: { value: 1 },
    uCausticsSpeed: { value: 1 },
    uCausticsContrast: { value: 1 },
    uCausticsDistortion: { value: 1 },
    uCausticsDispersion: { value: 0 },
    uCausticsDepthFade: { value: 0.1 },
    uCausticsDebug: { value: 0 },

    // transparencia / refracción / reflexión
    uTransparency: { value: 0.8 },
    uRefractionStrength: { value: 0.4 },
    uReflectionStrength: { value: 0.5 },
    uFresnelPower: { value: 5 },
    uEdgeSoftness: { value: 0.35 },
    tScene: { value: null },
    tSceneDepth: { value: null },
    tEnv: { value: null },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uCameraNear: { value: 0.1 },
    uCameraFar: { value: 1000 },

    // costa
    uFoamIntensity: { value: 0.3 },
    uFoamScale: { value: 1 },
    uFoamSpeed: { value: 0.6 },
    uShorelineWidth: { value: 1.5 },
    uWetSandWidth: { value: 0.5 },

    // superficie
    uNormalStrength: { value: 0.5 },
    uDetailScale: { value: 1 },
    uRoughness: { value: 0.1 },
    uReflectivity: { value: 0.02 },
    uSunSpecular: { value: 1 },

    // niebla (copiada de scene.fog)
    uFogColor: { value: new THREE.Color() },
    uFogNear: { value: 1e6 },
    uFogFar: { value: 1e6 + 1 },

    uDebugView: { value: 0 },
  };
}

/** Copia params -> uniforms (barato, se llama cada frame). */
export function syncUniforms(params, u) {
  u.uWaterColor.value.set(params.waterColor);
  u.uShallowColor.value.set(params.shallowWaterColor);
  u.uTurquoiseColor.value.set(params.turquoiseColor);
  u.uMidColor.value.set(params.midWaterColor);
  u.uDeepColor.value.set(params.deepWaterColor);
  u.uDarkDeepColor.value.set(params.darkDeepWaterColor);
  u.uHighlightColor.value.set(params.highlightColor);

  u.uShoreDamping.value = params.shoreDamping;

  u.uCausticsIntensity.value = params.causticsIntensity;
  u.uCausticsScale.value = params.causticsScale;
  u.uCausticsSpeed.value = params.causticsSpeed;
  u.uCausticsContrast.value = params.causticsContrast;
  u.uCausticsDistortion.value = params.causticsDistortion;
  u.uCausticsDispersion.value = params.causticsDispersion;
  u.uCausticsDepthFade.value = params.causticsDepthFade;
  u.uCausticsDebug.value = params.debugView === 5 ? 1 : 0;

  u.uTransparency.value = params.transparency;
  u.uRefractionStrength.value = params.refractionStrength;
  u.uReflectionStrength.value = params.reflectionStrength;
  u.uFresnelPower.value = params.fresnelPower;
  u.uDepthAbsorption.value = params.depthAbsorption;
  u.uEdgeSoftness.value = params.edgeSoftness;

  u.uFoamIntensity.value = params.foamIntensity;
  u.uFoamScale.value = params.foamScale;
  u.uFoamSpeed.value = params.foamSpeed;
  u.uShorelineWidth.value = params.shorelineWidth;
  u.uWetSandWidth.value = params.wetSandWidth;

  u.uNormalStrength.value = params.normalStrength;
  u.uDetailScale.value = params.detailScale;
  u.uRoughness.value = params.roughness;
  u.uReflectivity.value = params.reflectivity;
  u.uSunSpecular.value = params.sunSpecular;
  u.uDebugView.value = params.debugView;
}
