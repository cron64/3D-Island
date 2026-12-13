// ---- fresnel.glsl -----------------------------------------------------
// Fresnel (Schlick), reflexión del cielo (cubemap) y brillo del sol.
uniform samplerCube tEnv;
uniform float uFresnelPower;
uniform float uReflectivity;
uniform float uReflectionStrength;
uniform float uRoughness;
uniform float uSunSpecular;

float fresnelTerm(vec3 N, vec3 V) {
  float c = clamp(dot(N, V), 0.0, 1.0);
  return uReflectivity + (1.0 - uReflectivity) * pow(1.0 - c, uFresnelPower);
}

vec3 envReflection(vec3 R) {
  R.y = max(R.y, 0.03); // nunca reflejar "el suelo" del cubemap
  return textureLod(tEnv, R, uRoughness * 6.0).rgb;
}

vec3 sunSpecular(vec3 N, vec3 V) {
  vec3 H = normalize(uSunDirection + V);
  float shin = mix(2600.0, 60.0, sqrt(clamp(uRoughness, 0.0, 1.0)));
  float s = pow(max(dot(N, H), 0.0), shin) * (shin + 8.0) / 25.13;
  return uSunColor * s * uSunSpecular;
}
