import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32, fbm } from '../utils/noise.js';
import { mtx, blobGeo, instanced } from '../utils/geometry.js';

const CORAL_COLORS = ['#8FA08A', '#7E9A86', '#A3A88C', '#9AAE98', '#B89C93', '#A99BB0', '#C2B08F', '#7F9C95', '#94A47E', '#B7A6A0'];

function branchGeo(rand) {
  return mergeGeometries([0, 1, 2, 3, 4, 5, 6].map((i) => {
    const c = new THREE.CylinderGeometry(0.05, 0.11, 0.6 + rand() * 0.6, 5);
    c.deleteAttribute('uv');
    const a = (i / 7) * 6.28;
    c.translate(0, 0.4, 0);
    c.rotateZ(Math.sin(a) * 0.55);
    c.rotateX(Math.cos(a) * 0.55);
    return c.toNonIndexed();
  }));
}
function tubeGeo(rand) {
  return mergeGeometries([0, 1, 2, 3, 4].map((i) => {
    const c = new THREE.CylinderGeometry(0.12, 0.1, 0.3 + rand() * 0.5, 7, 1, true);
    c.deleteAttribute('uv');
    c.translate(Math.cos(i * 1.3) * 0.25, 0.25, Math.sin(i * 1.3) * 0.25);
    return c.toNonIndexed();
  }));
}
function plateGeo() {
  const g = new THREE.CylinderGeometry(0.8, 0.25, 0.15, 12, 1);
  g.deleteAttribute('uv');
  g.translate(0, 0.35, 0);
  return g.toNonIndexed();
}

/**
 * Corales instanciados (4 tipos) distribuidos proceduralmente en un rango
 * de profundidad, agrupados por ruido para formar arrecifes naturales.
 */
export class CoralSystem extends THREE.Group {
  constructor(water) {
    super();
    this.water = water;
    this.material = new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true, side: THREE.DoubleSide });
    water?.applyUnderwater(this.material);
    this.name = 'CoralSystem';
  }

  /** Requiere el mapa de profundidad ya horneado (water.bake). */
  scatter({ center = new THREE.Vector3(), radius = 120, count = 1600, minDepth = 1.1, maxDepth = 7, seed = 7 } = {}) {
    const rand = mulberry32(seed);
    const geos = [branchGeo(rand), blobGeo(1, 0.25, 2.2, 0.2).scale(0.7, 0.45, 0.7).toNonIndexed(), tubeGeo(rand), plateGeo()];
    const lists = geos.map(() => []), cols = geos.map(() => []);
    const palette = CORAL_COLORS.map((h) => new THREE.Color(h));
    let placed = 0;
    for (let i = 0; i < count * 25 && placed < count; i++) {
      const a = rand() * 6.28, d = Math.sqrt(rand()) * radius;
      const x = center.x + Math.cos(a) * d, z = center.z + Math.sin(a) * d;
      const depth = this.water.getDepthAt(x, z);
      if (depth < minDepth || depth > maxDepth) continue;
      if (fbm(x * 0.05 + 9, z * 0.05 - 3, 3) < 0.08) continue; // agrupar en parches
      const r4 = rand(), k = r4 < 0.4 ? 0 : r4 < 0.55 ? 1 : r4 < 0.85 ? 2 : 3, s = Math.min(0.5 + rand() * 1.0, depth * 0.5); // nunca asoma sobre el agua
      const y = this.water.depth.getTerrainHeight(x, z);
      lists[k].push(mtx(x, y - 0.05, z, rand() * 6.28, s, s * (0.8 + rand() * 0.5), s));
      cols[k].push(palette[Math.floor(rand() * palette.length)]);
      placed++;
    }
    geos.forEach((g, i) => {
      const m = instanced(g, this.material, lists[i], cols[i], { castShadow: false });
      if (m) this.add(m);
    });
    return placed;
  }
}
