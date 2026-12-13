import { el } from '../ui/dom.js';
import { drawBoat, drawPlayer, drawPoi } from './MapMarkers.js';
import { POI_TYPES } from '../exploration/PointsOfInterest.js';

/**
 * FullscreenMap — carta náutica ampliada (tecla M).
 * Arrastrar para desplazar, rueda o botones para zoom, "centrar" vuelve al usuario.
 * Muestra leyenda, islas con su estado y el progreso de exploración.
 * Mientras está abierta, la navegación queda en pausa de entradas.
 */
export class FullscreenMap {
  constructor(parent, mapManager, exploration, cfg, { onClose } = {}) {
    this.mm = mapManager;
    this.exp = exploration;
    this.cfg = cfg;
    this.onClose = onClose;
    this.open = false;
    this.canvas = el('canvas', { class: 'chart' });
    const btn = (t, title, fn) => el('button', { title, onclick: fn }, t);
    this.tools = el('div', { class: 'tools' },
      btn('+', 'Acercar', () => this.zoom(1.3)), btn('−', 'Alejar', () => this.zoom(1 / 1.3)), btn('◎', 'Centrar en mi ubicación', () => this.center()));
    this.places = el('div', { class: 'places' });
    this.progress = el('i');
    this.progressText = el('div', { class: 'sub', style: 'margin:6px 0 0' });
    const legend = el('div', { class: 'legend' }, this._legendRow('boat', 'Lancha'), this._legendRow('player', 'Tú (a pie)'),
      ...['dock', 'hut', 'beach', 'lookout', 'rocks'].map((t) => this._legendRow(t, POI_TYPES[t].label)),
      this._legendRow('visited', 'Visitado'), this._legendRow('discovered', 'Descubierto, sin visitar'), this._legendRow('fog', 'Sin explorar'));
    this.aside = el('aside', {}, el('h2', {}, 'Carta del archipiélago'), el('div', { class: 'sub' }, 'Tropical Exploration'),
      el('h3', {}, 'Exploración'), el('div', { class: 'progress' }, this.progress), this.progressText,
      el('h3', {}, 'Islas'), this.places, el('h3', {}, 'Leyenda'), legend);
    this.rose = this._rose();
    this.sheet = el('div', { class: 'sheet' }, this.canvas, this.aside, this.tools,
      el('div', { class: 'close' }, el('button', { class: 'tx-btn-round', title: 'Cerrar (M)', onclick: () => this.hide() }, '×')),
      el('div', { class: 'hint' }, 'Arrastra para mover · rueda para zoom · M para cerrar'), this.rose);
    this.root = el('div', { class: 'tx-fullmap tx-hidden', onclick: (e) => { if (e.target === this.root) this.hide(); } }, this.sheet);
    parent.append(this.root);
    this.view = { cx: 0, cz: 0, scale: cfg.fullZoom };
    this._bindPan();
  }

  _legendRow(kind, label) {
    const c = el('canvas', { width: 44, height: 44, style: 'width:22px;height:22px' });
    const x = c.getContext('2d');
    x.scale(2, 2);
    if (kind === 'boat') drawBoat(x, 11, 11, 0.6, 0.8);
    else if (kind === 'player') drawPlayer(x, 11, 12, 0, 0.85);
    else if (kind === 'visited') drawPoi(x, 11, 11, 'special', 'visited', 1);
    else if (kind === 'discovered') drawPoi(x, 11, 11, 'special', 'discovered', 1);
    else if (kind === 'fog') { x.fillStyle = '#eae4d2'; x.strokeStyle = 'rgba(47,87,83,0.3)'; x.fillRect(3, 3, 16, 16); x.strokeRect(3, 3, 16, 16); }
    else drawPoi(x, 11, 11, kind, 'visited', 1);
    return el('div', {}, c, el('span', {}, label));
  }

  _rose() {
    const c = el('canvas', { class: 'rose', width: 140, height: 140, style: 'width:70px;height:70px' });
    const x = c.getContext('2d');
    x.scale(2, 2); x.translate(35, 35);
    x.strokeStyle = 'rgba(47,87,83,0.55)'; x.lineWidth = 1;
    x.beginPath(); x.arc(0, 0, 24, 0, Math.PI * 2); x.stroke();
    for (let i = 0; i < 8; i++) {
      x.save(); x.rotate((i * Math.PI) / 4);
      const L = i % 2 ? 14 : 26;
      x.beginPath(); x.moveTo(0, -L); x.lineTo(3.5, 0); x.lineTo(0, 0); x.closePath(); x.fillStyle = i === 0 ? '#e0876d' : '#2f5753'; x.fill();
      x.beginPath(); x.moveTo(0, -L); x.lineTo(-3.5, 0); x.lineTo(0, 0); x.closePath(); x.fillStyle = i === 0 ? '#f1b9a6' : '#9fc4bd'; x.fill();
      x.restore();
    }
    x.font = "700 10px Georgia"; x.fillStyle = '#2f5753'; x.textAlign = 'center'; x.fillText('N', 0, -27);
    return c;
  }

  _bindPan() {
    const c = this.canvas;
    let drag = null;
    c.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, cx: this.view.cx, cz: this.view.cz }; c.setPointerCapture(e.pointerId); c.classList.add('drag'); this.followUser = false; });
    c.addEventListener('pointermove', (e) => {
      if (!drag) return;
      this.view.cx = drag.cx - (e.clientX - drag.x) / this.view.scale;
      this.view.cz = drag.cz - (e.clientY - drag.y) / this.view.scale;
    });
    const end = () => { drag = null; c.classList.remove('drag'); };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = c.getBoundingClientRect();
      this.zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
  }

  zoom(f, px, py) {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    px ??= w / 2; py ??= h / 2;
    // mantener fijo el punto bajo el cursor
    const before = { x: this.view.cx + (px - w / 2) / this.view.scale, z: this.view.cz + (py - h / 2) / this.view.scale };
    this.view.scale = Math.min(14, Math.max(0.6, this.view.scale * f));
    this.view.cx = before.x - (px - w / 2) / this.view.scale;
    this.view.cz = before.z - (py - h / 2) / this.view.scale;
    this.cfg.fullZoom = this.view.scale;
  }

  center() { const p = this.exp.userPosition; this.view.cx = p.x; this.view.cz = p.z; this.followUser = true; }

  show() {
    if (this.open) return;
    this.open = true;
    this.root.classList.remove('tx-hidden');
    this.view.scale = this.cfg.fullZoom;
    this.center();
    this._refreshAside();
  }
  hide() {
    if (!this.open) return;
    this.open = false;
    this.root.classList.add('tx-hidden');
    this.onClose?.();
  }
  toggle() { this.open ? this.hide() : this.show(); return this.open; }

  _refreshAside() {
    const E = this.exp, D = E.discovery;
    const lab = { undiscovered: 'Sin descubrir', discovered: 'Descubierta', visited: 'Visitada' };
    this.places.replaceChildren(...E.islands.islands.map((isl) => {
      const st = E.islandState(isl);
      const pois = E.pois.list.filter((p) => p.island === isl);
      const seen = pois.filter((p) => D.state(p.id) === 'visited').length;
      return el('div', {}, el('span', { class: st === 'undiscovered' ? 'unknown' : '' }, st === 'undiscovered' ? '¿ ?' : isl.userData.displayName),
        el('span', { class: `st ${st}` }, `${lab[st]}${pois.length && st !== 'undiscovered' ? ` · ${seen}/${pois.length}` : ''}`));
    }));
    const total = E.pois.list.length + E.islands.islands.length;
    const done = E.pois.list.filter((p) => D.state(p.id) === 'visited').length + E.islands.islands.filter((i) => E.islandState(i) === 'visited').length;
    this.progress.style.width = `${Math.round((done / total) * 100)}%`;
    this.progressText.textContent = `${done} de ${total} lugares visitados · ${Math.round(D.revealedFraction() * 100)}% del mapa`;
  }

  update(dt) {
    if (!this.open) return;
    const c = this.canvas, dpr = Math.min(2, devicePixelRatio || 1);
    const w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    if (this.followUser) { const p = this.exp.userPosition; this.view.cx = p.x; this.view.cz = p.z; }
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const view = this.mm.w2m.view({ cx: this.view.cx, cz: this.view.cz, scale: this.view.scale, sx: w / 2, sy: h / 2 });
    this.mm.draw(ctx, view, { width: w, height: h, markerScale: this.cfg.markerSize * 1.15, labels: true });
    this._asideT = (this._asideT || 0) - dt;
    if (this._asideT <= 0) { this._asideT = 0.5; this._refreshAside(); }
  }
}
