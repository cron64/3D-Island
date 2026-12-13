import { CAMERA_MODES, CAMERA_MODE_LABELS } from '../camera/BoatCamera.js';

/** Carpetas de lil-gui para el juego: Boat Physics, Camera, Map, Exploration. */
export function addGameDebug(gui, game) {
  const C = game.cfg;
  const b = gui.addFolder('Boat Physics');
  b.add(C.boat, 'maxSpeed', 1, 14, 0.1).name('max speed (m/s)');
  b.add(C.boat, 'boostMultiplier', 1, 2, 0.01).name('SHIFT boost');
  b.add(C.boat, 'acceleration', 0.2, 5, 0.05);
  b.add(C.boat, 'deceleration', 0, 2, 0.01);
  b.add(C.boat, 'reverseSpeed', 0.3, 5, 0.05).name('reverse speed');
  b.add(C.boat, 'brakeStrength', 0.2, 6, 0.05).name('brake');
  b.add(C.boat, 'steeringSpeed', 0.1, 2, 0.01).name('steering speed');
  b.add(C.boat, 'steeringResponsiveness', 0.3, 8, 0.05).name('steering response');
  b.add(C.boat, 'waterResistance', 0, 0.3, 0.001).name('water resistance');
  b.add(C.boat, 'rotationalDamping', 0.2, 8, 0.05).name('rotational damping');
  b.add(C.boat, 'lateralDrift', 0, 1, 0.01).name('lateral drift');
  b.add(C.boat, 'buoyancyStrength', 1, 30, 0.1).name('buoyancy');
  b.add(C.boat, 'buoyancyDamping', 0.2, 1.5, 0.01).name('buoyancy damping');
  b.add(C.boat, 'rollIntensity', 0, 3, 0.01).name('roll intensity');
  b.add(C.boat, 'waveInfluence', 0, 3, 0.01).name('wave influence');
  b.add(C.boat, 'minDepth', 0.1, 1, 0.01).name('min depth (m)');

  const c = gui.addFolder('Camera');
  const cm = { mode: game.cameras.follow.mode, free: game.cameras.free };
  c.add(cm, 'mode', Object.fromEntries(CAMERA_MODES.map((m) => [CAMERA_MODE_LABELS[m], m]))).onChange((m) => { game.cameras.setFree(false); game.cameras.follow.setMode(m); cm.free = false; c.controllersRecursive().forEach((x) => x.updateDisplay()); });
  c.add(cm, 'free').name('free camera (debug)').onChange((v) => game.cameras.setFree(v));
  c.add(C.camera, 'followDistance', 2, 20, 0.1).name('follow distance');
  c.add(C.camera, 'followHeight', 0.5, 10, 0.05).name('follow height');
  c.add(C.camera, 'smoothing', 0.5, 15, 0.1).name('camera smoothing');
  c.add(C.camera, 'rotationSensitivity', 0.0005, 0.01, 0.0001).name('rotation sensitivity');
  c.add(C.camera, 'minDistance', 1, 10, 0.1).name('zoom min');
  c.add(C.camera, 'maxDistance', 10, 80, 0.5).name('zoom max');
  c.add(C.camera, 'autoRecenter', 0.5, 10, 0.1).name('auto recenter (s)');
  c.add(C.camera, 'transitionTime', 0.2, 3, 0.05).name('transition (s)');
  game.cameraUI = cm;

  const m = gui.addFolder('Map');
  m.add(C.map, 'minimapSize', 120, 340, 1).name('minimap size (px)').onChange(() => game.minimap.resize());
  m.add(C.map, 'minimapZoom', 0.4, 8, 0.05).name('minimap zoom (px/m)').listen();
  m.add(C.map, 'fullZoom', 0.6, 14, 0.05).name('full map zoom').listen();
  m.add(C.map, 'markerSize', 0.5, 2, 0.01).name('marker size');
  m.add(C.map, 'updateHz', 2, 60, 1).name('update frequency (Hz)');
  m.add(C.map, 'rotateMinimap').name('map rotation (heading up)');

  const e = gui.addFolder('Exploration');
  e.add(C.exploration, 'landingDistance', 2, 15, 0.1).name('landing distance');
  e.add(C.exploration, 'discoveryRadius', 10, 200, 1).name('discovery radius');
  e.add(C.exploration, 'poiDiscoveryRadius', 5, 120, 1).name('POI discovery radius');
  e.add(C.exploration, 'interactionDistance', 1, 15, 0.1).name('interaction distance');
  e.add(C.exploration, 'boardDistance', 1.5, 8, 0.1).name('board distance');
  e.add(C.exploration, 'revealRadius', 10, 150, 1).name('map reveal radius');
  e.add(C.player, 'walkSpeed', 0.5, 4, 0.05).name('walk speed');
  e.add(C.player, 'runSpeed', 1, 9, 0.05).name('run speed');
  e.add({ reset: () => { game.exploration.discovery.reset(); } }, 'reset').name('Reiniciar exploración');
  [b, c, m, e].forEach((f) => f.close());
}
