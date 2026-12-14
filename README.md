# Tropical Exploration World (three.js)

Mundo tropical para explorar en una lancha de madera. Incluye:

- **Agua tropical**: transparente, con cáusticas, olas Gerstner, Fresnel, refracción y espuma de costa.
- **Lancha de exploración procedural** de 4.20 × 1.60 × 0.85 m.
- **Islas** con terreno PBR, rocas, vegetación, cabañas, muelles y senderos.
- **Sistema global de materiales PBR** con texturas reales CC0 (Poly Haven / ambientCG) e iluminación HDRI.

- **Navegación y exploración**: física de lancha con flotación, 4 cámaras, desembarco y exploración a pie, minimapa y mapa completo, descubrimiento de islas, puntos de interés, HUD, pantalla de bienvenida y menú de pausa. Detalles y controles en `NAVIGATION.md`.

Controles rápidos: W/S acelerar y reversa, A/D timón, ESPACIO freno, SHIFT impulso, F desembarcar/abordar, C cámara, M mapa, ESC pausa.

## Otras carpetas

- `boat-v1/index.html`: primer prototipo de la lancha (un solo archivo, se abre directo en el navegador).

## Ejecutar

```bash
npm install
npm run dev      # servidor de desarrollo (Vite)
npm run build    # genera dist/ (estático)
```

Necesitas un navegador con WebGL2. Vistas disponibles:

| URL | Contenido |
|---|---|
| `/` | Juego: mundo completo con navegación |
| `/?view=boat` | Estudio de la lancha con fondo neutro y vistas fijas en `studio.setView('front' \| 'side' \| 'top' …)` |
| `/?view=materials` | Muestrario: una esfera por preset PBR |

## Panel (lil-gui)

| Carpeta | Controles |
|---|---|
| **Boat** | wood roughness, normal strength, paint wear, turquoise intensity, algae, metal roughness, fabric roughness, flotar con las olas, ver puntos de flotación y centro de masas |
| **Islands** | sand scale, rock roughness, vegetation density, terrain variation, texture scale, wind |
| **Water** | transparency, caustics, wave amplitude, reflection strength. La subcarpeta *Water (avanzado)* contiene todos los parámetros del sistema de agua |
| **Lighting** | sun, ambient, HDRI environment, shadow strength, shadow softness, exposure |
| **Materials (global presets)** | Edita cada preset (color, saturación, brillo, roughness, metalness, normal, AO, tamaño de tile). El cambio llega a todos los objetos que lo usan |
| **Presets** | Restaurar todo por defecto / restaurar solo materiales |
| **Debug** | Cámaras de validación, fps, draw calls, triángulos, texturas |

## Estructura

```
src/
├── main.js                       mundo + vistas ?view=boat / ?view=materials
├── materials/                    SISTEMA GLOBAL DE MATERIALES PBR
│   ├── MaterialManager.js        get(preset, overrides) · update() global · override() por instancia · reset()
│   ├── MaterialPresets.js        16 presets (13 pedidos + Palm Bark, Forest Soil, Small Plants)
│   ├── PBRMaterialFactory.js     MeshStandardMaterial con albedo/normal/roughness/AO reales; proyección UV o triplanar
│   ├── TextureManager.js         carga asíncrona, caché, espacios de color, anisotropía, HDRI
│   ├── TextureConfig.js          catálogo de sets (ruta, tamaño real, luminancia media)
│   ├── MaterialRegistry.js       qué materiales usan cada preset y sus overrides
│   └── MaterialUtils.js          GLSL compartido (gradación, triplanar, ruido), UV en metros, estadísticas
├── boat/
│   ├── Boat.js                   ensamblado, BOAT_SPEC, flotación, máscara de agua, LOD
│   ├── BoatHull.js               casco desde secciones (CatmullRom), tingladillo real, espesor, espejo, quilla/roda
│   ├── BoatFloor.js              cuadernas, tablas del piso, clavos y remaches (instanciados)
│   ├── BoatSeats.js              3 bancadas de dos tablas, durmientes, puntales
│   ├── BoatRails.js              regalas gruesas, buzarda, tapa del espejo, toletes, argolla
│   ├── BoatRope.js               cabo trenzado de 3 cordones helicoidales
│   ├── BoatLantern.js            farol náutico (globo, guardas, chimenea, asa, llama + luz)
│   ├── BoatCloth.js              paño de lino colgado sobre la borda, con pliegues
│   └── BoatMaterials.js          shader por capas: marfil, turquesa y madera expuesta con desgaste
├── islands/
│   ├── IslandSystem.js           islas, colocación, LOD y densidad de vegetación
│   ├── TerrainMaterial.js        splat PBR: arena seca / mojada / sumergida / suelo / roca
│   ├── Vegetation.js             palmeras, arbustos y matas con hojas reales; viento
│   └── Buildings.js              cabaña, muelle, sendero de piedra
├── water/ …                      sistema de agua (sin cambios funcionales, ver abajo)
├── underwater/ …                 fondo (ahora con arena PBR), corales, rocas, pasto marino
├── environment/Environment.js    cielo, sol, sombras, HDRI, exposición
├── scenes/                       BoatStudio.js, MaterialStudio.js
├── debug/                        WorldDebug.js (panel global), WaterDebug.js (agua avanzado)
└── utils/                        ruido, geometría, sweep (barrido de perfiles)
public/textures/                  texturas runtime (diff + nor_gl + ARM empaquetado)
public/hdri/                      HDRI (RGBE sin pérdida en PNG; original .hdr en assets-src/hdri)
assets-src/textures/              originales descargados, sin modificar
tools/pack_textures.py            genera public/textures desde assets-src (Pillow)
```

## Materiales PBR

```js
const materials = new MaterialManager(renderer, water.uniforms);
const wood  = materials.get('Weathered Wood');                    // compartido (1 material por preset)
const posts = materials.get('Weathered Wood', { tileSize: 0.9 }); // instancia con override
materials.update('Weathered Wood', { roughness: 0.7 });  // llega a los dos
materials.override(posts, { color: '#d8c8a8' });          // solo a la instancia
materials.reset('Weathered Wood');
await materials.ready();
```

- Cada preset tiene mapas reales de **albedo, normal, roughness y AO**. La altura se guarda en el canal B del ARM y se usa en las máscaras. El albedo usa `SRGBColorSpace`; los mapas de datos son lineales.
- El brillo de cada preset está calibrado con la luminancia media medida en su textura (`TextureConfig.meanLum`), para llegar a un albedo objetivo.
- Las texturas no guardan la escala de repetición. Cada material aplica la suya por uniform (UV en metros), así una misma textura sirve a materiales con escalas distintas.
- Detalle de fuentes y licencias: **ASSET_SOURCES.md**.

## Lancha

```js
const boat = new Boat({ materials, water });
scene.add(boat);
boat.placeOnWater(water, x, z, heading);
boat.autoFloat = true;            // altura, cabeceo y balance siguen a las olas (visual)
loop: boat.update(dt, water); boat.updateLOD(camera);
```

- `BOAT_SPEC`:
  - `length 4.2`, `beam 1.6`, `height 0.85`
  - `forward (0,0,1)`, proa en +Z
  - `centerOfMass` configurable
  - `draft 0.2`, `mass 160`
- `boat.floatPoints`: 8 puntos locales.
- `boat.sampleBuoyancy(water)` devuelve la altura del agua en cada punto.
- `boat.alignToWater(water, k)` alinea la lancha con la superficie.
- La lancha añade al `overlay` del agua una **máscara de profundidad** con la forma de la abertura del casco, para que no se vea agua dentro.

## Agua

`water.render(scene, camera)` reemplaza a `renderer.render`:

1. Pase opaco a un RenderTarget (color + profundidad).
2. Copia a pantalla escribiendo `gl_FragDepth`.
3. Superficie del agua y `overlay`.

API de consulta:

- `getHeightAt(x, z)`
- `getNormalAt(x, z)`
- `getDepthAt(x, z)`
- `getWaveDisplacement(x, z, t)`
- `sampleSurface(x, z)`

Integración con materiales propios:

- `water.applyUnderwater(mat)`: cáusticas.
- `water.applyShoreline(mat)`: arena mojada.
- `water.registerGround(obj)`: profundidad.

## Rendimiento

- Instancias para palmeras, arbustos, matas, flores, rocas, corales, pasto marino y clavos.
- Las construcciones y la lancha fusionan su geometría por material.
- LOD por distancia:
  - Lancha: clavos, cabo, paño, farol y luz.
  - Islas: matas y flores.
- `vegetationDensity` ajusta el número de instancias sin reconstruir nada.
- Una textura se descarga una sola vez y la comparten todos los materiales. La carga es asíncrona: la escena aparece en cuanto se crea.
- El formato ARM reduce cada set de 5 a 3 archivos (27 MB en total en runtime).

## Validación

Las capturas están en `screenshots/{boat,islands,materials,environment,comparison}`. Las notas están en **VALIDATION.md**, el diagnóstico inicial en **AUDIT.md** y el registro por fases en **CHANGELOG.md**.
