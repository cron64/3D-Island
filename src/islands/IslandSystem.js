import * as THREE from 'three';
import { mulberry32, fbm, sstep } from '../utils/noise.js';
import { mtx, blobGeo, instanced } from '../utils/geometry.js';
import { createTerrainMaterial } from './TerrainMaterial.js';
import { palmGeometry, bushGeometry, tuftGeometry, applyWind } from './Vegetation.js';
import { buildHut, buildDock, buildStonePath } from './Buildings.js';

/**
 * Island System
 * Cada isla es un THREE.Group independiente (posición/rotación libres) con:
 *  terreno PBR (arena seca / mojada / sumergida, suelo, roca), rocas orgánicas
 *  con textura triplanar, palmeras y arbustos con hojas reales, plantas
 *  pequeñas, cabaña de madera y paja, muelle y sendero de piedra.
 *  Todo usa los presets globales de MaterialManager. El terreno recibe arena
 *  húmeda animada y cáusticas del sistema de agua y se registra para el mapa
 *  de profundidad.
 */

const R = (rand, a, b) => a + (b - a) * rand();

// ---------------------------------------------------------------- isla
export class Island extends THREE.Group {
  constructor(water, materials, shared, opts = {}) {
    super();
    this.water = water;
    this.materials = materials;
    this.shared = shared;
    this.opts = {
      radius: 22, height: 6, seed: 1, palms: 8, bushes: 40, plants: 160, rocks: 1, hut: true, hutAngle: 0.6, dock: false, shelf: 3.4,
      ...opts,
    };
    this.rand = mulberry32(this.opts.seed * 9973 + 17);
    this.name = opts.name || 'Island';
    this._buildTerrain();
    this._buildProps();
  }

  /** Altura local analítica (coordenadas del grupo). 0 = línea de costa. */
  heightAt(x, z) {
    const { radius: Rr, height, seed, rocky } = this.opts;
    const dist = Math.hypot(x, z);
    const warp = 1 + 0.28 * fbm(x / (Rr * 1.1) + seed, z / (Rr * 1.1) - seed, 3);
    const d = dist / (Rr * warp);
    let h = 1.0 * Math.pow(Math.min(1, Math.max(0, (1 - d) / 0.32)), 0.65) - 2.3 * sstep(1.0, 1.8, d) - 13.5 * sstep(1.65, 2.95, d);
    const n = fbm(x * 0.06 + seed, z * 0.06, 4);
    h += height * Math.pow(sstep(rocky ? 0.95 : 0.8, 0.08, d), 1.25) * (0.75 + 0.5 * n);
    if (d > 1) h += 0.25 * fbm(x * 0.12, z * 0.12, 2) * sstep(1.0, 1.3, d);
    return h;
  }

  _buildTerrain() {
    const { radius: Rr, shelf } = this.opts;
    const NR = 120, NA = 200, rOut = Rr * shelf;
    const pos = [], idx = [];
    for (let i = 0; i <= NR; i++) {
      const r = rOut * Math.pow(i / NR, 1.3);
      for (let j = 0; j < NA; j++) {
        const a = (j / NA) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
        pos.push(x, this.heightAt(x, z), z);
      }
    }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) {
      const a = i * NA + j, b = i * NA + ((j + 1) % NA), c = a + NA, d = b + NA;
      idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();

    // tinte por vértice (variación) + pesos de capa: aSplat = (suelo, roca, -)
    const P = g.attributes.position, Nn = g.attributes.normal;
    const col = new Float32Array(P.count * 3), splat = new Float32Array(P.count * 3);
    const { rocky } = this.opts;
    for (let k = 0; k < P.count; k++) {
      const x = P.getX(k), z = P.getZ(k), h = P.getY(k), ny = Nn.getY(k), n = fbm(x * 0.07 + 3, z * 0.07, 3);
      const soil = sstep(0.85, 1.4, h + n * 0.8);
      const rock = Math.max(sstep(0.8, 0.6, ny) * sstep(0.4, 1.0, h), rocky ? sstep(0.6, 1.4, h) * 0.85 : 0);
      splat.set([soil, rock, 0], k * 3);
      const g2 = fbm(x * 0.2, z * 0.2, 2);
      // la hierba más verde en zonas altas y húmedas
      const tint = soil > 0.4 ? [0.92 + 0.08 * g2, 1.0, 0.82 + 0.1 * g2] : [1, 1, 1];
      const v = 0.94 + 0.06 * n;
      col.set([tint[0] * v, tint[1] * v, tint[2] * v], k * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSplat', new THREE.BufferAttribute(splat, 3));

    const mat = this.shared.terrainMaterial;
    this.terrain = new THREE.Mesh(g, mat);
    this.terrain.castShadow = this.terrain.receiveShadow = true;
    this.terrain.name = 'IslandTerrain';
    this.water?.registerGround(this.terrain);
    this.add(this.terrain);
  }

  _buildProps() {
    const { radius: Rr, palms, bushes, plants, rocks, hut, hutAngle, rocky, dock } = this.opts;
    const rand = this.rand, M = this.materials, S = this.shared;
    const polar = (dMin, dMax) => { const a = rand() * Math.PI * 2, d = Rr * R(rand, dMin, dMax); return [Math.cos(a) * d, Math.sin(a) * d]; };
    const avoid = [];
    const free = (x, z, m) => avoid.every(([ax, az, ar]) => Math.hypot(x - ax, z - az) > ar + m);
    this.instancedVegetation = [];
    // colisionadores (círculos en coordenadas locales) para el personaje a pie
    this.colliders = [];
    this.landmarks = {};

    // ---------------------------------------------------------- cabaña + escalones + muelle
    if (hut) {
      for (let tries = 0; tries < 24; tries++) {
        const a = hutAngle + R(rand, -0.25, 0.25) * tries * 0.2, d = Rr * 0.5;
        const x = Math.sin(a) * d, z = Math.cos(a) * d;
        let lo = 1e9, hi = -1e9;
        for (const [ox, oz] of [[-3, -3], [3, -3], [-3, 3], [3, 3], [0, 0]]) { const h = this.heightAt(x + ox, z + oz); lo = Math.min(lo, h); hi = Math.max(hi, h); }
        if (lo > 0.5 && hi - lo < 3.5) {
          const m = buildHut(M, rand);
          m.position.set(x, lo + 0.05, z);
          m.rotation.y = Math.atan2(x, z);
          m.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
          this.add(m);
          this.hut = m;
          avoid.push([x, z, 6]);
          this.colliders.push({ x, z, r: 2.9, kind: 'hut', y: lo + 2.2, sr: 3.4 });
          this.landmarks.hut = new THREE.Vector3(x, lo, z);
          // sendero de losas desde la escalera hasta la playa
          const dir = new THREE.Vector2(x, z).normalize();
          const from = new THREE.Vector3(x + dir.x * 4.6, 0, z + dir.y * 4.6);
          let dEnd = Math.hypot(x, z) + 4.6;
          while (this.heightAt(dir.x * dEnd, dir.y * dEnd) > 0.35 && dEnd < Rr * 2) dEnd += 0.5;
          const to = new THREE.Vector3(dir.x * (dEnd - 1.2), 0, dir.y * (dEnd - 1.2));
          const steps = Math.max(4, Math.round(from.distanceTo(to) / 0.75));
          this.add(buildStonePath(M, rand, from, to, (px, pz) => this.heightAt(px, pz), { count: steps }));
          this.landmarks.pathEnd = to.clone();
          avoid.push([(from.x + to.x) / 2, (from.z + to.z) / 2, from.distanceTo(to) / 2 + 0.5]);
          if (dock) {
            // muelle desde la playa hacia fuera, en la dirección del sendero
            const start = new THREE.Vector3(dir.x * (dEnd - 0.5), 0, dir.y * (dEnd - 0.5));
            const dk = buildDock(M, rand, {
              length: dock.length ?? 11,
              groundAt: (lz) => this.heightAt(start.x + dir.x * lz, start.z + dir.y * lz),
            });
            dk.position.copy(start);
            dk.rotation.y = Math.atan2(dir.x, dir.y);
            this.add(dk);
            this.dock = dk;
            this.water?.registerGround(dk);
            this.dockInfo = { start, dir: new THREE.Vector3(dir.x, 0, dir.y), length: dock.length ?? 11, deckY: dk.userData.deckY };
          }
          break;
        }
      }
    }

    // ---------------------------------------------------------- palmeras (4 variantes instanciadas)
    const variants = [0, 1, 2, 3].map(() => palmGeometry(rand));
    const lists = variants.map(() => []);
    for (let i = 0, placed = 0; i < palms * 10 && placed < palms; i++) {
      const [x, z] = polar(0.25, 0.92), h = this.heightAt(x, z);
      if (h < 0.45 || !free(x, z, 1.5)) continue;
      const away = Math.atan2(x, z);
      lists[placed % 4].push(mtx(x, h - 0.25, z, away - Math.PI / 2 + R(rand, -0.7, 0.7), R(rand, 0.8, 1.1)));
      avoid.push([x, z, 1.2]);
      this.colliders.push({ x, z, r: 0.32, kind: 'palm' });
      placed++;
    }
    variants.forEach((v, i) => {
      const bark = instanced(v.bark, S.palmBark, lists[i]);
      const leaves = instanced(v.leaves, S.palmLeaves, lists[i]);
      if (bark) this.add(bark);
      if (leaves) { leaves.castShadow = true; this.add(leaves); }
    });

    // ---------------------------------------------------------- arbustos + flores
    const bushM = [], bushC = [], flM = [], flC = [];
    const FL = ['#F3A6BF', '#FFFFFF', '#F6D58A', '#E88F8F'].map((h) => new THREE.Color(h));
    for (let i = 0, placed = 0; i < bushes * 6 && placed < bushes; i++) {
      const [x, z] = polar(0.05, 0.9), h = this.heightAt(x, z);
      if (h < 0.7 || !free(x, z, 0.3)) continue;
      const s = R(rand, 1.1, 2.6);
      const sy = s * R(rand, 0.7, 1.0);
      bushM.push(mtx(x, h - 0.1, z, rand() * 6.28, s, sy, s));
      this.colliders.push({ x, z, r: s * 0.38, kind: 'bush', y: h - 0.1 + sy * 0.45, sr: s * 0.95 });
      const g = R(rand, 0.85, 1.1);
      bushC.push(new THREE.Color().setRGB(g * R(rand, 0.9, 1.05), g, g * R(rand, 0.85, 1.0)));
      if (rand() < 0.3) { const fc = FL[Math.floor(rand() * FL.length)]; for (let f = 0; f < 5; f++) { const a = rand() * 6.28; flM.push(mtx(x + Math.cos(a) * s * 0.55, h + s * 0.45 + rand() * s * 0.3, z + Math.sin(a) * s * 0.55, rand() * 6, R(rand, 0.5, 0.9))); flC.push(fc); } }
      placed++;
    }
    const bushVariants = [0, 1, 2].map(() => bushGeometry(rand));
    bushVariants.forEach((geo, k) => {
      const ms = bushM.filter((_, i) => i % 3 === k), cs = bushC.filter((_, i) => i % 3 === k);
      const b = instanced(geo, S.bushLeaves, ms, cs);
      if (b) { this.add(b); this.instancedVegetation.push(b); }
    });
    const fl = instanced(S.flowerGeo, S.flowerMat, flM, flC, { castShadow: false });
    if (fl) { fl.userData.lodDistance = 90; this.add(fl); this.instancedVegetation.push(fl); }

    // ---------------------------------------------------------- plantas pequeñas (matas)
    const tufts = [], tuftC = [];
    for (let i = 0, placed = 0; i < plants * 6 && placed < plants; i++) {
      const [x, z] = polar(0.1, 1.0), h = this.heightAt(x, z);
      if (h < 0.55 || !free(x, z, 0.2)) continue;
      const s = R(rand, 0.7, 1.5);
      tufts.push(mtx(x, h - 0.03, z, rand() * 6.28, s));
      tuftC.push(new THREE.Color().setRGB(R(rand, 0.85, 1.05), 1, R(rand, 0.75, 0.95)));
      placed++;
    }
    const tuftGeos = [0, 1].map(() => tuftGeometry(rand));
    tuftGeos.forEach((geo, k) => {
      const t = instanced(geo, S.plantLeaves, tufts.filter((_, i) => i % 2 === k), tuftC.filter((_, i) => i % 2 === k), { castShadow: false });
      if (t) { t.userData.lodDistance = 70; this.add(t); this.instancedVegetation.push(t); }
    });
    this.instancedVegetation.forEach((m) => (m.userData.maxCount = m.count));

    // ---------------------------------------------------------- rocas orgánicas (triplanar PBR)
    const rockGeos = S.rockGeos;
    const rL = rockGeos.map(() => []), rC = rockGeos.map(() => []);
    const addRock = (x, z, s) => {
      const k = Math.floor(rand() * rockGeos.length), h = this.heightAt(x, z);
      if (s > 0.75 && h > -0.6) this.colliders.push({ x, z, r: s * 0.5, kind: 'rock', y: h + s * 0.1, sr: s * 0.6 });
      rL[k].push(mtx(x, h - s * 0.22, z, rand() * 6.28, s, s * R(rand, 0.6, 0.9), s * R(rand, 0.8, 1.25), R(rand, -0.15, 0.15), R(rand, -0.15, 0.15)));
      const g = R(rand, 0.86, 1.04);
      rC[k].push(new THREE.Color().setRGB(g * 1.01, g, g * 0.96));
    };
    const ring = Math.round(Rr * 0.7 * rocks);
    for (let i = 0; i < ring; i++) {
      const [x, z] = polar(0.82, 1.22);
      if (!free(x, z, 1)) continue;
      const big = rand() < 0.35;
      addRock(x, z, big ? R(rand, 1.8, 3.6) : R(rand, 0.5, 1.5));
      if (big) for (let j = 0; j < 3; j++) addRock(x + R(rand, -3, 3), z + R(rand, -3, 3), R(rand, 0.4, 1.2));
    }
    for (let i = 0; i < Rr * 0.18 * rocks; i++) { const [x, z] = polar(0.1, 0.7); if (free(x, z, 2)) addRock(x, z, R(rand, 1.6, 3.6)); }
    for (let i = 0; i < Rr * 0.35 * rocks; i++) { const [x, z] = polar(1.25, 1.75); addRock(x, z, R(rand, 0.6, 2.0)); }
    if (rocky) for (let i = 0; i < 10; i++) { const [x, z] = polar(0, 0.75); addRock(x, z, R(rand, 2.3, 4.2)); }
    rockGeos.forEach((g, i) => { const m = instanced(g, S.rockMat, rL[i], rC[i]); if (m) { this.water?.registerGround(m); this.add(m); } });
  }

  /** LOD: plantas pequeñas y flores solo cerca de la cámara. */
  updateLOD(camera) {
    const d = camera.position.distanceTo(this.position) - this.opts.radius;
    for (const m of this.instancedVegetation) m.visible = d < (m.userData.lodDistance ?? 140);
  }

  /** Densidad de vegetación 0..1 (sin reconstruir: ajusta el nº de instancias). */
  setVegetationDensity(d) {
    for (const m of this.instancedVegetation) m.count = Math.round(m.userData.maxCount * Math.min(1, Math.max(0, d)));
  }
}

export class IslandSystem {
  constructor(scene, water, materials) {
    this.scene = scene;
    this.water = water;
    this.materials = materials;
    this.islands = [];
    const M = materials, wu = water?.uniforms ?? {};
    this.wind = { uWind: { value: 1 } };
    const S = (this.shared = {
      terrainMaterial: createTerrainMaterial(M, water),
      palmBark: M.get('Palm Bark', { tileSize: 1.3 }),
      palmLeaves: M.get('Tropical Foliage', { color: '#f0f2b4', saturation: 0.9, brightness: 1.05 }),
      bushLeaves: M.get('Tropical Foliage'),
      plantLeaves: M.get('Small Plants'),
      rockMat: M.get('Coastal Rock'),
      flowerGeo: new THREE.IcosahedronGeometry(0.14, 1),
      flowerMat: new THREE.MeshStandardMaterial({ roughness: 0.7, name: 'Flowers' }),
      rockGeos: [0, 1, 2, 3].map((i) => blobGeo(3, 0.24, i * 7.7 + 1.3, 0.5)),
    });
    for (const m of [S.palmBark, S.palmLeaves, S.bushLeaves, S.plantLeaves]) applyWind(m, wu, this.wind);
    water?.applyUnderwater(S.rockMat);
    this.params = { vegetationDensity: 1, wind: 1 };
  }
  add(opts = {}) {
    const isl = new Island(this.water, this.materials, this.shared, opts);
    if (opts.position) isl.position.copy(opts.position);
    if (opts.rotation) isl.rotation.y = opts.rotation;
    this.scene.add(isl);
    this.islands.push(isl);
    return isl;
  }
  setVegetationDensity(d) { this.params.vegetationDensity = d; this.islands.forEach((i) => i.setVegetationDensity(d)); }
  updateLOD(camera) { this.islands.forEach((i) => i.updateLOD(camera)); }
  setWind(w) { this.params.wind = w; this.wind.uWind.value = w; }
  get terrainUniforms() { return this.shared.terrainMaterial.userData.terrainUniforms; }
  /** Altura de tierra combinada (máximo de todas las islas), en mundo. */
  heightAt(x, z) {
    let h = -Infinity;
    const v = new THREE.Vector3();
    for (const isl of this.islands) {
      v.set(x, 0, z);
      isl.worldToLocal(v);
      if (Math.hypot(v.x, v.z) < isl.opts.radius * isl.opts.shelf) h = Math.max(h, isl.heightAt(v.x, v.z) + isl.position.y);
    }
    return h;
  }
}
