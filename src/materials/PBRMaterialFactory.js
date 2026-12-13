import * as THREE from 'three';
import { addMaterialPatch } from '../water/MaterialPatches.js';
import { PBR_COMMON_GLSL, TRIPLANAR_GLSL, SIDE, toColor } from './MaterialUtils.js';

/**
 * PBRMaterialFactory — crea MeshStandardMaterial con mapas PBR reales.
 *
 *  projection 'uv':        map + normalMap + roughnessMap(ARM.g) + aoMap(ARM.r) [+ alphaMap]
 *                          con escala UV por material (uniform) y gradación de albedo.
 *  projection 'triplanar': mismos mapas muestreados en coordenadas de mundo
 *                          (rocas, piedras, objetos sin UVs útiles).
 *
 * Todos los valores se pueden cambiar en caliente con applyValues().
 */

const uvPatch = (u) => ({
  name: 'pbrUv',
  uniforms: u,
  vertexHeader: 'uniform vec2 uPbrUvScale;',
  fragmentHeader: 'uniform float uPbrSat; uniform float uPbrBright;\n' + PBR_COMMON_GLSL,
  apply(shader) {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
      #ifdef USE_MAP
        vMapUv *= uPbrUvScale;
      #endif
      #ifdef USE_NORMALMAP
        vNormalMapUv *= uPbrUvScale;
      #endif
      #ifdef USE_ROUGHNESSMAP
        vRoughnessMapUv *= uPbrUvScale;
      #endif
      #ifdef USE_AOMAP
        vAoMapUv *= uPbrUvScale;
      #endif
      #ifdef USE_ALPHAMAP
        vAlphaMapUv *= uPbrUvScale;
      #endif`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D(map, vMapUv);
        sampledDiffuseColor.rgb = pbrGradeColor(sampledDiffuseColor.rgb, uPbrSat, uPbrBright);
        diffuseColor *= sampledDiffuseColor;
      #endif`
    );
  },
});

const triplanarPatch = (u) => ({
  name: 'pbrTriplanar',
  uniforms: u,
  fragmentHeader: `uniform sampler2D uTpDiff, uTpNor, uTpArm;
    uniform float uTpScale, uPbrSat, uPbrBright, uTpNormalScale, uTpAo;
    vec4 tpArmS; vec3 tpNW, tpWt, tpP;
    ${PBR_COMMON_GLSL}
    ${TRIPLANAR_GLSL}`,
  apply(shader) {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `tpNW = normalize((vec4(vNormal, 0.0) * viewMatrix).xyz);
        tpWt = tpWeights(tpNW);
        tpP = vTwWorldPos * uTpScale;
        diffuseColor.rgb *= pbrGradeColor(tpSample(uTpDiff, tpP, tpWt).rgb, uPbrSat, uPbrBright);
        tpArmS = tpSample(uTpArm, tpP, tpWt);`
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness * tpArmS.g, 0.02, 1.0);')
      .replace(
        '#include <normal_fragment_maps>',
        'normal = normalize((viewMatrix * vec4(tpNormal(uTpNor, tpP, tpNW, tpWt, uTpNormalScale), 0.0)).xyz);'
      )
      .replace(
        '#include <aomap_fragment>',
        `{ float ambientOcclusion = mix(1.0, tpArmS.r, uTpAo);
          reflectedLight.indirectDiffuse *= ambientOcclusion;
          reflectedLight.indirectSpecular *= mix(1.0, ambientOcclusion, 0.6); }`
      );
  },
});

export class PBRMaterialFactory {
  constructor(textureManager, sharedUniforms = {}) {
    this.textures = textureManager;
    this.sharedUniforms = sharedUniforms;
  }

  create(values, name = 'PBR') {
    const mat = new THREE.MeshStandardMaterial({ name });
    const u = {
      uPbrSat: { value: 1 }, uPbrBright: { value: 1 }, uPbrUvScale: { value: new THREE.Vector2(1, 1) },
      uTpDiff: { value: null }, uTpNor: { value: null }, uTpArm: { value: null },
      uTpScale: { value: 1 }, uTpNormalScale: { value: 1 }, uTpAo: { value: 1 },
    };
    mat.userData.pbr = { uniforms: u, projection: values.projection || 'uv', textureSet: null };
    addMaterialPatch(mat, this.sharedUniforms, mat.userData.pbr.projection === 'triplanar' ? triplanarPatch(u) : uvPatch(u));
    this.applyValues(mat, values);
    return mat;
  }

  /** Aplica (o re-aplica) valores de preset a un material existente. */
  applyValues(mat, v) {
    const pbr = mat.userData.pbr, u = pbr.uniforms;
    if (v.textureSet && v.textureSet !== pbr.textureSet) {
      const set = this.textures.getSet(v.textureSet);
      pbr.textureSet = v.textureSet;
      if (pbr.projection === 'triplanar') {
        u.uTpDiff.value = set.map; u.uTpNor.value = set.normalMap; u.uTpArm.value = set.armMap;
      } else {
        mat.map = set.map;
        mat.normalMap = set.normalMap;
        mat.roughnessMap = set.armMap; // canal G
        mat.aoMap = set.armMap;        // canal R
        mat.alphaMap = set.opacityMap; // canal G (gris)
      }
      mat.needsUpdate = true;
    }
    if (v.color !== undefined) toColor(v.color, mat.color);
    if (v.roughness !== undefined) mat.roughness = v.roughness;
    if (v.metalness !== undefined) mat.metalness = v.metalness;
    if (v.normalScale !== undefined) { mat.normalScale.set(v.normalScale, v.normalScale); u.uTpNormalScale.value = v.normalScale; }
    if (v.aoIntensity !== undefined) { mat.aoMapIntensity = v.aoIntensity; u.uTpAo.value = v.aoIntensity; }
    if (v.envIntensity !== undefined) mat.envMapIntensity = v.envIntensity;
    if (v.saturation !== undefined) u.uPbrSat.value = v.saturation;
    if (v.brightness !== undefined) u.uPbrBright.value = v.brightness;
    if (v.tileSize !== undefined) { u.uPbrUvScale.value.setScalar(1 / v.tileSize); u.uTpScale.value = 1 / v.tileSize; }
    if (v.alphaTest !== undefined && mat.alphaTest !== v.alphaTest) { mat.alphaTest = v.alphaTest; mat.needsUpdate = true; }
    if (v.side !== undefined) mat.side = SIDE[v.side] ?? THREE.FrontSide;
    if (v.transparent !== undefined) mat.transparent = v.transparent;
    if (v.flatShading !== undefined) { mat.flatShading = v.flatShading; mat.needsUpdate = true; }
    return mat;
  }
}
