import { el } from './dom.js';

/** Velocidad real de la lancha (m/s -> km/h) + estado de navegación + cámara. */
const STATES = {
  sailing: ['Navegando', 'accent'], stopped: ['Detenido', ''], reverse: ['En reversa', 'warn'], grounded: ['Tocando fondo', 'warn'],
  foot: ['A pie', 'accent'], transition: ['…', ''],
};
export class SpeedIndicator {
  constructor(parent) {
    this.value = el('span', { class: 'value' }, '0');
    this.unit = el('span', { class: 'unit' }, 'km/h');
    this.barFill = el('i');
    this.bar = el('div', { class: 'bar' }, this.barFill);
    this.status = el('div', { class: 'tx-status' });
    this.cam = el('div', { class: 'tx-cam' });
    this.root = el('div', { class: 'tx-speed tx-panel' }, el('div', {}, this.value, this.unit), this.bar, this.status, this.cam);
    parent.append(this.root);
    this._key = '';
  }
  update({ speed, forward, maxSpeed, state, chips = [], cameraLabel, onFoot }) {
    const kmh = speed * 3.6;
    const txt = kmh < 0.5 ? '0' : kmh < 10 ? kmh.toFixed(1) : Math.round(kmh).toString();
    if (this.value.textContent !== txt) this.value.textContent = txt;
    this.barFill.style.width = `${Math.min(100, (speed / maxSpeed) * 100).toFixed(1)}%`;
    this.bar.classList.toggle('reverse', forward < -0.1);
    const list = [STATES[onFoot ? 'foot' : state] || STATES.stopped, ...chips];
    const key = list.map((c) => c.join(':')).join('|') + cameraLabel;
    if (key !== this._key) {
      this._key = key;
      this.status.replaceChildren(...list.map(([t, cls]) => el('span', { class: `tx-chip ${cls}` }, t)));
      this.cam.textContent = `Cámara: ${cameraLabel}  ·  C`;
    }
  }
}
