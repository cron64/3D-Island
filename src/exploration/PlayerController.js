import * as THREE from 'three';

/**
 * PlayerController — personaje en tercera persona para explorar a pie.
 * Camina/corre relativo a la cámara (W/S adelante-atrás, A/D lateral), salta,
 * sube pendientes razonables y muelles, no entra en el agua y choca con rocas,
 * palmeras y cabañas (WorldQuery).
 */
export class PlayerController {
  constructor(model, world, cfg) {
    this.model = model;
    this.world = world;
    this.cfg = cfg;
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.heading = 0;
    this.onGround = true;
    this.speed = 0;
    this.surface = 'terrain';
    this._p = new THREE.Vector3();
  }

  spawn(x, z, heading = this.heading) {
    const s = this.world.surfaceAt(x, z);
    this.position.set(x, s.y, z);
    this.velocity.set(0, 0, 0);
    this.heading = heading;
    this.onGround = true;
    this._apply(0);
  }

  /** ¿Se puede pisar (x,z) viniendo desde la altura fromY? (agua, pendiente, escalones) */
  _canStand(x, z, fromY, stepLen) {
    const c = this.cfg, s = this.world.surfaceAt(x, z);
    if (s.kind === 'water' || s.y < c.minGround) return null;
    const rise = s.y - fromY;
    const maxRise = c.maxSlope * stepLen + (s.kind === 'dock' ? 0.72 : 0.14);
    if (rise > maxRise) return null;
    return s;
  }

  /** Intenta moverse (dx,dz): se desliza alrededor de rocas/arbustos y descarta lo no pisable. */
  _tryMove(dx, dz, baseY) {
    const p = this.position, q = this._p.set(p.x + dx, 0, p.z + dz);
    this.world.resolveCircle(q, this.cfg.radius);
    const step = Math.hypot(q.x - p.x, q.z - p.z);
    if (step < 1e-6) return false;
    if (!this._canStand(q.x, q.z, baseY, Math.max(step, 0.02))) return false;
    p.x = q.x; p.z = q.z;
    return true;
  }

  /** input: NavigationInput; viewYaw: hacia dónde mira la cámara (rad). */
  update(dt, input, viewYaw, { paused = false } = {}) {
    const c = this.cfg;
    let fw = 0, st = 0, run = false;
    if (input && !paused) { fw = input.throttle; st = input.steer; run = input.boost; }
    const fx = Math.sin(viewYaw), fz = Math.cos(viewYaw), lx = fz, lz = -fx;
    let wx = fx * fw + lx * st, wz = fz * fw + lz * st;
    const wl = Math.hypot(wx, wz);
    if (wl > 1) { wx /= wl; wz /= wl; }
    const vmax = run ? c.runSpeed : c.walkSpeed;
    const k = 1 - Math.exp(-dt * (this.onGround ? 10 : 2.5));
    this.velocity.x += (wx * vmax - this.velocity.x) * k;
    this.velocity.z += (wz * vmax - this.velocity.z) * k;

    // movimiento horizontal con deslizamiento por ejes si algo bloquea
    const p = this.position, groundY = this.world.groundAt(p.x, p.z);
    const dx = this.velocity.x * dt, dz = this.velocity.z * dt, step = Math.hypot(dx, dz);
    if (step > 1e-5) {
      const baseY = this.onGround ? p.y : Math.max(groundY, p.y);
      if (!this._tryMove(dx, dz, baseY)) {
        if (this._tryMove(dx, 0, baseY)) this.velocity.z *= 0.5;
        else if (this._tryMove(0, dz, baseY)) this.velocity.x *= 0.5;
        else { this.velocity.x *= 0.2; this.velocity.z *= 0.2; }
      }
    }

    // vertical: gravedad, salto, ajuste al suelo
    const s = this.world.surfaceAt(p.x, p.z);
    this.surface = s.kind;
    if (this.onGround) {
      if (s.y < p.y - 0.35) this.onGround = false; // borde del muelle / escalón
      else p.y += (s.y - p.y) * Math.min(1, dt * 18);
    }
    if (!this.onGround) {
      this.velocity.y -= c.gravity * dt;
      p.y += this.velocity.y * dt;
      if (p.y <= s.y) { p.y = s.y; this.velocity.y = 0; this.onGround = true; }
    }

    // orientación hacia el movimiento
    this.speed = Math.hypot(this.velocity.x, this.velocity.z);
    if (this.speed > 0.15 && wl > 0.01) {
      const target = Math.atan2(this.velocity.x, this.velocity.z);
      const d = Math.atan2(Math.sin(target - this.heading), Math.cos(target - this.heading));
      this.heading += d * (1 - Math.exp(-dt * c.turnSpeed));
    }
    this._apply(dt);
  }

  jump() {
    if (!this.onGround) return;
    this.velocity.y = this.cfg.jumpSpeed;
    this.onGround = false;
  }

  _apply(dt) {
    this.model.position.copy(this.position);
    this.model.rotation.set(0, this.heading, 0);
    this.model.animate(dt, this.onGround ? this.speed : 0, !this.onGround);
  }

  /** Ojos en el mundo (primera persona). */
  eye(out = new THREE.Vector3()) { return out.set(this.position.x, this.position.y + 1.62, this.position.z); }
}
