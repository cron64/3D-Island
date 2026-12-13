/**
 * NavigationConfig — parámetros de juego (todos editables en lil-gui).
 * Unidades SI: metros, segundos, radianes. La velocidad se muestra en km/h.
 */
export const NAV_CONFIG = {
  boat: {
    maxSpeed: 6.2, // m/s (≈ 22 km/h)
    boostMultiplier: 1.35, // SHIFT
    acceleration: 1.5, // m/s²
    deceleration: 0.35, // m/s² de frenado natural sin motor
    reverseSpeed: 2.2, // m/s
    brakeStrength: 2.4, // m/s² con SPACE
    steeringSpeed: 0.62, // rad/s a velocidad de crucero
    steeringResponsiveness: 2.4, // 1/s (suavizado del timón)
    waterResistance: 0.045, // arrastre cuadrático (1/m)
    rotationalDamping: 1.8, // 1/s (inercia de giro)
    lateralDrift: 0.45, // 0 = sin deriva, 1 = desliza mucho
    buoyancyStrength: 7, // rigidez del resorte de flotación (1/s²)
    buoyancyDamping: 0.75, // razón de amortiguamiento (calma)
    rollIntensity: 1, // inclinación al girar
    waveInfluence: 1, // cuánto afectan las olas a la velocidad
    minDepth: 0.28, // profundidad mínima bajo el casco antes de tocar fondo (m)
  },
  camera: {
    followDistance: 7.5,
    followHeight: 2.5,
    smoothing: 4.5, // 1/s
    rotationSensitivity: 0.0032, // rad por píxel
    minDistance: 2.8,
    maxDistance: 30,
    autoRecenter: 2.5, // s sin mover el ratón antes de volver detrás de la lancha
    transitionTime: 1.1, // s
  },
  player: {
    walkSpeed: 1.75,
    runSpeed: 4.3,
    jumpSpeed: 4.4,
    gravity: 13,
    turnSpeed: 9,
    maxSlope: 1.6, // tangente máxima de la pendiente que se puede subir
    minGround: -0.08, // no se camina donde el agua cubre más que esto (m)
    radius: 0.32,
  },
  map: {
    minimapSize: 220, // px
    minimapZoom: 1.7, // px por metro
    markerSize: 1,
    updateHz: 20,
    rotateMinimap: false,
    fullZoom: 2.2,
  },
  exploration: {
    landingDistance: 10, // m desde el centro de la lancha hasta tierra firme (las playas son muy tendidas)
    discoveryRadius: 70, // m desde la costa para descubrir una isla
    poiDiscoveryRadius: 40, // m para descubrir un punto de interés
    interactionDistance: 5, // m para "visitar" un punto de interés
    boardDistance: 4.2, // m desde el personaje hasta la lancha
    revealRadius: 55, // m que se despejan en la niebla del mapa
  },
};

export const STORAGE_KEYS = {
  exploration: 'tropical-exploration.progress.v1',
  tutorial: 'tropical-exploration.tutorial.v1',
  controls: 'tropical-exploration.controls-learned.v1',
};

export const storage = {
  get(key, fallback = null) {
    try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* modo privado / sin almacenamiento */ }
  },
  remove(key) { try { localStorage.removeItem(key); } catch { /* */ } },
};
