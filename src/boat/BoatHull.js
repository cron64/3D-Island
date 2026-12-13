import * as THREE from 'three';
import { ensureOutward, sweepProfile, roundedRect } from '../utils/sweep.js';

/**
 * BoatHull — casco procedural a partir de secciones transversales.
 *
 * Ejes: X = manga (ancho), Y = puntal (alto, 0 = fondo de la quilla), Z = eslora.
 * Proa en +Z, popa en -Z. Unidades en metros.
 *
 * El casco es tingladillo (lapstrake): 7 tablas por banda que se solapan;
 * cada tabla sobresale ~8 mm sobre la inferior (geometría real, no textura).
 * Se generan la piel exterior, la piel interior (espesor real), el canto
 * superior, el espejo de popa y la roda/quilla.
 */

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

export const HULL_DEFAULTS = {
  length: 4.2,          // eslora total (incluida la roda)
  beam: 1.6,            // manga total (incluidas las regalas)
  height: 0.85,         // puntal total (quilla -> tope de la roda)
  sternZ: -2.02,        // espejo de popa
  bowZ: 2.03,           // proa del casco (la roda sobresale hasta 2.10)
  maxBeamT: 0.44,       // estación de manga máxima
  transomFrac: 0.4,     // ancho del espejo respecto a la manga
  sheerMid: 0.6,        // altura de la borda en el centro
  sheerBow: 0.75,       // altura de la borda en la proa
  sheerStern: 0.67,     // altura de la borda en la popa
  strakes: 7,           // tablas por banda
  lap: 0.008,           // solape del tingladillo (m)
  thickness: 0.022,     // espesor de la tablazón (m)
  waterline: 0.2,       // calado de diseño (m sobre el fondo)
  paintLine: 0.3,      // línea de pintura turquesa
};

export class HullShape {
  constructor(opts = {}) {
    Object.assign(this, HULL_DEFAULTS, opts);
    this.halfBeam = this.beam / 2 - 0.035; // la regala añade ~3.5 cm por banda
    this._sectionCache = new Map();
  }

  z(t) { return lerp(this.sternZ, this.bowZ, t); }
  tAtZ(z) { return (z - this.sternZ) / (this.bowZ - this.sternZ); }

  /** Semi-manga en la borda para la estación t. Popa redondeada con espejo, proa afilada. */
  beamAt(t) {
    const m = this.maxBeamT;
    if (t <= m) {
      const d = (m - t) / m;
      return this.halfBeam * lerp(this.transomFrac, 1, Math.pow(Math.max(0, 1 - Math.pow(d, 2.3)), 0.5));
    }
    const d = (t - m) / (1 - m);
    return this.halfBeam * (1 - Math.pow(d, 1.85)) * (1 - 0.06 * d);
  }

  /** Arrufo (altura de la borda). */
  sheerAt(t) {
    return this.sheerMid
      + (this.sheerBow - this.sheerMid) * Math.pow(sstep(0.5, 1.0, t), 1.5)
      + (this.sheerStern - this.sheerMid) * sstep(0.42, 0.0, t);
  }

  /** Línea de quilla (fondo), con lanzamiento en proa y algo de arrufo en popa. */
  keelAt(t) {
    return 0.0 + 0.36 * Math.pow(sstep(0.62, 1.0, t), 1.7) + 0.09 * Math.pow(sstep(0.3, 0.0, t), 1.4);
  }

  /** 0 = sección en U redondeada (centro), 1 = sección en V (proa). */
  vness(t) { return Math.max(sstep(0.55, 0.98, t), 0.35 * sstep(0.25, 0.0, t)); }

  /**
   * Media sección exterior suave (sin tingladillo) desde la quilla (g=0)
   * hasta la borda (g=1), muestreada por longitud de arco.
   * Devuelve [{x, y, nx, ny, g}] y la longitud de la curva (m).
   */
  halfSection(t, n = 48) {
    const key = t.toFixed(5) + ':' + n;
    if (this._sectionCache.has(key)) return this._sectionCache.get(key);
    const U = [[0, 0], [0.45, 0.035], [0.8, 0.2], [0.96, 0.55], [1, 1]];
    const V = [[0, 0], [0.22, 0.16], [0.48, 0.4], [0.76, 0.7], [1, 1]];
    const v = this.vness(t), b = this.beamAt(t), k = this.keelAt(t), s = this.sheerAt(t);
    const ctrl = U.map((u, i) => new THREE.Vector3(lerp(u[0], V[i][0], v) * b, k + lerp(u[1], V[i][1], v) * (s - k), 0));
    const curve = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal');
    const pts = curve.getSpacedPoints(n);
    const len = curve.getLength();
    const out = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], c = pts[Math.min(n, i + 1)];
      let tx = c.x - a.x, ty = c.y - a.y;
      const l = Math.hypot(tx, ty) || 1;
      tx /= l; ty /= l;
      // normal exterior (perpendicular, apuntando hacia fuera/abajo)
      let nx = ty, ny = -tx;
      if (i === 0) { nx = 0; ny = -1; }
      return { x: p.x, y: p.y, nx, ny, g: i / n };
    });
    const res = { pts: out, length: len, beam: b, keel: k, sheer: s };
    this._sectionCache.set(key, res);
    return res;
  }

  /** Punto de la media sección para un g arbitrario (interpolado). */
  sectionPoint(t, g) {
    const { pts } = this.halfSection(t);
    const f = g * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), w = f - i;
    const a = pts[i], b = pts[i + 1];
    return { x: lerp(a.x, b.x, w), y: lerp(a.y, b.y, w), nx: lerp(a.nx, b.nx, w), ny: lerp(a.ny, b.ny, w) };
  }

  /** Desplazamiento del tingladillo para la fracción de contorno g. */
  lapOffset(g) {
    if (g < 0.02) return 0;
    const f = (g * this.strakes + 1e-4) % 1;
    return this.lap * (1 - f);
  }

  /** Semi-manga interior a la altura y (para bancos y plan). */
  innerHalfWidthAt(t, y) {
    const { pts } = this.halfSection(t);
    if (y <= pts[0].y) return 0;
    for (let i = 1; i < pts.length; i++) {
      if (pts[i].y >= y) {
        const a = pts[i - 1], b = pts[i], w = (y - a.y) / Math.max(1e-6, b.y - a.y);
        return Math.max(0, lerp(a.x, b.x, w) - this.thickness * 1.2);
      }
    }
    return Math.max(0, pts[pts.length - 1].x - this.thickness);
  }

  /** Estaciones con más densidad hacia la proa. */
  stations(n) { return Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return u < 0.5 ? u : 0.5 + (1 - Math.pow(1 - (u - 0.5) * 2, 1.25)) / 2; }); }
}

/** Muestras de contorno por tabla: el par 0.985/0.0 forma el escalón del tingladillo. */
function girthSamples(strakes) {
  const out = [0];
  const fs = [0.0, 0.03, 0.36, 0.7, 0.985];
  for (let s = 0; s < strakes; s++) for (const f of fs) { const g = (s + f) / strakes; if (g > 0.002) out.push(Math.min(1, g)); }
  out.push(1);
  return out;
}

/**
 * Construye la piel exterior + interior + canto superior.
 * Atributo aHull = (g contorno 0..1, t eslora 0..1, borde 0..1) para el shader de desgaste.
 */
export function buildHullGeometry(shape) {
  const ts = shape.stations(80);
  const gs = girthSamples(shape.strakes);
  const G = gs.length;
  const build = (inner) => {
    const pos = [], uv = [], hull = [], idx = [];
    const W = G * 2 - 1;
    for (const t of ts) {
      const sec = shape.halfSection(t);
      const z = shape.z(t);
      for (let side = -1; side <= 1; side += 2) {
        const order = side < 0 ? [...gs].reverse() : gs.slice(1);
        for (const g of order) {
          const p = shape.sectionPoint(t, g);
          let x = p.x, y = p.y;
          if (inner) {
            const th = shape.thickness * sstep(0.0, 0.1, sec.beam);
            x = Math.max(0, x - p.nx * th);
            y = y - p.ny * th;
          } else {
            const lap = shape.lapOffset(g) * sstep(0.0, 0.12, sec.beam);
            x += p.nx * lap; y += p.ny * lap;
          }
          pos.push(x * side, y, z);
          uv.push(z, g * sec.length * side);
          const f = (g * shape.strakes + 1e-4) % 1;
          const edge = Math.max(sstep(0.86, 1.0, g), inner ? 0 : sstep(0.1, 0.0, f) * 0.7, sstep(0.88, 1.0, t), sstep(0.06, 0.0, g), sstep(0.04, 0.0, t) * 0.8);
          hull.push(g, t, edge);
        }
      }
    }
    for (let i = 0; i < ts.length - 1; i++)
      for (let j = 0; j < W - 1; j++) {
        const a = i * W + j, b = a + 1, c = a + W, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('aHull', new THREE.Float32BufferAttribute(hull, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    // vértice de prueba: banda de estribor, mitad del contorno, estación central
    const test = Math.floor(ts.length / 2) * W + (G - 1) + Math.floor(G / 2);
    ensureOutward(geo, test, new THREE.Vector3(inner ? -1 : 1, 0, 0));
    return { geo, W };
  };

  const outer = build(false).geo;
  const inner = build(true).geo;

  // canto superior: une la última fila exterior con la interior a lo largo de la borda
  const rim = (() => {
    const pos = [], idx = [], uv = [], hull = [];
    for (const t of ts) {
      const z = shape.z(t), sec = shape.halfSection(t);
      const p = shape.sectionPoint(t, 1);
      const th = shape.thickness * sstep(0.0, 0.1, sec.beam);
      for (const side of [-1, 1]) {
        pos.push(p.x * side, p.y, z, Math.max(0, p.x - p.nx * th) * side, p.y - p.ny * th, z);
        uv.push(z, 0, z, th);
        hull.push(1, t, 1, 1, t, 1);
      }
    }
    for (let i = 0; i < ts.length - 1; i++) {
      const a = i * 4, b = a + 4;
      idx.push(a, b, a + 1, a + 1, b, b + 1); // babor
      idx.push(a + 2, a + 3, b + 2, a + 3, b + 3, b + 2); // estribor
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aHull', new THREE.Float32BufferAttribute(hull, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  })();

  return { outer, inner, rim, stations: ts };
}

/** Espejo de popa: tabla gruesa con la forma de la sección t=0. */
export function buildTransomGeometry(shape) {
  const sec = shape.halfSection(0, 32);
  const s = new THREE.Shape();
  const pts = sec.pts;
  s.moveTo(-pts[pts.length - 1].x, pts[pts.length - 1].y);
  for (let i = pts.length - 1; i >= 0; i--) s.lineTo(-pts[i].x, pts[i].y);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i].x, pts[i].y);
  s.lineTo(-pts[pts.length - 1].x, pts[pts.length - 1].y);
  const depth = 0.035;
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.008, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, shape.sternZ - depth + 0.004);
  // UV en metros: proyección frontal (XY) para la cara y lateral para el canto
  const p = g.attributes.position, uv = g.attributes.uv, hull = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    uv.setXY(i, p.getX(i), p.getY(i));
    const y = p.getY(i), top = sstep(sec.sheer - 0.06, sec.sheer, y);
    hull.set([y / sec.sheer, 0, Math.max(top, sstep(0.03, 0.0, Math.abs(Math.abs(p.getX(i)) - sec.beam)))], i * 3);
  }
  g.setAttribute('aHull', new THREE.BufferAttribute(hull, 3));
  return g;
}

/** Quilla + roda (pieza continua de madera maciza) y poste de popa. */
export function buildKeelGeometry(shape) {
  const pts = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    pts.push(new THREE.Vector3(0, shape.keelAt(t) - 0.018, shape.z(t)));
  }
  // roda: sube desde el pie de proa hasta por encima de la borda
  const kTop = shape.keelAt(1), top = shape.height;
  for (let i = 1; i <= 14; i++) {
    const u = i / 14, y = lerp(kTop, top, u);
    pts.push(new THREE.Vector3(0, y, shape.bowZ + 0.012 + 0.05 * Math.sin(u * Math.PI * 0.5) * (1 - u * 0.3)));
  }
  const keel = sweepProfile(pts, new THREE.Vector3(1, 0, 0), roundedRect(0.07, 0.05, 0.01, 2), { scaleFn: (u) => 1 + 0.25 * sstep(0.85, 1, u) });
  return keel;
}
