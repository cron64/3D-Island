import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32, fbm } from '../utils/noise.js';
import { mtx, blobGeo, instanced } from '../utils/geometry.js';
import { addMaterialPatch, swayPatch } from '../water/MaterialPatches.js';

function seagrassGeo() {
  const blades = [];
  for (let i = 0; i < 7; i++) {
    const h = 0.5 + (i % 3) * 0.25;
    const g = new THREE.PlaneGeometry(0.07, h, 1, 4);
    g.deleteAttribute('uv');
    g.translate(0, h / 2, 0);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k); p.setX(k, p.getX(k) + y * y * 0.25); }
    g.rotateY((i / 7) * Math.PI * 2);
    g.translate(Math.cos(i * 2.1) * 0.15, 0, Math.sin(i * 2.1) * 0.15);
    blades.push(g.toNonIndexed());
  }
  const m = mergeGeometries(blades);
  m.computeVertexNormals();
  return m;
}

/**
 * Rocas sumergidas y pasto marino instanciados, con balanceo en shader.
 */
export class UnderwaterObjects extends THREE.Group {
  constructor(water, materials = null) {
    super();
    this.water = water;
    // rocas submarinas: preset 'Coastal Rock' (triplanar PBR) con algo más de verdín
    this.rockMaterial = materials
      ? materials.get('Coastal Rock', { color: '#dfe6d6', saturation: 0.45, brightness: 1.0 })
      : new THREE.MeshStandardMaterial({ roughness: 0.9 });
    this.grassMaterial = new THREE.MeshStandardMaterial({ color: '#6F8F55', roughness: 0.9, side: THREE.DoubleSide });
    if (water) {
      water.applyUnderwater(this.rockMaterial);
      water.applyUnderwater(this.grassMaterial);
      addMaterialPatch(this.grassMaterial, water.uniforms, swayPatch);
    }
    this.name = 'UnderwaterObjects';
  }

  scatter({ center = new THREE.Vector3(), radius = 140, rocks = 140, grass = 900, seed = 3 } = {}) {
    const rand = mulberry32(seed);
    const sample = (min, max) => {
      for (let t = 0; t < 40; t++) {
        const a = rand() * 6.28, d = Math.sqrt(rand()) * radius;
        const x = center.x + Math.cos(a) * d, z = center.z + Math.sin(a) * d;
        const depth = this.water.getDepthAt(x, z);
        if (depth >= min && depth <= max) return [x, z, this.water.depth.getTerrainHeight(x, z)];
      }
      return null;
    };
    const geos = [0, 1, 2].map((i) => blobGeo(3, 0.3, i * 4.1 + 2, 0.5));
    const rl = [[], [], []], rc = [[], [], []];
    for (let i = 0; i < rocks; i++) {
      const s = sample(0.6, 9); if (!s) continue;
      const k = i % 3, sc = 0.5 + rand() * rand() * 3.2;
      rl[k].push(mtx(s[0], s[2] - sc * 0.25, s[1], rand() * 6.28, sc, sc * (0.5 + rand() * 0.4), sc * (0.8 + rand() * 0.4)));
      const g = 0.8 + rand() * 0.2, moss = rand() * 0.12;
      rc[k].push(new THREE.Color().setRGB(g - moss, g + moss * 0.4, g - moss * 0.7));
    }
    geos.forEach((g, i) => { const m = instanced(g, this.rockMaterial, rl[i], rc[i]); if (m) { this.water.registerGround(m); this.add(m); } });

    const gm = [];
    for (let i = 0; i < grass * 4 && gm.length < grass; i++) {
      const s = sample(1.8, 10); if (!s) continue;
      if (fbm(s[0] * 0.06 - 4, s[1] * 0.06 + 8, 2) < 0.12) continue;
      const sc = Math.min(0.7 + rand() * 0.9, (this.water.getDepthAt(s[0], s[1]) - 0.3) * 0.7);
      gm.push(mtx(s[0], s[2] - 0.05, s[1], rand() * 6.28, sc));
    }
    const gmesh = instanced(seagrassGeo(), this.grassMaterial, gm, null, { castShadow: false });
    if (gmesh) this.add(gmesh);
  }
}
