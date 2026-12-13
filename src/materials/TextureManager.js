import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { TEXTURE_ROOT, TEXTURE_SETS, MAP_COLOR_SPACE, MAX_ANISOTROPY, HDRI } from './TextureConfig.js';

/**
 * TextureManager — carga asíncrona con caché.
 *  - Una sola instancia de THREE.Texture por archivo (compartida por todos los materiales).
 *  - El objeto Texture se devuelve al instante y se rellena al terminar la descarga,
 *    así la escena se construye sin esperar (los materiales se actualizan solos).
 *  - Espacio de color correcto por tipo de mapa, RepeatWrapping, mipmaps y anisotropía.
 *  - La escala de repetición NO se guarda en la textura (sería global): los
 *    materiales aplican su propia escala UV por uniform (ver MaterialUtils).
 */
export class TextureManager {
  constructor(renderer, { baseUrl = TEXTURE_ROOT } = {}) {
    this.renderer = renderer;
    this.baseUrl = baseUrl;
    this.loader = new THREE.TextureLoader();
    this.cache = new Map();
    this.pending = new Set();
    this.anisotropy = Math.min(MAX_ANISOTROPY, renderer?.capabilities.getMaxAnisotropy() ?? 1);
    this.stats = { requested: 0, loaded: 0, failed: 0, bytes: 0 };
  }

  /** Textura individual. kind: 'diff' | 'nor_gl' | 'arm' | 'opacity'. */
  load(url, kind = 'diff') {
    if (this.cache.has(url)) return this.cache.get(url);
    this.stats.requested++;
    let done;
    const p = new Promise((r) => (done = r));
    const tex = this.loader.load(
      url,
      () => { this.stats.loaded++; this.pending.delete(p); done(tex); },
      undefined,
      (err) => { this.stats.failed++; console.error('[TextureManager] no se pudo cargar', url, err); this.pending.delete(p); done(tex); }
    );
    tex.name = url;
    tex.colorSpace = MAP_COLOR_SPACE[kind] === 'srgb' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = this.anisotropy;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    this.pending.add(p);
    this.cache.set(url, tex);
    return tex;
  }

  /** Set PBR completo por id de TextureConfig. */
  getSet(id) {
    const cfg = TEXTURE_SETS[id];
    if (!cfg) throw new Error(`[TextureManager] set desconocido: ${id}`);
    const dir = this.baseUrl + cfg.path + '/';
    return {
      id,
      size: cfg.size,
      map: this.load(dir + 'diff.jpg', 'diff'),
      normalMap: this.load(dir + 'nor_gl.jpg', 'nor_gl'),
      armMap: this.load(dir + 'arm.jpg', 'arm'),
      opacityMap: cfg.opacity ? this.load(dir + 'opacity.jpg', 'opacity') : null,
    };
  }

  /** HDRI equirectangular -> { texture (para fondo), envMap (PMREM) }. */
  async loadHDRI(url = this.baseUrl.replace(/textures\/$/, '') + HDRI.path) {
    if (this.cache.has(url)) return this.cache.get(url);
    const p = new RGBELoader().loadAsync(url).then((tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      return tex;
    });
    this.cache.set(url, p);
    return p;
  }

  /** Resuelve cuando todas las texturas pedidas hasta ahora están cargadas. */
  async ready() {
    while (this.pending.size) await Promise.all([...this.pending]);
  }

  dispose() {
    for (const t of this.cache.values()) t?.dispose?.();
    this.cache.clear();
  }
}
