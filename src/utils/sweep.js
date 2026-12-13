import * as THREE from 'three';

/**
 * Barrido de un perfil 2D cerrado a lo largo de una polilínea 3D.
 *  points : Vector3[]  recorrido
 *  sides  : Vector3[] | Vector3  eje "lateral" del perfil en cada punto
 *           (se ortogonaliza respecto a la tangente)
 *  profile: [s, n][]   perfil cerrado (s = eje lateral, n = eje normal)
 *  UVs en metros: u = longitud recorrida, v = perímetro del perfil.
 */
export function sweepProfile(points, sides, profile, { caps = true, scaleFn = null } = {}) {
  const N = points.length, M = profile.length;
  const pos = [], uv = [], idx = [];
  const T = new THREE.Vector3(), S = new THREE.Vector3(), Nn = new THREE.Vector3(), v = new THREE.Vector3();
  const per = [0];
  for (let j = 1; j <= M; j++) {
    const a = profile[j - 1], b = profile[j % M];
    per.push(per[j - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  let along = 0;
  const frames = [];
  for (let i = 0; i < N; i++) {
    const p0 = points[Math.max(0, i - 1)], p1 = points[Math.min(N - 1, i + 1)];
    T.subVectors(p1, p0).normalize();
    S.copy(Array.isArray(sides) ? sides[i] : sides);
    S.addScaledVector(T, -S.dot(T)).normalize();
    Nn.crossVectors(T, S).normalize();
    if (i > 0) along += points[i].distanceTo(points[i - 1]);
    const k = scaleFn ? scaleFn(i / (N - 1)) : 1;
    frames.push({ S: S.clone(), N: Nn.clone(), k });
    for (let j = 0; j <= M; j++) {
      const pr = profile[j % M];
      v.copy(points[i]).addScaledVector(S, pr[0] * k).addScaledVector(Nn, pr[1] * k);
      pos.push(v.x, v.y, v.z);
      uv.push(along, per[j] * k);
    }
  }
  const R = M + 1;
  for (let i = 0; i < N - 1; i++)
    for (let j = 0; j < M; j++) {
      const a = i * R + j, b = a + 1, c = a + R, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  if (caps) {
    for (const [i, flip] of [[0, true], [N - 1, false]]) {
      const base = pos.length / 3, f = frames[i];
      pos.push(points[i].x, points[i].y, points[i].z); uv.push(0, 0);
      for (let j = 0; j < M; j++) {
        const pr = profile[j];
        v.copy(points[i]).addScaledVector(f.S, pr[0] * f.k).addScaledVector(f.N, pr[1] * f.k);
        pos.push(v.x, v.y, v.z); uv.push(pr[0], pr[1]);
      }
      for (let j = 0; j < M; j++) {
        const a = base + 1 + j, b = base + 1 + ((j + 1) % M);
        flip ? idx.push(base, b, a) : idx.push(base, a, b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Rectángulo redondeado (perfil para tablas, regalas, cuadernas). */
export function roundedRect(w, h, r = 0.004, seg = 2, cx = 0, cy = 0) {
  r = Math.min(r, w / 2, h / 2);
  const pts = [], hw = w / 2 - r, hh = h / 2 - r;
  const corners = [[hw, hh, 0], [-hw, hh, Math.PI / 2], [-hw, -hh, Math.PI], [hw, -hh, Math.PI * 1.5]];
  for (const [x, y, a0] of corners)
    for (let k = 0; k <= seg; k++) {
      const a = a0 + (k / seg) * (Math.PI / 2);
      pts.push([cx + x + Math.cos(a) * r, cy + y + Math.sin(a) * r]);
    }
  return pts;
}

/** Comprueba la orientación de las caras y la invierte si la normal de prueba apunta al revés. */
export function ensureOutward(geometry, testIndex, expectedDir) {
  const n = geometry.attributes.normal;
  const d = n.getX(testIndex) * expectedDir.x + n.getY(testIndex) * expectedDir.y + n.getZ(testIndex) * expectedDir.z;
  if (d < 0) {
    const idx = geometry.index.array;
    for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    geometry.index.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  return geometry;
}
