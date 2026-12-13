import GUI from 'lil-gui';
import { WaterDebug } from './WaterDebug.js';
import { sceneStats } from '../materials/MaterialUtils.js';

/**
 * Panel global (lil-gui): Boat / Islands / Water / Lighting / Materials / Presets / Debug.
 * Todos los cambios de material pasan por MaterialManager (globales por preset).
 */
export class WorldDebug {
  constructor({ renderer, scene, water, env, materials, boat, islands, cameraPresets, onPreset }) {
    const gui = (this.gui = new GUI({ title: 'Tropical Exploration World' }));
    this.ctx = { renderer, scene, water, env, materials, boat, islands };
    const M = materials;

    // ------------------------------------------------------------------ Boat
    const bp = boat.mats.params;
    const boatUI = (this.boatUI = {
      woodRoughness: M.presets['Weathered Wood'].roughness,
      normalStrength: bp.normalStrength,
      paintWear: bp.paintWear,
      turquoiseIntensity: bp.turquoiseIntensity,
      algae: bp.algae,
      metalRoughness: M.presets['Aged Metal'].roughness,
      fabricRoughness: M.presets['Natural Linen'].roughness,
      floating: boat.autoFloat,
      showFloatPoints: false,
    });
    const fb = gui.addFolder('Boat');
    fb.add(boatUI, 'woodRoughness', 0.2, 1.5, 0.01).onChange((v) => { M.update('Weathered Wood', { roughness: v }); M.update('Natural Wood', { roughness: v * 0.95 }); bp.woodRoughness = v; boat.mats.apply(); });
    fb.add(boatUI, 'normalStrength', 0, 2.5, 0.01).onChange((v) => { bp.normalStrength = v; boat.mats.apply(); for (const n of ['Weathered Wood', 'Natural Wood', 'Hemp Rope']) M.update(n, { normalScale: v }); });
    fb.add(boatUI, 'paintWear', 0, 1, 0.01).onChange((v) => { bp.paintWear = v; boat.mats.apply(); });
    fb.add(boatUI, 'turquoiseIntensity', 0, 1.5, 0.01).onChange((v) => { bp.turquoiseIntensity = v; boat.mats.apply(); });
    fb.add(boatUI, 'algae', 0, 1.5, 0.01).onChange((v) => { bp.algae = v; boat.mats.apply(); });
    fb.add(boatUI, 'metalRoughness', 0.05, 1, 0.01).onChange((v) => M.update('Aged Metal', { roughness: v }));
    fb.add(boatUI, 'fabricRoughness', 0.3, 1, 0.01).onChange((v) => M.update('Natural Linen', { roughness: v }));
    fb.add(boatUI, 'floating').name('float on waves').onChange((v) => (boat.autoFloat = v));
    fb.add(boatUI, 'showFloatPoints').name('float points / COM').onChange((v) => boat.setDebugHelpers(v));

    // ------------------------------------------------------------------ Islands
    const tu = islands.terrainUniforms;
    const isl = (this.islandUI = {
      sandScale: M.presets['Tropical Sand'].tileSize,
      rockRoughness: M.presets['Coastal Rock'].roughness,
      vegetationDensity: 1,
      terrainVariation: tu.uTerrainVariation.value,
      textureScale: tu.uIslandTexScale.value,
      wind: islands.params.wind,
    });
    const fi = gui.addFolder('Islands');
    fi.add(isl, 'sandScale', 0.5, 6, 0.05).name('sand scale (m)').onChange((v) => M.update('Tropical Sand', { tileSize: v }));
    fi.add(isl, 'rockRoughness', 0.3, 1.5, 0.01).onChange((v) => { M.update('Coastal Rock', { roughness: v }); tu.uRockRough.value = v; });
    fi.add(isl, 'vegetationDensity', 0, 1, 0.01).onChange((v) => islands.setVegetationDensity(v));
    fi.add(isl, 'terrainVariation', 0, 2, 0.01).onChange((v) => (tu.uTerrainVariation.value = v));
    fi.add(isl, 'textureScale', 0.3, 3, 0.01).name('texture scale').onChange((v) => (tu.uIslandTexScale.value = 1 / v));
    fi.add(isl, 'wind', 0, 3, 0.01).onChange((v) => islands.setWind(v));

    // ------------------------------------------------------------------ Water
    const wp = water.params;
    const fw = gui.addFolder('Water');
    fw.add(wp, 'transparency', 0, 1, 0.01);
    fw.add(wp, 'causticsIntensity', 0, 5, 0.01).name('caustics');
    fw.add(wp, 'waveAmplitude', 0, 0.6, 0.005);
    fw.add(wp, 'reflectionStrength', 0, 1.5, 0.01);
    this.waterDebug = new WaterDebug(water, { parent: fw });

    // ------------------------------------------------------------------ Lighting
    const lp = env.params;
    const fl = gui.addFolder('Lighting');
    const apply = () => env.applyLighting();
    fl.add(lp, 'sunIntensity', 0, 6, 0.01).name('sun').onChange(apply);
    fl.add(lp, 'ambient', 0, 2, 0.01).onChange(apply);
    fl.add(lp, 'environment', 0, 2, 0.01).name('HDRI environment').onChange(apply);
    fl.add(lp, 'shadowStrength', 0, 1, 0.01).onChange(apply);
    fl.add(lp, 'shadowSoftness', 0, 8, 0.1).onChange(apply);
    fl.add(lp, 'exposure', 0.2, 2.5, 0.01).onChange(apply);

    // ------------------------------------------------------------------ Materials (presets globales)
    const fm = gui.addFolder('Materials (global presets)');
    for (const name of Object.keys(M.presets)) {
      const P = M.presets[name], f = fm.addFolder(name);
      const ui = { color: typeof P.color === 'string' ? P.color : '#' + P.color.getHexString() };
      f.addColor(ui, 'color').onChange((v) => M.update(name, { color: v }));
      for (const [k, lo, hi] of [['saturation', 0, 2], ['brightness', 0, 3], ['roughness', 0, 1.5], ['metalness', 0, 1], ['normalScale', 0, 3], ['aoIntensity', 0, 1.5], ['tileSize', 0.1, 6]])
        f.add(P, k, lo, hi, 0.01).onChange((v) => M.update(name, { [k]: v }));
      f.close();
    }
    fm.close();

    // ------------------------------------------------------------------ Presets
    this.defaults = {
      boat: { ...bp }, boatUI: { ...boatUI }, islandUI: { ...isl }, water: { ...wp }, light: { ...lp },
    };
    const fp = gui.addFolder('Presets');
    fp.add({ reset: () => this.resetAll() }, 'reset').name('Restaurar todo por defecto');
    fp.add({ reset: () => M.resetAll() }, 'reset').name('Restaurar solo materiales');

    // ------------------------------------------------------------------ Debug
    const fd = gui.addFolder('Debug');
    if (cameraPresets) {
      const cam = { view: Object.keys(cameraPresets)[0] };
      fd.add(cam, 'view', Object.keys(cameraPresets)).name('camera').onChange((k) => onPreset?.(cameraPresets[k]));
    }
    this.stats = { fps: 0, drawCalls: 0, triangles: 0, textures: 0 };
    fd.add(this.stats, 'fps').listen().disable();
    fd.add(this.stats, 'drawCalls').listen().disable();
    fd.add(this.stats, 'triangles').listen().disable();
    fd.add(this.stats, 'textures').listen().disable();
    fd.add({ log: () => console.table(sceneStats(scene)) }, 'log').name('log scene stats');
    fd.close();

    [fb, fi, fw, fl].forEach((f) => f.close());
    if (innerWidth < 700) gui.close();
    this._frames = 0;
    this._t = performance.now();
  }

  resetAll() {
    const { materials, boat, islands, water, env } = this.ctx;
    materials.resetAll();
    Object.assign(boat.mats.params, this.defaults.boat); boat.mats.apply();
    Object.assign(this.boatUI, this.defaults.boatUI);
    boat.autoFloat = this.boatUI.floating; boat.setDebugHelpers(false);
    Object.assign(this.islandUI, this.defaults.islandUI);
    const tu = islands.terrainUniforms;
    tu.uTerrainVariation.value = this.islandUI.terrainVariation; tu.uIslandTexScale.value = 1 / this.islandUI.textureScale; tu.uRockRough.value = 1;
    islands.setVegetationDensity(1); islands.setWind(this.islandUI.wind);
    Object.assign(water.params, this.defaults.water);
    Object.assign(env.params, this.defaults.light); env.applyLighting();
    this.gui.controllersRecursive().forEach((c) => c.updateDisplay());
  }

  tick() {
    this._frames++;
    const now = performance.now();
    if (now - this._t > 500) {
      this.stats.fps = Math.round((this._frames * 1000) / (now - this._t));
      const info = this.ctx.renderer.info;
      this.stats.drawCalls = info.render.calls;
      this.stats.triangles = info.render.triangles;
      this.stats.textures = info.memory.textures;
      this._frames = 0; this._t = now;
    }
  }
}
