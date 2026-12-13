import { el } from '../ui/dom.js';

/**
 * Minimap — esquina superior derecha, circular, centrado en el usuario.
 * Se redibuja a `updateHz` (por defecto 20 Hz) con la carta 2D (sin segundo
 * render 3D). Zoom con +/− o la rueda sobre el minimapa; clic abre el mapa completo.
 * Rotación opcional (rumbo arriba) desde el panel.
 */
export class Minimap {
  constructor(parent, mapManager, cfg, { onOpen } = {}) {
    this.mm = mapManager;
    this.cfg = cfg;
    this.canvas = el('canvas');
    this.north = el('div', { class: 'n' }, 'N');
    this.scaleEl = el('div', { class: 'scale' });
    const stop = (e) => e.stopPropagation();
    const zoomIn = el('button', { title: 'Acercar', onclick: (e) => { stop(e); this.zoom(1.25); } }, '+');
    const zoomOut = el('button', { title: 'Alejar', onclick: (e) => { stop(e); this.zoom(0.8); } }, '−');
    this.root = el('div', { class: 'tx-minimap tx-panel', title: 'Mapa (M)', onclick: () => onOpen?.() }, this.canvas, el('div', { class: 'rim' }), this.north, el('div', { class: 'zoom' }, zoomIn, zoomOut), this.scaleEl);
    this.root.addEventListener('wheel', (e) => { e.preventDefault(); e.stopPropagation(); this.zoom(e.deltaY < 0 ? 1.15 : 0.87); }, { passive: false });
    this.root.addEventListener('pointerdown', stop);
    parent.append(this.root);
    this._acc = 1;
    this.resize();
  }

  zoom(f) { this.cfg.minimapZoom = Math.min(8, Math.max(0.4, this.cfg.minimapZoom * f)); this._acc = 1; }

  resize() {
    const vmin = Math.min(innerWidth, innerHeight);
    const size = Math.round(Math.min(this.cfg.minimapSize, vmin * 0.34));
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.size = size;
    this.canvas.width = this.canvas.height = Math.round(size * dpr);
    this.canvas.style.width = this.canvas.style.height = `${size}px`;
    this.dpr = dpr;
    this.root.style.setProperty('--r', `${size / 2 + 6}px`);
  }

  setVisible(on) { this.root.classList.toggle('tx-hidden', !on); }

  update(dt, center, heading) {
    this._acc += dt;
    if (this._acc < 1 / this.cfg.updateHz) return;
    this._acc = 0;
    if (this.size !== Math.round(Math.min(this.cfg.minimapSize, Math.min(innerWidth, innerHeight) * 0.34))) this.resize();
    const ctx = this.canvas.getContext('2d'), s = this.size, d = this.dpr;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    const rotation = this.cfg.rotateMinimap ? -(Math.PI - heading) : 0;
    const view = this.mm.w2m.view({ cx: center.x, cz: center.z, scale: this.cfg.minimapZoom, rotation, sx: s / 2, sy: s / 2 });
    ctx.save();
    ctx.beginPath(); ctx.arc(s / 2, s / 2, s / 2, 0, Math.PI * 2); ctx.clip();
    this.mm.draw(ctx, view, { width: s, height: s, markerScale: this.cfg.markerSize * 0.9, labels: this.cfg.minimapZoom > 0.9 });
    ctx.restore();
    this.north.style.transform = `translateX(-50%) rotate(${rotation}rad)`;
    // barra de escala: metros que caben en ~1/4 del diámetro
    const m = (s * 0.25) / this.cfg.minimapZoom, nice = [5, 10, 20, 25, 50, 100, 200, 500].find((v) => v >= m) || 500;
    const t = `${nice} m`;
    if (this.scaleEl.textContent !== t) this.scaleEl.textContent = t;
  }
}
