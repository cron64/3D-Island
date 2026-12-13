import * as THREE from 'three';
import { Environment } from './environment/Environment.js';
import { TropicalWater } from './water/TropicalWater.js';
import { IslandSystem } from './islands/IslandSystem.js';
import { UnderwaterWorld } from './underwater/UnderwaterWorld.js';
import { WorldDebug } from './debug/WorldDebug.js';
import { MaterialManager } from './materials/MaterialManager.js';
import { Boat } from './boat/Boat.js';
import { startBoatStudio } from './scenes/BoatStudio.js';
import { startMaterialStudio } from './scenes/MaterialStudio.js';
import { Game } from './game/Game.js';
import { addGameDebug } from './debug/GameDebug.js';

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const VIEW = new URLSearchParams(location.search).get('view');
if (VIEW === 'boat') startBoatStudio(renderer).then((s) => (window.studio = s));
else if (VIEW === 'materials') startMaterialStudio(renderer).then((s) => { window.studio = s; renderer.setAnimationLoop(s.frame); });
else { document.getElementById('info')?.remove(); startWorld().then((w) => (window.tropical = w)); }

async function startWorld() {
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.3, 3000);
renderer.info.autoReset = false;

// ---------------------------------------------------------------- sistemas
const env = new Environment(renderer, scene);
const water = new TropicalWater(renderer, {
  envScene: env.envScene,
  heightMapWorldSize: 640,
  heightMapResolution: 512,
});
water.setSunDirection(env.sunDirection);
water.setSunColor(env.sunColor, env.sunIntensity);

// sistema global de materiales PBR (texturas reales, ver ASSET_SOURCES.md)
const materials = new MaterialManager(renderer, water.uniforms);
const hdriReady = env.loadHDRI(materials.textures).catch((e) => console.warn('[HDRI]', e));

const underwater = new UnderwaterWorld(scene, water, materials);
const islands = new IslandSystem(scene, water, materials);
const main = islands.add({ name: 'Main', position: new THREE.Vector3(0, 0, 0), radius: 22, height: 7, seed: 3, palms: 11, bushes: 130, plants: 420, hut: true, hutAngle: 0.35, dock: { length: 11 } });
islands.add({ name: 'Islet', position: new THREE.Vector3(58, 0, 34), radius: 7, height: 2.5, seed: 8, palms: 3, bushes: 8, plants: 40, hut: false, rocky: true, shelf: 3.6 });
islands.add({ name: 'Rocks', position: new THREE.Vector3(-46, 0, 52), radius: 4, height: 1.5, seed: 21, palms: 1, bushes: 2, plants: 10, hut: false, rocky: true, rocks: 1.4, shelf: 3.5 });
islands.add({ name: 'West', position: new THREE.Vector3(-64, 0, -22), radius: 13, height: 4.5, seed: 12, palms: 7, bushes: 60, plants: 200, hut: true, hutAngle: 2.2, dock: { length: 8 } });

// ---------------------------------------------------------------- lancha
const boat = new Boat({ materials, water });
scene.add(boat);
const di = main.dockInfo;
const dockEnd = di ? di.start.clone().addScaledVector(di.dir, di.length) : new THREE.Vector3(10, 0, 30);
const side = di ? new THREE.Vector3(di.dir.z, 0, -di.dir.x) : new THREE.Vector3(1, 0, 0);
const boatPos = dockEnd.clone().addScaledVector(di ? di.dir : side, -3.2).addScaledVector(side, 2.1);
const heading = di ? Math.atan2(di.dir.x, di.dir.z) + 0.12 : 0;

water.bake(scene);
underwater.scatter({ center: new THREE.Vector3(10, 0, 20), radius: 150, seed: 4 });
water.bake(scene); // incluye las rocas submarinas en el mapa de profundidad
boat.placeOnWater(water, boatPos.x, boatPos.z, heading);

// ---------------------------------------------------------------- juego (navegación + exploración)
// el personaje empieza en el muelle, junto a la lancha
const playerPos = di ? dockEnd.clone().addScaledVector(di.dir, -3.2) : boatPos.clone().addScaledVector(side, -2.5);
const game = new Game({
  renderer, scene, camera, water, islands, boat, materials, env,
  start: { boat: { x: boatPos.x, z: boatPos.z, heading }, player: { x: playerPos.x, z: playerPos.z, heading: Math.atan2(side.x, side.z) } },
});

// encuadres de referencia (cámara libre de depuración)
const B = boat.position, hut = main.hut ? main.hut.position.clone().add(main.position) : new THREE.Vector3();
const fwd = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
const v = (x) => x.toArray();
const at = (base, dx, dy, dz) => [base.x + dx, base.y + dy, base.z + dz];
const PRESETS = {
  'Aérea (referencia)': { pos: [26, 58, 78], target: [4, 0, 12] },
  'Lancha cerca de la isla': { pos: at(B, side.x * 7 + fwd.x * 6, 3.2, side.z * 7 + fwd.z * 6), target: at(B, -fwd.x * 6, 0.3, -fwd.z * 6) },
  'Agua desde la lancha': { pos: at(B, -fwd.x * 0.9, 1.25, -fwd.z * 0.9), target: at(B, side.x * 6 + fwd.x * 6, -0.6, side.z * 6 + fwd.z * 6) },
  'Lancha (aérea)': { pos: at(B, side.x * 9, 9, side.z * 9 - 2), target: v(B) },
  'Transición agua-arena': di ? { pos: at(di.start, -side.x * 3.5 + di.dir.x * 6.5, 1.5, -side.z * 3.5 + di.dir.z * 6.5), target: at(di.start, -side.x * 4.5 - di.dir.x * 1.0, -0.2, -side.z * 4.5 - di.dir.z * 1.0) } : { pos: [18, 9, 40], target: [6, -1, 18] },
  'Playa (cerca)': { pos: [-12, 3, 26], target: [-6, 0.2, 18] },
  'Rocas': { pos: [44, 4.2, 44], target: [56, 0.6, 35] },
  'Vegetación': { pos: at(hut, fwd.x * 9 - side.x * 9, 4.5, fwd.z * 9 - side.z * 9), target: at(hut, -side.x * 6, 2.5, -side.z * 6) },
  'Cabaña y muelle': { pos: at(hut, side.x * 10 + fwd.x * 8, 7, side.z * 10 + fwd.z * 8), target: at(hut, fwd.x * 6, 1, fwd.z * 6) },
  'Fondo marino': { pos: [44, 5, 52], target: [47, -6, 42] },
  'Vista cenital': { pos: [0.1, 150, 20], target: [0, 0, 18] },
};
function applyPreset(p) {
  game.cameras.setFree(true, p);
  if (game.cameraUI) { game.cameraUI.free = true; debug.gui.controllersRecursive().forEach((c) => c.updateDisplay()); }
}

const debug = new WorldDebug({ renderer, scene, water, env, materials, boat, islands, cameraPresets: PRESETS, onPreset: applyPreset });
debug.gui.domElement.classList.add('tx-gui');
debug.gui.title('Ajustes');
debug.gui.close();
addGameDebug(debug.gui, game);
game.gui = debug.gui;
if (!game.started) debug.gui.hide();

// ---------------------------------------------------------------- loop
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  water.resize();
});

const clock = new THREE.Clock();
function simulate(dt) {
  game.update(dt);
  water.update(dt, camera, scene);
  boat.update(dt, water);
}
function frame(dtOverride) {
  const dt = dtOverride ?? Math.min(clock.getDelta(), 0.05);
  renderer.info.reset();
  simulate(dt);
  env.update(camera, game.focus);
  boat.updateLOD(camera);
  islands.updateLOD(camera);
  water.render(scene, camera);
  debug.tick();
}
renderer.setAnimationLoop(() => frame());
/** Pruebas: avanza la simulación `seconds` a paso fijo sin renderizar. */
function advance(seconds, step = 1 / 30) {
  for (let t = 0; t < seconds; t += step) simulate(step);
  clock.getDelta();
}
await hdriReady;
// Acceso desde consola / pruebas: window.tropical.water.getHeightAt(x, z)
return { THREE, renderer, scene, camera, controls: game.cameras.orbit, game, advance, water, islands, underwater, env, materials, boat, debug, applyPreset, PRESETS, frame, ready: () => materials.ready() };
}
