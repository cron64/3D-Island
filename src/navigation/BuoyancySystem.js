import * as THREE from 'three';

/**
 * BuoyancySystem — flotación por puntos sobre la superficie real de TropicalWater.
 *
 * Usa los puntos de flotación de la lancha (boat.floatPoints: proa izq/der,
 * centro izq/der, popa izq/der, roda y codaste) y consulta water.getHeightAt()
 * en cada uno. Un ajuste por mínimos cuadrados da la altura, el cabeceo (pitch)
 * y el balance (roll) objetivo; un oscilador amortiguado (resorte + amortiguador)
 * los sigue, de modo que la lancha acompaña las ondulaciones con peso y sin
 * movimientos bruscos, ni hundida ni flotando por encima.
 */
export class BuoyancySystem {
  constructor(boat, water, cfg) {
    this.boat = boat;
    this.water = water;
    this.cfg = cfg;
    this.points = boat.floatPoints.map((p) => p.clone());
    this.state = { y: 0, vy: 0, pitch: 0, vp: 0, roll: 0, vr: 0 };
    this.target = { y: 0, pitch: 0, roll: 0 };
    this.samples = new Float32Array(this.points.length);
    this.submersion = 0;
  }

  /** Objetivo de altura/pitch/roll a partir de la superficie del agua. */
  sample(x, z, heading) {
    const cos = Math.cos(heading), sin = Math.sin(heading);
    let sum = 0, pN = 0, pD = 0, rN = 0, rD = 0;
    const P = this.points;
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      const h = this.water.getHeightAt(x + p.x * cos + p.z * sin, z - p.x * sin + p.z * cos);
      this.samples[i] = h;
      sum += h; pN += h * p.z; pD += p.z * p.z; rN += h * p.x; rD += p.x * p.x;
    }
    const mean = sum / P.length;
    this.target.y = mean - this.boat.spec.draft;
    this.target.pitch = -Math.atan(pN / pD);
    this.target.roll = Math.atan(rN / rD);
    return this.target;
  }

  reset(x, z, heading) {
    const t = this.sample(x, z, heading), s = this.state;
    s.y = t.y; s.pitch = t.pitch; s.roll = t.roll; s.vy = s.vp = s.vr = 0;
  }

  /**
   * Integra el oscilador. `extra` añade inclinaciones dinámicas (giro, aceleración)
   * y `lift` la elevación por velocidad.
   */
  step(dt, x, z, heading, extra = { pitch: 0, roll: 0, lift: 0 }) {
    const t = this.sample(x, z, heading), s = this.state;
    const k = this.cfg.buoyancyStrength, c = 2 * this.cfg.buoyancyDamping * Math.sqrt(k);
    // la rotación responde algo más despacio que la altura (inercia del casco)
    const kr = k * 0.8, cr = 2 * this.cfg.buoyancyDamping * Math.sqrt(kr);
    const n = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      s.vy += (k * (t.y + extra.lift - s.y) - c * s.vy) * h; s.y += s.vy * h;
      s.vp += (kr * (t.pitch + extra.pitch - s.pitch) - cr * s.vp) * h; s.pitch += s.vp * h;
      s.vr += (kr * (t.roll + extra.roll - s.roll) - cr * s.vr) * h; s.roll += s.vr * h;
    }
    // límites de seguridad: nunca más de 6 cm fuera de su línea de flotación
    s.y = THREE.MathUtils.clamp(s.y, t.y - 0.06, t.y + 0.06 + extra.lift);
    s.pitch = THREE.MathUtils.clamp(s.pitch, -0.2, 0.2);
    s.roll = THREE.MathUtils.clamp(s.roll, -0.25, 0.25);
    this.submersion = t.y - s.y;
    return s;
  }
}
