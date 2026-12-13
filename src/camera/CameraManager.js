import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BoatCamera, CAMERA_MODE_LABELS } from './BoatCamera.js';

/**
 * CameraManager — alterna entre la cámara de juego (BoatCamera, sigue a la
 * lancha o al personaje) y la cámara libre de depuración (OrbitControls, con
 * los encuadres de referencia del panel). Solo una está activa a la vez.
 */
export class CameraManager {
  constructor(camera, domElement, cfg, opts) {
    this.camera = camera;
    this.follow = new BoatCamera(camera, cfg, opts);
    this.orbit = new OrbitControls(camera, domElement);
    this.orbit.enableDamping = true;
    this.orbit.maxPolarAngle = Math.PI * 0.49;
    this.orbit.minDistance = 1.5;
    this.orbit.maxDistance = 420;
    this.orbit.enabled = false;
    this.free = false;
  }

  get modeLabel() { return this.free ? 'Cámara libre' : CAMERA_MODE_LABELS[this.follow.mode]; }

  setFree(on, preset) {
    this.free = on;
    this.orbit.enabled = on;
    if (on && preset) {
      this.camera.position.set(...preset.pos);
      this.orbit.target.set(...preset.target);
    } else if (on) {
      this.orbit.target.copy(this.follow.lookAt);
    }
    if (!on) this.follow._initialized = false;
    if (on && this.camera.fov !== 42) { this.camera.fov = 42; this.camera.updateProjectionMatrix(); }
    this.orbit.update();
  }

  next() { if (this.free) this.setFree(false); else this.follow.nextMode(); return this.modeLabel; }

  get target() { return this.free ? this.orbit.target : this.follow.lookAt; }

  update(dt, subject, mouse, msSinceMouse) {
    if (this.free) this.orbit.update();
    else this.follow.update(dt, subject, mouse, msSinceMouse);
  }
}
