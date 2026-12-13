import * as THREE from 'three';

/**
 * Definición de las ondas Gerstner (escalas 1 y 2) y su evaluación en CPU.
 * La fórmula es idéntica a waves.glsl, por lo que la lancha (o cualquier
 * objeto flotante) puede sincronizarse exactamente con la superficie.
 *
 * [longitud de onda, desvío angular (rad), amplitud relativa]
 */
const BASE_WAVES = [
  [19.0, 0.0, 1.0],   // 1) baja frecuencia
  [11.5, 0.5, 0.55],
  [7.3, -0.65, 0.38],
  [4.2, 1.15, 0.2],   // 2) frecuencia media
  [2.8, -1.35, 0.14],
  [1.85, 2.5, 0.09],
];
export const WAVE_COUNT = BASE_WAVES.length;

export class WaterWaves {
  constructor(uniforms) {
    this.uniforms = uniforms;
    this.waves = BASE_WAVES.map(() => ({ dx: 1, dz: 0, k: 1, w: 1, a: 0, q: 0 }));
    uniforms.uWaves.value = this.waves.map(() => new THREE.Vector4());
    uniforms.uWaveAmps.value = this.waves.map(() => new THREE.Vector2());
    this.shoreDamping = 0.3;
  }

  /** Recalcula las ondas desde los parámetros (GUI). */
  update(params) {
    const theta = THREE.MathUtils.degToRad(params.waveDirection);
    const n = this.waves.length;
    this.shoreDamping = params.shoreDamping;
    BASE_WAVES.forEach(([L0, dAng, rel], i) => {
      const L = (L0 * params.waveScale) / Math.max(params.waveFrequency, 0.01);
      const k = (2 * Math.PI) / L;
      const ang = theta + dAng;
      const w = this.waves[i];
      w.dx = Math.cos(ang);
      w.dz = Math.sin(ang);
      w.k = k;
      w.w = Math.sqrt(9.81 * k) * params.waveSpeed * 0.55; // dispersión de aguas profundas
      w.a = rel * params.waveAmplitude;
      w.q = w.a > 0 ? Math.min(1, params.waveSteepness / (k * w.a * n)) : 0;
      this.uniforms.uWaves.value[i].set(w.dx, w.dz, w.k, w.w);
      this.uniforms.uWaveAmps.value[i].set(w.a, w.q);
    });
  }

  amplitudeScale(depth) {
    const t = THREE.MathUtils.clamp(depth / 3, 0, 1);
    return THREE.MathUtils.lerp(this.shoreDamping, 1, t * t * (3 - 2 * t));
  }

  /**
   * Desplazamiento Gerstner de un punto de la malla en reposo (x,z).
   * outNormal (opcional) recibe la normal analítica.
   */
  displacement(x, z, t, ampScale = 1, out = new THREE.Vector3(), outNormal = null) {
    out.set(0, 0, 0);
    let nx = 0, ny = 1, nz = 0;
    for (const wv of this.waves) {
      const a = wv.a * ampScale;
      const f = wv.k * (wv.dx * x + wv.dz * z) - wv.w * t;
      const c = Math.cos(f), s = Math.sin(f);
      out.x += wv.q * a * wv.dx * c;
      out.z += wv.q * a * wv.dz * c;
      out.y += a * s;
      const wa = wv.k * a;
      nx -= wv.dx * wa * c;
      nz -= wv.dz * wa * c;
      ny -= wv.q * wa * s;
    }
    if (outNormal) outNormal.set(nx, ny, nz).normalize();
    return out;
  }
}
