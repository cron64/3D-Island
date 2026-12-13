// ---- depth.glsl -------------------------------------------------------
// Profundidad real del agua a partir del mapa de alturas horneado desde
// arriba (WaterDepth.js) + gradiente de color por profundidad.
uniform sampler2D uHeightMap;
uniform mat4 uHeightMapMatrix;
uniform float uHasHeightMap;

uniform vec3 uWaterColor;
uniform vec3 uShallowColor;
uniform vec3 uTurquoiseColor;
uniform vec3 uMidColor;
uniform vec3 uDeepColor;
uniform vec3 uDarkDeepColor;

#define TW_DEFAULT_FLOOR -16.0

float terrainHeightAt(vec2 xz) {
  if (uHasHeightMap < 0.5) return TW_DEFAULT_FLOOR;
  vec4 c = uHeightMapMatrix * vec4(xz.x, 0.0, xz.y, 1.0);
  vec2 uv = c.xy * 0.5 + 0.5;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return TW_DEFAULT_FLOOR;
  return texture2D(uHeightMap, uv).r;
}

float waterDepthAt(vec2 xz) {
  return uWaterLevel - terrainHeightAt(xz);
}

// Gradiente suave: verde agua -> turquesa -> medio -> profundo -> profundo oscuro
vec3 depthGradient(float d) {
  vec3 c = mix(uShallowColor, uTurquoiseColor, smoothstep(0.0, 2.0, d));
  c = mix(c, uMidColor, smoothstep(1.2, 5.0, d));
  c = mix(c, uDeepColor, smoothstep(4.0, 11.0, d));
  c = mix(c, uDarkDeepColor, smoothstep(9.0, 22.0, d));
  return c;
}
