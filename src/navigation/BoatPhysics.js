import * as THREE from 'three';

const _v = new THREE.Vector2();

/**
 * BoatPhysics — dinámica plana (XZ) de una lancha pequeña de desplazamiento.
 *
 *  - Velocidad en coordenadas del mundo; se descompone en avance (u) y deriva (v).
 *  - Motor: aceleración progresiva hacia la velocidad objetivo (más suave cerca del máximo).
 *  - Sin motor: frenado natural + resistencia cuadrática del agua (inercia).
 *  - Timón: su efecto depende de la velocidad (giros lentos a baja velocidad) y
 *    se invierte en reversa; la velocidad de giro tiene inercia (rotationalDamping).
 *  - Deriva lateral: la lancha sigue resbalando en la dirección previa al girar.
 *  - Olas: la pendiente del agua a lo largo del casco acelera o frena un poco.
 *  - Fondo/costa: puntos del casco consultan water.getDepthAt(); si tocan fondo,
 *    se empuja la lancha hacia aguas más profundas y se amortigua la velocidad.
 *
 * Convención: heading = rotation.y; avance = (sin h, cos h).
 */
export class BoatPhysics {
  constructor(water, cfg, { length = 4.2, beam = 1.6 } = {}) {
    this.water = water;
    this.cfg = cfg;
    this.velocity = new THREE.Vector2();
    this.position = new THREE.Vector2();
    this.heading = 0;
    this.yawRate = 0;
    this.steer = 0; // timón suavizado (-1..1, + = izquierda)
    this.throttle = 0; // motor suavizado
    this.u = 0; // velocidad de avance (m/s, signo)
    this.accel = 0;
    this.grounded = 0; // 0..1 (contacto con el fondo)
    this.halfLength = length / 2;
    this.halfBeam = beam / 2;
    // puntos de contacto del casco (local x, z)
    this.hullPoints = [
      [0, length * 0.5], [-beam * 0.32, length * 0.32], [beam * 0.32, length * 0.32],
      [-beam * 0.48, 0], [beam * 0.48, 0], [-beam * 0.38, -length * 0.46], [beam * 0.38, -length * 0.46],
    ];
    this.bounds = null; // { minX, maxX, minZ, maxZ } (lo fija el juego a partir de la carta)
  }

  get forward() { return _v.set(Math.sin(this.heading), Math.cos(this.heading)); }
  get speed() { return this.velocity.length(); }

  reset(x, z, heading) {
    this.position.set(x, z);
    this.heading = heading;
    this.velocity.set(0, 0);
    this.yawRate = this.steer = this.throttle = this.u = this.accel = 0;
  }

  /**
   * @param input { throttle -1..1, steer -1..1, brake bool, boost bool }
   */
  step(dt, input) {
    const c = this.cfg;
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
    const rx = -fz, rz = fx; // derecha (lado -X local cuando avanza a +Z)
    let u = this.velocity.x * fx + this.velocity.y * fz;
    let v = this.velocity.x * rx + this.velocity.y * rz;
    const u0 = u;

    // ---------------------------------------------------------------- motor
    const kT = 1 - Math.exp(-3.5 * dt);
    this.throttle += (input.throttle - this.throttle) * kT; // la palanca no es instantánea
    const maxF = c.maxSpeed * (input.boost && input.throttle > 0 ? c.boostMultiplier : 1);
    if (Math.abs(this.throttle) > 0.02) {
      const target = this.throttle > 0 ? maxF * this.throttle : c.reverseSpeed * this.throttle;
      const diff = target - u;
      // progresiva: empuja fuerte desde parado y se suaviza al acercarse al objetivo
      const ease = 0.35 + 0.65 * Math.min(1, Math.abs(diff) / Math.max(1, Math.abs(target) * 0.5));
      const reversing = Math.sign(target) !== Math.sign(u) && Math.abs(u) > 0.05;
      const a = c.acceleration * ease * (reversing ? 1.25 : 1);
      u += THREE.MathUtils.clamp(diff, -a * dt, a * dt);
    }
    // resistencia del agua (siempre) + frenado natural (sin motor)
    const drag = c.waterResistance * u * Math.abs(u) + (Math.abs(this.throttle) < 0.05 ? c.deceleration * Math.sign(u) : 0);
    u -= Math.sign(u) * Math.min(Math.abs(u), Math.abs(drag) * dt);
    if (input.brake) u -= Math.sign(u) * Math.min(Math.abs(u), c.brakeStrength * dt);

    // ---------------------------------------------------------------- olas
    if (c.waveInfluence > 0) {
      const L = this.halfLength * 0.9, px = this.position.x, pz = this.position.y;
      const slope = (this.water.getHeightAt(px + fx * L, pz + fz * L) - this.water.getHeightAt(px - fx * L, pz - fz * L)) / (2 * L);
      u -= 9.81 * slope * 0.35 * c.waveInfluence * dt; // subir la ola frena, bajarla acelera
    }

    // ---------------------------------------------------------------- timón
    this.steer += (input.steer - this.steer) * (1 - Math.exp(-c.steeringResponsiveness * dt));
    const sp = Math.abs(u);
    const authority = Math.min(1, Math.pow(sp / (c.maxSpeed * 0.5), 0.85)) * (1 + 0.25 * Math.min(1, sp / c.maxSpeed));
    const targetYaw = this.steer * c.steeringSpeed * (0.06 + authority) * (u < -0.05 ? -1 : 1);
    this.yawRate += (targetYaw - this.yawRate) * (1 - Math.exp(-c.rotationalDamping * dt));
    this.heading += this.yawRate * dt;

    // deriva: la componente lateral se disipa según lateralDrift
    const lateralDecay = 0.6 + 5.5 * (1 - c.lateralDrift);
    v *= Math.exp(-lateralDecay * dt);
    // al girar, parte de la velocidad de avance "resbala" hacia fuera de la curva
    v -= this.yawRate * u * 0.12 * c.lateralDrift * dt;

    // recomponer en el nuevo rumbo
    const nfx = Math.sin(this.heading), nfz = Math.cos(this.heading);
    const nrx = -nfz, nrz = nfx;
    this.velocity.set(nfx * u + nrx * v, nfz * u + nrz * v);
    this.accel = (u - u0) / Math.max(dt, 1e-4);
    this.u = u;
    this.position.addScaledVector(this.velocity, dt);

    this._collide(dt);
    this._bounds();
  }

  /** Contacto con fondo, costa, rocas y muelles (todo lo horneado en el mapa de profundidad). */
  _collide(dt) {
    const c = this.cfg, W = this.water;
    const cos = Math.cos(this.heading), sin = Math.sin(this.heading);
    let hits = 0;
    const push = new THREE.Vector2();
    for (const [lx, lz] of this.hullPoints) {
      const x = this.position.x + lx * cos + lz * sin, z = this.position.y - lx * sin + lz * cos;
      const d = W.getDepthAt(x, z);
      if (d >= c.minDepth) continue;
      // gradiente de profundidad -> dirección hacia aguas más profundas
      const e = 0.6;
      const gx = W.getDepthAt(x + e, z) - W.getDepthAt(x - e, z);
      const gz = W.getDepthAt(x, z + e) - W.getDepthAt(x, z - e);
      const n = new THREE.Vector2(gx, gz);
      if (n.lengthSq() < 1e-6) n.set(x - this.position.x, z - this.position.y).multiplyScalar(-1);
      n.normalize();
      push.addScaledVector(n, Math.min(0.5, c.minDepth - d));
      hits++;
    }
    this.grounded += ((hits ? 1 : 0) - this.grounded) * Math.min(1, dt * 6);
    if (!hits) return;
    push.multiplyScalar(1 / hits);
    const len = push.length();
    if (len < 1e-5) return;
    const n = push.clone().normalize();
    this.position.addScaledVector(n, Math.min(len, 0.25) * Math.min(1, dt * 10) + 0.002);
    const into = this.velocity.dot(n);
    if (into < 0) this.velocity.addScaledVector(n, -into * 1.15); // sin velocidad hacia la costa
    this.velocity.multiplyScalar(Math.exp(-2.2 * dt)); // roce con la arena
    this.yawRate *= Math.exp(-3 * dt);
  }

  _bounds() {
    const B = this.bounds;
    if (!B) return;
    const p = this.position, v = this.velocity;
    if (p.x < B.minX) { p.x = B.minX; v.x = Math.max(0, v.x); }
    if (p.x > B.maxX) { p.x = B.maxX; v.x = Math.min(0, v.x); }
    if (p.y < B.minZ) { p.y = B.minZ; v.y = Math.max(0, v.y); }
    if (p.y > B.maxZ) { p.y = B.maxZ; v.y = Math.min(0, v.y); }
  }
}
