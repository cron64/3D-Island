import * as THREE from 'three';

/**
 * MaterialUtils — GLSL y utilidades compartidas por el sistema de materiales.
 */

// --------------------------------------------------------------- GLSL común
export const PBR_COMMON_GLSL = /* glsl */ `
float pbrLuma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 pbrGradeColor(vec3 c, float sat, float bright) {
  return max(mix(vec3(pbrLuma(c)), c, sat) * bright, 0.0);
}
float pbrHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float pbrNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(pbrHash(i), pbrHash(i + vec3(1,0,0)), f.x), mix(pbrHash(i + vec3(0,1,0)), pbrHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(pbrHash(i + vec3(0,0,1)), pbrHash(i + vec3(1,0,1)), f.x), mix(pbrHash(i + vec3(0,1,1)), pbrHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float pbrFbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * pbrNoise(p); p *= 2.03; a *= 0.5; } return s; }
`;

/** Triplanar: pesos y muestreo de albedo / ARM / normal (whiteout, Golus). */
export const TRIPLANAR_GLSL = /* glsl */ `
vec3 tpWeights(vec3 n) { vec3 w = pow(abs(n), vec3(4.0)); return w / (w.x + w.y + w.z); }
vec4 tpSample(sampler2D t, vec3 p, vec3 w) {
  return texture2D(t, p.zy) * w.x + texture2D(t, p.xz) * w.y + texture2D(t, p.xy) * w.z;
}
vec3 tpNormal(sampler2D t, vec3 p, vec3 nW, vec3 w, float strength) {
  vec3 tx = texture2D(t, p.zy).xyz * 2.0 - 1.0;
  vec3 ty = texture2D(t, p.xz).xyz * 2.0 - 1.0;
  vec3 tz = texture2D(t, p.xy).xyz * 2.0 - 1.0;
  tx.xy *= strength; ty.xy *= strength; tz.xy *= strength;
  tx = vec3(tx.xy + nW.zy, abs(tx.z) * nW.x);
  ty = vec3(ty.xy + nW.xz, abs(ty.z) * nW.y);
  tz = vec3(tz.xy + nW.xy, abs(tz.z) * nW.z);
  return normalize(tx.zyx * w.x + ty.xzy * w.y + tz.xyz * w.z);
}
/** Normal map proyectado en XZ (terreno casi horizontal) -> normal de mundo. */
vec3 xzNormal(sampler2D t, vec2 uv, vec3 nW, float strength) {
  vec3 tn = texture2D(t, uv).xyz * 2.0 - 1.0;
  tn.xy *= strength;
  return normalize(vec3(tn.x + nW.x, abs(tn.z) * nW.y, -tn.y + nW.z));
}
`;

export const SIDE = { front: THREE.FrontSide, back: THREE.BackSide, double: THREE.DoubleSide };

/** Convierte un valor de preset a THREE.Color (acepta hex o Color). */
export const toColor = (v, out = new THREE.Color()) => (v?.isColor ? out.copy(v) : out.set(v));

/** Asigna UVs en metros a una geometría proyectando sobre un plano/eje. */
export function boxProjectUVs(geometry, scale = 1) {
  const p = geometry.attributes.position, n = geometry.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }
    else if (ax >= az) { u = p.getZ(i); v = p.getY(i); }
    else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u * scale; uv[i * 2 + 1] = v * scale;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

/** Recorre un objeto y cuenta materiales/texturas/draw calls (para el informe de optimización). */
export function sceneStats(root) {
  const mats = new Set(), texs = new Set();
  let meshes = 0, instances = 0, tris = 0;
  root.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    meshes++;
    const count = o.isInstancedMesh ? o.count : 1;
    instances += count;
    const g = o.geometry, idx = g.index ? g.index.count : g.attributes.position.count;
    tris += (idx / 3) * count;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
      mats.add(m);
      for (const k in m) if (m[k]?.isTexture) texs.add(m[k]);
      const u = m.userData.twUniforms;
      if (u) for (const k in u) if (u[k].value?.isTexture) texs.add(u[k].value);
    });
  });
  return { meshes, instances, triangles: Math.round(tris), materials: mats.size, textures: texs.size };
}
