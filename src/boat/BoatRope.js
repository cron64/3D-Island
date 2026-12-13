import * as THREE from 'three';

/**
 * BoatRope — cabo trenzado procedural (3 cordones helicoidales reales) con la
 * textura PBR de cuerda de ambientCG encima para la fibra.
 *
 *   buildRopeGeometry(curve, { radius, pitch, strands })
 */
export function buildRopeGeometry(curve, { radius = 0.013, pitch = 0.034, strands = 3, step = 0.004, radial = 7 } = {}) {
  const L = curve.getLength();
  const N = Math.max(8, Math.round(L / step));
  const frames = curve.computeFrenetFrames(N, false);
  const strandR = radius * 0.56, off = radius * 0.5;
  const pos = [], nor = [], uv = [], idx = [];
  const P = new THREE.Vector3(), C = new THREE.Vector3(), V = new THREE.Vector3(), Nn = new THREE.Vector3();
  for (let k = 0; k < strands; k++) {
    const base = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const u = i / N, s = u * L;
      curve.getPointAt(u, P);
      const n = frames.normals[i], b = frames.binormals[i];
      const a = (s / pitch) * Math.PI * 2 + (k / strands) * Math.PI * 2;
      C.copy(P).addScaledVector(n, Math.cos(a) * off).addScaledVector(b, Math.sin(a) * off);
      for (let j = 0; j <= radial; j++) {
        const th = (j / radial) * Math.PI * 2;
        // sección ligeramente aplanada hacia el centro (cordones apretados)
        Nn.set(0, 0, 0).addScaledVector(n, Math.cos(th + a)).addScaledVector(b, Math.sin(th + a));
        const squash = 0.82 + 0.18 * Math.max(0, Math.cos(th));
        V.copy(C).addScaledVector(Nn, strandR * squash);
        pos.push(V.x, V.y, V.z);
        nor.push(Nn.x, Nn.y, Nn.z);
        uv.push(s / 0.25 + k * 0.33, (j / radial) * 0.25 + (s / pitch) * 0.08);
      }
    }
    const R = radial + 1;
    for (let i = 0; i < N; i++)
      for (let j = 0; j < radial; j++) {
        const a = base + i * R + j, b2 = a + 1, c = a + R, d = c + 1;
        idx.push(a, c, b2, b2, c, d);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Recorrido del cabo de la lancha: rollo en el piso de proa -> roda -> lazo exterior por estribor. */
export function boatRopeCurve(shape) {
  const pts = [];
  const tC = 0.8, zc = shape.z(tC) - 0.02, yc = shape.keelAt(tC) + 0.11, xc = -0.06;
  // rollo: 3.5 vueltas en espiral, cada una un poco más alta
  const turns = 3.6, n = 64;
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = u * turns * Math.PI * 2, r = 0.085 + 0.05 * u;
    pts.push(new THREE.Vector3(xc + Math.cos(a) * r, yc + 0.012 + u * 0.03, zc + Math.sin(a) * r * 0.9));
  }
  // sube hacia la roda
  const sx = shape.sectionPoint(0.93, 1).x;
  pts.push(new THREE.Vector3(xc + 0.05, yc + 0.12, zc + 0.2));
  pts.push(new THREE.Vector3(0.02, shape.sheerAt(0.95) + 0.03, shape.z(0.95)));
  // vuelta alrededor de la cabeza de la roda
  const zs = shape.bowZ + 0.03, ys = shape.height - 0.06;
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI * 2 * 1.25 + Math.PI;
    pts.push(new THREE.Vector3(Math.cos(a) * 0.05, ys - i * 0.004, zs + Math.sin(a) * 0.045));
  }
  // cae por fuera por estribor formando un lazo (catenaria) y vuelve a la borda
  const tE = 0.52, xg = shape.sectionPoint(tE, 1).x + 0.05;
  const m = 16;
  for (let i = 1; i <= m; i++) {
    const u = i / m, t = 0.97 + (tE - 0.97) * u;
    const x = shape.sectionPoint(t, 1).x + 0.045 + 0.05 * Math.sin(u * Math.PI);
    const y = shape.sheerAt(t) - 0.02 - 0.32 * Math.sin(u * Math.PI) * (0.9 + 0.1 * u);
    pts.push(new THREE.Vector3(x, y, shape.z(t)));
  }
  pts.push(new THREE.Vector3(xg - 0.06, shape.sheerAt(tE) + 0.045, shape.z(tE) - 0.04));
  pts.push(new THREE.Vector3(xg - 0.16, shape.sheerAt(tE) - 0.05, shape.z(tE) - 0.08));
  pts.push(new THREE.Vector3(xg - 0.22, shape.sheerAt(tE) - 0.16, shape.z(tE) - 0.1));
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
}
