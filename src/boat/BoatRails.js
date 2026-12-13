import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sweepProfile, roundedRect } from '../utils/sweep.js';
import { boxProjectUVs } from '../materials/MaterialUtils.js';

/**
 * BoatRails — regalas gruesas (borda), tapa del espejo, poste de popa,
 * buzarda de proa (breasthook), toletes y argolla de amarre.
 */
function mirrorX(geo) {
  const g = geo.clone();
  g.scale(-1, 1, 1);
  const idx = g.index.array;
  for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  g.computeVertexNormals();
  return g;
}

export function buildRails(shape) {
  const pts = [], sides = [];
  const N = 90;
  for (let i = 0; i <= N; i++) {
    const t = 0.0 + 0.978 * (i / N);
    const p = shape.sectionPoint(t, 1);
    pts.push(new THREE.Vector3(p.x, shape.sheerAt(t), shape.z(t)));
    const e = 0.002, db = (shape.beamAt(Math.min(1, t + e)) - shape.beamAt(Math.max(0, t - e))) / (2 * e * (shape.bowZ - shape.sternZ));
    sides.push(new THREE.Vector3(1, 0, -db).normalize());
  }
  // perfil: 8.5 cm de ancho, 7.5 cm de alto, envolviendo el canto del casco
  const profile = roundedRect(0.085, 0.075, 0.016, 3, -0.012, -0.018);
  const starboard = sweepProfile(pts, sides, profile, { scaleFn: (u) => 1 - 0.25 * Math.max(0, (u - 0.9) / 0.1) });
  const parts = [starboard, mirrorX(starboard)];

  // tapa del espejo de popa
  const b0 = shape.beamAt(0), s0 = shape.sheerAt(0);
  const cap = new THREE.BoxGeometry(b0 * 2 + 0.07, 0.034, 0.085);
  boxProjectUVs(cap, 1); cap.translate(0, s0 + 0.006, shape.sternZ - 0.012);
  parts.push(cap.toNonIndexed());
  // poste de popa
  const post = new THREE.BoxGeometry(0.075, 0.13, 0.07);
  boxProjectUVs(post, 1); post.translate(0, s0 + 0.07, shape.sternZ - 0.02);
  parts.push(post.toNonIndexed());

  // buzarda de proa: tabla triangular entre las dos regalas
  const tA = 0.885, tB = 0.975;
  const sh = new THREE.Shape();
  const inner = (t) => shape.sectionPoint(t, 1).x - 0.05;
  sh.moveTo(-inner(tA), shape.z(tA));
  for (let i = 0; i <= 10; i++) { const t = tA + (tB - tA) * (i / 10); sh.lineTo(-Math.max(0.01, inner(t)), shape.z(t)); }
  for (let i = 10; i >= 0; i--) { const t = tA + (tB - tA) * (i / 10); sh.lineTo(Math.max(0.01, inner(t)), shape.z(t)); }
  const bh = new THREE.ExtrudeGeometry(sh, { depth: 0.032, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 });
  bh.rotateX(Math.PI / 2);
  const yB = shape.sheerAt((tA + tB) / 2) - 0.03;
  bh.translate(0, yB, 0);
  boxProjectUVs(bh, 1);
  parts.push(bh.toNonIndexed());

  const wood = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
  return { geometry: wood, breasthook: { y: yB + 0.004, z: shape.z(0.91) } };
}

/** Herrajes metálicos: toletes en el banco central y argolla en la roda. */
export function buildFittings(shape, oarStationT = 0.5) {
  const parts = [];
  const t = oarStationT, z = shape.z(t), y = shape.sheerAt(t) + 0.02, x = shape.sectionPoint(t, 1).x - 0.012;
  for (const side of [-1, 1]) {
    const fork = new THREE.TorusGeometry(0.03, 0.0055, 6, 14, Math.PI);
    fork.rotateY(Math.PI / 2);
    fork.translate(side * x, y + 0.012, z);
    parts.push(fork);
    const pin = new THREE.CylinderGeometry(0.0065, 0.0065, 0.07, 8);
    pin.translate(side * x, y - 0.012, z);
    parts.push(pin);
    const plate = new THREE.BoxGeometry(0.045, 0.006, 0.11);
    plate.translate(side * x, y - 0.002, z);
    parts.push(plate);
  }
  const ring = new THREE.TorusGeometry(0.034, 0.0065, 8, 18);
  ring.translate(0, shape.height - 0.13, shape.bowZ + 0.085);
  parts.push(ring);
  const eye = new THREE.CylinderGeometry(0.01, 0.01, 0.05, 8);
  eye.rotateX(Math.PI / 2);
  eye.translate(0, shape.height - 0.1, shape.bowZ + 0.065);
  parts.push(eye);
  const merged = mergeGeometries(parts.map((g) => { g = g.index ? g.toNonIndexed() : g; boxProjectUVs(g, 4); return g; }));
  return merged;
}
