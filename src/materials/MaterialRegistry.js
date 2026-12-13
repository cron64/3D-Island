/**
 * MaterialRegistry — qué materiales usan cada preset y con qué overrides.
 * Permite que un cambio global llegue a todos los usuarios del preset
 * respetando los valores sobrescritos por instancia.
 */
export class MaterialRegistry {
  constructor() {
    this.byPreset = new Map(); // nombre -> Set<{ material, overrides }>
    this.byMaterial = new WeakMap();
  }
  register(presetName, material, overrides = {}) {
    if (!this.byPreset.has(presetName)) this.byPreset.set(presetName, new Set());
    const entry = { presetName, material, overrides: { ...overrides } };
    this.byPreset.get(presetName).add(entry);
    this.byMaterial.set(material, entry);
    return entry;
  }
  entries(presetName) { return [...(this.byPreset.get(presetName) ?? [])]; }
  entryOf(material) { return this.byMaterial.get(material); }
  unregister(material) {
    const e = this.byMaterial.get(material);
    if (!e) return;
    this.byPreset.get(e.presetName)?.delete(e);
    this.byMaterial.delete(material);
  }
  /** Resumen: preset -> nº de materiales (compartido + overrides). */
  summary() {
    const out = {};
    for (const [k, set] of this.byPreset) out[k] = set.size;
    return out;
  }
}
