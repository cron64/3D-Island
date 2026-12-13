import * as THREE from 'three';

/**
 * WorldQuery — consultas rápidas del mundo real para el juego (CPU):
 *  - groundAt(x,z): altura caminable (terreno analítico de las islas + tablones de muelles)
 *  - surfaceAt(x,z): { y, kind: 'terrain' | 'dock' | 'water' }
 *  - colliders: rocas, troncos de palmera y cabañas en una rejilla espacial
 * Todo se deriva de las islas existentes (IslandSystem); no hay posiciones inventadas.
 */
export class WorldQuery {
  constructor(islands, water) {
    this.islands = islands;
    this.water = water;
    this.cell = 8;
    this.grid = new Map();
    this.docks = [];
    this._v = new THREE.Vector3();
    this._build();
  }

  _build() {
    for (const isl of this.islands.islands) {
      isl.updateMatrixWorld(true);
      const m = isl.matrixWorld;
      for (const c of isl.colliders || []) {
        const p = this._v.set(c.x, 0, c.z).applyMatrix4(m);
        this._addCollider({ x: p.x, z: p.z, r: c.r, kind: c.kind, island: isl, y: (c.y ?? 0) + isl.position.y, sr: c.sr ?? 0 });
      }
      const di = isl.dockInfo;
      if (di) {
        const s = di.start.clone().applyMatrix4(m);
        const dir = di.dir.clone().transformDirection(m).setY(0).normalize();
        this.docks.push({ island: isl, start: s, dir, length: di.length, halfWidth: 0.95, deckY: di.deckY + 0.025 + isl.position.y });
      }
    }
  }

  _key(ix, iz) { return ix * 73856093 ^ iz * 19349663; }
  _addCollider(c) {
    const r = c.r, s = this.cell;
    for (let ix = Math.floor((c.x - r) / s); ix <= Math.floor((c.x + r) / s); ix++)
      for (let iz = Math.floor((c.z - r) / s); iz <= Math.floor((c.z + r) / s); iz++) {
        const k = this._key(ix, iz);
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(c);
      }
  }

  collidersNear(x, z) { return this.grid.get(this._key(Math.floor(x / this.cell), Math.floor(z / this.cell))) || []; }

  /** Resuelve la penetración de un círculo (x,z,r) contra los colisionadores. */
  resolveCircle(p, r) {
    for (let it = 0; it < 2; it++) {
      for (const c of this.collidersNear(p.x, p.z)) {
        const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = c.r + r;
        if (d < min && d > 1e-5) { p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min; }
      }
    }
    return p;
  }

  blocked(x, z, r) {
    for (const c of this.collidersNear(x, z)) if (Math.hypot(x - c.x, z - c.z) < c.r + r) return true;
    return false;
  }

  /**
   * Oclusión de cámara: recorre el segmento sujeto -> cámara y devuelve la
   * fracción (0..1) hasta el primer volumen sólido (arbusto, roca, cabaña).
   */
  cameraClearance(from, to) {
    const N = 10;
    for (let i = 1; i <= N; i++) {
      const t = i / N, x = from.x + (to.x - from.x) * t, y = from.y + (to.y - from.y) * t, z = from.z + (to.z - from.z) * t;
      for (const c of this.collidersNear(x, z)) {
        if (!c.sr) continue;
        const fx = from.x - c.x, fy = from.y - c.y, fz = from.z - c.z;
        if (fx * fx + fy * fy + fz * fz < c.sr * c.sr) continue; // el sujeto ya está dentro: ignorar
        const dx = x - c.x, dy = y - c.y, dz = z - c.z;
        if (dx * dx + dy * dy + dz * dz < c.sr * c.sr) return Math.max(0.12, (i - 1) / N);
      }
    }
    return 1;
  }

  dockAt(x, z) {
    for (const d of this.docks) {
      const rx = x - d.start.x, rz = z - d.start.z;
      const along = rx * d.dir.x + rz * d.dir.z, across = rx * d.dir.z - rz * d.dir.x;
      if (along >= -0.1 && along <= d.length + 0.1 && Math.abs(across) <= d.halfWidth) return d;
    }
    return null;
  }

  terrainAt(x, z) { return this.islands.heightAt(x, z); }

  surfaceAt(x, z) {
    const t = this.terrainAt(x, z);
    const d = this.dockAt(x, z);
    if (d && d.deckY > t) return { y: d.deckY, kind: 'dock', dock: d };
    if (t === -Infinity || t < this.water.waterLevel - 0.02) return { y: Number.isFinite(t) ? t : -16, kind: 'water' };
    return { y: t, kind: 'terrain' };
  }

  groundAt(x, z) { return this.surfaceAt(x, z).y; }

  /** Isla que contiene (x,z) (o la más cercana dentro de `margin` metros de su costa). */
  islandAt(x, z, margin = 0) {
    let best = null, bd = Infinity;
    for (const isl of this.islands.islands) {
      const d = Math.hypot(x - isl.position.x, z - isl.position.z) - isl.opts.radius;
      if (d < margin && d < bd) { bd = d; best = isl; }
    }
    return best;
  }

  /** Distancia aproximada a la costa de una isla (negativa dentro). */
  shoreDistance(isl, x, z) { return Math.hypot(x - isl.position.x, z - isl.position.z) - isl.opts.radius; }
}
