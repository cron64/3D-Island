import * as THREE from 'three';

/**
 * LandingSystem — detecta zonas de desembarco y de abordaje.
 *  findLanding(boat): busca el punto de tierra firme más cercano a la lancha
 *    (arena seca o muelle, sin rocas ni pendientes fuertes) dentro de
 *    `landingDistance`. Se recalcula unas pocas veces por segundo.
 *  canBoard(player, boat): el personaje está junto a la lancha.
 */
export class LandingSystem {
  constructor(world, cfg, playerCfg) {
    this.world = world;
    this.cfg = cfg;
    this.playerCfg = playerCfg;
    this.landing = null;
    this._t = 0;
  }

  _valid(x, z) {
    const s = this.world.surfaceAt(x, z);
    if (s.kind === 'water' || s.y < 0.12) return null;
    if (this.world.blocked(x, z, 0.55)) return null;
    // terreno estable: poca pendiente alrededor
    if (s.kind === 'terrain') {
      const e = 0.6;
      for (const [ox, oz] of [[e, 0], [-e, 0], [0, e], [0, -e]]) {
        const h = this.world.groundAt(x + ox, z + oz);
        if (Math.abs(h - s.y) > 0.45 || h < 0.02) return null;
      }
    }
    return s;
  }

  findLanding(boatPos) {
    const maxD = this.cfg.landingDistance;
    // descartar rápido: lejos de cualquier isla
    const isl = this.world.islandAt(boatPos.x, boatPos.z, maxD + 4);
    const dock = this.world.docks.find((d) => {
      const rx = boatPos.x - d.start.x, rz = boatPos.z - d.start.z;
      const along = rx * d.dir.x + rz * d.dir.z, across = rx * d.dir.z - rz * d.dir.x;
      return along > -maxD && along < d.length + maxD && Math.abs(across) < maxD;
    });
    if (!isl && !dock) return null;
    let best = null;
    const N = 28;
    for (let r = 1.0; r <= maxD + 1e-6; r += 0.45) {
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2;
        const x = boatPos.x + Math.sin(a) * r, z = boatPos.z + Math.cos(a) * r;
        const s = this._valid(x, z);
        if (s) { best = { position: new THREE.Vector3(x, s.y, z), kind: s.kind, distance: r, island: this.world.islandAt(x, z, 2) || s.dock?.island || isl }; break; }
      }
      if (best) break;
    }
    return best;
  }

  /** Actualiza la zona de desembarco a ~6 Hz. */
  update(dt, boatPos, force = false) {
    this._t -= dt;
    if (this._t > 0 && !force) return this.landing;
    this._t = 1 / 6;
    this.landing = this.findLanding(boatPos);
    return this.landing;
  }

  canBoard(playerPos, boat) {
    const d = Math.hypot(playerPos.x - boat.position.x, playerPos.z - boat.position.z);
    return d < this.cfg.boardDistance;
  }
}
