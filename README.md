# Tropical Water System (three.js)

Sistema de agua tropical modular para un mundo abierto de islas: agua cristalina verde agua/turquesa, caústicas animadas sobre la arena, refracción screen-space, reflejos suaves, espuma costera sutil y una API para consultar la superficie (lista para la lancha).

## Ejecutar

```bash
npm install
npm run dev      # servidor de desarrollo (Vite)
npm run build    # genera dist/ (estático, se puede abrir con cualquier servidor)
```

Requiere un navegador con WebGL2. El panel **lil-gui** (arriba a la derecha) expone todos los parámetros en tiempo real y tiene presets de cámara y vistas de depuración.

## Estructura

```
src/
├── main.js                     escena de demostración
├── environment/Environment.js  cielo, sol, niebla, escena de cielo para reflejos
├── water/
│   ├── TropicalWater.js        fachada: malla LOD, render, API de consulta
│   ├── WaterMaterial.js        ensambla el ShaderMaterial desde los módulos GLSL
│   ├── WaterUniforms.js        paleta, parámetros (GUI) y uniforms compartidos
│   ├── WaterDepth.js           mapa de alturas horneado desde arriba + consultas CPU
│   ├── WaterWaves.js           ondas Gerstner (misma fórmula en CPU y GPU)
│   ├── WaterRefraction.js      pase opaco a RenderTarget (color + profundidad)
│   ├── WaterReflections.js     cubemap del cielo con mipmaps
│   ├── WaterCaustics.js        parche de caústicas/absorción para materiales estándar
│   ├── Shoreline.js            arena húmeda (parche) + espuma (GLSL)
│   ├── MaterialPatches.js      sistema de parches onBeforeCompile combinables
│   └── shaders/
│       ├── common.glsl         uniforms compartidos por todos los sistemas
│       ├── depth.glsl          profundidad real + gradiente de color
│       ├── waves.glsl          Gerstner + micro-normales con domain warping
│       ├── fresnel.glsl        Fresnel, reflejo del cielo, brillo solar
│       ├── caustics.glsl       caústicas procedurales
│       ├── shoreline.glsl      espuma costera
│       ├── water.vert.glsl
│       └── water.frag.glsl
├── underwater/
│   ├── UnderwaterWorld.js      orquesta fondo + corales + objetos
│   ├── Seabed.js               fondo arenoso con relieve
│   ├── CoralSystem.js          corales instanciados (4 tipos)
│   └── UnderwaterObjects.js    rocas sumergidas y pasto marino (instanciados)
├── islands/IslandSystem.js     islas independientes (terreno, palmeras, rocas, cabaña)
├── debug/WaterDebug.js         panel lil-gui
└── utils/                      ruido y helpers de geometría
```

## Cómo funciona el render

`water.render(scene, camera)` reemplaza a `renderer.render`:

1. **Pase opaco**: toda la escena (sin la superficie del agua) se dibuja una sola vez en un `WebGLRenderTarget` HDR con `DepthTexture`.
2. **Copia a pantalla**: un quad copia el color y escribe `gl_FragDepth`, así la oclusión sigue funcionando sin volver a dibujar la escena.
3. **Superficie del agua**: el shader muestrea el color y la profundidad de la escena para:
   - reconstruir el **grosor del agua** a lo largo del rayo de vista (absorción exponencial Beer-Lambert por canal),
   - **refracción** con distorsión por las normales (descarta muestras que caen delante del agua),
   - **espuma de contacto** con playa y rocas, y bordes suaves sin línea dura.

Además, el agua conoce la **profundidad vertical real** gracias a `WaterDepth`, que hornea desde arriba la altura de todo objeto registrado como suelo (`water.registerGround(obj)`). Ese mapa controla el gradiente de color, la atenuación de olas cerca de la costa y la espuma.

Las **caústicas** no se dibujan en la superficie: se inyectan en los materiales del fondo, rocas, corales y la parte sumergida de las islas (`water.applyUnderwater(material)`), proyectadas según la dirección del sol y difuminadas con la profundidad. Así la luz "se mueve" sobre la arena y las rocas, y la refracción de la superficie las distorsiona.

## Integración

```js
import { TropicalWater } from './water/TropicalWater.js';

const water = new TropicalWater(renderer, { envScene: env.envScene });
water.setSunDirection(sunDir);

// materiales propios:
water.applyUnderwater(miMaterialDeRoca);   // caústicas + absorción
water.applyShoreline(miMaterialDeTerreno); // + arena húmeda
water.registerGround(miMesh);              // cuenta para la profundidad

water.bake(scene);                          // después de crear islas/fondo

function loop(dt) {
  water.update(dt, camera, scene);
  water.render(scene, camera);
}
```

La superficie vive en `water.overlay` (no se añade a la escena). Objetos transparentes que deban dibujarse sobre el agua (estelas, partículas) se pueden añadir a `water.overlay`.

### API de consulta (lancha y física)

```js
water.getHeightAt(x, z)            // y de la superficie (incluye olas Gerstner)
water.getNormalAt(x, z)            // normal de la superficie (Vector3)
water.getDepthAt(x, z)             // profundidad en metros (negativa sobre tierra)
water.getWaveDisplacement(x, z, t) // desplazamiento Gerstner de un punto
water.sampleSurface(x, z)          // { height, normal, depth } en una sola llamada
```

Ejemplo de flotabilidad simple con 4 puntos del casco:

```js
const pts = [[0, 1.9], [0, -1.9], [0.7, 0], [-0.7, 0]];
let lift = 0;
for (const [lx, lz] of pts) {
  const p = boat.localToWorld(new THREE.Vector3(lx, 0, lz));
  const sub = water.getHeightAt(p.x, p.z) - p.y;  // cuánto está sumergido
  if (sub > 0) lift += sub * buoyancy;
}
if (water.getDepthAt(boat.position.x, boat.position.z) < 0.4) { /* encallado */ }
```

## Rendimiento

- Una sola pasada de la escena por frame (la copia con profundidad evita el doble render).
- `renderScale` (panel: `effectsResolution`) baja la resolución del pase de refracción.
- La malla de agua es radial: celdas finas cerca de la cámara y grandes en el horizonte; las olas se apagan con la distancia para evitar aliasing.
- Corales, rocas, pasto marino, palmeras y arbustos usan `InstancedMesh`.
- `causticsDispersion = 0` usa 1 muestra de caústicas en lugar de 3.
- El mapa de profundidad sólo se re-hornea cuando la cámara se aleja del centro de la región (`heightMapWorldSize`).

## Límites actuales

- La cámara debe quedar sobre el agua (no hay vista submarina todavía).
- Los reflejos son del cielo (cubemap). Las islas no se reflejan en el agua; eso requeriría un pase planar extra.
- La refracción es screen-space: lo que está fuera de pantalla no puede refractarse (en los bordes se usa la muestra sin distorsión).
