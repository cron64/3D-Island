import causticsGLSL from './shaders/caustics.glsl?raw';
import { addMaterialPatch } from './MaterialPatches.js';

/**
 * Caústicas + absorción de luz bajo el agua para cualquier MeshStandardMaterial.
 * La luz se suma en el espacio de iluminación (outgoingLight), por lo que se
 * integra con sombras, niebla y tone mapping del resto de la escena.
 */
export const causticsPatch = {
  name: 'caustics',
  fragmentHeader: causticsGLSL,
  apply(shader) {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `{
        float twDepth = uWaterLevel - vTwWorldPos.y;
        if (twDepth > 0.0) {
          vec3 twSunV = normalize((viewMatrix * vec4(uSunDirection, 0.0)).xyz);
          float twNdl = clamp(dot(normal, twSunV), 0.0, 1.0);
          vec3 twC = computeCaustics(vTwWorldPos, twDepth);
          outgoingLight += diffuseColor.rgb * twC * uSunColor * twNdl * 0.42;
          // absorción en el trayecto sol -> fondo (tiñe de verde-azulado con la profundidad)
          vec3 twAbs = exp(-uAbsorptionCoeff * uDepthAbsorption * twDepth * 0.6);
          outgoingLight *= mix(vec3(1.0), twAbs, smoothstep(0.0, 0.4, twDepth));
          if (uCausticsDebug > 0.5) outgoingLight = twC * 0.6;
        }
      }
      #include <opaque_fragment>`
    );
  },
};

export class WaterCaustics {
  constructor(uniforms) {
    this.uniforms = uniforms;
  }
  /** Aplica caústicas a un material (fondo, rocas, corales, islas). */
  apply(material) {
    return addMaterialPatch(material, this.uniforms, causticsPatch);
  }
}

export { causticsGLSL };
