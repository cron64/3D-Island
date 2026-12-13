import * as THREE from 'three';

/**
 * PlayerModel — explorador sencillo hecho con primitivas y los presets PBR del
 * proyecto (lino, madera, paja). Altura ≈ 1.75 m. Animación procedural de
 * caminar/correr y pose sentada para ir a bordo de la lancha.
 */
export class PlayerModel extends THREE.Group {
  constructor(materials) {
    super();
    this.name = 'Explorer';
    const M = materials;
    const skin = new THREE.MeshStandardMaterial({ color: '#c8956f', roughness: 0.62, name: 'Skin' });
    const shirt = M.get('Natural Linen', { color: '#f4efe2', brightness: 1.35, tileSize: 0.35 });
    const pants = M.get('Natural Linen', { color: '#b9a682', saturation: 0.9, brightness: 1.05, tileSize: 0.35 });
    const straw = M.get('Palm Thatch', { tileSize: 0.25, color: '#f3e2b0', brightness: 1.1 });
    const leather = M.get('Weathered Wood', { color: '#8a6a4a', tileSize: 0.4, brightness: 1.0 });
    const bag = M.get('Natural Linen', { color: '#8fb3a3', saturation: 0.8, brightness: 1.1, tileSize: 0.3 });
    const mesh = (g, m, x = 0, y = 0, z = 0, parent = this) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o; };

    // piernas (pivote en la cadera)
    this.hips = new THREE.Group(); this.hips.position.y = 0.92; this.add(this.hips);
    this.legs = [-1, 1].map((s) => {
      const pivot = new THREE.Group(); pivot.position.set(0.1 * s, 0, 0); this.hips.add(pivot);
      mesh(new THREE.CapsuleGeometry(0.075, 0.62, 4, 10), pants, 0, -0.42, 0, pivot);
      mesh(new THREE.BoxGeometry(0.12, 0.08, 0.26), leather, 0, -0.86, 0.04, pivot);
      return pivot;
    });
    // torso, cabeza, sombrero
    this.torso = new THREE.Group(); this.torso.position.y = 0.92; this.add(this.torso);
    mesh(new THREE.CapsuleGeometry(0.17, 0.42, 6, 14), shirt, 0, 0.32, 0, this.torso).scale.set(1, 1, 0.72);
    mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.08, 10), skin, 0, 0.66, 0, this.torso);
    const head = (this.head = mesh(new THREE.SphereGeometry(0.115, 18, 14), skin, 0, 0.8, 0.01, this.torso));
    head.scale.set(0.95, 1.08, 1);
    mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.018, 28), straw, 0, 0.885, 0, this.torso);
    mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.12, 20), straw, 0, 0.95, 0, this.torso);
    mesh(new THREE.CylinderGeometry(0.131, 0.131, 0.03, 20), leather, 0, 0.91, 0, this.torso);
    // mochila de lona
    mesh(new THREE.BoxGeometry(0.3, 0.36, 0.14), bag, 0, 0.36, -0.19, this.torso);
    mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 12), pants, 0, 0.58, -0.2, this.torso).rotation.z = Math.PI / 2;
    // brazos (pivote en el hombro)
    this.arms = [-1, 1].map((s) => {
      const pivot = new THREE.Group(); pivot.position.set(0.23 * s, 0.58, 0); this.torso.add(pivot);
      mesh(new THREE.CapsuleGeometry(0.058, 0.3, 4, 10), shirt, 0, -0.16, 0, pivot);
      mesh(new THREE.CapsuleGeometry(0.048, 0.24, 4, 10), skin, 0, -0.44, 0.02, pivot);
      pivot.rotation.z = 0.08 * s;
      return pivot;
    });
    this.phase = 0;
    this.seated = false;
  }

  /** speed en m/s; airborne mientras salta. */
  animate(dt, speed, airborne = false) {
    if (this.seated) return;
    const run = Math.min(1, speed / 4);
    this.phase += dt * (speed > 0.05 ? 2.2 + speed * 1.7 : 0);
    const amp = Math.min(1, speed / 1.5) * (0.55 + run * 0.35);
    const s = Math.sin(this.phase);
    this.legs[0].rotation.x = s * amp * 0.75;
    this.legs[1].rotation.x = -s * amp * 0.75;
    this.arms[0].rotation.x = -s * amp * 0.6;
    this.arms[1].rotation.x = s * amp * 0.6;
    const bob = Math.abs(Math.cos(this.phase)) * 0.035 * amp;
    this.hips.position.y = 0.92 + bob;
    this.torso.position.y = 0.92 + bob;
    this.torso.rotation.x = run * 0.16;
    if (airborne) { this.legs[0].rotation.x = 0.5; this.legs[1].rotation.x = -0.2; this.arms[0].rotation.x = this.arms[1].rotation.x = -0.6; }
    // respiración en reposo
    if (speed < 0.05 && !airborne) this.torso.position.y = 0.92 + Math.sin(performance.now() * 0.002) * 0.006;
  }

  setSeated(on) {
    this.seated = on;
    if (on) {
      this.legs.forEach((l) => (l.rotation.x = -1.45));
      this.arms[0].rotation.x = this.arms[1].rotation.x = -0.75;
      this.hips.position.y = this.torso.position.y = 0;
      this.torso.rotation.x = -0.05;
    } else {
      this.hips.position.y = this.torso.position.y = 0.92;
      this.torso.rotation.x = 0;
    }
  }
}
