import * as THREE from 'three';
import commonGLSL from './shaders/common.glsl?raw';
import depthGLSL from './shaders/depth.glsl?raw';
import wavesGLSL from './shaders/waves.glsl?raw';
import fresnelGLSL from './shaders/fresnel.glsl?raw';
import shorelineGLSL from './shaders/shoreline.glsl?raw';
import vertGLSL from './shaders/water.vert.glsl?raw';
import fragGLSL from './shaders/water.frag.glsl?raw';

/**
 * Ensambla el ShaderMaterial de la superficie a partir de los módulos GLSL.
 * Cada efecto vive en su propio archivo y se puede reemplazar por separado.
 */
export function createWaterMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: [commonGLSL, depthGLSL, wavesGLSL, vertGLSL].join('\n'),
    fragmentShader: [commonGLSL, depthGLSL, wavesGLSL, fresnelGLSL, shorelineGLSL, fragGLSL].join('\n'),
    transparent: true,
    depthWrite: true,
    depthTest: true,
    toneMapped: true,
  });
}
