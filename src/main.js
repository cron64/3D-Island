import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Environment } from './environment/Environment.js';
import { TropicalWater } from './water/TropicalWater.js';
import { IslandSystem } from './islands/IslandSystem.js';
import { UnderwaterWorld } from './underwater/UnderwaterWorld.js';
import { WaterDebug } from './debug/WaterDebug.js';

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.5, 3000);

// ---------------------------------------------------------------- sistemas
const env = new Environment(renderer, scene);
const water = new TropicalWater(renderer, {
  envScene: env.envScene,
  heightMapWorldSize: 640,
  heightMapResolution: 512,
});
water.setSunDirection(env.sunDirection);
water.setSunColor(env.sunColor, env.sunIntensity);

const underwater = new UnderwaterWorld(scene, water);
const islands = new IslandSystem(scene, water);
islands.add({ name: 'Main', position: new THREE.Vector3(0, 0, 0), radius: 22, height: 7, seed: 3, palms: 9, bushes: 45, hut: true, hutAngle: 0.35 });
islands.add({ name: 'Islet', position: new THREE.Vector3(58, 0, 34), radius: 7, height: 2.5, seed: 8, palms: 3, bushes: 8, hut: false, rocky: true, shelf: 3.6 });
islands.add({ name: 'Rocks', position: new THREE.Vector3(-46, 0, 52), radius: 4, height: 1.5, seed: 21, palms: 1, bushes: 2, hut: false, rocky: true, rocks: 1.4, shelf: 3.5 });

water.bake(scene);
underwater.scatter({ center: new THREE.Vector3(10, 0, 20), radius: 150, seed: 4 });
water.bake(scene); // incluye las rocas submarinas en el mapa de profundidad

// ---------------------------------------------------------------- cámara
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.47;
controls.minDistance = 6;
controls.maxDistance = 420;
const PRESETS = {
  'Aérea (referencia)': { pos: [26, 58, 78], target: [4, 0, 12] },
  'Cerca de la orilla': { pos: [18, 9, 40], target: [6, -1, 18] },
  'Desde una lancha': { pos: [-10, 2.4, 52], target: [2, 0, 10] },
  'Vista cenital': { pos: [0.1, 150, 20], target: [0, 0, 18] },
};
function applyPreset(p) {
  camera.position.set(...p.pos);
  controls.target.set(...p.target);
  controls.update();
}
applyPreset(PRESETS['Aérea (referencia)']);

const debug = new WaterDebug(water, { cameraPresets: PRESETS, onPreset: applyPreset });

// ---------------------------------------------------------------- loop
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  water.resize();
});

const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  controls.update();
  env.update(camera, controls.target);
  water.update(dt, camera, scene);
  water.render(scene, camera);
  debug.tick();
}
renderer.setAnimationLoop(frame);

// Acceso desde consola / pruebas: window.tropical.water.getHeightAt(x, z)
window.tropical = { THREE, renderer, scene, camera, controls, water, islands, underwater, env, applyPreset, PRESETS, frame };
