// ---- water.vert.glsl --------------------------------------------------
// (common.glsl, depth.glsl y waves.glsl se anteponen en WaterMaterial.js)
varying vec3 vWorldPos;
varying vec3 vViewPos;
varying vec3 vWaveNormal;

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float depth = waterDepthAt(wp.xz);
  float dist = length(cameraPosition.xz - wp.xz);
  float lod = 1.0 - smoothstep(uWaveLodStart, uWaveLodEnd, dist); // evita aliasing lejano
  vec3 n;
  vec3 disp = gerstnerWaves(wp.xz, uTime, waveAmplitudeScale(depth) * lod, n);
  wp.xyz += disp;
  vWaveNormal = n;
  vWorldPos = wp.xyz;
  vec4 mv = viewMatrix * wp;
  vViewPos = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
