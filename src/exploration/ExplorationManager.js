import * as THREE from 'three';
import { PlayerModel } from './PlayerModel.js';
import { PlayerController } from './PlayerController.js';
import { LandingSystem } from './LandingSystem.js';
import { InteractionSystem } from './InteractionSystem.js';
import { IslandDiscovery } from './IslandDiscovery.js';
import { PointsOfInterest } from './PointsOfInterest.js';

const ease = (t) => t * t * (3 - 2 * t);

/**
 * ExplorationManager — estado del juego: a bordo / a pie / transición.
 *  - Desembarcar (F cerca de tierra): el personaje salta de la lancha a un punto
 *    seguro y se activan los controles a pie.
 *  - Abordar (F junto a la lancha): salta al banco de popa y se reactiva la navegación.
 *  - Descubrimiento de islas y puntos de interés + niebla del mapa (persistentes).
 */
export class ExplorationManager {
  constructor({ scene, boat, boatController, world, materials, islands, config, bounds }) {
    this.scene = scene;
    this.boat = boat;
    this.boatCtl = boatController;
    this.world = world;
    this.cfg = config;
    this.islands = islands;
    this.model = new PlayerModel(materials);
    this.player = new PlayerController(this.model, world, config.player);
    this.landing = new LandingSystem(world, config.exploration, config.player);
    this.interaction = new InteractionSystem(config.exploration);
    this.pois = PointsOfInterest.fromIslands(islands);
    this.discovery = new IslandDiscovery(bounds);
    this.mode = 'foot';
    this.transition = null;
    this.listeners = {};
    this.seat = boat.seats[0];
    this._t = 0;
    this._eye = new THREE.Vector3();
    this.scene.add(this.model);
  }

  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); return this; }
  _emit(ev, ...a) { (this.listeners[ev] || []).forEach((fn) => fn(...a)); }

  /** Posición del usuario (personaje a pie o lancha). */
  get userPosition() { return this.mode === 'foot' ? this.player.position : this.boat.position; }
  get userHeading() { return this.mode === 'foot' ? this.player.heading : this.boat.heading; }

  seatLocal(out = new THREE.Vector3()) { return out.set(0, this.seat.y, this.seat.z - 0.02); }

  /** Sienta al personaje en el banco de popa (hijo de la lancha). */
  sitInBoat() {
    this.boat.add(this.model);
    this.model.setSeated(true);
    this.model.position.copy(this.seatLocal());
    this.model.rotation.set(0, 0, 0);
    this.mode = 'boat';
    this.boatCtl.active = true;
  }

  /** Pone al personaje a pie en (x,z). */
  standAt(x, z, heading = 0) {
    this.scene.add(this.model);
    this.model.setSeated(false);
    this.player.spawn(x, z, heading);
    this.mode = 'foot';
    this.boatCtl.active = false;
  }

  /** Puede volver a la lancha: junto a ella (muelle) o en la orilla donde quedó varada. */
  canBoard() {
    if (this.mode !== 'foot' || this.boatCtl.speed > 1.5) return false;
    const E = this.cfg.exploration, p = this.player.position, b = this.boat.position;
    const d = Math.hypot(p.x - b.x, p.z - b.z);
    return d < Math.max(E.boardDistance, E.landingDistance + 1.2);
  }

  interact() {
    if (this.transition) return;
    if (this.mode === 'boat') {
      const L = this.landing.update(0, this.boat.position, true);
      if (L && this.boatCtl.speed < 2.6) this._startTransition('disembark', L.position);
    } else if (this.canBoard()) {
      this._startTransition('board');
    }
  }

  /** Punto junto al costado de la lancha, del lado de `toward`, con los pies en el fondo. */
  _besideBoat(toward) {
    const b = this.boat.position;
    const dir = new THREE.Vector3(toward.x - b.x, 0, toward.z - b.z);
    const len = dir.length();
    dir.normalize();
    const off = Math.min(len, 1.5);
    const x = b.x + dir.x * off, z = b.z + dir.z * off;
    const ground = this.world.terrainAt(x, z);
    const dock = this.world.dockAt(x, z);
    const y = dock ? dock.deckY : Math.max(Number.isFinite(ground) ? ground : -1, this.boatCtl.water.waterLevel - 0.75);
    return new THREE.Vector3(x, y, z);
  }

  _groundForWade(x, z) {
    const s = this.world.surfaceAt(x, z);
    return Math.max(s.y, this.boatCtl.water.waterLevel - 0.75);
  }

  _startTransition(type, to) {
    const segs = [];
    if (type === 'disembark') {
      const seat = this.boat.localToWorld(this.seatLocal());
      this.scene.add(this.model);
      this.model.setSeated(false);
      this.boatCtl.active = false;
      const beside = this._besideBoat(to);
      const far = beside.distanceTo(to) > 1.2 && !this.world.dockAt(to.x, to.z);
      if (far) {
        segs.push({ kind: 'hop', from: seat, to: beside, dur: 0.6 });
        segs.push({ kind: 'walk', from: beside, to: to.clone(), dur: beside.distanceTo(to) / 2.0 });
      } else segs.push({ kind: 'hop', from: seat, to: to.clone(), dur: 0.55 + seat.distanceTo(to) * 0.08 });
    } else {
      const p = this.player.position.clone();
      const beside = this._besideBoat(p);
      if (p.distanceTo(beside) > 1.2 && !this.world.dockAt(p.x, p.z)) segs.push({ kind: 'walk', from: p, to: beside, dur: p.distanceTo(beside) / 2.0 });
      segs.push({ kind: 'hop', from: segs.length ? beside : p, to: null, dur: 0.7 }); // destino: el banco (la lancha se mueve)
    }
    this.transition = { type, segs, i: 0, t: 0, to: to?.clone() };
    this.mode = 'transition';
    this._emit('transition', type);
  }

  _updateTransition(dt) {
    const T = this.transition, S = T.segs[T.i];
    S.t = (S.t || 0) + dt / S.dur;
    const k = Math.min(1, S.t);
    const to = S.to || this.boat.localToWorld(this.seatLocal());
    const p = new THREE.Vector3();
    let speed = 0, air = false;
    if (S.kind === 'hop') {
      const e = ease(k);
      p.lerpVectors(S.from, to, e);
      p.y += Math.sin(Math.PI * e) * 0.45;
      air = k < 0.95;
    } else {
      p.lerpVectors(S.from, to, k);
      p.y = this._groundForWade(p.x, p.z);
      speed = 2.0;
    }
    const dx = to.x - S.from.x, dz = to.z - S.from.z;
    const target = !S.to && k > 0.6 ? this.boat.heading : Math.atan2(dx, dz);
    const cur = this.model.rotation.y, d = Math.atan2(Math.sin(target - cur), Math.cos(target - cur));
    this.model.position.copy(p);
    this.model.rotation.set(0, cur + d * Math.min(1, dt * 10), 0);
    this.model.animate(dt, speed, air);
    this.player.position.copy(p);
    this.player.heading = this.model.rotation.y;
    if (k >= 1) {
      T.i++;
      if (T.i < T.segs.length) return;
      this.transition = null;
      if (T.type === 'board') { this.sitInBoat(); this._emit('boarded'); }
      else { this.standAt(T.to.x, T.to.z, this.player.heading); this._emit('disembarked', T.to); }
    }
  }

  /** Sujeto para la cámara. */
  subject(out = {}) {
    if (this.mode === 'foot' || this.transition) {
      out.position = this.player.position.clone().add(new THREE.Vector3(0, 0.15, 0));
      out.heading = this.player.heading;
      out.eye = this.player.eye(this._eye);
      out.kind = 'player';
      out.followHeading = false;
      out.moving = this.player.speed > 0.3;
    } else {
      out.position = this.boat.position.clone();
      out.heading = this.boat.heading;
      out.eye = this.boat.localToWorld(this._eye.set(0, this.seat.y + 0.8, this.seat.z + 0.1));
      out.kind = 'boat';
      out.followHeading = true;
      out.moving = this.boatCtl.speed > 0.4;
    }
    return out;
  }

  update(dt, input, viewYaw, { paused = false } = {}) {
    const inBoat = this.mode === 'boat';
    this.boatCtl.update(dt, inBoat ? input : null, { paused });
    if (this.transition) this._updateTransition(paused ? 0 : dt);
    else if (this.mode === 'foot') this.player.update(dt, input, viewYaw, { paused });

    this.landing.update(dt, this.boat.position);
    const canBoard = this.canBoard();
    this.interaction.update({
      mode: this.mode, boatSpeed: this.boatCtl.speed, landing: this.mode === 'boat' ? this.landing.landing : null,
      canBoard, pois: this.pois, userPos: this.userPosition, onFoot: this.mode === 'foot', transition: this.transition,
    });

    // descubrimiento a ~5 Hz
    this._t -= dt;
    if (this._t <= 0) { this._t = 0.2; this._discover(); }
    this.discovery.update(dt);
  }

  _discover() {
    const E = this.cfg.exploration, D = this.discovery, p = this.userPosition, onFoot = this.mode === 'foot';
    D.reveal(p.x, p.z, E.revealRadius);
    for (const isl of this.islands.islands) {
      const sd = this.world.shoreDistance(isl, p.x, p.z);
      const id = `island-${isl.name}`;
      if (sd < E.discoveryRadius) D.setState(id, 'discovered', { name: isl.userData.displayName, type: 'island' });
      const onIt = onFoot && this.world.islandAt(p.x, p.z, 0.5) === isl;
      if (onIt || (!onFoot && sd < 5)) D.setState(id, 'visited', { name: isl.userData.displayName, type: 'island' });
    }
    for (const poi of this.pois.list) {
      const d = Math.hypot(poi.position.x - p.x, poi.position.z - p.z);
      if (d < E.poiDiscoveryRadius) D.setState(poi.id, 'discovered', poi);
      const r = E.interactionDistance * (poi.type === 'rocks' ? 3 : 1);
      if (d < r && (!poi.onFoot || onFoot)) D.setState(poi.id, 'visited', poi);
    }
  }

  islandState(isl) { return this.discovery.state(`island-${isl.name}`); }
}
