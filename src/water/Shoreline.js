import shorelineGLSL from './shaders/shoreline.glsl?raw';
import { addMaterialPatch } from './MaterialPatches.js';

/**
 * Shoreline System
 *  - Espuma costera (GLSL en shoreline.glsl, usada por la superficie del agua).
 *  - Arena húmeda: oscurece y da brillo a la arena junto al agua, con un
 *    "vaivén" animado (swash) sincronizado con la espuma.
 *  - Los uniforms (foamIntensity, foamScale, foamSpeed, shorelineWidth,
 *    wetSandWidth) viven en el objeto de uniforms compartido.
 */
export const wetSandPatch = {
  name: 'wetSand',
  fragmentHeader: 'uniform float uWetSandWidth;\nuniform float uFoamSpeed;',
  apply(shader) {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float twAbove = vTwWorldPos.y - uWaterLevel;
        float twSwash = 0.5 + 0.5 * sin(uTime * uFoamSpeed * 1.4 + dot(vTwWorldPos.xz, vec2(0.13, 0.09)));
        float twWet = 1.0 - smoothstep(0.0, uWetSandWidth * (0.7 + 0.5 * twSwash), twAbove);
        float twUnder = smoothstep(0.0, 0.8, -twAbove);
        diffuseColor.rgb *= mix(1.0, mix(0.76, 0.9, twUnder), twWet);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.3, twWet * (1.0 - twUnder));`
      );
  },
};

export class Shoreline {
  constructor(uniforms) {
    this.uniforms = uniforms;
  }
  /** Aplica arena húmeda al material del terreno de una isla. */
  applyToTerrain(material) {
    return addMaterialPatch(material, this.uniforms, wetSandPatch);
  }
}

export { shorelineGLSL };
