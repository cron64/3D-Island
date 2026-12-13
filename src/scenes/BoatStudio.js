import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MaterialManager } from '../materials/MaterialManager.js';
import { Boat } from '../boat/Boat.js';

/**
 * Estudio de la lancha (?view=boat): fondo neutro como la hoja de referencia,
 * HDRI real para la iluminación y vistas fijas (frontal, trasera, lateral,
 * superior, inferior, isométrica, primeros planos).
 */
export const BOAT_VIEWS = {
  isometric: { pos: [3.3, 2.3, 3.6], target: [0, 0.3, 0.1] },
  side: { pos: [6.2, 0.45, 0], target: [0, 0.4, 0], fov: 30 },
  front: { pos: [0, 0.75, 6.0], target: [0, 0.4, 0], fov: 30 },
  back: { pos: [0, 0.85, -6.0], target: [0, 0.4, 0], fov: 30 },
  top: { pos: [0, 7.5, 0.001], target: [0, 0, 0], fov: 38 },
  bottom: { pos: [0, -7.0, 0.001], target: [0, 0, 0], fov: 38 },
  closeBow: { pos: [0.9, 1.15, 3.0], target: [0, 0.6, 1.75], fov: 34 },
  closeLantern: { pos: [0.55, 1.05, 2.0], target: [0, 0.7, 1.65], fov: 30 },
  closeSeat: { pos: [0.9, 1.4, 0.2], target: [0, 0.35, -0.6], fov: 36 },
  closeCloth: { pos: [1.5, 0.9, 0.9], target: [0.65, 0.5, 0.25], fov: 32 },
  closeHull: { pos: [1.7, 0.35, -0.6], target: [0.6, 0.3, -0.3], fov: 32 },
  closeHullLow: { pos: [1.4, -0.25, 0.8], target: [0.5, 0.15, 0.4], fov: 32 },
};

export async function startBoatStudio(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#ebe6da');
  const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.05, 100);
  const materials = new MaterialManager(renderer);

  const hdr = await materials.textures.loadHDRI();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(hdr).texture;
  scene.environmentIntensity = 0.9;

  const sun = new THREE.DirectionalLight('#fff1dc', 2.4);
  sun.position.set(4, 7, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 30 });
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.01;
  sun.shadow.radius = 4;
  scene.add(sun);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.22 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  ground.receiveShadow = true;
  scene.add(ground);

  const boat = new Boat({ materials });
  scene.add(boat);
  boat.update(0);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  function setView(name) {
    const v = BOAT_VIEWS[name];
    camera.fov = v.fov ?? 32;
    camera.position.set(...v.pos);
    controls.target.set(...v.target);
    ground.visible = name !== 'bottom';
    camera.updateProjectionMatrix();
    controls.update();
  }
  setView('isometric');
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
  function frame() { controls.update(); renderer.render(scene, camera); }
  renderer.setAnimationLoop(frame);
  await materials.ready();
  renderer.setAnimationLoop(null);
  return { renderer, scene, camera, controls, boat, materials, setView, frame, VIEWS: BOAT_VIEWS };
}
