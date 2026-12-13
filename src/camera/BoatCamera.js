import * as THREE from 'three';

/**
 * BoatCamera — cámara de seguimiento cinematográfica en tercera persona.
 * Sigue a un "sujeto" (la lancha o el personaje) con interpolación, rotación
 * libre con el ratón, zoom con la rueda y 4 modos con transición animada:
 *   third (detrás) · cinematic (alejada) · close (cercana) · first (primera persona)
 */
export const CAMERA_MODES = ['third', 'cinematic', 'close', 'first'];
export const CAMERA_MODE_LABELS = { third: 'Tercera persona', cinematic: 'Cinemática', close: 'Cercana', first: 'Primera persona' };

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const lerp = THREE.MathUtils.lerp;

export class BoatCamera {
  constructor(camera, cfg, { groundAt = () => -Infinity, waterAt = () => 0, clearance = null } = {}) {
    this.clearance = clearance;
    this.camera = camera;
    this.cfg = cfg;
    this.groundAt = groundAt;
    this.waterAt = waterAt;
    this.mode = 'third';
    this.userYaw = 0;
    this.userPitch = 0;
    this.zoom = 1;
    this.heading = 0; // rumbo suavizado del sujeto
    this.lookAt = new THREE.Vector3();
    this.p = { dist: cfg.followDistance, height: cfg.followHeight, lookUp: 0.9, ahead: 2, fov: 50, fp: 0, smooth: 1 };
    this._initialized = false;
    this._clear = 1;
  }

  /** Parámetros objetivo para el modo y el tipo de sujeto. */
  modeParams(mode, kind) {
    const c = this.cfg, onFoot = kind === 'player';
    const d = onFoot ? c.followDistance * 0.62 : c.followDistance, h = onFoot ? c.followHeight * 0.72 : c.followHeight;
    switch (mode) {
      case 'cinematic': return { dist: d * 2.5, height: h * 2.9, lookUp: 0.6, ahead: onFoot ? 2 : 7, fov: 38, fp: 0, smooth: 0.45 };
      case 'close': return { dist: d * 0.5, height: h * 0.55, lookUp: onFoot ? 1.3 : 0.7, ahead: 1, fov: 56, fp: 0, smooth: 1.3 };
      case 'first': return { dist: 0.01, height: 0, lookUp: 0, ahead: 0, fov: 68, fp: 1, smooth: 1 };
      default: return { dist: d, height: h, lookUp: onFoot ? 1.25 : 0.9, ahead: onFoot ? 1 : 2.2, fov: 50, fp: 0, smooth: 1 };
    }
  }

  /** Dirección horizontal hacia la que mira la cámara (para caminar relativo a la vista). */
  get viewYaw() { return this.heading + this.userYaw; }

  setMode(mode) {
    this.mode = mode;
    if (mode === 'first') this.userPitch = 0;
  }
  nextMode() {
    const i = CAMERA_MODES.indexOf(this.mode);
    this.setMode(CAMERA_MODES[(i + 1) % CAMERA_MODES.length]);
    return this.mode;
  }

  /** Salto inmediato (al empezar o al reiniciar). */
  snap(subject) { this._initialized = false; this.update(1 / 60, subject, { dx: 0, dy: 0, wheel: 0 }, 0); }

  /**
   * subject: { position, heading, eye (Vector3 mundo, ojos), kind, moving }
   * mouse: { dx, dy, wheel } acumulado del frame
   */
  update(dt, subject, mouse, msSinceMouse = 1e9) {
    const c = this.cfg, cam = this.camera;
    const target = this.modeParams(this.mode, subject.kind);
    const kBlend = this._initialized ? 1 - Math.exp(-dt * (3.2 / Math.max(0.2, c.transitionTime))) : 1;
    for (const k of Object.keys(target)) this.p[k] = lerp(this.p[k], target[k], kBlend);
    const P = this.p;

    // ratón: rotación libre alrededor del sujeto y ángulo vertical
    this.userYaw -= mouse.dx * c.rotationSensitivity;
    this.userPitch = THREE.MathUtils.clamp(this.userPitch - mouse.dy * c.rotationSensitivity, -0.55, 0.9);
    if (P.fp > 0.5) this.userYaw = THREE.MathUtils.clamp(this.userYaw, -2.1, 2.1);
    else this.userYaw = Math.atan2(Math.sin(this.userYaw), Math.cos(this.userYaw));
    if (mouse.wheel) this.zoom = THREE.MathUtils.clamp(this.zoom * Math.pow(1.1, mouse.wheel), c.minDistance / c.followDistance, c.maxDistance / c.followDistance);
    // la lancha arrastra la cámara; a pie, la cámara solo gira con el ratón
    const follow = subject.followHeading !== false;
    // volver detrás del sujeto cuando el usuario deja el ratón y se mueve
    if (follow && msSinceMouse > c.autoRecenter * 1000 && subject.moving) {
      const k = 1 - Math.exp(-dt * 0.9);
      this.userYaw -= this.userYaw * k;
      this.userPitch -= this.userPitch * k * 0.5;
    }

    // rumbo suavizado (la cámara no se ata rígidamente al modelo)
    const dh = Math.atan2(Math.sin(subject.heading - this.heading), Math.cos(subject.heading - this.heading));
    if (!follow && this._initialized) { /* rumbo fijo: lo cambia el ratón (userYaw) */ }
    else this.heading = this._initialized ? this.heading + dh * (1 - Math.exp(-dt * c.smoothing * 0.55 * P.smooth * (1 + P.fp * 8))) : subject.heading;

    // ---- tercera persona
    const az = this.heading + Math.PI + this.userYaw;
    const dist = P.dist * (P.fp > 0.5 ? 1 : this.zoom);
    const elev = Math.atan2(P.height, Math.max(0.01, P.dist)) + this.userPitch;
    const horiz = Math.cos(elev) * Math.hypot(P.dist, P.height) * (dist / Math.max(0.01, P.dist));
    const vert = Math.sin(elev) * Math.hypot(P.dist, P.height) * (dist / Math.max(0.01, P.dist));
    const base = _a.copy(subject.position);
    const tp = _b.set(base.x + Math.sin(az) * horiz, base.y + vert + P.lookUp * 0.5, base.z + Math.cos(az) * horiz);
    const fwdx = Math.sin(this.heading), fwdz = Math.cos(this.heading);
    const tl = _c.set(base.x + fwdx * P.ahead, base.y + P.lookUp, base.z + fwdz * P.ahead);

    // ---- primera persona: ojos del sujeto, mirada libre
    if (P.fp > 0.001) {
      const yaw = (follow ? subject.heading : this.heading) + this.userYaw, pitch = this.userPitch * 0.8 - 0.06;
      const eye = subject.eye;
      tp.lerp(eye, P.fp);
      const lx = eye.x + Math.sin(yaw) * Math.cos(pitch) * 10, ly = eye.y + Math.sin(pitch) * 10, lz = eye.z + Math.cos(yaw) * Math.cos(pitch) * 10;
      tl.x = lerp(tl.x, lx, P.fp); tl.y = lerp(tl.y, ly, P.fp); tl.z = lerp(tl.z, lz, P.fp);
    }

    // no meterse dentro de arbustos, rocas o cabañas: acercar la cámara al sujeto
    if (P.fp < 0.5 && this.clearance) {
      const from = _d.set(base.x, base.y + P.lookUp, base.z);
      const f = this.clearance(from, tp);
      this._clear = this._initialized ? (f < this._clear ? f : this._clear + (f - this._clear) * (1 - Math.exp(-dt * 1.5))) : f;
      if (this._clear < 0.999) tp.lerpVectors(from, tp, this._clear);
    }
    // no atravesar el agua ni el terreno
    if (P.fp < 0.5) {
      const minY = Math.max(this.waterAt(tp.x, tp.z) + 0.45, this.groundAt(tp.x, tp.z) + 0.6);
      if (tp.y < minY) tp.y = minY;
    }

    if (!this._initialized) {
      cam.position.copy(tp);
      this.lookAt.copy(tl);
      this._initialized = true;
    } else {
      const k = 1 - Math.exp(-dt * c.smoothing * P.smooth * (1 + P.fp * 10));
      cam.position.lerp(tp, k);
      this.lookAt.lerp(tl, Math.min(1, k * 1.6));
    }
    if (Math.abs(cam.fov - P.fov) > 0.01) { cam.fov = P.fov; cam.updateProjectionMatrix(); }
    cam.lookAt(this.lookAt);
  }
}
