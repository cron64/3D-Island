// ---- water.frag.glsl --------------------------------------------------
// (common, depth, waves, fresnel y shoreline se anteponen en WaterMaterial.js)
#include <packing>

uniform sampler2D tScene;       // color de la escena opaca (sin agua)
uniform sampler2D tSceneDepth;  // profundidad de la escena opaca
uniform vec2 uResolution;
uniform float uCameraNear;
uniform float uCameraFar;
uniform float uTransparency;
uniform float uRefractionStrength;
uniform float uEdgeSoftness;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform float uDebugView;

varying vec3 vWorldPos;
varying vec3 vViewPos;
varying vec3 vWaveNormal;

float sceneViewZ(vec2 uv) {
  float d = texture2D(tSceneDepth, uv).x;
  return perspectiveDepthToViewZ(d, uCameraNear, uCameraFar);
}
// grosor de agua a lo largo del rayo de vista (reconstrucción screen-space)
float rayThickness(float sceneZ) {
  return max(length(vViewPos) * (sceneZ / vViewPos.z - 1.0), 0.0);
}

void main() {
  if (uDebugView > 4.5) { gl_FragColor = vec4(0.0); return; } // vista 'solo caústicas'
  vec2 suv = gl_FragCoord.xy / uResolution;
  float t = uTime;
  float dist = length(cameraPosition - vWorldPos);
  float depth = max(waterDepthAt(vWorldPos.xz), 0.0);

  // --- normal: olas Gerstner + micro-ondulaciones (se atenúan a distancia)
  float detailFade = 1.0 - smoothstep(40.0, 340.0, dist);
  vec2 slope = detailSlope(vWorldPos.xz * uDetailScale, t) * uDetailScale;
  vec3 N = normalize(vWaveNormal + vec3(-slope.x, 0.0, -slope.y) * uNormalStrength * detailFade);
  vec3 V = normalize(cameraPosition - vWorldPos);

  // --- profundidad de escena y refracción screen-space
  float sZ = sceneViewZ(suv);
  if (sZ > vViewPos.z + 0.02) discard; // la escena está delante del agua (tierra, rocas)
  float thick = rayThickness(sZ);
  vec2 distortion = N.xz * uRefractionStrength * 0.06 * smoothstep(0.0, 2.5, thick) / (1.0 + dist * 0.02);
  vec2 ruv = clamp(suv + distortion, vec2(0.001), vec2(0.999));
  float rZ = sceneViewZ(ruv);
  if (rZ > vViewPos.z) { ruv = suv; rZ = sZ; } // la muestra cae delante del agua: descartar
  float rThick = rayThickness(rZ);
  vec3 refr = texture2D(tScene, ruv).rgb;

  // --- absorción exponencial (Beer-Lambert) + dispersión con la paleta
  float eff = rThick * mix(2.6, 0.45, uTransparency);
  vec3 T = exp(-uAbsorptionCoeff * uDepthAbsorption * eff);
  float lightK = 0.55 + 0.45 * clamp(uSunDirection.y, 0.0, 1.0);
  vec3 inscatter = depthGradient(depth) * lightK;
  vec3 tint = mix(vec3(1.0), mix(uShallowColor, uTurquoiseColor, smoothstep(0.5, 4.0, depth)) * 1.12, smoothstep(0.0, 1.2, rThick) * 0.7);
  vec3 col = refr * T * tint + inscatter * (1.0 - T);
  col *= uWaterColor;

  // --- reflexiones suaves (Fresnel) + brillo del sol
  float F = fresnelTerm(N, V);
  vec3 R = reflect(-V, N);
  vec3 refl = envReflection(R);
  float kr = clamp(F * uReflectionStrength, 0.0, 1.0);
  col = mix(col, refl, kr);
  col += sunSpecular(N, V) * F * detailFade * 0.6 + sunSpecular(vWaveNormal, V) * F * 0.4;

  // --- espuma costera
  float foam = shorelineFoam(vWorldPos.xz, depth, thick, t) * (0.3 + 0.7 * detailFade);
  col = mix(col, uHighlightColor * (0.9 + 0.5 * lightK), foam);

  // --- niebla atmosférica
  float fogF = smoothstep(uFogNear, uFogFar, dist);
  col = mix(col, uFogColor, fogF);

  // borde suave con la arena (sin líneas duras)
  float alpha = smoothstep(0.0, uEdgeSoftness, thick);
  alpha = clamp(max(alpha, foam * 0.8), 0.0, 1.0);
  alpha = mix(alpha, 1.0, fogF);

  if (uDebugView > 0.5) {
    if (uDebugView < 1.5) col = vec3(depth / 20.0);
    else if (uDebugView < 2.5) col = vec3(thick / 20.0);
    else if (uDebugView < 3.5) col = N * 0.5 + 0.5;
    else if (uDebugView < 4.5) col = vec3(foam / max(uFoamIntensity, 0.001));
    if (uDebugView < 4.5) alpha = 1.0;
  }

  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
