import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * BoatLantern — farol náutico antiguo (tipo "hurricane"):
 * base con depósito, globo de vidrio, 4 guardas de alambre curvadas,
 * chimenea con sombrerete, asa de alambre y llama con luz puntual.
 * Alto total ≈ 0.31 m.
 */
const lathe = (pts, seg = 24) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

export function buildLantern(mats) {
  const g = new THREE.Group();
  g.name = 'BoatLantern';
  const metal = [];
  metal.push(lathe([[0, 0], [0.068, 0], [0.072, 0.008], [0.07, 0.03], [0.062, 0.05], [0.058, 0.056], [0.0, 0.056]]));        // base/depósito
  metal.push(lathe([[0.0, 0.056], [0.03, 0.056], [0.032, 0.066], [0.0, 0.066]], 16));                                        // quemador
  metal.push(lathe([[0, 0.205], [0.046, 0.205], [0.062, 0.212], [0.06, 0.222], [0.03, 0.238], [0.024, 0.262], [0.04, 0.268], [0.042, 0.276], [0.0, 0.282]])); // chimenea y sombrerete
  metal.push(new THREE.TorusGeometry(0.052, 0.004, 6, 28).rotateX(Math.PI / 2).translate(0, 0.064, 0));
  metal.push(new THREE.TorusGeometry(0.049, 0.004, 6, 28).rotateX(Math.PI / 2).translate(0, 0.202, 0));
  // guardas
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const pts = [];
    for (let k = 0; k <= 10; k++) { const u = k / 10, r = 0.052 + 0.024 * Math.sin(u * Math.PI); pts.push(new THREE.Vector3(Math.cos(a) * r, 0.064 + u * 0.138, Math.sin(a) * r)); }
    metal.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.0032, 5));
  }
  metal.push(new THREE.TorusGeometry(0.072, 0.0032, 5, 28).rotateX(Math.PI / 2).translate(0, 0.133, 0));
  // asa
  const bail = new THREE.TorusGeometry(0.058, 0.0035, 6, 20, Math.PI);
  bail.translate(0, 0.27, 0);
  metal.push(bail);
  metal.push(new THREE.TorusGeometry(0.011, 0.003, 5, 10).translate(0, 0.33, 0));
  const metalGeo = mergeGeometries(metal.map((x) => { x = x.index ? x.toNonIndexed() : x; x.deleteAttribute('uv'); return x; }));
  // UV cilíndricas en metros para la textura de metal
  const p = metalGeo.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = Math.atan2(p.getZ(i), p.getX(i)) * 0.07; uv[i * 2 + 1] = p.getY(i); }
  metalGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const m = new THREE.Mesh(metalGeo, mats.metal);
  m.castShadow = true;
  g.add(m);

  const glass = new THREE.Mesh(lathe([[0.03, 0.068], [0.05, 0.09], [0.058, 0.135], [0.05, 0.18], [0.034, 0.202]], 28), mats.glass);
  glass.renderOrder = 2;
  g.add(glass);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8).scale(1, 2.1, 1).translate(0, 0.086, 0), mats.flame);
  g.add(flame);
  const light = new THREE.PointLight('#ffb766', 0.35, 2.5, 2);
  light.position.set(0, 0.09, 0);
  g.add(light);
  g.userData.light = light;
  return g;
}
