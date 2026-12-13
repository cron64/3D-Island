import { storage, STORAGE_KEYS } from '../navigation/NavigationConfig.js';

/**
 * IslandDiscovery — estados de exploración y persistencia (localStorage).
 *   'undiscovered' -> 'discovered' (se ve desde cerca) -> 'visited' (se llegó).
 * Incluye la niebla de exploración del mapa: una rejilla de celdas reveladas
 * alrededor de la trayectoria del usuario.
 */
export const STATES = ['undiscovered', 'discovered', 'visited'];

export class IslandDiscovery {
  constructor(bounds, { cellSize = 3 } = {}) {
    this.bounds = bounds; // { minX, minZ, size }
    this.cellSize = cellSize;
    this.n = Math.ceil(bounds.size / cellSize);
    this.fog = new Uint8Array(this.n * this.n); // 1 = revelado
    this.states = {}; // id -> estado
    this.listeners = [];
    this.fogVersion = 0;
    this._dirty = false;
    this._saveT = 0;
    this.load();
  }

  onChange(fn) { this.listeners.push(fn); }
  state(id) { return this.states[id] || 'undiscovered'; }

  setState(id, s, info) {
    const cur = this.state(id);
    if (STATES.indexOf(s) <= STATES.indexOf(cur)) return false;
    this.states[id] = s;
    this._dirty = true;
    this.listeners.forEach((fn) => fn(id, s, info));
    return true;
  }

  reveal(x, z, radius) {
    const { minX, minZ } = this.bounds, cs = this.cellSize, n = this.n;
    const i0 = Math.max(0, Math.floor((x - radius - minX) / cs)), i1 = Math.min(n - 1, Math.floor((x + radius - minX) / cs));
    const j0 = Math.max(0, Math.floor((z - radius - minZ) / cs)), j1 = Math.min(n - 1, Math.floor((z + radius - minZ) / cs));
    let changed = false;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * n + i;
      if (this.fog[k]) continue;
      const cx = minX + (i + 0.5) * cs, cz = minZ + (j + 0.5) * cs;
      if ((cx - x) ** 2 + (cz - z) ** 2 <= radius * radius) { this.fog[k] = 1; changed = true; }
    }
    if (changed) { this.fogVersion++; this._dirty = true; }
  }

  revealedFraction() { let c = 0; for (const v of this.fog) c += v; return c / this.fog.length; }

  update(dt) {
    this._saveT -= dt;
    if (this._dirty && this._saveT <= 0) { this.save(); this._saveT = 2; }
  }

  save() {
    // la niebla se guarda como bits en base64 (n² / 8 bytes)
    const bytes = new Uint8Array(Math.ceil(this.fog.length / 8));
    for (let i = 0; i < this.fog.length; i++) if (this.fog[i]) bytes[i >> 3] |= 1 << (i & 7);
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    storage.set(STORAGE_KEYS.exploration, { v: 1, n: this.n, cell: this.cellSize, states: this.states, fog: btoa(bin), t: Date.now() });
    this._dirty = false;
  }

  load() {
    const d = storage.get(STORAGE_KEYS.exploration);
    if (!d || d.v !== 1) return;
    this.states = d.states || {};
    if (d.n === this.n && d.cell === this.cellSize && d.fog) {
      const bin = atob(d.fog);
      for (let i = 0; i < this.fog.length; i++) this.fog[i] = (bin.charCodeAt(i >> 3) >> (i & 7)) & 1;
      this.fogVersion++;
    }
  }

  reset() {
    this.states = {};
    this.fog.fill(0);
    this.fogVersion++;
    storage.remove(STORAGE_KEYS.exploration);
    this.listeners.forEach((fn) => fn(null, 'reset'));
  }
}
