import * as THREE from 'three';
import { createWaterParams, createSharedUniforms, syncUniforms } from './WaterUniforms.js';
import { createWaterMaterial } from './WaterMaterial.js';
import { WaterWaves } from './WaterWaves.js';
import { WaterDepth, DEPTH_LAYER } from './WaterDepth.js';
import { WaterRefraction } from './WaterRefraction.js';
import { WaterReflections } from './WaterReflections.js';
import { WaterCaustics } from './WaterCaustics.js';
import { Shoreline } from './Shoreline.js';

/**
 * Malla de agua con detalle radial: celdas finas cerca de la cámara y
 * grandes en el horizonte. Sigue a la cámara (superficie continua e infinita).
 */
function createLodGrid(size, segments, centerDensity) {
  const g = new THREE.PlaneGeometry(2, 2, segments, segments);
  g.rotateX(-Math.PI / 2);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const p = g.attributes.position;
  const half = size / 2, a = centerDensity;
  const f = (v) => Math.sign(v) * Math.abs(v) * (a + (1 - a) * Math.abs(v) ** 3) * half;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, f(p.getX(i)), 0, f(p.getZ(i)));
  g.computeBoundingSphere();
  return { geometry: g, minCell: (a * size) / segments };
}

/**
 * TropicalWater — fachada del sistema de agua.
 *
 *   const water = new TropicalWater(renderer, { envScene });
 *   (la superficie vive en water.overlay, NO se añade a la escena)
 *   water.bake(scene);                       // tras crear islas/fondo
 *   loop: water.update(dt, camera, scene); water.render(scene, camera);
 *
 * API de consulta (para la lancha y otros componentes):
 *   water.getHeightAt(x, z)              -> y de la superficie
 *   water.getNormalAt(x, z, out?)        -> normal de la superficie
 *   water.getDepthAt(x, z)               -> profundidad (m), negativa en tierra
 *   water.getWaveDisplacement(x, z, t?)  -> desplazamiento Gerstner (Vector3)
 *   water.sampleSurface(x, z)            -> { height, normal, depth } (flotabilidad)
 */
export class TropicalWater {
  constructor(renderer, options = {}) {
    const {
      waterLevel = 0,
      size = 3000,
      segments = 256,
      centerDensity = 0.03,
      heightMapResolution = 512,
      heightMapWorldSize = 600,
      renderScale = 1,
      msaaSamples = 4,
      envScene = null,
      params = {},
    } = options;

    this.renderer = renderer;
    this.params = createWaterParams(params);
    this.uniforms = createSharedUniforms();
    this.uniforms.uWaterLevel.value = waterLevel;
    this.time = 0;

    this.waves = new WaterWaves(this.uniforms);
    this.depth = new WaterDepth(this.uniforms, { resolution: heightMapResolution, worldSize: heightMapWorldSize });
    this.refraction = new WaterRefraction(this.uniforms, { renderScale, samples: msaaSamples });
    this.reflections = new WaterReflections(this.uniforms);
    this.caustics = new WaterCaustics(this.uniforms);
    this.shoreline = new Shoreline(this.uniforms);

    const { geometry, minCell } = createLodGrid(size, segments, centerDensity);
    this.snap = minCell * 2;
    this.material = createWaterMaterial(this.uniforms);
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.position.y = waterLevel;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
    this.mesh.name = 'TropicalWaterSurface';
    this.overlay = new THREE.Scene(); // se dibuja después del pase opaco
    this.overlay.add(this.mesh);

    if (envScene) this.reflections.capture(renderer, envScene);
    this._tmp = new THREE.Vector3();
    this._tmpN = new THREE.Vector3();
    this._size = new THREE.Vector2();
    syncUniforms(this.params, this.uniforms);
    this.waves.update(this.params);
    this.resize();
  }

  get waterLevel() { return this.uniforms.uWaterLevel.value; }
  set waterLevel(v) { this.uniforms.uWaterLevel.value = v; this.mesh.position.y = v; }

  /** Marca un objeto (y sus hijos) como "suelo" para el mapa de profundidad. */
  registerGround(object) {
    object.traverse((o) => o.layers.enable(DEPTH_LAYER));
    return object;
  }
  /** Caústicas + absorción en un material submarino. */
  applyUnderwater(material) { return this.caustics.apply(material); }
  /** Arena húmeda (y caústicas) en el terreno de una isla. */
  applyShoreline(material) { this.caustics.apply(material); return this.shoreline.applyToTerrain(material); }

  setSunDirection(dir) { this.uniforms.uSunDirection.value.copy(dir).normalize(); }
  setSunColor(color, intensity = 1) { this.uniforms.uSunColor.value.copy(color).multiplyScalar(intensity); }

  bake(scene, focus) { this.depth.bake(this.renderer, scene, focus); }

  resize() {
    this.renderer.getDrawingBufferSize(this._size);
    this.refraction.setSize(this._size.x, this._size.y);
  }

  update(dt, camera, scene) {
    this.time += dt;
    const u = this.uniforms;
    u.uTime.value = this.time;
    syncUniforms(this.params, u);
    this.waves.update(this.params);
    u.uCameraNear.value = camera.near;
    u.uCameraFar.value = camera.far;
    if (scene?.fog) {
      u.uFogColor.value.copy(scene.fog.color);
      u.uFogNear.value = scene.fog.near;
      u.uFogFar.value = scene.fog.far;
    }
    this.mesh.position.x = Math.round(camera.position.x / this.snap) * this.snap;
    this.mesh.position.z = Math.round(camera.position.z / this.snap) * this.snap;
    if (scene) this.depth.update(this.renderer, scene, camera.position);
  }

  /**
   * Reemplaza renderer.render(scene, camera):
   *  1) escena opaca -> render target (color + profundidad)
   *  2) copia a pantalla (con profundidad)
   *  3) superficie del agua + objetos de `overlay` (efectos transparentes)
   */
  render(scene, camera) {
    const r = this.renderer;
    const autoClear = r.autoClear;
    r.autoClear = false;
    this.refraction.renderOpaque(r, scene, camera);
    r.setRenderTarget(null);
    r.clear();
    this.refraction.blitToScreen(r);
    this.overlay.fog = scene.fog;
    r.render(this.overlay, camera);
    r.autoClear = autoClear;
  }

  // ------------------------------------------------------------------ API
  getWaveDisplacement(x, z, time = this.time) {
    const depth = this.depth.getDepth(x, z);
    return this.waves.displacement(x, z, time, this.waves.amplitudeScale(depth), new THREE.Vector3());
  }

  /** Busca el punto de la malla en reposo cuyo desplazamiento cae en (x,z). */
  _restPoint(x, z, time) {
    let px = x, pz = z;
    const amp = this.waves.amplitudeScale(this.depth.getDepth(x, z));
    for (let i = 0; i < 3; i++) {
      const d = this.waves.displacement(px, pz, time, amp, this._tmp);
      px = x - d.x;
      pz = z - d.z;
    }
    return { px, pz, amp };
  }

  getHeightAt(x, z, time = this.time) {
    const { px, pz, amp } = this._restPoint(x, z, time);
    return this.waterLevel + this.waves.displacement(px, pz, time, amp, this._tmp).y;
  }

  getNormalAt(x, z, out = new THREE.Vector3(), time = this.time) {
    const { px, pz, amp } = this._restPoint(x, z, time);
    this.waves.displacement(px, pz, time, amp, this._tmp, out);
    return out;
  }

  getDepthAt(x, z) {
    return this.depth.getDepth(x, z);
  }

  sampleSurface(x, z, time = this.time) {
    const { px, pz, amp } = this._restPoint(x, z, time);
    const normal = new THREE.Vector3();
    const d = this.waves.displacement(px, pz, time, amp, this._tmp, normal);
    return { height: this.waterLevel + d.y, normal, depth: this.depth.getDepth(x, z) };
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.depth.dispose();
    this.refraction.dispose();
  }
}
