import { TextureManager } from './TextureManager.js';
import { PBRMaterialFactory } from './PBRMaterialFactory.js';
import { MaterialRegistry } from './MaterialRegistry.js';
import { MATERIAL_PRESETS, cloneDefaults } from './MaterialPresets.js';

/**
 * MaterialManager — punto de entrada del sistema global de materiales PBR.
 *
 *   const materials = new MaterialManager(renderer, water.uniforms);
 *   const wood  = materials.get('Weathered Wood');                 // compartido
 *   const plank = materials.get('Weathered Wood', { tileSize: 0.9 }); // instancia propia
 *   materials.update('Weathered Wood', { roughness: 0.7 });  // global: llega a ambos
 *   materials.override(plank, { color: '#ffddaa' });         // solo esa instancia
 *   materials.reset('Weathered Wood');  materials.resetAll();
 *   await materials.ready();             // todas las texturas descargadas
 *
 * Reglas:
 *  - Sin overrides se devuelve SIEMPRE el mismo material por preset (menos
 *    programas y cambios de estado en la GPU).
 *  - Un override fija ese valor para esa instancia: los cambios globales de esa
 *    clave no la tocan; el resto de claves sí se actualizan.
 */
export class MaterialManager {
  constructor(renderer, sharedUniforms = {}) {
    this.textures = new TextureManager(renderer);
    this.factory = new PBRMaterialFactory(this.textures, sharedUniforms);
    this.registry = new MaterialRegistry();
    this.presets = {};
    for (const name of Object.keys(MATERIAL_PRESETS)) this.presets[name] = cloneDefaults(name);
    this.shared = new Map();
    this.listeners = new Set();
  }

  has(name) { return name in this.presets; }

  get(name, overrides = null) {
    if (!this.has(name)) throw new Error(`[MaterialManager] preset desconocido: ${name}`);
    const hasOv = overrides && Object.keys(overrides).length > 0;
    if (!hasOv && this.shared.has(name)) return this.shared.get(name);
    const values = { ...this.presets[name], ...(overrides || {}) };
    const mat = this.factory.create(values, hasOv ? `${name} (override)` : name);
    this.registry.register(name, mat, overrides || {});
    if (!hasOv) this.shared.set(name, mat);
    return mat;
  }

  /** Cambio global del preset: actualiza todos sus materiales. */
  update(name, values) {
    Object.assign(this.presets[name], values);
    for (const e of this.registry.entries(name)) {
      const merged = { ...this.presets[name], ...e.overrides };
      const changed = {};
      for (const k of Object.keys(values)) if (!(k in e.overrides)) changed[k] = merged[k];
      this.factory.applyValues(e.material, changed);
    }
    this.listeners.forEach((fn) => fn(name, values));
  }

  /** Override por instancia (el material no puede ser el compartido). */
  override(material, values) {
    const e = this.registry.entryOf(material);
    if (!e) throw new Error('[MaterialManager] material no registrado');
    if (this.shared.get(e.presetName) === material)
      throw new Error('[MaterialManager] el material compartido no admite overrides; usa get(name, overrides)');
    Object.assign(e.overrides, values);
    this.factory.applyValues(material, values);
  }

  /** Quita overrides de una instancia (vuelve a seguir al preset). */
  clearOverride(material, keys = null) {
    const e = this.registry.entryOf(material);
    if (!e) return;
    for (const k of keys ?? Object.keys(e.overrides)) delete e.overrides[k];
    this.factory.applyValues(material, { ...this.presets[e.presetName], ...e.overrides });
  }

  reset(name) { this.update(name, cloneDefaults(name)); }
  resetAll() { for (const n of Object.keys(this.presets)) this.reset(n); }

  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  ready() { return this.textures.ready(); }
}

export { MATERIAL_PRESETS };
