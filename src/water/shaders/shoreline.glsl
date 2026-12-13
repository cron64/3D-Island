// ---- shoreline.glsl ---------------------------------------------------
// Espuma costera sutil: espuma de contacto (playa, rocas) + líneas finas
// que avanzan hacia la orilla, rotas con ruido para que no se vean bandas.
uniform float uFoamIntensity;
uniform float uFoamScale;
uniform float uFoamSpeed;
uniform float uShorelineWidth;

float sNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = wHash(i), b = wHash(i + vec2(1.0, 0.0));
  float c = wHash(i + vec2(0.0, 1.0)), d = wHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float sFbm(vec2 p) {
  return sNoise(p) * 0.55 + sNoise(p * 2.07 + 13.1) * 0.3 + sNoise(p * 4.3 - 7.7) * 0.15;
}

// depth: profundidad vertical, thickness: grosor de agua en el rayo de vista
float shorelineFoam(vec2 p, float depth, float thickness, float t) {
  float w = max(uShorelineWidth, 0.01);
  vec2 q = p * uFoamScale;
  float n = sFbm(q * 0.35 + vec2(t * 0.05, -t * 0.04) * uFoamSpeed);
  // espuma de contacto: donde el agua casi no tiene grosor (orilla, rocas)
  float contact = 1.0 - smoothstep(0.0, 0.22 * w * (0.5 + n), min(thickness, depth + 0.05));
  contact *= smoothstep(0.25, 0.6, sFbm(q * 1.6 + t * 0.15 * uFoamSpeed));
  // pequeñas líneas que llegan a la playa
  float phase = depth / w * 2.4 + t * uFoamSpeed * 0.9 + n * 2.2;
  float lines = smoothstep(0.86, 1.0, sin(phase * 6.2831));
  float mask = 1.0 - smoothstep(0.15 * w, w, depth);
  float breakup = smoothstep(0.38, 0.72, sFbm(q * 0.9 - vec2(t * 0.1, t * 0.07)));
  return clamp(contact * 0.85 + lines * mask * breakup * 0.55, 0.0, 1.0) * uFoamIntensity;
}
