import { el, keys } from './dom.js';
import { storage, STORAGE_KEYS } from '../navigation/NavigationConfig.js';

/**
 * Guía contextual de teclas. Cambia entre "a bordo" y "a pie" y se minimiza
 * sola cuando el usuario ya usó los controles principales (persistente).
 */
const BOAT = [[['W', 'A', 'S', 'D'], 'Navegar'], [['SPACE'], 'Frenar'], [['SHIFT'], 'Más potencia'], [['M'], 'Abrir mapa'], [['C'], 'Cambiar cámara'], [['F'], 'Desembarcar'], [['ESC'], 'Menú']];
const FOOT = [[['W', 'A', 'S', 'D'], 'Caminar'], [['SHIFT'], 'Correr'], [['SPACE'], 'Saltar'], [['F'], 'Abordar la lancha'], [['M'], 'Mapa'], [['C'], 'Cámara'], [['ESC'], 'Menú']];
const REQUIRED = ['forward', 'left', 'right', 'camera', 'map'];

export class ControlsGuide {
  constructor(parent) {
    this.learned = storage.get(STORAGE_KEYS.controls, false);
    this.rows = el('div', { class: 'rows' });
    this.title = el('span', {}, 'Controles');
    this.btn = el('button', { title: 'Minimizar', onclick: (e) => { e.stopPropagation(); this.setMini(true); } }, '–');
    this.root = el('div', { class: 'tx-guide tx-panel', onclick: () => this.mini && this.setMini(false) }, el('h4', {}, this.title, this.btn), this.rows);
    parent.append(this.root);
    this.mode = null;
    this.setMini(this.learned);
  }
  setMini(on) { this.mini = on; this.root.classList.toggle('mini', on); this.title.textContent = on ? '? Controles' : 'Controles'; }
  setMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    const list = mode === 'foot' ? FOOT : BOAT;
    this.rows.replaceChildren(...list.map(([k, t]) => el('div', { class: 'row' }, keys(...k), el('span', {}, t))));
  }
  /** Minimiza la guía cuando ya se usaron los controles principales durante un rato. */
  observe(used, playTime) {
    if (this.learned) return;
    if (REQUIRED.every((a) => used.has(a)) && playTime > 45) {
      this.learned = true;
      storage.set(STORAGE_KEYS.controls, true);
      this.setMini(true);
    }
  }
}
