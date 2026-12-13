import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addMaterialPatch } from '../water/MaterialPatches.js';

/**
 * Vegetation — palmeras, arbustos y plantas pequeñas con texturas reales.
 *  - Tronco y raquis: preset 'Palm Bark' (UV en metros).
 *  - Foliolos de palmera / hojas de arbusto: tarjetas con la hoja Leaf001
 *    (albedo + normal + roughness + AO + opacidad) recortada por alphaTest.
 *  - Plantas pequeñas: matas de Leaf002.
 * Las normales de las tarjetas de arbusto apuntan hacia fuera del volumen
 * (sombreado suave de copa en lugar de tarjetas planas).
 */

// regiones de las hojas dentro de las texturas (medidas sobre opacity.jpg; v con flipY)
export const LEAF_UV = {
  broadL: { u0: 0.048, u1: 0.46, v0: 0.138, v1: 0.896 },
  broadR: { u0: 0.544, u1: 0.956, v0: 0.136, v1: 0.893 },
  lanceL: { u0: 0.177, u1: 0.428, v0: 0.014, v1: 0.987 },
  lanceR: { u0: 0.603, u1: 0.848, v0: 0.026, v1: 0.985 },
};

const R = (rand, a, b) => a + (b - a) * rand();

/** Tira de hoja: segmentos a lo largo de `dir`, con caída por gravedad. */
function leafStrip(out, base, dir, side, len, width, droop, region, normalFn, segs = 3) {
  const { pos, nor, uv, idx } = out;
  const start = pos.length / 3;
  const p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let s = 0; s <= segs; s++) {
    const t = s / segs;
    p.copy(base).addScaledVector(dir, t * len);
    p.y -= droop * len * t * t;
    for (const k of [-1, 1]) {
      const q = p.clone().addScaledVector(side, k * width * 0.5);
      pos.push(q.x, q.y, q.z);
      normalFn(q, n);
      nor.push(n.x, n.y, n.z);
      uv.push(k < 0 ? region.u0 : region.u1, region.v0 + (region.v1 - region.v0) * t);
    }
  }
  for (let s = 0; s < segs; s++) {
    const a = start + s * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
}

function toGeometry({ pos, nor, uv, idx }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// ------------------------------------------------------------------ palmera
/** Devuelve { bark, leaves } (geometrías locales; base del tronco en el origen). */
export function palmGeometry(rand) {
  const hgt = R(rand, 7.5, 10.5), lean = R(rand, 0.8, 2.6);
  const pts = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector3(lean * t * t, hgt * t, 0)); }
  const trunkCurve = new THREE.CatmullRomCurve3(pts);
  const tube = new THREE.TubeGeometry(trunkCurve, 40, 0.22, 10, false);
  const p = tube.attributes.position, uv = tube.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), t = y / hgt, cx = lean * t * t;
    // engrosamiento en la base + anillos de crecimiento (geometría real)
    const ring = 1 + 0.045 * Math.max(0, Math.sin(y * 9.0)) ** 6;
    const k = (1.28 - 0.48 * t + 0.35 * Math.max(0, 0.12 - t) * 5) * ring;
    p.setX(i, cx + (p.getX(i) - cx) * k);
    p.setZ(i, p.getZ(i) * k);
    uv.setXY(i, uv.getX(i) * hgt, uv.getY(i) * 1.4); // metros: largo × perímetro
  }
  tube.computeVertexNormals();
  const barkParts = [tube];
  const leaves = { pos: [], nor: [], uv: [], idx: [] };
  const top = new THREE.Vector3(lean, hgt, 0);
  const nf = 11;
  for (let f = 0; f < nf; f++) {
    const len = R(rand, 3.4, 4.6), droop = R(rand, 0.45, 1.0);
    const yaw = (f / nf) * Math.PI * 2 + R(rand, -0.2, 0.2);
    const pitch = R(rand, -0.1, 0.35);
    const rot = new THREE.Matrix4().makeRotationY(yaw).multiply(new THREE.Matrix4().makeRotationZ(pitch));
    const rp = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      rp.push(new THREE.Vector3(t * len, len * (0.26 * t - droop * 0.55 * t * t), 0).applyMatrix4(rot).add(top));
    }
    const rachis = new THREE.CatmullRomCurve3(rp);
    const rt = new THREE.TubeGeometry(rachis, 14, 0.028, 5, false);
    const ruv = rt.attributes.uv;
    for (let i = 0; i < ruv.count; i++) ruv.setXY(i, ruv.getX(i) * len, ruv.getY(i) * 0.18);
    barkParts.push(rt);
    const K = 30, T = new THREE.Vector3(), P = new THREE.Vector3();
    const lateral = new THREE.Vector3(0, 0, 1).applyMatrix4(new THREE.Matrix4().makeRotationY(yaw));
    for (let k = 0; k < K; k++) {
      const t = 0.07 + 0.9 * (k / (K - 1));
      rachis.getPointAt(t, P);
      rachis.getTangentAt(t, T);
      const L = 0.22 + len * 0.27 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.08)), 0.65);
      const W = 0.085 + 0.03 * (1 - t);
      for (const side of [-1, 1]) {
        const dir = T.clone().multiplyScalar(0.62).addScaledVector(lateral, side * 0.78);
        dir.y -= 0.1 + 0.25 * t;
        dir.normalize();
        const sideV = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
        const tilt = new THREE.Vector3().crossVectors(sideV, dir).normalize(); // "arriba" de la hoja
        sideV.addScaledVector(tilt, 0.35 * side).normalize(); // forma de V a lo largo del raquis
        const region = rand() < 0.5 ? LEAF_UV.broadL : LEAF_UV.broadR;
        leafStrip(leaves, P, dir, sideV, L, W, 0.22, region, (q, n) => n.copy(tilt).multiplyScalar(0.7).add(new THREE.Vector3(0, 0.6, 0)).normalize());
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7, s = new THREE.SphereGeometry(0.17, 10, 8);
    const suv = s.attributes.uv;
    for (let j = 0; j < suv.count; j++) suv.setXY(j, suv.getX(j) * 1.1, suv.getY(j) * 0.55);
    s.translate(lean + Math.cos(a) * 0.25, hgt - 0.28, Math.sin(a) * 0.25);
    barkParts.push(s);
  }
  return { bark: mergeGeometries(barkParts.map((g) => g.toNonIndexed())), leaves: toGeometry(leaves), height: hgt };
}

// ------------------------------------------------------------------ arbusto
export function bushGeometry(rand, cards = 70) {
  const out = { pos: [], nor: [], uv: [], idx: [] };
  const c = new THREE.Vector3(0, 0.15, 0);
  for (let i = 0; i < cards; i++) {
    const u = rand(), v = rand();
    const th = u * Math.PI * 2, ph = Math.acos(1 - v * 1.15);
    const n = new THREE.Vector3(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th));
    const base = n.clone().multiply(new THREE.Vector3(0.75, 0.55, 0.75)).multiplyScalar(R(rand, 0.35, 0.9)).add(c);
    const dir = n.clone().add(new THREE.Vector3(R(rand, -0.5, 0.5), 0.35, R(rand, -0.5, 0.5))).normalize();
    const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(R(rand, -1, 1), 1, R(rand, -1, 1)).normalize()).normalize();
    const region = rand() < 0.5 ? LEAF_UV.broadL : LEAF_UV.broadR;
    const L = R(rand, 0.36, 0.55);
    leafStrip(out, base, dir, side, L, L * 0.6, 0.15, region, (q, nn) => nn.copy(q).sub(c).multiply(new THREE.Vector3(1, 1.4, 1)).normalize(), 2);
  }
  return toGeometry(out);
}

// ------------------------------------------------------------------ planta pequeña
export function tuftGeometry(rand, blades = 8) {
  const out = { pos: [], nor: [], uv: [], idx: [] };
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2 + R(rand, -0.3, 0.3);
    const lean = R(rand, 0.25, 0.7);
    const dir = new THREE.Vector3(Math.cos(a) * lean, 1, Math.sin(a) * lean).normalize();
    const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
    const region = rand() < 0.5 ? LEAF_UV.lanceL : LEAF_UV.lanceR;
    const L = R(rand, 0.35, 0.6);
    leafStrip(out, new THREE.Vector3(0, 0, 0), dir, side, L, L * 0.28, 0.25, region, (q, n) => n.set(q.x * 2, 1, q.z * 2).normalize(), 3);
  }
  return toGeometry(out);
}

/** Balanceo por viento para palmeras / arbustos (instanciados). */
export function windPatch(uniforms) {
  return {
    name: 'wind',
    uniforms,
    vertexHeader: 'uniform float uWind;',
    apply(shader) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        {
          #ifdef USE_INSTANCING
            float ph = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.07;
          #else
            float ph = 0.0;
          #endif
          float hh = max(0.0, position.y - 1.0);
          transformed.x += sin(uTime * 1.1 + ph) * 0.0022 * hh * hh * uWind;
          transformed.z += cos(uTime * 0.8 + ph) * 0.0016 * hh * hh * uWind;
          // aleteo de hojas
          transformed.y += sin(uTime * 3.1 + position.x * 2.0 + position.z * 1.7 + ph) * 0.012 * uWind * step(1.0, position.y);
        }`
      );
    },
  };
}

export function applyWind(material, sharedUniforms, windUniforms) {
  return addMaterialPatch(material, sharedUniforms, windPatch(windUniforms));
}
