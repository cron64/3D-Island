# AUDIT — Fase 1 (diagnóstico técnico)

Fecha: 13-dic-2026. Proyecto auditado: `tropical-water` v1 (three 0.170, Vite 6, lil-gui 0.20).

## Punto de restauración

- Git: commit `54d899c` "Restore point: tropical water system v1" (estado exacto antes de esta fase).
- Copia completa en el equipo: `3d-island\backups\tropical-water-v1-20261213-2050\`.
- Copia en archivos del proyecto: `backups-tropical-water-v1/`.

## Estado encontrado

| Área | Archivos | Estado | Decisión |
|---|---|---|---|
| Pipeline de render (opaco → RT con profundidad → blit con `gl_FragDepth` → agua en `overlay`) | `water/TropicalWater.js`, `WaterRefraction.js` | Funciona, correcto, base del look del agua | **Reutilizar** sin cambios |
| Superficie del agua (Gerstner 3 escalas, Fresnel, refracción, reflexión, absorción Beer-Lambert, espuma) | `water/*.js`, `water/shaders/*.glsl` | Funciona, paleta calibrada contra la referencia | **Reutilizar**; solo exponer controles en la GUI global |
| Cáusticas (patch inyectado en materiales estándar) | `WaterCaustics.js`, `caustics.glsl` | Funciona | **Reutilizar**; aplicar también al casco sumergido de la lancha |
| `addMaterialPatch` (combina parches en un `onBeforeCompile`) | `water/MaterialPatches.js` | **Bug latente**: cada llamada reemplazaba los uniforms de la anterior (solo se conservaban los de la última). Inofensivo con un único juego de uniforms, rompe en cuanto el sistema PBR añada los suyos | **Mejorar**: acumular uniforms por material y permitir uniforms por parche |
| API de consulta (`getHeightAt`, `getNormalAt`, `getDepthAt`, `getWaveDisplacement`, `sampleSurface`) | `TropicalWater.js` | Funciona (verificado numéricamente) | **Reutilizar** para puntos de flotación de la lancha |
| Terreno de islas | `islands/IslandSystem.js` | Solo color por vértice + roughness. **No es PBR** | **Reconstruir el material** (splat PBR arena seca / mojada / suelo / roca con mapas reales); conservar la función de altura analítica y la malla radial |
| Rocas | `IslandSystem.js` | Blobs instanciados con color plano | **Mejorar**: textura de roca triplanar real, más detalle |
| Palmeras / arbustos | `IslandSystem.js` | Geometría con color por vértice, sin texturas | **Reconstruir**: corteza PBR, hojas con textura y opacidad reales |
| Cabaña | `IslandSystem.js` (`hutGeo`) | Cajas con color plano | **Reconstruir** con presets (madera, paja) + muelles, escalones de piedra, senderos |
| Fondo marino, corales, objetos submarinos | `underwater/*` | Color por vértice + parche de detalle | **Mejorar** el fondo con arena PBR; corales sin cambio |
| Iluminación | `environment/Environment.js` | Cielo degradado + PMREM del cielo; sin HDRI, sin exposición en GUI | **Mejorar**: HDRI real, exposición, intensidades, fuerza de sombra |
| Lancha | — | No existe en este proyecto (la de `index.html` v1 es otra base con texturas de canvas) | **Nueva**, módulos en `src/boat/` |
| Sistema de materiales | — | No existe; cada módulo crea sus `MeshStandardMaterial` | **Nuevo** `src/materials/` |
| GUI | `debug/WaterDebug.js` | Solo agua | **Ampliar**: carpetas Boat / Islands / Water / Lighting / Presets; se conserva el panel avanzado del agua |

## Riesgos identificados

1. **Agua dentro de la lancha**: la superficie del agua es un plano infinito; dentro del casco (piso bajo el nivel del mar) se vería agua. Solución: máscara de profundidad con la forma de la abertura del casco dibujada en el `overlay` antes del agua.
2. **Unidades de textura**: el terreno PBR usa 4 sets × 3 mapas = 12 samplers + sombras + entorno; queda por debajo del límite de 16.
3. **Peso**: 84 MB de texturas originales. El runtime usa sets empaquetados (diff + normal + ARM) = 27 MB.
4. **Sin SSAO**: el pipeline ya hace un pase opaco extra para la refracción; un SSAO de pantalla completa duplicaría el coste. El AO viene de los mapas AO reales, de un AO de cavidad procedural en el casco y del contacto con el suelo.

## Dependencias

No se añaden dependencias npm. `RGBELoader` forma parte de three (`three/addons`). `tools/pack_textures.py` (Pillow) es una herramienta de desarrollo opcional: los archivos empaquetados ya están en `public/`.
