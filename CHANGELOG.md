# CHANGELOG — Tropical Exploration World

## 2026-12-13 — de "Tropical Water System v1" a "Tropical Exploration World"

**Restore point**: Git `54d899c` y copia completa en `3d-island\backups\tropical-water-v1-20261213-2050\`.

### Fase 1: auditoría
- Diagnóstico en `AUDIT.md`.
- **Bug corregido**: `addMaterialPatch` perdía los uniforms de llamadas anteriores. Ahora los acumula por material y acepta `patch.uniforms`.

### Fase 2: assets
- 17 sets PBR (Poly Haven y ambientCG, CC0) y 1 HDRI 2K, descargados con las APIs oficiales.
  - Cada archivo se abrió y se validó con Pillow.
  - URLs exactas y licencias en `ASSET_SOURCES.md`.
- `tools/pack_textures.py` genera el formato runtime diff + nor_gl + ARM. Los originales quedan intactos en `assets-src/`.
- `sand_01` se descartó (parecía barro agrietado) y se sustituyó por `sand_03`.

### Fase 3: materiales
- Nuevo `src/materials/` con 7 módulos y 16 presets.
  - Cambios globales por preset y overrides por instancia.
  - Gradación de albedo calibrada por luminancia.
  - Proyección por UV o triplanar.

### Fases 4–5: lancha
- Nuevo `src/boat/` con 9 módulos.
- Casco procedural a partir de secciones:
  - Tingladillo real de 7 tracas, con 8 mm de solape.
  - Tablazón de 22 mm de espesor, espejo de popa, quilla y roda.
- Piezas:
  - 15 cuadernas y 5 tablas de piso partidas.
  - 3 bancadas.
  - Regalas gruesas y buzarda.
  - Toletes, argolla, y clavos y remaches instanciados (una sola llamada de dibujo).
  - Cabo trenzado de 3 cordones, farol con luz y paño de lino.
- Shader del casco por capas con 3 sets PBR a la vez.
  - Cada traca se mapea a una tabla de la textura, así las juntas coinciden con los labios del tingladillo.
  - Desconchados en cantos, arañazos, banda de humedad, línea de flotación, algas y chorreones.
- Máscara de agua dentro del casco.
- Cáusticas en la parte sumergida.

### Fase 6: islas
- Terreno con splat PBR de 5 capas (arena seca, mojada y sumergida, suelo, roca triplanar).
  - Se mantiene la arena húmeda animada del sistema de agua.
- Rocas orgánicas con textura triplanar.
- Vegetación:
  - Palmeras con corteza y foliolos de hoja real.
  - Arbustos de tarjetas con normales volumétricas.
  - Matas, flores y viento.
- Construcciones:
  - Cabaña sobre pilotes con paredes de tablas y techo de paja a 4 aguas en 2 niveles.
  - Puerta, ventanas con contraventanas, escalera y barriles con aros.
  - Muelle con pilotes hasta el fondo.
  - Sendero de losas de piedra.
- Nueva isla "West" con cabaña y muelle.
- Fondo marino y rocas submarinas con arena y roca PBR.
- Los corales y el pasto marino ya no asoman sobre el agua.

### Fases 7–8: agua e iluminación
- El sistema de agua no cambia (los 4 subsistemas se conservan) y se integra con arena, rocas, muelles (registrados como suelo) y lancha.
- HDRI real como IBL, girado para que su sol coincida con la luz direccional.
- Controles de exposición, sol, ambiente, intensidad y suavidad de sombras.

### Fase 9: validación
- 30 capturas y 6 comparaciones con la referencia. Notas en `VALIDATION.md`.

### Fase 10: optimización
- LOD de detalles de la lancha y de vegetación pequeña.
- Densidad de vegetación sin reconstruir.
- Fusión por material.
- Rocas de 1 280 triángulos (antes de 5 120 en la primera versión de esta fase).
- Estadísticas en el panel Debug.

## 2026-12-13 — Navegación y exploración

- Nuevos módulos `navigation/`, `camera/`, `exploration/`, `map/`, `ui/`, `game/` y `debug/GameDebug.js`. Descritos en `NAVIGATION.md`.
- Física de lancha, flotación con 8 puntos y colisión con la costa.
- Cámaras: tercera persona, cinemática, cercana y primera persona.
- Desembarco, personaje a pie, abordaje y colisiones.
- Minimapa y mapa completo con niebla de guerra.
- Descubrimiento de islas y 10 POIs, guardados en localStorage.
- HUD, bienvenida, tutorial y pausa.
- `islands/IslandSystem.js`: ahora expone `colliders` y `landmarks`. Sin cambios visuales.
- `main.js`: OrbitControls queda como cámara libre de depuración dentro de `CameraManager`. Los presets de cámara siguen disponibles.
- Capturas de validación en `screenshots/navigation/`.
