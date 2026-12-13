/**
 * WorldToMap — transformación entre coordenadas del mundo Three.js y del mapa.
 * Convención náutica: Norte = -Z (arriba), Este = +X (derecha).
 *   rumbo (bearing, grados desde el norte en sentido horario) = π - heading
 */
export class WorldToMap {
  constructor(bounds) { this.bounds = bounds; }

  /** Mundo -> coordenadas normalizadas 0..1 del mapa completo. */
  toUV(x, z) { const b = this.bounds; return { u: (x - b.minX) / b.size, v: (z - b.minZ) / b.size }; }
  fromUV(u, v) { const b = this.bounds; return { x: b.minX + u * b.size, z: b.minZ + v * b.size }; }

  /**
   * Vista: centro en el mundo (cx,cz), escala en px/m, rotación opcional (rad)
   * y centro en pantalla (sx,sy). Devuelve funciones de ida y vuelta.
   */
  view({ cx, cz, scale, rotation = 0, sx, sy }) {
    const c = Math.cos(rotation), s = Math.sin(rotation);
    return {
      toScreen: (x, z) => {
        const dx = (x - cx) * scale, dz = (z - cz) * scale;
        return { x: sx + dx * c - dz * s, y: sy + dx * s + dz * c };
      },
      toWorld: (px, py) => {
        const dx = px - sx, dy = py - sy;
        return { x: cx + (dx * c + dy * s) / scale, z: cz + (-dx * s + dy * c) / scale };
      },
      scale, rotation, cx, cz,
    };
  }

  static bearing(heading) { let b = (Math.PI - heading) * (180 / Math.PI); b %= 360; return b < 0 ? b + 360 : b; }
  /** Ángulo de pantalla (canvas, horario desde arriba) para un heading del mundo. */
  static screenAngle(heading) { return Math.PI - heading; }

  /** Límites cuadrados que abarcan todas las islas con margen. */
  static boundsFromIslands(islands, margin = 60) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const isl of islands.islands) {
      const r = isl.opts.radius * Math.min(isl.opts.shelf, 2.2);
      minX = Math.min(minX, isl.position.x - r); maxX = Math.max(maxX, isl.position.x + r);
      minZ = Math.min(minZ, isl.position.z - r); maxZ = Math.max(maxZ, isl.position.z + r);
    }
    const size = Math.max(maxX - minX, maxZ - minZ) + margin * 2;
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    return { minX: cx - size / 2, minZ: cz - size / 2, size };
  }
}
