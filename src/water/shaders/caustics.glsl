// ---- caustics.glsl ----------------------------------------------------
// Caústicas procedurales: red de Voronoi animada (bordes F2-F1) en dos capas
// con escalas no conmensurables + domain warping por ruido. Se proyectan
// sobre el fondo siguiendo la dirección del sol y se difuminan con la
// profundidad. Dispersión cromática opcional (3 muestras).
uniform float uCausticsIntensity;
uniform float uCausticsScale;
uniform float uCausticsSpeed;
uniform float uCausticsContrast;
uniform float uCausticsDistortion;
uniform float uCausticsDispersion;
uniform float uCausticsDepthFade;
uniform float uCausticsDebug;

vec2 cHash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453);
}
float cNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = cHash2(i).x, b = cHash2(i + vec2(1.0, 0.0)).x;
  float c = cHash2(i + vec2(0.0, 1.0)).x, d = cHash2(i + vec2(1.0, 1.0)).x;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
// distancia al borde de celda (0 en el borde)
float causticEdge(vec2 p, float t) {
  vec2 i = floor(p), f = fract(p);
  float d1 = 8.0, d2 = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 b = vec2(float(x), float(y));
      vec2 h = cHash2(i + b);
      vec2 o = 0.5 + 0.42 * sin(t * (0.6 + 0.8 * h.yx) + 6.2831 * h);
      vec2 r = b + o - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
    }
  }
  return sqrt(d2) - sqrt(d1);
}
float causticPattern(vec2 p, float t) {
  vec2 w = vec2(cNoise(p * 0.21 + vec2(t * 0.06, 0.0)),
                cNoise(p * 0.21 + vec2(31.7, -t * 0.05))) - 0.5;
  p += w * uCausticsDistortion * 3.0;
  // segunda capa de warping, más fina: curva los bordes de las celdas
  p += (vec2(cNoise(p * 0.85 + 3.3 + t * 0.08), cNoise(p * 0.85 - 5.1 - t * 0.07)) - 0.5) * uCausticsDistortion * 0.9;
  float width = mix(6.5, 12.0, cNoise(p * 0.13 + 7.0));
  float a = exp(-causticEdge(p, t) * width);
  float b = exp(-causticEdge(p * 1.37 + vec2(3.1, 7.7), t * 1.13 + 1.7) * width * 1.15);
  return a * 0.55 + b * 0.45 + a * b * 0.9;
}
// wp: posición mundial, depthBelow: metros bajo la superficie
vec3 computeCaustics(vec3 wp, float depthBelow) {
  vec3 L = normalize(uSunDirection);
  vec2 p = (wp.xz + L.xz / max(L.y, 0.25) * depthBelow) * uCausticsScale;
  float t = uTime * uCausticsSpeed;
  vec3 c;
  if (uCausticsDispersion > 0.001) {
    vec2 o = vec2(uCausticsDispersion * 0.05 * (1.0 + depthBelow * 0.12));
    c = vec3(causticPattern(p + o, t), causticPattern(p, t), causticPattern(p - o, t));
  } else {
    c = vec3(causticPattern(p, t));
  }
  float spread = 1.0 + depthBelow * 0.05; // más profundo = más difuso
  c = pow(c, vec3(uCausticsContrast / spread));
  float fadeIn = smoothstep(0.0, 0.35, depthBelow);
  float fadeOut = exp(-depthBelow * uCausticsDepthFade);
  return c * uCausticsIntensity * fadeIn * fadeOut * uHighlightColor;
}
