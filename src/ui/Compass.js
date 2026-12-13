import { el } from './dom.js';
import { WorldToMap } from '../map/WorldToMap.js';

/** Brújula de cinta (N, NE, E, SE, S, SO, O, NO) según el rumbo real del usuario. */
const LABELS = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SO', 270: 'O', 315: 'NO' };
export class Compass {
  constructor(parent) {
    this.px = 2.2; // px por grado
    this.tape = el('div', { class: 'tape' });
    for (let d = -360; d <= 720; d += 15) {
      const deg = ((d % 360) + 360) % 360, lab = LABELS[deg];
      const t = el('div', { class: `tick ${lab ? (lab.length === 1 ? 'cardinal' : '') : 'minor'} ${deg === 0 ? 'n' : ''}` }, lab || '');
      t.style.left = `${d * this.px}px`;
      this.tape.append(t);
    }
    this.deg = el('div', { class: 'deg' });
    this.root = el('div', { class: 'tx-compass tx-panel' }, this.tape, el('div', { class: 'tx-compass-fade' }), el('div', { class: 'needle' }), this.deg);
    parent.append(this.root);
    this._last = null;
  }
  /** heading = rotación Y del usuario o de la cámara. */
  update(heading) {
    const b = WorldToMap.bearing(heading), r = Math.round(b * 2) / 2;
    if (r === this._last) return;
    this._last = r;
    this.tape.style.transform = `translateX(${-b * this.px}px)`;
    this.deg.textContent = `${Math.round(b) % 360}°`;
  }
}
