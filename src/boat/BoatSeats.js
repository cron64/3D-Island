import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sweepProfile, roundedRect } from '../utils/sweep.js';
import { boxProjectUVs } from '../materials/MaterialUtils.js';

/**
 * BoatSeats — 3 bancadas (popa, centro, proa) de dos tablas cada una,
 * durmientes longitudinales (donde apoyan los bancos) y escuadras.
 */
export const THWART_STATIONS = [
  { t: 0.15, depth: 0.32, drop: 0.2 },   // banco de popa (más ancho)
  { t: 0.47, depth: 0.24, drop: 0.2 },   // banco central (remero)
  { t: 0.74, depth: 0.22, drop: 0.19 },  // banco de proa
];

function board(w, h, d, x, y, z, ry = 0) {
  const g = new THREE.BoxGeometry(w, h, d, 1, 1, 1);
  boxProjectUVs(g, 1);
  g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}

export function buildSeats(shape) {
  const parts = [], seats = [];
  // durmientes: listón que recorre el interior bajo los bancos
  for (const side of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 50; i++) {
      const t = 0.08 + (0.82 - 0.08) * (i / 50);
      const y = shape.sheerAt(t) - 0.235;
      const x = shape.innerHalfWidthAt(t, y) - 0.012;
      pts.push(new THREE.Vector3(x * side, y, shape.z(t)));
    }
    parts.push(sweepProfile(pts, new THREE.Vector3(1, 0, 0), roundedRect(0.026, 0.05, 0.005, 2)));
  }
  for (const s of THWART_STATIONS) {
    const z = shape.z(s.t);
    const y = shape.sheerAt(s.t) - s.drop;
    const half = Math.min(shape.innerHalfWidthAt(shape.tAtZ(z - s.depth / 2), y), shape.innerHalfWidthAt(shape.tAtZ(z + s.depth / 2), y)) - 0.004;
    const w = half * 2;
    const plankD = s.depth / 2 - 0.006;
    parts.push(board(w, 0.034, plankD, 0, y, z - plankD / 2 - 0.006));
    parts.push(board(w - 0.01, 0.034, plankD, 0, y, z + plankD / 2 + 0.006));
    // listón inferior transversal y puntal central sobre la quilla
    parts.push(board(w - 0.06, 0.03, 0.05, 0, y - 0.034, z));
    const floorY = shape.keelAt(s.t) + 0.095;
    parts.push(board(0.05, y - 0.05 - floorY, 0.05, 0, (y - 0.05 + floorY) / 2, z));
    seats.push({ t: s.t, z, y: y + 0.017, halfWidth: half, depth: s.depth });
  }
  const geo = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
  return { geometry: geo, seats };
}
