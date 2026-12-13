import GUI from 'lil-gui';

/**
 * Panel lil-gui: todos los parámetros del agua editables en tiempo real.
 * Edita water.params (TropicalWater los sincroniza a los uniforms cada frame).
 */
export class WaterDebug {
  constructor(water, { cameraPresets = {}, onPreset, extra, parent = null } = {}) {
    const p = water.params;
    this.gui = parent ? parent.addFolder('Water (avanzado)') : new GUI({ title: 'Tropical Water' });
    if (parent) this.gui.close();
    const gui = this.gui;

    const colors = gui.addFolder('Water Colors');
    colors.addColor(p, 'waterColor');
    colors.addColor(p, 'shallowWaterColor');
    colors.addColor(p, 'turquoiseColor');
    colors.addColor(p, 'midWaterColor');
    colors.addColor(p, 'deepWaterColor');
    colors.addColor(p, 'darkDeepWaterColor');
    colors.addColor(p, 'highlightColor').name('sunlightHighlights');
    colors.close();

    const waves = gui.addFolder('Waves');
    waves.add(p, 'waveSpeed', 0, 3, 0.01);
    waves.add(p, 'waveAmplitude', 0, 0.6, 0.005);
    waves.add(p, 'waveFrequency', 0.2, 3, 0.01);
    waves.add(p, 'waveDirection', 0, 360, 1);
    waves.add(p, 'waveScale', 0.3, 3, 0.01);
    waves.add(p, 'waveSteepness', 0, 1, 0.01);
    waves.add(p, 'shoreDamping', 0, 1, 0.01);
    waves.close();

    const caus = gui.addFolder('Caustics');
    caus.add(p, 'causticsIntensity', 0, 5, 0.01);
    caus.add(p, 'causticsScale', 0.05, 2, 0.01);
    caus.add(p, 'causticsSpeed', 0, 3, 0.01);
    caus.add(p, 'causticsContrast', 0.3, 5, 0.01);
    caus.add(p, 'causticsDistortion', 0, 2, 0.01);
    caus.add(p, 'causticsDispersion', 0, 1, 0.01);
    caus.add(p, 'causticsDepthFade', 0, 0.5, 0.005);
    caus.close();

    const tr = gui.addFolder('Transparency');
    tr.add(p, 'transparency', 0, 1, 0.01);
    tr.add(p, 'refractionStrength', 0, 2, 0.01);
    tr.add(p, 'reflectionStrength', 0, 1.5, 0.01);
    tr.add(p, 'fresnelPower', 1, 10, 0.1);
    tr.add(p, 'depthAbsorption', 0, 1, 0.005);
    tr.add(p, 'edgeSoftness', 0.01, 2, 0.01);
    tr.close();

    const sh = gui.addFolder('Shoreline');
    sh.add(p, 'foamIntensity', 0, 1.5, 0.01);
    sh.add(p, 'foamScale', 0.2, 4, 0.01);
    sh.add(p, 'foamSpeed', 0, 3, 0.01);
    sh.add(p, 'shorelineWidth', 0.2, 6, 0.01);
    sh.add(p, 'wetSandWidth', 0, 2, 0.01);
    sh.close();

    const sf = gui.addFolder('Surface');
    sf.add(p, 'normalStrength', 0, 2, 0.01);
    sf.add(p, 'detailScale', 0.2, 4, 0.01);
    sf.add(p, 'roughness', 0, 1, 0.01);
    sf.add(p, 'reflectivity', 0, 0.2, 0.001);
    sf.add(p, 'sunSpecular', 0, 3, 0.01);
    sf.close();

    const dbg = gui.addFolder('Debug');
    dbg.add(p, 'debugView', { Final: 0, Depth: 1, Thickness: 2, Normals: 3, Foam: 4, 'Caustics only': 5 });
    const q = { renderScale: water.refraction.renderScale };
    dbg.add(q, 'renderScale', 0.4, 1, 0.05).name('effectsResolution').onChange((v) => { water.refraction.renderScale = v; water.resize(); });
    if (Object.keys(cameraPresets).length) {
      const cam = { view: Object.keys(cameraPresets)[0] };
      dbg.add(cam, 'view', Object.keys(cameraPresets)).name('camera').onChange((k) => onPreset?.(cameraPresets[k]));
    }
    this.fps = { fps: 0 };
    dbg.add(this.fps, 'fps').listen().disable();
    dbg.close();
    extra?.(gui);

    if (!parent && innerWidth < 700) gui.close();
    this._frames = 0;
    this._t = performance.now();
  }

  tick() {
    this._frames++;
    const now = performance.now();
    if (now - this._t > 500) { this.fps.fps = Math.round((this._frames * 1000) / (now - this._t)); this._frames = 0; this._t = now; }
  }
}
