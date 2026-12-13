import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32, fbm, sstep } from '../utils/noise.js';
import { mtx, colored, blobGeo, instanced } from '../utils/geometry.js';

/**
 * Island System
 * Cada isla es un THREE.Group independiente (posición/rotación libres) con:
 *  terreno (playa, colina, plataforma submarina), rocas, palmeras,
 *  arbustos y una cabaña opcional. El terreno recibe arena húmeda y
 *  caústicas del sistema de agua y se registra para el mapa de profundidad.
 */

const R = (rand, a, b) => a + (b - a) * rand();

// ---------------------------------------------------------------- palmeras
function frondGeo(rand, len, droop) {
  const S = 16, pos = [], col = [], idx = [];
  const cA = new THREE.Color('#4C7A2E'), cB = new THREE.Color('#93B551'), cT = new THREE.Color('#BFC274'), c = new THREE.Color();
  for (let s = 0; s <= S; s++) {
    const t = s / S, x = t * len, y = len * (0.28 * t - droop * 0.62 * t * t);
    const w = 0.75 * Math.sin(Math.PI * Math.min(1, t * 1.08)) * (s % 2 ? 1 : 0.62) * (1 - t * 0.25);
    pos.push(x, y - w * 0.35, -w, x, y + 0.06, 0, x, y - w * 0.35, w);
    c.copy(cA).lerp(cT, t * 0.6); col.push(c.r, c.g, c.b);
    c.copy(cB).lerp(cT, t * 0.5); col.push(c.r, c.g, c.b);
    c.copy(cA).lerp(cT, t * 0.6); col.push(c.r, c.g, c.b);
  }
  for (let s = 0; s < S; s++) { const a = s * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g.toNonIndexed();
}

function palmGeo(rand) {
  const parts = [], hgt = R(rand, 8, 11), lean = R(rand, 1.0, 3.0), pts = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector3(lean * t * t, hgt * t, 0)); }
  let tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.24, 8, false);
  const p = tube.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), t = y / hgt, cx = lean * t * t;
    p.setX(i, cx + (p.getX(i) - cx) * (1.15 - 0.5 * t));
    p.setZ(i, p.getZ(i) * (1.15 - 0.5 * t));
  }
  tube = colored(tube, '#9A7B58', 0, rand);
  const tc = tube.attributes.color, tp = tube.attributes.position;
  for (let i = 0; i < tc.count; i++) { const k = Math.floor(tp.getY(i) * 2.6) % 2 ? 0.8 : 1.05; tc.setXYZ(i, tc.getX(i) * k, tc.getY(i) * k, tc.getZ(i) * k); }
  parts.push(tube);
  const nf = 10;
  for (let f = 0; f < nf; f++) {
    const fr = frondGeo(rand, R(rand, 3.8, 5.0), R(rand, 0.5, 1.05));
    fr.rotateZ(R(rand, -0.05, 0.3));
    fr.rotateY((f / nf) * Math.PI * 2 + R(rand, -0.2, 0.2));
    fr.translate(lean, hgt, 0);
    parts.push(fr);
  }
  for (let i = 0; i < 4; i++) { const a = i * 1.7; parts.push(colored(new THREE.SphereGeometry(0.23, 7, 6), '#6B4C2A').translate(lean + Math.cos(a) * 0.28, hgt - 0.25, Math.sin(a) * 0.28)); }
  return mergeGeometries(parts);
}

// ---------------------------------------------------------------- cabaña
function hutGeo(rand) {
  const parts = [], add = (g, hex, j = 0.1) => parts.push(colored(g, hex, j, rand));
  for (const [sx, sz] of [[-2.3, -1.9], [2.3, -1.9], [-2.3, 2.5], [2.3, 2.5], [0, 2.5], [0, -1.9]]) add(new THREE.CylinderGeometry(0.14, 0.16, 3, 6).translate(sx, -0.5, sz), '#6B4A2E');
  add(new THREE.BoxGeometry(5.2, 0.22, 4.9).translate(0, 1.05, 0.3), '#A98257');
  add(new THREE.BoxGeometry(4.0, 2.4, 3.3).translate(0, 2.36, -0.25), '#8E6A45');
  for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(4.04, 0.05, 3.34).translate(0, 1.4 + i * 0.4, -0.25), '#6E4F31', 0);
  for (const [sx, sz] of [[-2, -1.9], [2, -1.9], [-2, 1.4], [2, 1.4]]) add(new THREE.BoxGeometry(0.22, 2.7, 0.22).translate(sx, 2.45, sz), '#5A3F25');
  add(new THREE.BoxGeometry(0.9, 1.75, 0.06).translate(0, 2.04, 1.43), '#3B2A1A');
  for (const sx of [-1.35, 1.35]) { add(new THREE.BoxGeometry(0.72, 0.6, 0.06).translate(sx, 2.55, 1.43), '#2E2116'); add(new THREE.BoxGeometry(0.85, 0.08, 0.12).translate(sx, 2.22, 1.46), '#A98257'); }
  const roof = (r, h, y, hex, open = false) => { const g = new THREE.ConeGeometry(r, h, 4, 1, open); g.rotateY(Math.PI / 4); g.scale(1, 1, 0.92); g.translate(0, y, -0.2); add(g, hex, 0.05); };
  roof(3.75, 2.5, 4.75, '#D8C08A'); roof(3.4, 2.4, 5.05, '#CBB07A'); roof(4.0, 0.7, 3.85, '#C4A872', true);
  add(new THREE.ConeGeometry(0.45, 0.8, 6).translate(0, 6.3, -0.2), '#A88E5C');
  for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(1.4, 0.16, 0.5).translate(0, 0.75 - i * 0.38, 2.95 + i * 0.45), '#9C7A50');
  for (const sx of [-2.5, 2.5]) add(new THREE.BoxGeometry(0.07, 0.07, 4.6).translate(sx, 1.85, 0.3), '#6B4A2E');
  add(new THREE.CylinderGeometry(0.3, 0.3, 0.7, 10).translate(1.8, 1.5, 1.9), '#7D5A38');
  add(new THREE.CylinderGeometry(0.3, 0.3, 0.7, 10).translate(-1.9, 1.5, 2.1), '#7D5A38');
  add(new THREE.BoxGeometry(0.6, 0.5, 0.6).translate(-1.2, 1.42, 2.0), '#A3825A');
  return mergeGeometries(parts);
}

// ---------------------------------------------------------------- isla
export class Island extends THREE.Group {
  constructor(water, opts = {}) {
    super();
    this.water = water;
    this.opts = {
      radius: 22, height: 6, seed: 1, palms: 8, bushes: 40, rocks: 1, hut: true, hutAngle: 0.6, shelf: 3.4,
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

    const P = g.attributes.position, Nn = g.attributes.normal, col = new Float32Array(P.count * 3);
    const C = (h) => new THREE.Color(h);
    const dry = C('#EFE6D0'), under = C('#E7DDC4'), underDeep = C('#D2C8AC'), grass = C('#7A9A4C'), grass2 = C('#5E8540'), dirt = C('#A89670'), rock = C('#A8A398');
    const c = new THREE.Color(), t = new THREE.Color();
    for (let k = 0; k < P.count; k++) {
      const x = P.getX(k), z = P.getZ(k), h = P.getY(k), ny = Nn.getY(k), n = fbm(x * 0.07 + 3, z * 0.07, 3);
      if (h <= 0) {
        c.copy(under).lerp(underDeep, sstep(-1.5, -10, h));
      } else {
        c.copy(dry);
        const gmix = sstep(0.85, 1.35, h + n * 0.8);
        t.copy(grass).lerp(grass2, 0.5 + 0.5 * fbm(x * 0.2, z * 0.2, 2));
        c.lerp(t, gmix);
        if (gmix > 0.4 && n > 0.32) c.lerp(dirt, 0.35);
        c.lerp(rock, sstep(0.75, 0.55, ny) * (h > 0.8 ? 1 : 0));
      }
      col.set([c.r, c.g, c.b], k * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));

    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    this.water?.applyShoreline(mat);
    this.terrain = new THREE.Mesh(g, mat);
    this.terrain.castShadow = this.terrain.receiveShadow = true;
    this.terrain.name = 'IslandTerrain';
    this.water?.registerGround(this.terrain);
    this.add(this.terrain);
  }

  _buildProps() {
    const { radius: Rr, palms, bushes, rocks, hut, hutAngle, rocky } = this.opts;
    const rand = this.rand;
    const polar = (dMin, dMax) => { const a = rand() * Math.PI * 2, d = Rr * R(rand, dMin, dMax); return [Math.cos(a) * d, Math.sin(a) * d]; };
    const avoid = [];
    const free = (x, z, m) => avoid.every(([ax, az, ar]) => Math.hypot(x - ax, z - az) > ar + m);

    // cabaña
    if (hut) {
      for (let tries = 0; tries < 20; tries++) {
        const a = hutAngle + R(rand, -0.25, 0.25) * tries * 0.2, d = Rr * 0.55;
        const x = Math.sin(a) * d, z = Math.cos(a) * d;
        let lo = 1e9, hi = -1e9;
        for (const [ox, oz] of [[-3, -3], [3, -3], [-3, 3], [3, 3], [0, 0]]) { const h = this.heightAt(x + ox, z + oz); lo = Math.min(lo, h); hi = Math.max(hi, h); }
        if (lo > 0.5 && hi - lo < 3.5) {
          const m = new THREE.Mesh(hutGeo(rand), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
          m.position.set(x, lo + 0.1, z);
          m.rotation.y = Math.atan2(x, z);
          m.scale.setScalar(1.2);
          m.castShadow = m.receiveShadow = true;
          this.add(m);
          avoid.push([x, z, 6]);
          break;
        }
      }
    }

    // palmeras (4 variantes instanciadas)
    const variants = [0, 1, 2, 3].map(() => palmGeo(rand));
    const lists = variants.map(() => []);
    for (let i = 0, placed = 0; i < palms * 8 && placed < palms; i++) {
      const [x, z] = polar(0.3, 0.88), h = this.heightAt(x, z);
      if (h < 0.5 || !free(x, z, 1.5)) continue;
      const away = Math.atan2(x, z);
      lists[placed % 4].push(mtx(x, h - 0.3, z, away - Math.PI / 2 + R(rand, -0.7, 0.7), R(rand, 0.75, 1.1)));
      avoid.push([x, z, 1.2]);
      placed++;
    }
    const palmMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
    const uTime = this.water?.uniforms.uTime ?? { value: 0 };
    palmMat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uTime;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float ph = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.07;
        #else
          float ph = 0.0;
        #endif
        float hh = max(0.0, position.y - 1.5);
        transformed.x += sin(uTime * 1.1 + ph) * 0.0025 * hh * hh;
        transformed.z += cos(uTime * 0.8 + ph) * 0.0018 * hh * hh;`);
    };
    variants.forEach((g, i) => { const m = instanced(g, palmMat, lists[i]); if (m) this.add(m); });

    // arbustos + flores
    const bushM = [], bushC = [], flM = [], flC = [];
    const FL = ['#F3A6BF', '#FFFFFF', '#F6D58A', '#E88F8F'].map((h) => new THREE.Color(h));
    for (let i = 0, placed = 0; i < bushes * 6 && placed < bushes; i++) {
      const [x, z] = polar(0.05, 0.9), h = this.heightAt(x, z);
      if (h < 0.9 || !free(x, z, 0.5)) continue;
      const s = R(rand, 0.8, 2.0);
      bushM.push(mtx(x, h + s * 0.15, z, rand() * 6.28, s, s * R(rand, 0.65, 0.95), s));
      const g = R(rand, 0.8, 1.1);
      bushC.push(new THREE.Color().setRGB(0.38 * g, 0.55 * g, 0.27 * g, THREE.SRGBColorSpace));
      if (rand() < 0.35) { const fc = FL[Math.floor(rand() * FL.length)]; for (let f = 0; f < 5; f++) { const a = rand() * 6.28; flM.push(mtx(x + Math.cos(a) * s * 0.6, h + s * 0.5 + rand() * s * 0.3, z + Math.sin(a) * s * 0.6, rand() * 6, R(rand, 0.6, 1))); flC.push(fc); } }
      placed++;
    }
    const bushMat = new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true });
    const b = instanced(blobGeo(1, 0.4, 5.5, 0.4), bushMat, bushM, bushC); if (b) this.add(b);
    const fl = instanced(new THREE.IcosahedronGeometry(0.2, 0), bushMat, flM, flC); if (fl) this.add(fl);

    // rocas de granito redondeadas (orilla, colina, bajíos)
    const rockGeos = [0, 1, 2].map((i) => blobGeo(3, 0.26, i * 7.7 + this.opts.seed, 0.55));
    const rL = [[], [], []], rC = [[], [], []];
    const addRock = (x, z, s) => {
      const k = Math.floor(rand() * 3), h = this.heightAt(x, z);
      rL[k].push(mtx(x, h - s * 0.2, z, rand() * 6.28, s, s * R(rand, 0.65, 0.9), s * R(rand, 0.8, 1.2)));
      const g = R(rand, 0.72, 0.86);
      rC[k].push(new THREE.Color().setRGB(g * 1.01, g, g * 0.95, THREE.SRGBColorSpace));
    };
    const ring = Math.round(Rr * 0.7 * rocks);
    for (let i = 0; i < ring; i++) {
      const [x, z] = polar(0.82, 1.22);
      if (!free(x, z, 1)) continue;
      const big = rand() < 0.35;
      addRock(x, z, big ? R(rand, 2.0, 3.8) : R(rand, 0.6, 1.6));
      if (big) for (let j = 0; j < 3; j++) addRock(x + R(rand, -3, 3), z + R(rand, -3, 3), R(rand, 0.5, 1.3));
    }
    for (let i = 0; i < Rr * 0.18 * rocks; i++) { const [x, z] = polar(0.1, 0.7); if (free(x, z, 2)) addRock(x, z, R(rand, 1.8, 3.8)); }
    for (let i = 0; i < Rr * 0.35 * rocks; i++) { const [x, z] = polar(1.25, 1.75); addRock(x, z, R(rand, 0.7, 2.2)); }
    if (rocky) for (let i = 0; i < 10; i++) { const [x, z] = polar(0, 0.75); addRock(x, z, R(rand, 2.5, 4.5)); }
    const rockMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
    this.water?.applyUnderwater(rockMat);
    rockGeos.forEach((g, i) => { const m = instanced(g, rockMat, rL[i], rC[i]); if (m) { this.water?.registerGround(m); this.add(m); } });
  }
}

export class IslandSystem {
  constructor(scene, water) {
    this.scene = scene;
    this.water = water;
    this.islands = [];
  }
  add(opts = {}) {
    const isl = new Island(this.water, opts);
    if (opts.position) isl.position.copy(opts.position);
    if (opts.rotation) isl.rotation.y = opts.rotation;
    this.scene.add(isl);
    this.islands.push(isl);
    return isl;
  }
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
