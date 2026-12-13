import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise2 } from './noise.js';

export const mtx = (x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    new THREE.Vector3(sx, sy, sz)
  );

/** Geometría no indexada, sin uv, con color por vértice (para mergeGeometries). */
export function colored(geo, hex, jitter = 0, rand = Math.random) {
  geo = geo.index ? geo.toNonIndexed() : geo;
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  const j = 1 + (rand() - 0.5) * jitter;
  for (let i = 0; i < n; i++) a.set([c.r * j, c.g * j, c.b * j], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

/** "Roca/arbusto" redondeado: icosaedro deformado con ruido. */
export function blobGeo(detail, amount, seed, flatBottom = 0.6) {
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = noise2(v.x * 1.3 + v.y * 0.7 + seed, v.z * 1.3 - v.y * 0.9 - seed) * 0.6 +
      noise2(v.x * 3 + seed, v.z * 3 + v.y * 2) * 0.25;
    v.multiplyScalar(1 + amount * n);
    if (v.y < 0) v.y *= flatBottom;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export function instanced(geo, mat, matrices, colors, { castShadow = true, receiveShadow = true } = {}) {
  if (!matrices.length) return null;
  const m = new THREE.InstancedMesh(geo, mat, matrices.length);
  matrices.forEach((x, i) => m.setMatrixAt(i, x));
  if (colors) colors.forEach((c, i) => m.setColorAt(i, c));
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  m.computeBoundingSphere();
  return m;
}
