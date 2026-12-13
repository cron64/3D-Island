import { el } from './dom.js';
import { Compass } from './Compass.js';
import { SpeedIndicator } from './SpeedIndicator.js';
import { ControlsGuide } from './ControlsGuide.js';

/**
 * NavigationHUD — brújula, velocidad/estado, indicación contextual, tarjeta del
 * punto de interés cercano, avisos de descubrimiento y guía de controles.
 * Se actualiza a frecuencia limitada (~15 Hz) y solo toca el DOM si algo cambia.
 */
export class NavigationHUD {
  constructor(root) {
    this.root = root;
    this.compass = new Compass(root);
    this.speed = new SpeedIndicator(root);
    this.guide = new ControlsGuide(root);
    this.promptKey = el('span', { class: 'tx-key' });
    this.promptText = el('span');
    this.prompt = el('div', { class: 'tx-prompt tx-panel' }, this.promptKey, this.promptText);
    this.poiT = el('div', { class: 't' });
    this.poiD = el('div', { class: 'd' });
    this.poi = el('div', { class: 'tx-poi tx-panel' }, this.poiT, this.poiD);
    this.toasts = el('div', { class: 'tx-toast' });
    root.append(this.prompt, this.poi, this.toasts);
    this._acc = 0;
    this._promptKey = '';
    this._poiId = null;
  }

  toast(html) {
    const t = el('div', { class: 'tx-panel', html });
    this.toasts.append(t);
    setTimeout(() => t.remove(), 4300);
    while (this.toasts.children.length > 3) this.toasts.firstChild.remove();
  }

  setVisible(on) { this.root.classList.toggle('tx-hidden', !on); }

  update(dt, g) {
    this._acc += dt;
    if (this._acc < 1 / 15) return;
    this._acc = 0;
    this.compass.update(g.heading);
    this.speed.update(g);
    this.guide.setMode(g.onFoot ? 'foot' : 'boat');
    const p = g.prompt, key = p ? p.key + p.text : '';
    if (key !== this._promptKey) {
      this._promptKey = key;
      if (p) { this.promptKey.textContent = p.key; this.promptText.textContent = p.text; }
      this.prompt.classList.toggle('show', !!p);
    }
    const poi = g.nearPoi;
    if ((poi?.id ?? null) !== this._poiId) {
      this._poiId = poi?.id ?? null;
      if (poi) { this.poiT.textContent = poi.name; this.poiD.textContent = poi.description; }
      this.poi.classList.toggle('show', !!poi);
    }
  }
}
