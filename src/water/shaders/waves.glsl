// ---- waves.glsl -------------------------------------------------------
// Tres escalas de ondulación:
//  1) Gerstner de baja frecuencia (geometría)
//  2) Gerstner de frecuencia media (geometría)
//  3) Perturbaciones de alta frecuencia (normal map procedural, fragment)
// Los parámetros de 1) y 2) los calcula WaterWaves.js, que usa la MISMA
// fórmula en CPU para getHeightAt()/getNormalAt().
#define WAVE_COUNT 6
uniform vec4 uWaves[WAVE_COUNT];    // dir.x, dir.z, k (número de onda), omega
uniform vec2 uWaveAmps[WAVE_COUNT]; // amplitud, Q (steepness)
uniform float uShoreDamping;
uniform float uWaveLodStart;
uniform float uWaveLodEnd;
uniform float uNormalStrength;
uniform float uDetailScale;

vec3 gerstnerWaves(vec2 p, float t, float ampScale, out vec3 normal) {
  vec3 disp = vec3(0.0);
  vec3 n = vec3(0.0, 1.0, 0.0);
  for (int i = 0; i < WAVE_COUNT; i++) {
    vec2 d = uWaves[i].xy;
    float k = uWaves[i].z;
    float w = uWaves[i].w;
    float a = uWaveAmps[i].x * ampScale;
    float q = uWaveAmps[i].y;
    float f = k * dot(d, p) - w * t;
    float c = cos(f);
    float s = sin(f);
    disp.x += q * a * d.x * c;
    disp.z += q * a * d.y * c;
    disp.y += a * s;
    float wa = k * a;
    n.x -= d.x * wa * c;
    n.z -= d.y * wa * c;
    n.y -= q * wa * s;
  }
  normal = normalize(n);
  return disp;
}

// Olas más pequeñas cerca de la costa
float waveAmplitudeScale(float depth) {
  return mix(uShoreDamping, 1.0, smoothstep(0.0, 3.0, depth));
}

// --- ruido con derivadas analíticas (para normales sin diferencias finitas)
float wHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
vec3 noised(vec2 x) {
  vec2 i = floor(x);
  vec2 f = fract(x);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  float a = wHash(i);
  float b = wHash(i + vec2(1.0, 0.0));
  float c = wHash(i + vec2(0.0, 1.0));
  float d = wHash(i + vec2(1.0, 1.0));
  float k1 = b - a, k2 = c - a, k4 = a - b - c + d;
  return vec3(a + k1 * u.x + k2 * u.y + k4 * u.x * u.y,
              du * vec2(k1 + k4 * u.y, k2 + k4 * u.x));
}

// Pendiente (dh/dx, dh/dz) de las micro-ondulaciones, con domain warping
vec2 detailSlope(vec2 p, float t) {
  const mat2 rot1 = mat2(0.8, -0.6, 0.6, 0.8);
  const mat2 rot2 = mat2(0.36, 0.93, -0.93, 0.36);
  vec2 warp = vec2(sin(p.y * 0.21 + t * 0.23), cos(p.x * 0.19 - t * 0.19)) * 0.9;
  vec3 n1 = noised(p * 0.55 + warp + vec2(t * 0.22, t * 0.09));
  vec3 n2 = noised(rot1 * p * 1.3 - warp * 0.6 + vec2(-t * 0.31, t * 0.27));
  vec3 n3 = noised(rot2 * p * 3.1 + vec2(t * 0.55, -t * 0.4));
  return n1.yz * 0.55 * 0.30 + n2.yz * 1.3 * 0.13 + n3.yz * 3.1 * 0.035;
}
