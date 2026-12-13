import * as THREE from 'three';
import { fbm } from '../utils/noise.js';
import { addMaterialPatch, sandDetailPatch } from '../water/MaterialPatches.js';

/**
 * Fondo marino general (independiente de las islas): arena clara con relieve
 * orgánico, ondulaciones, parches de pasto marino y algunos bajos (montículos).
 * Para un mundo grande se puede instanciar en "chunks" con distinto `center`.
 */
export class Seabed extends THREE.Mesh {
  constructor(water, { size = 1600, segments = 256, baseDepth = -14, center = new THREE.Vector2(), materials = null } = {}) {
    const g = new THREE.PlaneGeometry(size, size, segments, segments);
    g.rotateX(-Math.PI / 2);
    g.translate(center.x, 0, center.y);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, Seabed.heightFn(x, z, baseDepth));
    }
    g.computeVertexNormals();
    const col = new Float32Array(p.count * 3);
    const sand = new THREE.Color(materials ? '#ffffff' : '#E2D8BD'), grass = new THREE.Color(materials ? '#a9b79a' : '#8E9F7E'), dark = new THREE.Color(materials ? '#d8d2bf' : '#B9B092'), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const n = fbm(x * 0.02 + 11, z * 0.02 - 4, 3);
      c.copy(sand).lerp(dark, Math.max(0, fbm(x * 0.006, z * 0.006, 2)) * 0.8);
      if (n > 0.22) c.lerp(grass, Math.min(1, (n - 0.22) * 4) * 0.75);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // UV en metros para la arena PBR
    const uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), -p.getZ(i));
    let mat;
    if (materials) {
      // preset 'Underwater Sand' (albedo/normal/roughness/AO reales) + tinte por vértice
      mat = materials.get('Underwater Sand', { tileSize: 2.5 });
      mat.vertexColors = true;
    } else {
      mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    }
    super(g, mat);
    this.name = 'Seabed';
    this.receiveShadow = true;
    if (water) {
      if (!materials) addMaterialPatch(mat, water.uniforms, sandDetailPatch);
      water.applyUnderwater(mat);
      water.registerGround(this);
    }
  }

  static heightFn(x, z, base = -14) {
    let h = base + 2.2 * fbm(x * 0.007, z * 0.007, 3) + 0.7 * fbm(x * 0.04, z * 0.04, 2);
    const mound = fbm(x * 0.011 + 5.3, z * 0.011 - 2.1, 3);
    h += 9 * Math.max(0, mound - 0.18); // bajos arenosos
    return h;
  }
}
