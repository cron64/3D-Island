import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MaterialManager } from '../materials/MaterialManager.js';

/**
 * Muestrario de materiales (?view=materials): una esfera por preset global,
 * iluminada con el HDRI y el sol. Sirve para validar cada material PBR aislado.
 */
export async function startMaterialStudio(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#ebe6da');
  const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 100);
  const materials = new MaterialManager(renderer);
  const hdr = await materials.textures.loadHDRI();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(hdr).texture;
  scene.environmentIntensity = 0.9;
  const sun = new THREE.DirectionalLight('#fff1dc', 2.2);
  sun.position.set(3, 5, 4);
  scene.add(sun);

  const names = Object.keys(materials.presets);
  const cols = 6, r = 0.42, gap = 1.12;
  const labels = [];
  names.forEach((name, i) => {
    const g = new THREE.SphereGeometry(r, 64, 32);
    // UV en metros (perímetro × medio perímetro)
    const uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * Math.PI * 2 * r, uv.getY(k) * Math.PI * r);
    const m = new THREE.Mesh(g, materials.get(name));
    const row = Math.floor(i / cols), col = i % cols;
    m.position.set((col - (cols - 1) / 2) * gap, -(row - 1) * gap * 1.15, 0);
    scene.add(m);
    labels.push({ name, obj: m });
  });
  camera.position.set(0, 0.2, 8.6);
  const controls = new OrbitControls(camera, renderer.domElement);
  const layer = document.createElement('div');
  layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;font:12px/1.2 system-ui,sans-serif;color:#3b3a35';
  document.body.appendChild(layer);
  const els = labels.map(({ name }) => { const d = document.createElement('div'); d.textContent = name; d.style.cssText = 'position:absolute;transform:translate(-50%,0);white-space:nowrap'; layer.appendChild(d); return d; });
  const v = new THREE.Vector3();
  function frame() {
    controls.update();
    renderer.render(scene, camera);
    labels.forEach(({ obj }, i) => {
      v.copy(obj.position).add(new THREE.Vector3(0, -r - 0.08, 0)).project(camera);
      els[i].style.left = ((v.x + 1) / 2) * innerWidth + 'px';
      els[i].style.top = ((1 - v.y) / 2) * innerHeight + 'px';
    });
  }
  await materials.ready();
  return { renderer, scene, camera, materials, frame };
}
