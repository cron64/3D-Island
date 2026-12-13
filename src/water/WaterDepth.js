import * as THREE from 'three';

/** Capa de render que define qué objetos cuentan como "suelo" para el agua. */
export const DEPTH_LAYER = 1;

/**
 * WaterDepth
 * Hornea un mapa de alturas visto desde arriba (cámara ortográfica) de todo
 * objeto en DEPTH_LAYER (fondo marino, islas, rocas). Con él:
 *  - la superficie conoce la profundidad REAL en cada punto (color, olas, espuma)
 *  - la CPU puede consultar getTerrainHeight()/getDepth() (lancha, scatter).
 * Para mundos grandes la región sigue a un punto de interés (update()).
 */
export class WaterDepth {
  constructor(uniforms, { resolution = 512, worldSize = 600, recenterDistance = 0.25 } = {}) {
    this.uniforms = uniforms;
    this.resolution = resolution;
    this.worldSize = worldSize;
    this.recenterDistance = recenterDistance;
    this.center = new THREE.Vector2(Infinity, Infinity);

    this.target = new THREE.WebGLRenderTarget(resolution, resolution, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
    });
    const h = worldSize / 2;
    this.camera = new THREE.OrthographicCamera(-h, h, h, -h, 1, 1200);
    this.camera.up.set(0, 0, -1);
    this.camera.layers.set(DEPTH_LAYER);

    this.material = new THREE.ShaderMaterial({
      vertexShader: `
        varying float vY;
        void main() {
          vec4 p = vec4(position, 1.0);
          #ifdef USE_INSTANCING
            p = instanceMatrix * p;
          #endif
          vec4 w = modelMatrix * p;
          vY = w.y;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `
        varying float vY;
        void main() { gl_FragColor = vec4(vY, 0.0, 0.0, 1.0); }`,
      side: THREE.DoubleSide,
    });

    this.heights = new Float32Array(resolution * resolution).fill(-16);
    this._raw = new Uint16Array(resolution * resolution * 4);
    this.matrix = new THREE.Matrix4();
    this._v = new THREE.Vector4();
    uniforms.uHeightMap.value = this.target.texture;
  }

  /** Re-hornea si el foco se alejó del centro de la región. */
  update(renderer, scene, focus) {
    const d = Math.hypot(focus.x - this.center.x, focus.z - this.center.y);
    if (d > this.worldSize * this.recenterDistance) this.bake(renderer, scene, focus);
  }

  bake(renderer, scene, focus = this.center.x === Infinity ? new THREE.Vector3() : new THREE.Vector3(this.center.x, 0, this.center.y)) {
    const snap = this.worldSize / this.resolution;
    this.center.set(Math.round(focus.x / snap) * snap, Math.round(focus.z / snap) * snap);
    this.camera.position.set(this.center.x, 600, this.center.y);
    this.camera.lookAt(this.center.x, 0, this.center.y);
    this.camera.updateMatrixWorld();
    this.matrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);

    const prevTarget = renderer.getRenderTarget();
    const prevOverride = scene.overrideMaterial;
    const prevBg = scene.background;
    const prevColor = renderer.getClearColor(new THREE.Color());
    const prevAlpha = renderer.getClearAlpha();
    const prevAutoClear = renderer.autoClear;
    const prevShadow = renderer.shadowMap.autoUpdate;

    scene.overrideMaterial = this.material;
    scene.background = null;
    renderer.shadowMap.autoUpdate = false;
    renderer.autoClear = true;
    renderer.setClearColor(new THREE.Color(-16, 0, 0), 1); // profundidad por defecto
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, this.camera);
    renderer.readRenderTargetPixels(this.target, 0, 0, this.resolution, this.resolution, this._raw);

    renderer.setRenderTarget(prevTarget);
    renderer.setClearColor(prevColor, prevAlpha);
    renderer.autoClear = prevAutoClear;
    renderer.shadowMap.autoUpdate = prevShadow;
    scene.overrideMaterial = prevOverride;
    scene.background = prevBg;

    for (let i = 0; i < this.heights.length; i++) this.heights[i] = THREE.DataUtils.fromHalfFloat(this._raw[i * 4]);
    this.uniforms.uHeightMapMatrix.value.copy(this.matrix);
    this.uniforms.uHasHeightMap.value = 1;
  }

  /** Altura del terreno/fondo (y mundial) en x,z. */
  getTerrainHeight(x, z) {
    const v = this._v.set(x, 0, z, 1).applyMatrix4(this.matrix);
    const n = this.resolution;
    const fx = (v.x * 0.5 + 0.5) * n - 0.5, fy = (v.y * 0.5 + 0.5) * n - 0.5;
    if (fx < 0 || fy < 0 || fx > n - 1 || fy > n - 1) return -16;
    const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, w = fy - j;
    const i1 = Math.min(i + 1, n - 1), j1 = Math.min(j + 1, n - 1), H = this.heights;
    const a = H[j * n + i], b = H[j * n + i1], c = H[j1 * n + i], d = H[j1 * n + i1];
    return (a * (1 - u) + b * u) * (1 - w) + (c * (1 - u) + d * u) * w;
  }

  /** Profundidad del agua (metros) en x,z; negativa sobre tierra. */
  getDepth(x, z) {
    return this.uniforms.uWaterLevel.value - this.getTerrainHeight(x, z);
  }

  dispose() {
    this.target.dispose();
    this.material.dispose();
  }
}
