import * as THREE from 'three';
import { noise2 } from '../utils/noise.js';

/**
 * BoatCloth — paño de lino colgado sobre la borda con pliegues.
 * Malla de 30×60 que sigue un recorrido (interior -> sobre la regala ->
 * exterior) en el plano de la sección, más pliegues verticales que crecen
 * con la distancia al punto de apoyo y un dobladillo irregular.
 */
export function buildClothGeometry(shape, { t = 0.56, width = 0.44, nu = 30, nv = 64, side = 1 } = {}) {
  const zc = shape.z(t), s = shape.sheerAt(t), xg = shape.sectionPoint(t, 1).x;
  // recorrido en el plano XY (x hacia fuera)
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(xg - 0.2, s - 0.3, 0),
    new THREE.Vector3(xg - 0.12, s - 0.17, 0),
    new THREE.Vector3(xg - 0.07, s - 0.03, 0),
    new THREE.Vector3(xg - 0.035, s + 0.028, 0),
    new THREE.Vector3(xg + 0.02, s + 0.032, 0),
    new THREE.Vector3(xg + 0.045, s - 0.03, 0),
    new THREE.Vector3(xg + 0.06, s - 0.18, 0),
    new THREE.Vector3(xg + 0.07, s - 0.36, 0),
  ], false, 'centripetal');
  const len = path.getLength();
  const top = 0.43; // fracción del recorrido donde apoya sobre la regala
  const pos = [], uv = [], idx = [];
  const P = new THREE.Vector3(), T = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    path.getPointAt(v, P);
    path.getTangentAt(v, T);
    const nx = T.y, ny = -T.x; // normal en el plano de la sección
    const hang = Math.min(1, Math.abs(v - top) / 0.45);
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, zu = (u - 0.5) * width;
      // pliegues: senos de frecuencia variable + ruido, más marcados al colgar
      const fold = Math.sin(u * Math.PI * 2 * 2.6 + noise2(u * 3, v * 2) * 2.2) * 0.6 + noise2(u * 7 + 3, v * 4) * 0.4;
      const amp = 0.004 + 0.028 * Math.pow(hang, 1.3);
      // se recoge un poco hacia abajo (gravedad)
      const gather = 1 - 0.12 * Math.pow(hang, 1.5) * (v > top ? 1 : 0.6);
      const hem = 0.025 * noise2(u * 5, 11.3) * Math.pow(hang, 3);
      const x = P.x + nx * fold * amp + nx * 0.006;
      const y = P.y + ny * fold * amp - hem;
      pos.push(x * side, y, zc + zu * gather + fold * amp * 0.25);
      uv.push(zu, v * len);
    }
  }
  const R = nu + 1;
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * R + i, b = a + 1, c = a + R, d = c + 1;
      side > 0 ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
