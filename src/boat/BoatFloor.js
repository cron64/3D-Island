import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sweepProfile, roundedRect } from '../utils/sweep.js';

/**
 * BoatFloor — cuadernas interiores + tablas longitudinales del piso + clavos.
 *  - Cuadernas: listones que siguen la piel interior de borda a borda.
 *  - Piso: tablas paralelas a la quilla, apoyadas sobre las cuadernas,
 *    recortadas donde el casco se estrecha.
 *  - Clavos/remaches: InstancedMesh (una sola llamada de dibujo) en el piso
 *    sobre cada cuaderna y en el exterior del casco (remaches del tingladillo).
 */
export function buildRibs(shape, { count = 15, from = 0.07, to = 0.9 } = {}) {
  const geos = [], ribTs = [];
  for (let i = 0; i < count; i++) {
    const t = from + (to - from) * (i / (count - 1));
    ribTs.push(t);
    const pts = [];
    const sec = shape.halfSection(t);
    const off = shape.thickness + 0.013;
    const gs = [];
    for (let k = 0; k <= 30; k++) gs.push(0.94 * (k / 30));
    const half = gs.map((g) => { const p = shape.sectionPoint(t, g); return [Math.max(0.0, p.x - p.nx * off), p.y - p.ny * off]; });
    for (let k = half.length - 1; k > 0; k--) pts.push(new THREE.Vector3(-half[k][0], half[k][1], shape.z(t)));
    for (let k = 0; k < half.length; k++) pts.push(new THREE.Vector3(half[k][0], half[k][1], shape.z(t)));
    if (sec.beam < 0.12) continue;
    geos.push(sweepProfile(pts, new THREE.Vector3(0, 0, 1), roundedRect(0.038, 0.026, 0.006, 2)));
  }
  return { geometry: mergeGeometries(geos), ribTs };
}

export function buildFloor(shape, { planks = 5, width = 0.118, gap = 0.016, thick = 0.02, lift = 0.075 } = {}) {
  const geos = [], nails = [];
  const span = planks * width + (planks - 1) * gap;
  for (let p = 0; p < planks; p++) {
    const xc = -span / 2 + width / 2 + p * (width + gap);
    // rango longitudinal donde la tabla cabe dentro del casco
    const pts = [];
    for (let i = 0; i <= 120; i++) {
      const t = i / 120;
      const y = shape.keelAt(t) + lift + Math.abs(xc) * 0.12;
      if (shape.innerHalfWidthAt(t, y) > Math.abs(xc) + width / 2 + 0.01 && t > 0.05 && t < 0.86) pts.push(new THREE.Vector3(xc, y, shape.z(t)));
    }
    if (pts.length < 4) continue;
    // tablas partidas en 2 tramos (junta a tope) como en un piso real
    const cut = Math.floor(pts.length * (0.45 + 0.1 * ((p * 7) % 3) / 2));
    for (const seg of [pts.slice(0, cut), pts.slice(cut + 1)]) {
      if (seg.length < 3) continue;
      const g = sweepProfile(seg, new THREE.Vector3(1, 0, 0), roundedRect(width, thick, 0.004, 2));
      // UV: offset distinto por tabla para que no se repita la veta
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + p * 0.37, uv.getY(i) + p * 0.21);
      geos.push(g);
    }
  }
  return { geometry: mergeGeometries(geos), span, width, gap, planks, lift, thick };
}

/** Matrices de clavos: piso sobre cuadernas + remaches exteriores del tingladillo. */
export function nailMatrices(shape, ribTs, floor) {
  const list = [];
  const q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3();
  for (const t of ribTs) {
    for (let p = 0; p < floor.planks; p++) {
      const xc = -floor.span / 2 + floor.width / 2 + p * (floor.width + floor.gap);
      const y = shape.keelAt(t) + floor.lift + Math.abs(xc) * 0.12 + floor.thick / 2;
      if (shape.innerHalfWidthAt(t, y) < Math.abs(xc) + floor.width / 2 + 0.01 || t > 0.86) continue;
      for (const dx of [-0.03, 0.03]) list.push(new THREE.Matrix4().compose(new THREE.Vector3(xc + dx, y, shape.z(t)), q.identity(), s));
    }
    // remaches del tingladillo en cada costura, ambas bandas
    for (let k = 1; k < shape.strakes; k++) {
      const g = k / shape.strakes + 0.004;
      const pnt = shape.sectionPoint(t, g), lap = shape.lapOffset(g);
      for (const side of [-1, 1]) {
        n.set(pnt.nx * side, pnt.ny, 0).normalize();
        q.setFromUnitVectors(up, n);
        list.push(new THREE.Matrix4().compose(new THREE.Vector3((pnt.x + pnt.nx * lap) * side, pnt.y + pnt.ny * lap, shape.z(t)), q.clone(), s));
      }
    }
  }
  return list;
}

export function nailGeometry() {
  const g = new THREE.CylinderGeometry(0.0042, 0.005, 0.003, 7, 1);
  g.translate(0, 0.0015, 0);
  return g;
}
