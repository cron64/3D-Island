# VALIDATION — capturas y comparación con la referencia

Render headless (Chrome + SwiftShader, 1280×720 / 1200×750). En una GPU real el resultado es el mismo, pero más nítido y con más fps.

## Capturas

| Carpeta | Archivos |
|---|---|
| `screenshots/boat/` | front, back, side, top, bottom, isometric; primeros planos: closeBow, closeLantern, closeSeat, closeCloth, closeHull, closeHullLow |
| `screenshots/islands/` | aerial, beach_close, rocks, vegetation, buildings, underwater |
| `screenshots/environment/` | boat_near_island, water_from_boat, aerial_top, aerial_boat, water_sand_transition |
| `screenshots/materials/` | material_presets (una esfera por preset) |
| `screenshots/comparison/` | referencia y render lado a lado: boat_in_water, boat_side, boat_isometric, boat_top, island_aerial, archipelago |

## Diferencias detectadas y corregidas

| Problema visto en captura | Corrección |
|---|---|
| Las juntas de la textura de pintura cruzaban en diagonal las tracas del casco | Cada traca se mapea a una tabla concreta de la textura (posiciones de junta medidas en los mapas AO/altura) |
| Turquesa demasiado oscura y azulada | Brillo calibrado por luminancia y tinte más verde menta |
| Pintura marfil fría y gris | Tinte cálido y más desgaste en cantos |
| Fondo junto a las islas marrón oscuro (la arena mojada cubría lo sumergido) | Máscara de arena mojada limitada a la franja de orilla; arena sumergida con su propia gradación |
| Arena seca con aspecto de barro agrietado (`sand_01`) | Sustituida por `sand_03` |
| Metal del farol casi negro | Albedo de metal recalibrado y metalness 0.6 |
| Escalera de la cabaña con largueros mal orientados | Ángulo calculado a partir de la altura y la huella reales |
| Corales y pasto marino asomando sobre el agua en zonas poco profundas | Escala limitada por la profundidad del punto |
| Paño oscuro visto desde arriba | Orden de vértices invertido para que la normal apunte hacia fuera |
| Rocas de 5 120 triángulos cada una | Detalle 3 (1 280 triángulos); la textura triplanar aporta el detalle |

## Diferencias que quedan respecto a la referencia

- El agua de la referencia es un render offline con reflejos de las islas. Aquí los reflejos son del cielo (limitación conocida del sistema de agua).
- La densidad de vegetación de la tercera imagen de referencia (selva densa, árboles de copa ancha) es mayor que la de este mundo. `vegetationDensity` y los parámetros de `islands.add()` permiten subirla, con coste de rendimiento.
- No hay oclusión ambiental de pantalla (SSAO). El AO viene de los mapas AO reales, de la cavidad procedural del casco y de las sombras suaves. Ver `AUDIT.md` (riesgo 4).

## Estadísticas (vista "Transición agua-arena", SwiftShader)

- 164 draw calls por frame. Incluye el pase de sombras, el pase opaco y el overlay.
- ~1.47 M triángulos por frame, sumando todos los pases.
- 58 texturas en GPU.
