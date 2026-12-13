import * as THREE from 'three';
import { NAV_CONFIG } from '../navigation/NavigationConfig.js';
import { NavigationInput } from '../navigation/NavigationInput.js';
import { BoatController } from '../navigation/BoatController.js';
import { CameraManager } from '../camera/CameraManager.js';
import { WorldQuery } from '../exploration/WorldQuery.js';
import { ExplorationManager } from '../exploration/ExplorationManager.js';
import { WorldToMap } from '../map/WorldToMap.js';
import { MapManager } from '../map/MapManager.js';
import { Minimap } from '../map/Minimap.js';
import { FullscreenMap } from '../map/FullscreenMap.js';
import { NavigationHUD } from '../ui/NavigationHUD.js';
import { PauseMenu } from '../ui/PauseMenu.js';
import { WelcomeScreen } from '../ui/WelcomeScreen.js';
import { el } from '../ui/dom.js';
import '../ui/styles.css';

/**
 * Game — capa de juego sobre el mundo existente (lancha, agua, islas):
 * navegación, flotación, cámaras, exploración a pie, mapas, HUD y menús.
 * No reconstruye ni sustituye ningún sistema visual.
 */
export class Game {
  constructor({ renderer, scene, camera, water, islands, boat, materials, env, start }) {
    this.cfg = NAV_CONFIG;
    Object.assign(this, { renderer, scene, camera, water, islands, boat, env });
    this.input = new NavigationInput(renderer.domElement);
    this.world = new WorldQuery(islands, water);
    this.boatCtl = new BoatController(boat, water, this.cfg.boat);
    this.start = start; // { boat: {x,z,heading}, player: {x,z,heading} }
    this.boatCtl.place(start.boat.x, start.boat.z, start.boat.heading);

    this.cameras = new CameraManager(camera, renderer.domElement, this.cfg.camera, {
      groundAt: (x, z) => this.world.groundAt(x, z),
      waterAt: (x, z) => water.getHeightAt(x, z),
      clearance: (a, b) => this.world.cameraClearance(a, b),
    });

    const bounds = WorldToMap.boundsFromIslands(islands, 110);
    // la lancha no sale de la carta (límite suave a 15 m del borde)
    this.boatCtl.physics.bounds = { minX: bounds.minX + 15, maxX: bounds.minX + bounds.size - 15, minZ: bounds.minZ + 15, maxZ: bounds.minZ + bounds.size - 15 };
    this.exploration = new ExplorationManager({ scene, boat, boatController: this.boatCtl, world: this.world, materials, islands, config: this.cfg, bounds });
    this.exploration.standAt(start.player.x, start.player.z, start.player.heading);

    // ------------------------------------------------------------ interfaz
    this.ui = el('div', { class: 'tx-ui' });
    document.body.append(this.ui);
    this.hudLayer = el('div', { class: 'tx-ui', style: 'z-index:11' });
    this.ui.append(this.hudLayer);
    this.mapManager = new MapManager({ islands, world: this.world, exploration: this.exploration, boat, config: this.cfg });
    this.hud = new NavigationHUD(this.hudLayer);
    this.minimap = new Minimap(this.hudLayer, this.mapManager, this.cfg.map, { onOpen: () => this.toggleMap(true) });
    this.fullmap = new FullscreenMap(this.ui, this.mapManager, this.exploration, this.cfg.map, { onClose: () => this._syncInput() });
    this.pause = new PauseMenu(this.ui, {
      onResume: () => this._syncInput(),
      onMap: () => { this.toggleMap(true); },
      onResetPosition: () => this.resetPosition(),
      onResetExploration: () => { this.exploration.discovery.reset(); this.hud.toast('Exploración reiniciada'); },
    });
    this.welcome = new WelcomeScreen(this.ui, { onStart: () => this.begin() });
    this.fade = el('div', { class: 'tx-fade' });
    this.ui.append(this.fade);

    this.started = false;
    this.playTime = 0;
    this._bindActions();
    this.exploration.discovery.onChange((id, s, info) => {
      if (!this.started || !info?.name) return;
      if (s === 'discovered') this.hud.toast(`Descubierto: <b>${info.name}</b>`);
      if (s === 'visited') this.hud.toast(`Visitado: <b>${info.name}</b>`);
    });
    this.exploration.on('boarded', () => { this.welcome.progress('boarded'); this.hud.toast('A bordo · <b>W</b> para navegar'); });
    this.exploration.on('disembarked', () => this.hud.toast('En tierra · <b>F</b> junto a la lancha para volver'));

    this.hud.setVisible(false);
    this.minimap.setVisible(false);
    // cámara de presentación (cinemática) hasta que se pulse "Comenzar"
    this.cameras.follow.setMode('cinematic');
    this.cameras.follow.snap(this.exploration.subject());
    if (this.welcome.firstTime) this.welcome.show();
    else this.begin();
    addEventListener('resize', () => this.minimap.resize());
  }

  _bindActions() {
    const I = this.input;
    I.on('map', () => this.toggleMap());
    I.on('camera', () => { const l = this.cameras.next(); this.hud.toast(`Cámara: <b>${l}</b>`); });
    I.on('interact', () => this.exploration.interact());
    I.on('jump', () => { if (this.exploration.mode === 'foot') this.exploration.player.jump(); });
    I.on('help', () => this.welcome.showTips(0));
    I.on('pause', () => {
      if (!this.started) return;
      if (this.fullmap.open) { this.fullmap.hide(); return; }
      if (this.pause.open) { this.pause.hide(); return; }
      this.openPause();
    });
    I.on('blur', () => { if (this.started && !this.pause.open) this.openPause(); });
  }

  begin() {
    this.started = true;
    this.gui?.show();
    this.hud.setVisible(true);
    this.minimap.setVisible(true);
    this.cameras.follow.setMode('third');
    this.cameras.follow.userYaw = 0;
    this._syncInput();
  }

  openPause() {
    this.pause.show();
    this.input.exitPointerLock();
    this._syncInput();
  }

  toggleMap(force) {
    if (!this.started || (this.pause.open && force !== true)) return;
    if (force === true) this.fullmap.show(); else this.fullmap.toggle();
    this._syncInput();
  }

  get paused() { return !this.started || this.pause.open; }
  _syncInput() {
    const overlay = this.pause.open || this.fullmap.open;
    this.input.setEnabled(this.started && !overlay);
    this.hudLayer.classList.toggle('tx-hidden', !this.started || overlay);
    if (this.welcome.tip) this.welcome.tip.classList.toggle('tx-hidden', overlay);
  }

  resetPosition() {
    const s = this.start;
    this.exploration.transition = null;
    this.boatCtl.place(s.boat.x, s.boat.z, s.boat.heading);
    this.exploration.sitInBoat();
    this.cameras.follow.userYaw = 0;
    this.cameras.follow.snap(this.exploration.subject());
  }

  /** Un paso de juego (sin render). */
  update(dt) {
    const I = this.input;
    const active = I.enabled;
    if (this.started && !this.pause.open) this.playTime += dt;
    if (!this.started) this.cameras.follow.userYaw += dt * 0.06; // presentación: giro lento
    const mouse = active ? I.consumeMouse() : (I.consumeMouse(), { dx: 0, dy: 0, wheel: 0 });
    this.boat.autoFloat = false;
    this.exploration.update(dt, active ? I : null, this.cameras.follow.viewYaw, { paused: this.pause.open });
    const subject = this.exploration.subject();
    this.cameras.update(dt, subject, mouse, performance.now() - I.mouse.lastMove);

    const E = this.exploration, onFoot = E.mode === 'foot';
    const chips = [];
    if (E.mode === 'boat') {
      const near = this.world.islandAt(this.boat.position.x, this.boat.position.z, 18);
      if (E.landing.landing) chips.push(['Desembarco disponible', 'accent']);
      else if (near) chips.push([`Cerca de ${near.userData.displayName}`, '']);
    }
    this.hud.update(dt, {
      heading: this.cameras.free ? Math.atan2(this.camera.getWorldDirection(new THREE.Vector3()).x, this.camera.getWorldDirection(new THREE.Vector3()).z) : (onFoot ? this.cameras.follow.viewYaw : this.boat.heading),
      speed: onFoot ? E.player.speed : this.boatCtl.speed, forward: onFoot ? 1 : this.boatCtl.forwardSpeed, maxSpeed: onFoot ? this.cfg.player.runSpeed : this.cfg.boat.maxSpeed * this.cfg.boat.boostMultiplier,
      state: E.mode === 'transition' ? 'transition' : this.boatCtl.state, chips, cameraLabel: this.cameras.modeLabel, onFoot,
      prompt: E.interaction.prompt, nearPoi: E.interaction.nearPoi,
    });
    this.hud.guide.observe(I.used, this.playTime);
    this.minimap.update(dt, E.userPosition, E.userHeading);
    this.fullmap.update(dt);
  }

  /** Objetivo de la luz de sombras y del LOD. */
  get focus() { return this.cameras.free ? this.cameras.orbit.target : this.exploration.userPosition; }
}
