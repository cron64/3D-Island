# Navegación y exploración

Sistema de juego añadido sobre el mundo existente. No reemplaza la lancha, el agua, las islas ni los materiales. Los lee mediante sus APIs: `water.getHeightAt / getNormalAt / getDepthAt`, `islands.heightAt` y `boat.floatPoints / seats`.

## Controles

| Tecla | En la lancha | A pie |
|---|---|---|
| W / ↑ | acelerar | caminar |
| S / ↓ | frenar y luego reversa | retroceder |
| A D / ← → | timón | desplazamiento lateral |
| SHIFT | impulso | correr |
| ESPACIO | freno | saltar |
| F | desembarcar (cuando aparece el aviso) | abordar cerca de la lancha |
| C | cambiar cámara: Tercera persona → Cinemática → Cercana → Primera persona | igual |
| M | mapa completo | igual |
| ESC | pausa | igual |
| Ratón | arrastrar para mirar; rueda para zoom | igual |

Al perder el foco se sueltan todas las teclas. Con el menú o el mapa abiertos el movimiento se detiene y la lancha frena sola.

## Arquitectura (`src/`)

| Carpeta | Módulos |
|---|---|
| `navigation/` | `NavigationConfig` (parámetros y localStorage), `NavigationInput`, `BoatPhysics` (surge/sway, arrastre cuadrático, timón dependiente de la velocidad, deriva lateral, colisión con la costa por profundidad), `BuoyancySystem` (ajuste por mínimos cuadrados sobre los 8 puntos de flotación y muelle críticamente amortiguado), `BoatController` |
| `camera/` | `BoatCamera` (4 modos con transición animada, anti‑oclusión), `CameraManager` (seguimiento + cámara libre de depuración) |
| `exploration/` | `WorldQuery` (colisionadores, muelles, superficie), `PlayerModel`, `PlayerController`, `LandingSystem`, `PointsOfInterest`, `IslandDiscovery`, `InteractionSystem`, `ExplorationManager` |
| `map/` | `WorldToMap` (coordenadas reales ↔ mapa), `MapManager` (carta generada desde `islands.heightAt`, niebla de guerra), `MapMarkers`, `Minimap`, `FullscreenMap` |
| `ui/` | `NavigationHUD`, `Compass`, `SpeedIndicator`, `ControlsGuide`, `WelcomeScreen`, `PauseMenu`, `styles.css` |
| `game/Game.js` | une todo y expone `window.tropical.game` |
| `debug/GameDebug.js` | carpetas lil-gui Boat Physics, Camera, Map, Exploration |

Convenciones: rumbo = `rotation.y`, avance = (sin h, cos h). En el mapa el norte es −Z y el este +X. El icono de la lancha gira con su rumbo real.

## Mapa
- La carta se dibuja una sola vez a partir de la altura analítica de las islas: profundidades, isobatas, costa, relieve, rejilla de 50 m, muelles y cabañas. Es un canvas 2D, no un segundo render 3D.
- El minimapa (220 px, circular) y el mapa completo usan el mismo `MapManager.draw` con posiciones del mundo en tiempo real.
- Estados: no descubierto → descubierto → visitado. La niebla es una rejilla de 3 m. El progreso se guarda en `localStorage` (`tropical-exploration.progress.v1`) y solo se borra desde *Pausa → Reiniciar exploración*.

## Puntos de interés
Se generan desde las islas: muelles, cabañas, playas, miradores y farallones (10 en total). Cada uno tiene `id, name, type, x, z, description, state`. Para añadir más, edita `exploration/PointsOfInterest.js`.

## Parámetros (lil-gui → Ajustes)
- **Boat Physics**: maxSpeed, acceleration, deceleration, reverseSpeed, steeringSpeed, steeringResponsiveness, waterResistance, rotationalDamping, lateralDrift, buoyancyStrength, roll.
- **Camera**: modo, distancia, altura, suavizado, sensibilidad, límites de zoom, cámara libre.
- **Map**: tamaño del minimapa, zoom, tamaño de marcadores, frecuencia, rotación.
- **Exploration**: distancia de desembarco, radio de descubrimiento, distancia de interacción, velocidad a pie.

## Rendimiento (medido en CPU)
| Parte | Coste |
|---|---|
| `game.update` | 0.18 ms/frame |
| minimapa (20 Hz) | 0.07 ms |
| mapa completo abierto | 0.86 ms |
| niebla (solo al revelar) | ~1 ms |
| carta (una vez al inicio) | ~250 ms |

Los draw calls y los triángulos no cambian respecto a la versión anterior (aprox. 134–200 draw calls y 1.3–1.7 M triángulos).
