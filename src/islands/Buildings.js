import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxProjectUVs } from '../materials/MaterialUtils.js';
import { blobGeo } from '../utils/geometry.js';

/**
 * Buildings — construcciones de las islas, todas con presets PBR globales:
 *  - Cabaña sobre pilotes: tablas verticales, cubierta de tablones, techo de
 *    paja a cuatro aguas en dos niveles, puerta, ventanas con contraventanas,
 *    escalera, barriles con aros metálicos.
 *  - Muelle: pilotes hasta el fondo, largueros y tablones con separación.
 *  - Escalones y sendero de piedra (preset 'Coastal Rock').
 * Cada construcción agrupa la geometría por material y la fusiona
 * (una llamada de dibujo por material).
 */

class Buckets {
  constructor() { this.map = new Map(); }
  add(key, geo) {
    if (!this.map.has(key)) this.map.set(key, []);
    this.map.get(key).push(geo.index ? geo.toNonIndexed() : geo);
  }
  build(materials, group, { cast = true, receive = true } = {}) {
    for (const [key, list] of this.map) {
      const m = new THREE.Mesh(mergeGeometries(list), materials[key]);
      m.castShadow = cast; m.receiveShadow = receive;
      m.name = key;
      group.add(m);
    }
    return group;
  }
}

const box = (w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  boxProjectUVs(g, 1);
  g.rotateX(rx); g.rotateZ(rz); g.rotateY(ry);
  g.translate(x, y, z);
  return g;
};

const post = (r, h, x, y, z, seg = 9) => {
  const g = new THREE.CylinderGeometry(r * 0.9, r, h, seg, 1);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.PI * 2 * r, uv.getY(i) * h);
  g.translate(x, y, z);
  return g;
};

/** Techo a cuatro aguas con UV en metros (u = a lo largo del alero, v = por la pendiente). */
function hipRoof(w, d, h, ridgeFrac = 0.35) {
  const hw = w / 2, hd = d / 2, rl = (w - d) * 0.5 * ridgeFrac + w * 0.06;
  const A = [-hw, 0, hd], B = [hw, 0, hd], C = [hw, 0, -hd], D = [-hw, 0, -hd];
  const R1 = [-rl, h, 0], R2 = [rl, h, 0];
  const pos = [], uv = [];
  const slope = Math.hypot(h, hd), slopeS = Math.hypot(h, hw - rl);
  const quad = (p0, p1, p2, p3, len, sl) => {
    // p0-p1 alero, p3-p2 cumbrera
    const tri = (a, b, c, ua, ub, uc) => { pos.push(...a, ...b, ...c); uv.push(...ua, ...ub, ...uc); };
    const e = len / 2;
    const r = Math.hypot(p3[0] - p2[0], p3[2] - p2[2]) / 2;
    tri(p0, p1, p2, [-e, 0], [e, 0], [r, sl]);
    tri(p0, p2, p3, [-e, 0], [r, sl], [-r, sl]);
  };
  quad(A, B, R2, R1, w, slope);        // frente
  quad(C, D, R1, R2, w, slope);        // fondo
  quad(B, C, R2, R2, d, slopeS);       // lado derecho (triángulo)
  quad(D, A, R1, R1, d, slopeS);       // lado izquierdo
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** Borde grueso de paja alrededor del alero (da espesor al techo). */
function eaveFringe(w, d, thick, drop) {
  const parts = [];
  const hw = w / 2, hd = d / 2;
  for (const [len, x, z, ry] of [[w, 0, hd, 0], [w, 0, -hd, Math.PI], [d, hw, 0, Math.PI / 2], [d, -hw, 0, -Math.PI / 2]]) {
    const g = new THREE.PlaneGeometry(len + thick, drop, 8, 1);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      uv.setXY(i, p.getX(i), p.getY(i));
      // borde inferior irregular (paja suelta)
      if (p.getY(i) < 0) p.setY(i, p.getY(i) - Math.abs(Math.sin(p.getX(i) * 7.3)) * 0.05);
    }
    g.translate(0, -drop / 2, thick * 0.5);
    g.rotateY(ry);
    g.translate(x, 0, z);
    parts.push(g);
  }
  return mergeGeometries(parts);
}

function barrel(b, x, y, z, s = 1) {
  const h = 0.72 * s, r = 0.3 * s;
  const g = new THREE.CylinderGeometry(r, r, h, 16, 6, false);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const yy = p.getY(i) / h, bulge = 1 + 0.12 * (1 - 4 * yy * yy);
    p.setX(i, p.getX(i) * bulge); p.setZ(i, p.getZ(i) * bulge);
    uv.setXY(i, uv.getX(i) * Math.PI * 2 * r, uv.getY(i) * h);
  }
  g.computeVertexNormals();
  g.translate(x, y + h / 2, z);
  b.add('wood', g);
  for (const hy of [0.12, 0.88]) {
    const t = new THREE.TorusGeometry(r * (1 + 0.12 * (1 - 4 * (hy - 0.5) ** 2)) + 0.004, 0.012, 5, 24);
    t.rotateX(Math.PI / 2);
    t.translate(x, y + h * hy, z);
    boxProjectUVs(t, 1);
    b.add('metal', t);
  }
}

/**
 * Cabaña sobre pilotes. Origen = centro de la planta a nivel del suelo.
 * Frente (puerta) hacia +Z.
 */
export function buildHut(materials, rand) {
  const b = new Buckets();
  const W = 4.6, D = 3.8, deckY = 1.05, wallH = 2.3;
  // pilotes
  for (const x of [-2.4, -0.8, 0.8, 2.4]) for (const z of [-2.0, 0.2, 2.6]) b.add('frame', post(0.13, deckY + 0.6, x, (deckY - 0.6) / 2, z));
  // vigas y cubierta de tablones (con porche delantero)
  for (const z of [-2.0, 0.2, 2.6]) b.add('frame', box(5.2, 0.16, 0.14, 0, deckY - 0.12, z));
  for (let i = 0; i < 20; i++) {
    const z = -2.15 + i * 0.255;
    b.add('deck', box(5.2 + (rand() - 0.5) * 0.08, 0.05, 0.235, (rand() - 0.5) * 0.04, deckY, z));
  }
  // paredes de tablas verticales
  const wallY = deckY + 0.025;
  const plankRow = (len, x0, z0, ry, skip = []) => {
    const n = Math.round(len / 0.2);
    for (let i = 0; i < n; i++) {
      const u = -len / 2 + (i + 0.5) * (len / n);
      if (skip.some(([a, c]) => u > a && u < c)) continue;
      const hh = wallH + (rand() - 0.5) * 0.05;
      const g = box(len / n - 0.012, hh, 0.045, u, wallY + hh / 2, 0);
      g.rotateY(ry);
      g.translate(x0, 0, z0);
      b.add('walls', g);
    }
  };
  plankRow(W - 0.6, 0, D / 2 - 0.6, 0, [[-0.45, 0.45], [-1.6, -0.9], [0.9, 1.6]]); // frente con puerta y ventanas
  plankRow(W - 0.6, 0, -D / 2 - 0.2, Math.PI);
  plankRow(D - 0.4, (W - 0.6) / 2, -0.4, Math.PI / 2, [[-0.3, 0.4]]);
  plankRow(D - 0.4, -(W - 0.6) / 2, -0.4, -Math.PI / 2);
  // dinteles / alféizares de puerta y ventanas
  const fz = D / 2 - 0.6;
  b.add('frame', box(1.0, 0.1, 0.09, 0, wallY + 1.95, fz + 0.02));
  b.add('frame', box(0.1, 1.95, 0.09, -0.48, wallY + 0.97, fz + 0.02));
  b.add('frame', box(0.1, 1.95, 0.09, 0.48, wallY + 0.97, fz + 0.02));
  for (const sx of [-1.25, 1.25]) {
    b.add('frame', box(0.84, 0.08, 0.12, sx, wallY + 0.95, fz + 0.04));
    b.add('frame', box(0.84, 0.08, 0.09, sx, wallY + 1.75, fz + 0.02));
    // contraventanas abiertas
    for (const s of [-1, 1]) b.add('walls', box(0.36, 0.78, 0.035, sx + s * 0.62, wallY + 1.35, fz + 0.12, s * 0.5));
    // oscuro interior
    b.add('dark', box(0.7, 0.75, 0.02, sx, wallY + 1.35, fz - 0.05));
  }
  b.add('dark', box(0.86, 1.9, 0.02, 0, wallY + 0.95, fz - 0.05));
  // puerta entreabierta
  const door = box(0.8, 1.86, 0.045, 0.4, wallY + 0.95, 0, 0, 0, 0);
  door.translate(-0.4, 0, 0); door.rotateY(-1.1); door.translate(-0.42, 0, fz + 0.02);
  b.add('walls', door);
  // postes de esquina y viga superior
  for (const [x, z] of [[-(W - 0.6) / 2, fz], [(W - 0.6) / 2, fz], [-(W - 0.6) / 2, -D / 2 - 0.2], [(W - 0.6) / 2, -D / 2 - 0.2]]) b.add('frame', box(0.16, wallH + 0.25, 0.16, x, wallY + (wallH + 0.25) / 2, z));
  b.add('frame', box(W - 0.3, 0.14, 0.16, 0, wallY + wallH + 0.05, fz));
  b.add('frame', box(W - 0.3, 0.14, 0.16, 0, wallY + wallH + 0.05, -D / 2 - 0.2));
  // barandilla del porche
  for (const x of [-2.5, -1.5, 1.5, 2.5]) b.add('frame', post(0.045, 0.85, x, deckY + 0.45, 2.62, 7));
  b.add('frame', box(1.15, 0.07, 0.08, -2.0, deckY + 0.86, 2.62));
  b.add('frame', box(1.15, 0.07, 0.08, 2.0, deckY + 0.86, 2.62));
  // escalera
  for (let i = 0; i < 4; i++) b.add('deck', box(1.3, 0.05, 0.3, 0, deckY - 0.26 * (i + 1), 2.85 + i * 0.3));
  for (const sx of [-0.67, 0.67]) b.add('frame', box(0.06, 0.16, 1.55, sx, deckY - 0.58, 3.3, 0, Math.atan2(1.04, 1.3)));
  // techo de paja en dos niveles
  const roofY = wallY + wallH + 0.1;
  const r1 = hipRoof(W + 1.5, D + 1.6, 2.5);
  r1.translate(0, roofY, -0.4);
  b.add('thatch', r1);
  const f1 = eaveFringe(W + 1.5, D + 1.6, 0.05, 0.28);
  f1.translate(0, roofY + 0.02, -0.4);
  b.add('thatch', f1);
  const r2 = hipRoof(W + 0.6, D + 0.5, 2.2);
  r2.translate(0, roofY + 0.85, -0.4);
  b.add('thatch', r2);
  const f2 = eaveFringe(W + 0.6, D + 0.5, 0.05, 0.22);
  f2.translate(0, roofY + 0.86, -0.4);
  b.add('thatch', f2);
  b.add('frame', box(1.4, 0.18, 0.2, 0, roofY + 2.95, -0.4)); // cumbrera
  // barriles y caja en el porche
  barrel(b, 1.9, deckY + 0.025, 2.15, 1);
  barrel(b, 2.4, deckY + 0.025, 1.7, 0.85);
  barrel(b, -2.1, deckY + 0.025, 2.2, 0.9);
  b.add('wood', box(0.6, 0.48, 0.55, -1.4, deckY + 0.27, 2.25, 0.3));
  const group = new THREE.Group();
  group.name = 'Hut';
  return b.build({
    frame: materials.get('Weathered Wood', { tileSize: 1.2 }),
    deck: materials.get('Weathered Wood'),
    walls: materials.get('Natural Wood', { tileSize: 2.0, brightness: 0.85, saturation: 0.55 }),
    wood: materials.get('Weathered Wood'),
    thatch: materials.get('Palm Thatch'),
    metal: materials.get('Aged Metal'),
    dark: new THREE.MeshStandardMaterial({ color: '#16110c', roughness: 1 }),
  }, group);
}

/**
 * Muelle de madera. Origen = arranque en la orilla, avanza hacia +Z.
 * groundAt(localZ) -> altura del fondo bajo el muelle (local, y=0 = nivel del mar).
 */
export function buildDock(materials, rand, { length = 11, width = 1.9, deckY = 0.95, groundAt = () => -2 } = {}) {
  const b = new Buckets();
  const bays = Math.round(length / 1.8);
  const posts = [];
  for (let i = 0; i <= bays; i++) {
    const z = (i / bays) * length;
    const gy = groundAt(z) - 0.3;
    for (const x of [-width / 2 + 0.05, width / 2 - 0.05]) {
      const top = deckY + (i === bays || i === 0 ? 0.55 : -0.06);
      const h = top - gy;
      const g = post(0.11, h, x + (rand() - 0.5) * 0.03, gy + h / 2, z + (rand() - 0.5) * 0.03, 9);
      b.add('posts', g);
      posts.push([x, z]);
    }
    b.add('frame', box(width + 0.2, 0.14, 0.14, 0, deckY - 0.12, z));
  }
  for (const x of [-width / 2 + 0.2, 0, width / 2 - 0.2]) b.add('frame', box(0.1, 0.14, length, x, deckY - 0.2, length / 2));
  const n = Math.round(length / 0.24);
  for (let i = 0; i < n; i++) {
    if (rand() < 0.03) continue; // alguna tabla falta
    const z = 0.12 + i * (length / n);
    b.add('deck', box(width + (rand() - 0.5) * 0.12, 0.05, 0.21, (rand() - 0.5) * 0.06, deckY + (rand() - 0.5) * 0.012, z, (rand() - 0.5) * 0.03));
  }
  // bolardo al final
  const group = new THREE.Group();
  group.name = 'Dock';
  b.build({
    posts: materials.get('Weathered Wood', { tileSize: 0.9, brightness: 0.9 }),
    frame: materials.get('Weathered Wood', { tileSize: 1.2 }),
    deck: materials.get('Weathered Wood'),
  }, group);
  group.userData.deckY = deckY;
  return group;
}

/**
 * Escalones/sendero de losas de piedra entre puntos (coordenadas locales de la isla).
 * heightAt(x,z) da la altura del terreno.
 */
export function buildStonePath(materials, rand, from, to, heightAt, { count = 9, size = 0.55 } = {}) {
  const geos = [];
  const shapes = [0, 1, 2].map((i) => blobGeo(2, 0.18, 40 + i * 3.1, 0.3));
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const x = from.x + (to.x - from.x) * t + (rand() - 0.5) * 0.25;
    const z = from.z + (to.z - from.z) * t + (rand() - 0.5) * 0.25;
    const s = size * (0.85 + rand() * 0.35);
    const g = shapes[i % 3].clone();
    g.scale(s, s * 0.32, s * (0.8 + rand() * 0.3));
    g.rotateY(rand() * Math.PI);
    g.translate(x, heightAt(x, z) + s * 0.05, z);
    geos.push(g.toNonIndexed());
  }
  const m = new THREE.Mesh(mergeGeometries(geos), materials.get('Coastal Rock'));
  m.castShadow = m.receiveShadow = true;
  m.name = 'StonePath';
  return m;
}
