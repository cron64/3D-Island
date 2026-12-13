import * as THREE from 'three';
import { BoatPhysics } from './BoatPhysics.js';
import { BuoyancySystem } from './BuoyancySystem.js';

/**
 * BoatController — une entrada, física y flotación, y escribe la pose en el
 * modelo existente (Boat). No toca la geometría ni los materiales de la lancha.
 */
export class BoatController {
  constructor(boat, water, cfg) {
    this.boat = boat;
    this.water = water;
    this.cfg = cfg;
    this.physics = new BoatPhysics(water, cfg, { length: boat.spec.length, beam: boat.spec.beam });
    this.buoyancy = new BuoyancySystem(boat, water, cfg);
    this.active = false; // el jugador la pilota
    this.extra = { pitch: 0, roll: 0, lift: 0 };
    boat.autoFloat = false;
    this.place(boat.position.x, boat.position.z, boat.heading);
  }

  place(x, z, heading) {
    this.physics.reset(x, z, heading);
    this.buoyancy.reset(x, z, heading);
    this.extra.pitch = this.extra.roll = this.extra.lift = 0;
    this._apply();
  }

  get speed() { return this.physics.speed; }
  get forwardSpeed() { return this.physics.u; }
  get heading() { return this.physics.heading; }
  get state() {
    const u = this.physics.u;
    if (this.physics.grounded > 0.5 && Math.abs(u) < 0.6) return 'grounded';
    if (u < -0.15) return 'reverse';
    if (Math.abs(u) < 0.15) return 'stopped';
    return 'sailing';
  }

  update(dt, input, { paused = false } = {}) {
    const ph = this.physics, c = this.cfg;
    const cmd = this.active && !paused && input
      ? { throttle: input.throttle, steer: input.steer, brake: input.brake, boost: input.boost }
      : { throttle: 0, steer: 0, brake: !this.active, boost: false }; // sin piloto: se detiene sola
    if (!paused) ph.step(dt, cmd);

    // inclinaciones dinámicas: hacia dentro de la curva y proa arriba al acelerar
    const u = ph.u;
    const rollT = THREE.MathUtils.clamp(-ph.yawRate * u * 0.045 * c.rollIntensity, -0.11, 0.11);
    const pitchT = THREE.MathUtils.clamp(-ph.accel * 0.012 - Math.max(0, u) * 0.006, -0.07, 0.04);
    const liftT = Math.min(0.05, Math.abs(u) * 0.006);
    const k = 1 - Math.exp(-3 * dt);
    this.extra.roll += (rollT - this.extra.roll) * k;
    this.extra.pitch += (pitchT - this.extra.pitch) * k;
    this.extra.lift += (liftT - this.extra.lift) * k;
    // un leve vaivén propio, más visible en reposo (agua tranquila)
    this.buoyancy.step(dt, ph.position.x, ph.position.y, ph.heading, this.extra);
    this._apply();
  }

  _apply() {
    const b = this.boat, ph = this.physics, s = this.buoyancy.state;
    b.heading = ph.heading;
    b.position.set(ph.position.x, s.y, ph.position.y);
    b.rotation.set(s.pitch, ph.heading, s.roll, 'YXZ');
  }
}
