import * as THREE from 'three';

/**
 * WaterRefraction
 * Un único pase opaco a un WebGLRenderTarget (color HDR + profundidad).
 *  - El agua lo muestrea para refracción, absorción por grosor y espuma de contacto.
 *  - Después se copia a pantalla escribiendo también gl_FragDepth, así la
 *    escena NO se dibuja dos veces y el agua respeta la oclusión normal.
 * renderScale permite bajar la resolución del efecto en equipos modestos.
 */
export class WaterRefraction {
  constructor(uniforms, { renderScale = 1, samples = 4 } = {}) {
    this.uniforms = uniforms;
    this.renderScale = renderScale;
    this.target = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples,
      depthBuffer: true,
    });
    this.target.depthTexture = new THREE.DepthTexture(1, 1, THREE.FloatType);

    this.blitMaterial = new THREE.ShaderMaterial({
      uniforms: { tColor: { value: this.target.texture }, tDepth: { value: this.target.depthTexture } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `
        uniform sampler2D tColor; uniform sampler2D tDepth; varying vec2 vUv;
        void main() {
          gl_FragColor = texture2D(tColor, vUv);
          gl_FragDepth = texture2D(tDepth, vUv).x;
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      depthTest: true,
      depthWrite: true,
      depthFunc: THREE.AlwaysDepth,
      toneMapped: true,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blitMaterial);
    this.quad.frustumCulled = false;
    this.quadScene = new THREE.Scene();
    this.quadScene.add(this.quad);
    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    uniforms.tScene.value = this.target.texture;
    uniforms.tSceneDepth.value = this.target.depthTexture;
    this._size = new THREE.Vector2();
  }

  setSize(width, height) {
    const w = Math.max(1, Math.floor(width * this.renderScale));
    const h = Math.max(1, Math.floor(height * this.renderScale));
    this.target.setSize(w, h);
    this.uniforms.uResolution.value.set(width, height); // gl_FragCoord está en px de pantalla
  }

  /** Pase opaco: toda la escena (la superficie del agua no forma parte de ella). */
  renderOpaque(renderer, scene, camera) {
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
  }

  /** Copia color+profundidad a pantalla (con tone mapping). */
  blitToScreen(renderer) {
    renderer.render(this.quadScene, this.quadCamera);
  }

  dispose() {
    this.target.dispose();
    this.blitMaterial.dispose();
  }
}
