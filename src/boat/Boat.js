import * as THREE from 'three';
import { HullShape, buildHullGeometry, buildTransomGeometry, buildKeelGeometry } from './BoatHull.js';
import { buildRibs, buildFloor, nailMatrices, nailGeometry } from './BoatFloor.js';
import { buildSeats } from './BoatSeats.js';
import { buildRails, buildFittings } from './BoatRails.js';
import { buildRopeGeometry, boatRopeCurve } from './BoatRope.js';
import { buildLantern } from './BoatLantern.js';
import { buildClothGeometry } from './BoatCloth.js';
import { BoatMaterials } from './BoatMaterials.js';

/**
 * Boat — Lancha de exploración de madera (4.20 × 1.60 × 0.85 m).
 *
 *   const boat = new Boat({ materials, water });
 *   scene.add(boat);
 *   boat.placeOnWater(water, x, z, heading);   // pose estática sobre el agua
 *   loop: boat.update(dt, water);              // mantiene la máscara de agua y (opcional) la pose
 *
 * Preparado para navegación (sin física todavía):
 *   boat.spec.forward      dirección de avance local (+Z)
 *   boat.spec.centerOfMass centro de masas local (configurable)
 *   boat.floatPoints       puntos de flotación locales (8)
 *   boat.sampleBuoyancy(water) -> alturas del agua en los puntos de flotación
 *   boat.alignToWater(water, k) -> ajusta altura, cabeceo y balance (visual)
 */
export const BOAT_SPEC = {
  length: 4.2,
  beam: 1.6,
  height: 0.85,
  forward: new THREE.Vector3(0, 0, 1),
  up: new THREE.Vector3(0, 1, 0),
  mass: 160, // kg (estimación: casco de madera vacío)
  centerOfMass: new THREE.Vector3(0, 0.24, -0.06),
  draft: 0.2, // calado de diseño (y local de la flotación)
};

export class Boat extends THREE.Group {
  constructor({ materials, water = null, spec = {} } = {}) {
    super();
    this.name = 'ExplorationBoat';
    this.spec = { ...BOAT_SPEC, ...spec, centerOfMass: (spec.centerOfMass ?? BOAT_SPEC.centerOfMass).clone() };
    this.shape = new HullShape({ length: this.spec.length, beam: this.spec.beam, height: this.spec.height, waterline: this.spec.draft });
    this.mats = new BoatMaterials(materials, this.shape, water);
    this.water = water;
    this.parts = {};
    this._build();
    this._buildFloatPoints();
    this._buildWaterMask(water);
    this.autoFloat = false;
    this.heading = 0;
    this._pose = { y: 0, pitch: 0, roll: 0 };
  }

  _mesh(name, geo, mat, { cast = true, receive = true } = {}) {
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.castShadow = cast;
    m.receiveShadow = receive;
    this.parts[name] = m;
    this.add(m);
    return m;
  }

  _build() {
    const s = this.shape, M = this.mats;
    const hull = buildHullGeometry(s);
    this._mesh('HullOuter', hull.outer, M.hullOuter);
    this._mesh('HullInner', hull.inner, M.hullInner);
    this._mesh('HullRim', hull.rim, M.rails);
    this._mesh('Transom', buildTransomGeometry(s), M.hullOuter);
    this._mesh('KeelStem', buildKeelGeometry(s), M.rails);

    const ribs = buildRibs(s);
    this._mesh('Ribs', ribs.geometry, M.ribs);
    const floor = buildFloor(s);
    this._mesh('FloorPlanks', floor.geometry, M.floor);
    const seats = buildSeats(s);
    this._mesh('Thwarts', seats.geometry, M.thwarts);
    this.seats = seats.seats;
    const rails = buildRails(s);
    this._mesh('Gunwales', rails.geometry, M.rails);
    this._mesh('Fittings', buildFittings(s, this.seats[1].t), M.metal);

    const nails = nailMatrices(s, ribs.ribTs, floor);
    const nailMesh = new THREE.InstancedMesh(nailGeometry(), M.metal, nails.length);
    nails.forEach((m, i) => nailMesh.setMatrixAt(i, m));
    nailMesh.name = 'Nails';
    nailMesh.castShadow = false;
    nailMesh.receiveShadow = true;
    this.parts.Nails = nailMesh;
    this.add(nailMesh);

    this._mesh('Rope', buildRopeGeometry(boatRopeCurve(s)), M.rope);

    const lantern = buildLantern(M);
    lantern.position.set(0, rails.breasthook.y, rails.breasthook.z);
    lantern.rotation.y = 0.4;
    this.parts.Lantern = lantern;
    this.add(lantern);

    this._mesh('Cloth', buildClothGeometry(s, { t: 0.565 }), M.cloth);
  }

  _buildFloatPoints() {
    const s = this.shape, y = this.spec.draft;
    const pts = [];
    for (const t of [0.12, 0.45, 0.78]) {
      const w = s.innerHalfWidthAt(t, y) * 0.9;
      pts.push(new THREE.Vector3(-w, 0, s.z(t)), new THREE.Vector3(w, 0, s.z(t)));
    }
    pts.push(new THREE.Vector3(0, 0, s.z(0.02)), new THREE.Vector3(0, 0, s.z(0.93)));
    this.floatPoints = pts;
  }

  /**
   * Máscara de agua: tapa invisible con la forma de la abertura del casco,
   * dibujada en el overlay del agua ANTES de la superficie (solo profundidad).
   * Evita que se vea el plano del agua dentro de la lancha.
   */
  _buildWaterMask(water) {
    if (!water) return;
    const s = this.shape, pos = [], idx = [];
    const N = 60;
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * 0.985, z = s.z(t);
      const x = Math.max(0, s.sectionPoint(t, 1).x - 0.02), y = s.sheerAt(t) - 0.015;
      pos.push(-x, y, z, x, y, z);
    }
    for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, side: THREE.DoubleSide });
    this.waterMask = new THREE.Mesh(g, mat);
    this.waterMask.name = 'BoatWaterMask';
    this.waterMask.renderOrder = 5;
    this.waterMask.matrixAutoUpdate = false;
    this.waterMask.frustumCulled = false;
    water.overlay.add(this.waterMask);
  }

  /** Alturas del agua (mundo) en cada punto de flotación. */
  sampleBuoyancy(water = this.water) {
    this.updateMatrixWorld();
    const v = new THREE.Vector3();
    return this.floatPoints.map((p) => {
      v.copy(p).applyMatrix4(this.matrixWorld);
      return { world: v.clone(), waterY: water.getHeightAt(v.x, v.z) };
    });
  }

  /** Coloca la lancha en reposo sobre el agua en (x, z) con un rumbo. */
  placeOnWater(water, x, z, heading = 0) {
    this.heading = heading;
    this.position.set(x, water.waterLevel - this.spec.draft, z);
    this.rotation.set(0, heading, 0, 'YXZ');
    this.alignToWater(water, 1);
    return this;
  }

  /**
   * Ajuste visual a la superficie: altura media, cabeceo (pitch) y balance
   * (roll) a partir de los puntos de flotación. k = suavizado 0..1.
   */
  alignToWater(water = this.water, k = 0.15) {
    const fp = this.floatPoints;
    const cos = Math.cos(this.heading), sin = Math.sin(this.heading);
    let sum = 0, pitchN = 0, pitchD = 0, rollN = 0, rollD = 0;
    for (const p of fp) {
      const wx = this.position.x + p.x * cos + p.z * sin, wz = this.position.z - p.x * sin + p.z * cos;
      const h = water.getHeightAt(wx, wz);
      sum += h;
      pitchN += h * p.z; pitchD += p.z * p.z;
      rollN += h * p.x; rollD += p.x * p.x;
    }
    const target = {
      y: sum / fp.length - this.spec.draft,
      pitch: -Math.atan(pitchN / pitchD - (sum / fp.length) * 0),
      roll: Math.atan(rollN / rollD),
    };
    this._pose.y += (target.y - this._pose.y) * k;
    this._pose.pitch += (target.pitch - this._pose.pitch) * k;
    this._pose.roll += (target.roll - this._pose.roll) * k;
    this.position.y = this._pose.y;
    this.rotation.set(this._pose.pitch, this.heading, this._pose.roll, 'YXZ');
  }

  /** LOD: los detalles pequeños se ocultan a distancia (menos draw calls / triángulos). */
  updateLOD(camera) {
    const d = camera.position.distanceTo(this.position);
    const P = this.parts;
    P.Nails.visible = d < 25;
    P.Rope.visible = d < 70;
    P.Cloth.visible = d < 90;
    P.Lantern.visible = d < 120;
    P.Lantern.userData.light.visible = d < 30;
    P.Ribs.visible = d < 140;
    P.Fittings.visible = d < 40;
  }

  update(dt, water = this.water) {
    if (this.autoFloat && water) this.alignToWater(water, Math.min(1, dt * 4));
    this.updateMatrixWorld();
    if (this.waterMask) this.waterMask.matrix.copy(this.matrixWorld);
  }

  /** Ayudas de depuración: puntos de flotación y centro de masas. */
  setDebugHelpers(on) {
    if (on && !this._helpers) {
      this._helpers = new THREE.Group();
      const m = new THREE.MeshBasicMaterial({ color: '#ff3355', depthTest: false });
      for (const p of this.floatPoints) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), m); s.position.copy(p).setY(this.spec.draft); this._helpers.add(s); }
      const com = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffd400', depthTest: false }));
      com.position.copy(this.spec.centerOfMass);
      this._helpers.add(com);
      const arrow = new THREE.ArrowHelper(this.spec.forward, new THREE.Vector3(0, 1.0, 0), 1.2, '#22aaff');
      this._helpers.add(arrow);
      this._helpers.traverse((o) => (o.renderOrder = 50));
      this.add(this._helpers);
    }
    if (this._helpers) this._helpers.visible = on;
  }
}
