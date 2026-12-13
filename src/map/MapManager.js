import { WorldToMap } from './WorldToMap.js';
import { MAP_COLORS, drawBoat, drawPlayer, drawPoi, drawLabel } from './MapMarkers.js';

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (x) => Math.max(0, Math.min(1, x));
// paleta del proyecto (agua) + arena / vegetación / roca
const C = {
  shallow: hex('#E1F1DF'), shallow2: hex('#C1E2D7'), mid: hex('#91D4C7'), deep: hex('#79C5B9'), deeper: hex('#5fa89f'),
  wet: hex('#e4dcc1'), sand: hex('#f1e6c8'), soil: hex('#b9c99a'), green: hex('#93b384'), rock: hex('#bdb6a6'),
};

/**
 * MapManager — genera la carta base a partir de la geometría REAL de las islas
 * (altura analítica de IslandSystem, muelles, cabañas) en un canvas 2D una sola
 * vez, y dibuja encima, en tiempo real, la niebla de exploración, los puntos de
 * interés, la lancha y el personaje. Lo usan el minimapa y el mapa completo.
 * No se renderiza una segunda escena 3D.
 */
export class MapManager {
  constructor({ islands, world, exploration, boat, config }) {
    this.islands = islands;
    this.world = world;
    this.exp = exploration;
    this.boat = boat;
    this.cfg = config.map;
    this.bounds = exploration.discovery.bounds;
    this.w2m = new WorldToMap(this.bounds);
    this.chart = this._buildChart(Math.min(1024, Math.round(this.bounds.size * 2.4)));
    this.fogCanvas = document.createElement('canvas');
    this.fogCanvas.width = this.fogCanvas.height = exploration.discovery.n;
    this._fogVersion = -1;
  }

  /** Altura combinada sin asignaciones (las islas solo tienen rotación en Y). */
  _height(x, z) {
    let h = -16;
    for (const isl of this.islands.islands) {
      const lx0 = x - isl.position.x, lz0 = z - isl.position.z;
      const R = isl.opts.radius * isl.opts.shelf;
      if (lx0 * lx0 + lz0 * lz0 > R * R) continue;
      const a = -isl.rotation.y, c = Math.cos(a), s = Math.sin(a);
      const lx = lx0 * c + lz0 * s, lz = -lx0 * s + lz0 * c;
      h = Math.max(h, isl.heightAt(lx, lz) + isl.position.y);
    }
    return h;
  }

  _buildChart(res) {
    const t0 = performance.now();
    const cv = document.createElement('canvas');
    cv.width = cv.height = res;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(res, res), D = img.data;
    const b = this.bounds, px = b.size / res;
    const H = new Float32Array(res * res);
    for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) H[j * res + i] = this._height(b.minX + (i + 0.5) * px, b.minZ + (j + 0.5) * px);
    const rocky = (x, z) => { const isl = this.world.islandAt(x, z, 1); return isl?.opts.rocky; };
    const contours = [-1, -3, -7];
    for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
      const k = j * res + i, h = H[k];
      let col;
      if (h < 0) {
        const d = -h;
        col = d < 1 ? mix(C.shallow, C.shallow2, d) : d < 3 ? mix(C.shallow2, C.mid, (d - 1) / 2) : d < 8 ? mix(C.mid, C.deep, (d - 3) / 5) : mix(C.deep, C.deeper, clamp01((d - 8) / 8));
      } else {
        const x = b.minX + (i + 0.5) * px, z = b.minZ + (j + 0.5) * px;
        col = h < 0.3 ? mix(C.wet, C.sand, h / 0.3) : h < 1.1 ? C.sand : mix(C.soil, C.green, clamp01((h - 1.1) / 3));
        if (h > 0.7 && rocky(x, z)) col = mix(col, C.rock, 0.75);
        // sombreado de relieve (luz del noroeste)
        const hx = H[k + 1 < H.length ? k + 1 : k] - h, hz = H[k + res < H.length ? k + res : k] - h;
        const shade = clamp01(0.5 + (-hx - hz) * 0.9);
        col = mix(col, [0, 0, 0], (0.5 - shade) * 0.25);
      }
      // isobatas y línea de costa
      const r = H[k + 1 < H.length ? k + 1 : k], d2 = H[k + res < H.length ? k + res : k];
      let line = 0;
      if ((h >= 0) !== (r >= 0) || (h >= 0) !== (d2 >= 0)) line = 0.55;
      else for (const c of contours) if ((h >= c) !== (r >= c) || (h >= c) !== (d2 >= c)) line = Math.max(line, 0.16);
      if (line) col = mix(col, hex(MAP_COLORS.ink), line);
      // grano de papel
      const g = ((i * 12.9898 + j * 78.233) % 1 + Math.sin(i * 0.7 + j * 1.3)) * 2;
      D[k * 4] = col[0] + g; D[k * 4 + 1] = col[1] + g; D[k * 4 + 2] = col[2] + g; D[k * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    // retícula cada 50 m
    ctx.strokeStyle = 'rgba(47,87,83,0.10)';
    ctx.lineWidth = 1;
    const step = 50 / px;
    const off = ((Math.ceil(b.minX / 50) * 50 - b.minX) / px);
    for (let g = off; g < res; g += step) { ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, res); ctx.stroke(); }
    const offz = ((Math.ceil(b.minZ / 50) * 50 - b.minZ) / px);
    for (let g = offz; g < res; g += step) { ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(res, g); ctx.stroke(); }
    // muelles (planta real)
    for (const d of this.world.docks) {
      const s = this.w2m.toUV(d.start.x, d.start.z), e = this.w2m.toUV(d.start.x + d.dir.x * d.length, d.start.z + d.dir.z * d.length);
      ctx.strokeStyle = '#8a6d4d'; ctx.lineWidth = Math.max(2, 1.9 / px); ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(s.u * res, s.v * res); ctx.lineTo(e.u * res, e.v * res); ctx.stroke();
    }
    // cabañas
    for (const isl of this.islands.islands) if (isl.hut) {
      const p = isl.hut.getWorldPosition(isl.hut.position.clone().set(0, 0, 0)), uv = this.w2m.toUV(p.x, p.z), s = 5 / px;
      ctx.save(); ctx.translate(uv.u * res, uv.v * res); ctx.rotate(-isl.hut.rotation.y - isl.rotation.y);
      ctx.fillStyle = '#c9a874'; ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 1;
      ctx.fillRect(-s / 2, -s / 2, s, s); ctx.strokeRect(-s / 2, -s / 2, s, s); ctx.restore();
    }
    this.chartBuildMs = performance.now() - t0;
    this.metersPerPixel = px;
    return cv;
  }

  _updateFog() {
    const D = this.exp.discovery;
    if (D.fogVersion === this._fogVersion) return;
    this._fogVersion = D.fogVersion;
    // campo suavizado (dos pasadas de caja 3×3) => bordes de niebla suaves al escalar
    const n = D.n;
    let a = Float32Array.from(D.fog), t = new Float32Array(n * n);
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        let s = 0;
        for (let o = -1; o <= 1; o++) s += a[j * n + Math.min(n - 1, Math.max(0, i + o))];
        t[j * n + i] = s / 3;
      }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        let s = 0;
        for (let o = -1; o <= 1; o++) s += t[Math.min(n - 1, Math.max(0, j + o)) * n + i];
        a[j * n + i] = s / 3;
      }
    }
    const ctx = this.fogCanvas.getContext('2d'), img = ctx.createImageData(n, n);
    const [r, g, b] = hex('#eae4d2');
    for (let i = 0; i < n * n; i++) {
      const v = Math.min(1, Math.max(0, (a[i] - 0.15) / 0.6));
      img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 232 * (1 - v);
    }
    ctx.putImageData(img, 0, 0);
  }

  /**
   * Dibuja el mapa en un contexto con una vista (WorldToMap.view).
   * opts: { width, height, markerScale, labels, legendStates }
   */
  draw(ctx, view, { width, height, markerScale = 1, labels = true, fog = true } = {}) {
    const b = this.bounds;
    ctx.save();
    ctx.fillStyle = fog ? '#eae4d2' : 'rgb(95,168,159)'; // fuera de la carta: sin explorar
    ctx.fillRect(0, 0, width, height);
    // carta base: transformar el canvas para que (minX,minZ) caiga donde toca
    ctx.save();
    const o = view.toScreen(b.minX, b.minZ);
    ctx.translate(o.x, o.y);
    ctx.rotate(view.rotation);
    const s = (view.scale * b.size) / this.chart.width;
    ctx.scale(s, s);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.chart, 0, 0);
    if (fog) {
      this._updateFog();
      ctx.scale(this.chart.width / this.fogCanvas.width, this.chart.width / this.fogCanvas.width);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.fogCanvas, 0, 0);
    }
    ctx.restore();

    const D = this.exp.discovery, E = this.exp;
    // etiquetas de islas (solo descubiertas)
    for (const isl of this.islands.islands) {
      const st = E.islandState(isl);
      if (st === 'undiscovered') continue;
      const p = view.toScreen(isl.position.x, isl.position.z + isl.opts.radius * 1.25);
      if (labels) drawLabel(ctx, p.x, p.y, (st === 'visited' ? '✓ ' : '') + isl.userData.displayName, { size: Math.round(11 * markerScale + 1), state: st });
      if (st === 'discovered' && fog) {
        // contorno discontinuo de una isla vista pero no visitada
        const c = view.toScreen(isl.position.x, isl.position.z);
        ctx.save(); ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(47,87,83,0.45)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(c.x, c.y, isl.opts.radius * view.scale * 1.05, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }
    }
    // puntos de interés
    for (const poi of E.pois.list) {
      const st = D.state(poi.id);
      if (st === 'undiscovered') continue;
      const p = view.toScreen(poi.position.x, poi.position.z);
      if (p.x < -20 || p.y < -20 || p.x > width + 20 || p.y > height + 20) continue;
      drawPoi(ctx, p.x, p.y, poi.type, st, markerScale);
    }
    // lancha y personaje
    const bp = view.toScreen(this.boat.position.x, this.boat.position.z);
    drawBoat(ctx, bp.x, bp.y, WorldToMap.screenAngle(this.boat.heading) + view.rotation, markerScale * Math.max(0.8, Math.min(1.6, view.scale * 0.5)));
    if (E.mode !== 'boat') {
      const pp = view.toScreen(E.player.position.x, E.player.position.z);
      drawPlayer(ctx, pp.x, pp.y, WorldToMap.screenAngle(E.player.heading) + view.rotation, markerScale);
    }
    ctx.restore();
  }
}
