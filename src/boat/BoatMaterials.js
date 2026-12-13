import * as THREE from 'three';
import { addMaterialPatch } from '../water/MaterialPatches.js';
import { PBR_COMMON_GLSL, toColor } from '../materials/MaterialUtils.js';

/**
 * BoatMaterials — materiales de la lancha sobre el sistema global de presets.
 *
 * Casco exterior: shader por capas con 3 sets PBR reales a la vez
 *   - pintura marfil envejecida   (preset 'Aged White Paint')
 *   - pintura turquesa inferior   (preset 'Turquoise Painted Wood')
 *   - madera expuesta             (preset 'Weathered Wood')
 * Máscaras procedurales (ruido 3D en espacio objeto + atributo aHull):
 *   desconchados concentrados en cantos, borda, proa, quilla y labios del
 *   tingladillo; arañazos longitudinales; manchas de humedad sobre la línea de
 *   pintura; algas sutiles bajo la flotación; chorreones desde la borda.
 * Albedo, normal, roughness y AO se mezclan con las mismas máscaras.
 *
 * Interior: 'Natural Wood' (instancia propia) + suciedad/humedad de sentina y
 * oclusión de cavidad hacia el fondo.
 *
 * Los cambios globales de esos presets se sincronizan con los uniforms del casco.
 */

const AO_BLOCK = (expr) => `{
  float ambientOcclusion = ((${expr}) - 1.0) * aoMapIntensity + 1.0;
  reflectedLight.indirectDiffuse *= ambientOcclusion;
  #if defined( USE_ENVMAP ) && defined( STANDARD )
    float dotNV = saturate(dot(geometryNormal, geometryViewDir));
    reflectedLight.indirectSpecular *= computeSpecularOcclusion(dotNV, ambientOcclusion, material.roughness);
  #endif
}`;

const HULL_VERT_HEADER = 'attribute vec3 aHull; varying vec3 vHull; varying vec3 vObjPos;';
const HULL_VERT = `#include <begin_vertex>
  vHull = aHull; vObjPos = position;`;

function hullOuterPatch(u) {
  return {
    name: 'boatHullOuter',
    uniforms: u,
    vertexHeader: HULL_VERT_HEADER,
    fragmentHeader: `varying vec3 vHull; varying vec3 vObjPos;
      uniform sampler2D uTurqDiff, uTurqNor, uTurqArm, uWoodDiff, uWoodNor, uWoodArm;
      uniform vec3 uColP, uColT, uColW;
      uniform vec3 uGradeP, uGradeT, uGradeW;   // (sat, bright, 1/tile)
      uniform float uPaintWear, uTurquoiseIntensity, uAlgae, uWoodRough, uHullNormal, uPaintLine, uWaterline, uDamp;
      float hTurq, hChip, hDamp, hAlg, hSide; vec2 hUvP, hUvT, hUvW;
      uniform float uStrakes;
      ${PBR_COMMON_GLSL}`,
    apply(shader) {
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', HULL_VERT);
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `{
          vec3 op = vObjPos;
          float edge = vHull.z;
          // Cada traca (tabla) del casco se mapea a UNA tabla de la textura:
          // las juntas de la textura coinciden con los labios del tingladillo.
          float gs = vHull.x * uStrakes + 1e-3;
          float si = floor(gs), sf = clamp(fract(gs), 0.03, 0.97);
          float along = vMapUv.x;
          // pintura marfil: 14 tablas verticales (periodo 0.0714, fase 0.002)
          hUvP = vec2(0.002 + (mod(si * 5.0, 14.0) + sf) * 0.0714, along * uGradeP.z + si * 0.37);
          // turquesa: 4 tablas horizontales de ancho irregular
          vec2 gp = si < 0.5 ? vec2(0.158, 0.175) : (mod(si, 4.0) < 1.0 ? vec2(0.333, 0.208) : (mod(si, 4.0) < 2.0 ? vec2(0.541, 0.205) : (mod(si, 4.0) < 3.0 ? vec2(0.746, 0.205) : vec2(0.158, 0.175))));
          hUvT = vec2(along * uGradeT.z + si * 0.29, gp.x + sf * gp.y);
          // madera expuesta: 13 tablas horizontales (periodo 0.0769, fase 0.04)
          hUvW = vec2(along * uGradeW.z + si * 0.41, 0.04 + (mod(si * 3.0, 13.0) + sf) * 0.0769);
          hSide = vObjPos.x >= 0.0 ? 1.0 : -1.0;
          float wob = (pbrNoise(op * vec3(5.0, 5.0, 1.3)) - 0.5) * 0.016 + (pbrNoise(op * 30.0) - 0.5) * 0.004;
          float yl = op.y + wob;
          hTurq = (1.0 - smoothstep(uPaintLine - 0.003, uPaintLine + 0.003, yl)) * step(0.001, uTurquoiseIntensity);
          // desconchados: ruido estirado a lo largo de la eslora + cantos
          float n1 = pbrFbm(op * vec3(9.0, 26.0, 3.2));
          float n2 = pbrNoise(op * vec3(55.0, 70.0, 16.0));
          float wearField = n1 * 0.72 + n2 * 0.28 + edge * 0.42 * (0.4 + uPaintWear);
          float thr = 0.98 - uPaintWear * 0.42;
          hChip = smoothstep(thr, thr + 0.035, wearField);
          float scratch = smoothstep(0.82, 0.9, pbrNoise(vec3(op.z * 1.7, (op.y + op.x * 0.4) * 110.0, op.x * 3.0)));
          hChip = max(hChip, scratch * smoothstep(0.1, 0.6, uPaintWear) * 0.85);
          hChip *= 1.0 - hTurq * 0.35; // la pintura inferior se conserva algo mejor
          vec3 cP = pbrGradeColor(texture2D(map, hUvP).rgb, uGradeP.x, uGradeP.y) * uColP;
          vec3 cT = pbrGradeColor(texture2D(uTurqDiff, hUvT).rgb, uGradeT.x, uGradeT.y) * uColT;
          cT = mix(vec3(pbrLuma(cT)), cT, uTurquoiseIntensity);
          vec3 cW = pbrGradeColor(texture2D(uWoodDiff, hUvW).rgb, uGradeW.x, uGradeW.y) * uColW;
          vec3 base = mix(mix(cP, cT, hTurq), cW, hChip);
          // banda de humedad: oscurece justo sobre la línea de pintura, con manchas
          float above = max(yl - uPaintLine, 0.0);
          hDamp = exp(-above / 0.045) * (1.0 - hTurq) * (0.55 + 0.45 * n1) * uDamp;
          hDamp += (1.0 - hTurq) * smoothstep(0.62, 0.8, pbrFbm(op * vec3(3.0, 6.0, 1.2))) * 0.35 * uDamp;
          base *= 1.0 - 0.42 * clamp(hDamp, 0.0, 1.0);
          base = mix(base, base * vec3(0.78, 0.86, 0.8), clamp(hDamp, 0.0, 1.0) * 0.5);
          // línea oscura de flotación (agua estancada)
          base *= 1.0 - 0.35 * exp(-abs(yl - uPaintLine) / 0.006);
          // algas bajo la flotación
          hAlg = smoothstep(uWaterline + 0.03, uWaterline - 0.1, op.y) * smoothstep(0.42, 0.7, pbrFbm(op * vec3(11.0, 18.0, 4.0))) * uAlgae;
          base = mix(base, base * vec3(0.5, 0.66, 0.42), hAlg);
          // chorreones verticales desde la borda
          float streak = smoothstep(0.62, 0.92, pbrNoise(vec3(op.z * 22.0, op.y * 1.6, op.x * 22.0))) * smoothstep(uPaintLine + 0.1, uPaintLine + 0.35, op.y) * (1.0 - hTurq);
          base *= 1.0 - 0.16 * streak * (1.0 - hChip);
          // sombra de cavidad bajo cada labio del tingladillo
          diffuseColor.rgb *= base;
        }`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `float roughnessFactor;
          {
            float rP = texture2D(roughnessMap, hUvP).g;
            float rT = texture2D(uTurqArm, hUvT).g;
            float rW = texture2D(uWoodArm, hUvW).g * uWoodRough;
            roughnessFactor = roughness * mix(mix(rP, rT, hTurq), rW, hChip);
            roughnessFactor = mix(roughnessFactor, 0.38, clamp(hDamp, 0.0, 1.0) * 0.55);
            roughnessFactor = mix(roughnessFactor, 0.5, hAlg * 0.5);
            roughnessFactor = clamp(roughnessFactor, 0.05, 1.0);
          }`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `{
            // base tangente (T = eslora, B = contorno * banda)
            vec3 nP = texture2D(normalMap, hUvP).xyz * 2.0 - 1.0; nP = vec3(nP.y, nP.x * hSide, nP.z);
            vec3 nT = texture2D(uTurqNor, hUvT).xyz * 2.0 - 1.0; nT.y *= hSide;
            vec3 nW = texture2D(uWoodNor, hUvW).xyz * 2.0 - 1.0; nW.y *= hSide;
            vec3 mapN = mix(mix(nP, nT, hTurq), nW * vec3(1.3, 1.3, 1.0), hChip);
            mapN.xy *= normalScale * uHullNormal;
            normal = normalize(tbn * mapN);
          }`
        )
        .replace(
          '#include <aomap_fragment>',
          AO_BLOCK('mix(mix(texture2D(aoMap, hUvP).r, texture2D(uTurqArm, hUvT).r, hTurq), texture2D(uWoodArm, hUvW).r, hChip)')
        );
    },
  };
}

function hullInnerPatch(u) {
  return {
    name: 'boatHullInner',
    uniforms: u,
    vertexHeader: HULL_VERT_HEADER,
    fragmentHeader: `varying vec3 vHull; varying vec3 vObjPos; uniform float uBilgeDirt;`,
    apply(shader) {
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', HULL_VERT);
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          {
            float g = vHull.x;
            float bilge = smoothstep(0.32, 0.02, g) * (0.6 + 0.4 * pbrFbm(vObjPos * vec3(6.0, 6.0, 2.0)));
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.6, 0.52), bilge * uBilgeDirt);
            float sunBleach = smoothstep(0.7, 1.0, g);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(pbrLuma(diffuseColor.rgb)) * 1.12, sunBleach * 0.25);
          }`
        )
        .replace(
          '#include <aomap_fragment>',
          AO_BLOCK('texture2D(aoMap, vAoMapUv).r * mix(0.5, 1.0, smoothstep(0.0, 0.55, vHull.x))')
        );
    },
  };
}

export class BoatMaterials {
  /**
   * @param {MaterialManager} materials
   * @param {object} shape HullShape (paintLine, waterline)
   * @param {object} sharedUniforms uniforms del agua (para cáusticas)
   */
  constructor(materials, shape, water = null) {
    this.materials = materials;
    this.water = water;
    const tex = materials.textures;
    this.params = {
      paintWear: 0.7,
      turquoiseIntensity: 1.0,
      algae: 0.6,
      damp: 1.0,
      woodRoughness: 1.0,
      normalStrength: 1.0,
      bilgeDirt: 0.8,
    };
    const u = (this.hullUniforms = {
      uTurqDiff: { value: null }, uTurqNor: { value: null }, uTurqArm: { value: null },
      uWoodDiff: { value: null }, uWoodNor: { value: null }, uWoodArm: { value: null },
      uColP: { value: new THREE.Color() }, uColT: { value: new THREE.Color() }, uColW: { value: new THREE.Color() },
      uGradeP: { value: new THREE.Vector3() }, uGradeT: { value: new THREE.Vector3() }, uGradeW: { value: new THREE.Vector3() },
      uPaintWear: { value: 0 }, uTurquoiseIntensity: { value: 1 }, uAlgae: { value: 0 }, uDamp: { value: 1 },
      uWoodRough: { value: 1 }, uHullNormal: { value: 1 },
      uPaintLine: { value: shape.paintLine }, uWaterline: { value: shape.waterline }, uStrakes: { value: shape.strakes },
    });

    // ---------------- casco exterior (material propio, mapas de 3 presets)
    this.hullOuter = new THREE.MeshStandardMaterial({ name: 'Boat Hull (layered)' });
    addMaterialPatch(this.hullOuter, water?.uniforms ?? {}, hullOuterPatch(u));
    if (water) water.applyUnderwater(this.hullOuter);

    // ---------------- interior y piezas de madera
    this.innerUniforms = { uBilgeDirt: { value: 0.8 } };
    this.hullInner = materials.get('Natural Wood', { tileSize: 1.1 });
    addMaterialPatch(this.hullInner, {}, hullInnerPatch(this.innerUniforms));
    this.hullInner.name = 'Boat Hull Interior';

    this.rails = materials.get('Weathered Wood', { tileSize: 1.2 });     // regalas, roda, quilla
    this.thwarts = materials.get('Natural Wood', { tileSize: 0.95 });    // bancos (override de escala)
    this.floor = materials.get('Natural Wood', { tileSize: 1.3, brightness: 0.82, saturation: 0.62 }); // tablas del piso
    this.ribs = materials.get('Natural Wood');                           // cuadernas
    this.transom = this.hullOuter;
    this.metal = materials.get('Aged Metal');
    this.rope = materials.get('Hemp Rope');
    this.cloth = materials.get('Natural Linen');
    this.glass = new THREE.MeshStandardMaterial({
      name: 'Lantern Glass', color: '#f2f6ee', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.3, envMapIntensity: 1.6, depthWrite: false, emissive: '#ffc27a', emissiveIntensity: 0.25,
    });
    this.flame = new THREE.MeshBasicMaterial({ name: 'Lantern Flame', color: new THREE.Color(1.0, 0.72, 0.36).multiplyScalar(2.2), toneMapped: true });
    if (water) [this.rails, this.metal].forEach((m) => water.applyUnderwater(m));

    this._syncFromPresets();
    this._unsub = materials.onChange((name) => {
      if (['Aged White Paint', 'Turquoise Painted Wood', 'Weathered Wood'].includes(name)) this._syncFromPresets();
    });
    this.apply();
  }

  /** Lee los presets globales y los vuelca a los uniforms del casco por capas. */
  _syncFromPresets() {
    const m = this.materials, u = this.hullUniforms;
    const P = m.presets['Aged White Paint'], T = m.presets['Turquoise Painted Wood'], W = m.presets['Weathered Wood'];
    const sP = m.textures.getSet(P.textureSet), sT = m.textures.getSet(T.textureSet), sW = m.textures.getSet(W.textureSet);
    const h = this.hullOuter;
    if (h.map !== sP.map) { h.map = sP.map; h.normalMap = sP.normalMap; h.roughnessMap = sP.armMap; h.aoMap = sP.armMap; h.needsUpdate = true; }
    u.uTurqDiff.value = sT.map; u.uTurqNor.value = sT.normalMap; u.uTurqArm.value = sT.armMap;
    u.uWoodDiff.value = sW.map; u.uWoodNor.value = sW.normalMap; u.uWoodArm.value = sW.armMap;
    toColor(P.color, u.uColP.value); toColor(T.color, u.uColT.value); toColor(W.color, u.uColW.value);
    // z = escala a lo largo de la eslora (tamaño real de la textura)
    u.uGradeP.value.set(P.saturation, P.brightness, 1 / P.tileSize);
    u.uGradeT.value.set(T.saturation, T.brightness, 1 / T.tileSize);
    u.uGradeW.value.set(W.saturation, W.brightness, 1 / W.tileSize);
    h.roughness = P.roughness;
    h.normalScale.setScalar(P.normalScale);
    h.aoMapIntensity = P.aoIntensity;
  }

  /** Aplica this.params (GUI) a uniforms y presets. */
  apply() {
    const p = this.params, u = this.hullUniforms;
    u.uPaintWear.value = p.paintWear;
    u.uTurquoiseIntensity.value = p.turquoiseIntensity;
    u.uAlgae.value = p.algae;
    u.uDamp.value = p.damp;
    u.uWoodRough.value = p.woodRoughness;
    u.uHullNormal.value = p.normalStrength;
    this.innerUniforms.uBilgeDirt.value = p.bilgeDirt;
  }

  dispose() { this._unsub?.(); this.hullOuter.dispose(); }
}
