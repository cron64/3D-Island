import { el, keys } from './dom.js';

/**
 * Menú de pausa (ESC): Continuar, Controles, Mapa, Reiniciar posición,
 * Reiniciar exploración (con confirmación en el propio menú, sin diálogos del navegador).
 */
export class PauseMenu {
  constructor(parent, { onResume, onMap, onResetPosition, onResetExploration }) {
    this.cb = { onResume, onMap, onResetPosition, onResetExploration };
    this.open = false;
    const b = (t, fn, cls = '') => el('button', { class: cls, onclick: fn }, t);
    this.resetExpBtn = b('Reiniciar exploración', () => this._confirmReset(), 'danger');
    this.menu = el('div', { class: 'menu tx-panel' },
      el('h2', {}, 'Pausa'), el('div', { class: 'sub' }, 'Tropical Exploration'),
      b('Continuar', () => this.hide()),
      b('Controles', () => this.showControls()),
      b('Mapa', () => { this.hide(false); onMap?.(); }),
      b('Reiniciar posición', () => { onResetPosition?.(); this.hide(); }),
      this.resetExpBtn,
      el('div', { class: 'links' }, el('a', { href: '?view=boat' }, 'Estudio de la lancha'), el('a', { href: '?view=materials' }, 'Materiales')));
    const row = (k, t) => el('div', { class: 'row' }, keys(...k), el('span', {}, t));
    this.controls = el('div', { class: 'tx-controls tx-panel tx-hidden' },
      el('h2', {}, 'Controles'),
      el('div', { class: 'cols' },
        el('h3', {}, 'A bordo'), row(['W', '↑'], 'Acelerar'), row(['S', '↓'], 'Retroceder'), row(['A', '←'], 'Girar a la izquierda'), row(['D', '→'], 'Girar a la derecha'),
        row(['SPACE'], 'Frenar'), row(['SHIFT'], 'Aceleración extra'), row(['F'], 'Desembarcar'), row(['C'], 'Cambiar cámara'),
        el('h3', {}, 'A pie'), row(['W', 'S'], 'Caminar adelante / atrás'), row(['A', 'D'], 'Desplazarse'), row(['SHIFT'], 'Correr'), row(['SPACE'], 'Saltar'), row(['F'], 'Abordar la lancha'),
        el('h3', {}, 'General'), row(['M'], 'Mapa'), row(['ESC'], 'Pausa / menú'), row(['Arrastrar'], 'Orientar la cámara'), row(['Rueda'], 'Acercar / alejar')),
      el('div', { class: 'actions' }, el('button', { class: 'tx-btn', onclick: () => this.hideControls() }, 'VOLVER')));
    this.root = el('div', { class: 'tx-overlay tx-pause tx-hidden' }, this.menu, this.controls);
    parent.append(this.root);
  }

  _confirmReset() {
    if (this._confirm) {
      this._confirm = false;
      this.resetExpBtn.textContent = 'Exploración reiniciada';
      this.cb.onResetExploration?.();
      setTimeout(() => (this.resetExpBtn.textContent = 'Reiniciar exploración'), 1500);
      return;
    }
    this._confirm = true;
    this.resetExpBtn.textContent = '¿Seguro? Pulsa otra vez para borrar el progreso';
    setTimeout(() => { if (this._confirm) { this._confirm = false; this.resetExpBtn.textContent = 'Reiniciar exploración'; } }, 4000);
  }

  show() { this.open = true; this.root.classList.remove('tx-hidden'); this.hideControls(); this.menu.querySelector('button').focus(); }
  hide(resume = true) {
    if (!this.open) return;
    this.open = false;
    this.root.classList.add('tx-hidden');
    if (resume) this.cb.onResume?.();
  }
  showControls() { this.menu.classList.add('tx-hidden'); this.controls.classList.remove('tx-hidden'); }
  hideControls() { this.controls.classList.add('tx-hidden'); this.menu.classList.remove('tx-hidden'); }
}
