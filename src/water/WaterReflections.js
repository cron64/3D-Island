import * as THREE from 'three';

/**
 * WaterReflections
 * Captura el cielo en un cubemap con mipmaps (una vez, o cuando cambie la
 * hora del día). El agua lo muestrea con textureLod según su rugosidad:
 * reflejos suaves y baratos, sin pase extra por frame.
 */
export class WaterReflections {
  constructor(uniforms, { size = 256 } = {}) {
    this.uniforms = uniforms;
    this.target = new THREE.WebGLCubeRenderTarget(size, {
      type: THREE.HalfFloatType,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    });
    this.camera = new THREE.CubeCamera(0.1, 1000, this.target);
    uniforms.tEnv.value = this.target.texture;
  }

  /** skyScene: escena que contiene solo el cielo (ver Environment.js). */
  capture(renderer, skyScene) {
    this.camera.update(renderer, skyScene);
  }

  get texture() {
    return this.target.texture;
  }
}
