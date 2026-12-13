import * as THREE from 'three';
import { addMaterialPatch } from '../water/MaterialPatches.js';
import { PBR_COMMON_GLSL, TRIPLANAR_GLSL, toColor } from '../materials/MaterialUtils.js';
import { TEXTURE_SETS } from '../materials/TextureConfig.js';

/**
 * TerrainMaterial — splat PBR para el terreno de las islas.
 * Capas (todas con albedo + normal + roughness + AO reales):
 *   arena seca      'Tropical Sand'     proyección XZ en mundo
 *   arena mojada    'Wet Sand'          franja de la orilla (por altura sobre el agua + ruido)
 *   arena sumergida 'Underwater Sand'   usa la textura de la arena seca con su propia gradación
 *   suelo/hojarasca 'Forest Soil'       peso por vértice (aSplat.x)
 *   roca            'Coastal Rock'      triplanar, peso por vértice (aSplat.y, pendiente)
 * 12 samplers en total. La arena húmeda animada y las cáusticas del sistema de
 * agua se aplican encima (parches existentes).
 */
const LAYERS = [
  ['Sand', 'Tropical Sand'],
  ['Wet', 'Wet Sand'],
  ['Soil', 'Forest Soil'],
  ['Rock', 'Coastal Rock'],
];

export function createTerrainMaterial(materials, water) {
  const u = {
    uIslandTexScale: { value: 1 },
    uTerrainVariation: { value: 1 },
    uWetBand: { value: 0.32 },
    uGradeUnder: { value: new THREE.Vector4(0.35, 1.4, 1 / 2.5, 0) },
    uColUnder: { value: new THREE.Color() },
    uRockRough: { value: 1 },
  };
  for (const [k] of LAYERS) {
    u[`u${k}Diff`] = { value: null };
    u[`u${k}Nor`] = { value: null };
    u[`u${k}Arm`] = { value: null };
    u[`u${k}Grade`] = { value: new THREE.Vector4() }; // sat, bright, 1/tile, normalScale
    u[`u${k}Col`] = { value: new THREE.Color() };
  }
  const mat = new THREE.MeshStandardMaterial({ name: 'Island Terrain (PBR splat)', vertexColors: true, roughness: 1 });
  water?.applyShoreline(mat);
  const decl = LAYERS.map(([k]) => `uniform sampler2D u${k}Diff, u${k}Nor, u${k}Arm; uniform vec4 u${k}Grade; uniform vec3 u${k}Col;`).join('\n');
  addMaterialPatch(mat, water?.uniforms ?? {}, {
    name: 'terrainSplat',
    uniforms: u,
    vertexHeader: 'attribute vec3 aSplat; varying vec3 vSplat;',
    fragmentHeader: `varying vec3 vSplat;
      ${decl}
      uniform float uIslandTexScale, uTerrainVariation, uWetBand, uRockRough;
      uniform vec4 uGradeUnder; uniform vec3 uColUnder;
      vec4 tW; vec4 tArm; vec3 tNW;
      ${PBR_COMMON_GLSL}
      ${TRIPLANAR_GLSL}`,
    apply(shader) {
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSplat = aSplat;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `{
          vec3 wp = vTwWorldPos;
          vec3 nW = normalize((vec4(vNormal, 0.0) * viewMatrix).xyz);
          float above = wp.y - uWaterLevel;
          float n = pbrFbm(wp * 0.35) - 0.5;
          float n2 = pbrNoise(wp * 2.1) - 0.5;
          // pesos: roca y suelo por vértice; mojada/sumergida por altura
          float rock = smoothstep(0.35, 0.65, vSplat.y + n * 0.35 * uTerrainVariation);
          float soil = smoothstep(0.3, 0.7, vSplat.x + n * 0.5 * uTerrainVariation) * (1.0 - rock);
          float under = smoothstep(-0.25, -1.1, above + n * 0.4);
          float wet = (1.0 - smoothstep(0.0, uWetBand, above + n * 0.25 + n2 * 0.06)) * (1.0 - under) * (1.0 - rock) * (1.0 - soil);
          float sand = max(0.0, 1.0 - rock - soil - wet);
          tW = vec4(sand, wet, soil, rock);
          float s = uIslandTexScale;
          vec2 uvS = wp.xz * uSandGrade.z * s, uvW = wp.xz * uWetGrade.z * s, uvO = wp.xz * uSoilGrade.z * s;
          // variación macro para romper la repetición
          vec2 macro = vec2(pbrNoise(wp * 0.05), pbrNoise(wp * 0.05 + 7.0)) * 0.6;
          vec3 cS = pbrGradeColor(texture2D(uSandDiff, uvS + macro).rgb, uSandGrade.x, uSandGrade.y) * uSandCol;
          vec3 cU = pbrGradeColor(texture2D(uSandDiff, uvS * 0.8 + macro).rgb, uGradeUnder.x, uGradeUnder.y) * uColUnder;
          cS = mix(cS, cU, under);
          vec3 cW = pbrGradeColor(texture2D(uWetDiff, uvW).rgb, uWetGrade.x, uWetGrade.y) * uWetCol;
          vec3 cO = pbrGradeColor(texture2D(uSoilDiff, uvO).rgb, uSoilGrade.x, uSoilGrade.y) * uSoilCol;
          vec3 tw = tpWeights(nW);
          vec3 tp = wp * uRockGrade.z * s;
          vec3 cR = vec3(0.0); vec4 aR = vec4(1.0, 1.0, 0.5, 1.0);
          if (rock > 0.001) {
            cR = pbrGradeColor(tpSample(uRockDiff, tp, tw).rgb, uRockGrade.x, uRockGrade.y) * uRockCol;
            aR = tpSample(uRockArm, tp, tw);
          }
          vec4 aS = texture2D(uSandArm, uvS + macro), aW = texture2D(uWetArm, uvW), aO = texture2D(uSoilArm, uvO);
          // mezcla por altura (height blending) entre arena y suelo para bordes naturales
          diffuseColor.rgb *= cS * tW.x + cW * tW.y + cO * tW.z + cR * tW.w;
          tArm = aS * tW.x + aW * tW.y + aO * tW.z + aR * tW.w;
          tArm.g = mix(tArm.g, tArm.g * uRockRough, tW.w);
          // normales (mundo)
          vec3 nS = xzNormal(uSandNor, uvS + macro, nW, uSandGrade.w);
          vec3 nWt = xzNormal(uWetNor, uvW, nW, uWetGrade.w);
          vec3 nO = xzNormal(uSoilNor, uvO, nW, uSoilGrade.w);
          vec3 nR = rock > 0.001 ? tpNormal(uRockNor, tp, nW, tw, uRockGrade.w) : nW;
          tNW = normalize(nS * tW.x + nWt * tW.y + nO * tW.z + nR * tW.w);
        }`
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness * tArm.g, 0.04, 1.0);')
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(tNW, 0.0)).xyz);')
        .replace(
          '#include <aomap_fragment>',
          `{ float ambientOcclusion = tArm.r;
            reflectedLight.indirectDiffuse *= ambientOcclusion;
            reflectedLight.indirectSpecular *= mix(1.0, ambientOcclusion, 0.7); }`
        );
    },
  });

  const sync = () => {
    for (const [k, preset] of LAYERS) {
      const P = materials.presets[preset];
      const set = materials.textures.getSet(P.textureSet);
      u[`u${k}Diff`].value = set.map; u[`u${k}Nor`].value = set.normalMap; u[`u${k}Arm`].value = set.armMap;
      u[`u${k}Grade`].value.set(P.saturation, P.brightness, 1 / P.tileSize, P.normalScale);
      toColor(P.color, u[`u${k}Col`].value);
    }
    // la arena sumergida usa la textura de arena seca: se compensa su luminancia
    // para que coincida con la del preset 'Underwater Sand' (dense_sand)
    const U = materials.presets['Underwater Sand'];
    const k = TEXTURE_SETS[U.textureSet].meanLum / TEXTURE_SETS[materials.presets['Tropical Sand'].textureSet].meanLum;
    u.uGradeUnder.value.set(U.saturation, U.brightness * k, 1 / U.tileSize, U.normalScale);
    toColor(U.color, u.uColUnder.value);
  };
  sync();
  materials.onChange((name) => { if (LAYERS.some(([, p]) => p === name) || name === 'Underwater Sand') sync(); });
  mat.userData.terrainUniforms = u;
  return mat;
}
