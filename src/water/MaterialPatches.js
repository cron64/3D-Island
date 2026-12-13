import commonGLSL from './shaders/common.glsl?raw';

/**
 * Sistema de "parches" para materiales estándar de three (MeshStandardMaterial…).
 * Permite que el fondo marino, las islas y los objetos submarinos reciban
 * caústicas, absorción y arena húmeda SIN reescribir sus materiales.
 * Varios parches se combinan en un solo onBeforeCompile.
 *
 * patch = { name, uniforms?, vertexHeader?, fragmentHeader?, apply?(shader) }
 */
export function addMaterialPatch(material, uniforms, patch) {
  const patches = (material.userData.twPatches ||= []);
  if (patches.some((p) => p.name === patch.name)) return material;
  patches.push(patch);
  // Los uniforms se acumulan por material (antes la última llamada pisaba a las
  // anteriores). Un parche puede traer los suyos en patch.uniforms.
  const allUniforms = (material.userData.twUniforms ||= {});
  Object.assign(allUniforms, uniforms, patch.uniforms);

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, allUniforms); // referencias compartidas
    material.userData.twShader = shader;
    shader.vertexShader =
      'varying vec3 vTwWorldPos;\n' + commonGLSL + '\n' +
      patches.map((p) => p.vertexHeader || '').join('\n') + '\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 twWp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          twWp = instanceMatrix * twWp;
        #endif
        vTwWorldPos = (modelMatrix * twWp).xyz;`
      );
    shader.fragmentShader =
      'varying vec3 vTwWorldPos;\n' + commonGLSL + '\n' +
      patches.map((p) => p.fragmentHeader || '').join('\n') + '\n' +
      shader.fragmentShader;
    for (const p of patches) p.apply?.(shader);
  };
  material.customProgramCacheKey = () => 'tw:' + patches.map((p) => p.key || p.name).join(',');
  material.needsUpdate = true;
  return material;
}

/** Arena: micro-variación de albedo para que el fondo no se vea plano. */
export const sandDetailPatch = {
  name: 'sandDetail',
  fragmentHeader: `
    float twSandHash(vec2 p){ p = fract(p*vec2(234.34,435.345)); p += dot(p,p+34.23); return fract(p.x*p.y); }
    float twSandNoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(twSandHash(i),twSandHash(i+vec2(1,0)),f.x), mix(twSandHash(i+vec2(0,1)),twSandHash(i+vec2(1,1)),f.x), f.y); }`,
  apply(shader) {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        vec2 sp = vTwWorldPos.xz;
        float ripple = sin(sp.x*1.7 + twSandNoise(sp*0.3)*6.0) * 0.5 + 0.5;
        float grain = twSandNoise(sp*3.1)*0.6 + twSandNoise(sp*9.7)*0.4;
        float patchN = twSandNoise(sp*0.07);
        diffuseColor.rgb *= 0.9 + 0.08*ripple + 0.1*grain - 0.08*smoothstep(0.55,0.85,patchN);
      }`
    );
  },
};

/** Balanceo suave de vegetación submarina (instanced). */
export const swayPatch = {
  name: 'sway',
  apply(shader) {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      {
        float twH = max(position.y, 0.0);
        #ifdef USE_INSTANCING
          vec2 twOff = instanceMatrix[3].xz;
        #else
          vec2 twOff = vec2(0.0);
        #endif
        transformed.x += sin(uTime*1.3 + twOff.x*0.7 + twOff.y*0.4) * 0.12 * twH*twH;
        transformed.z += cos(uTime*1.1 + twOff.y*0.6 - twOff.x*0.3) * 0.08 * twH*twH;
      }`
    );
  },
};
