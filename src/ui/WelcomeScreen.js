import { el } from './dom.js';
import { storage, STORAGE_KEYS } from '../navigation/NavigationConfig.js';

/**
 * Pantalla de bienvenida (solo la primera vez) y tutorial breve en 3 tarjetas
 * no invasivas. El estado se guarda en localStorage; las instrucciones se
 * pueden volver a ver desde el menú de pausa.
 */
const TIPS = [
  ['Sube a la lancha', 'Estás en el muelle. Acércate a la lancha y pulsa <span class="tx-key">F</span> para abordar.'],
  ['Navega', '<span class="tx-key">W</span> acelera, <span class="tx-key">S</span> retrocede, <span class="tx-key">A</span> <span class="tx-key">D</span> giran y <span class="tx-key">SPACE</span> frena. Arrastra con el ratón para mirar alrededor.'],
  ['Explora', 'Abre el mapa con <span class="tx-key">M</span>, cambia de cámara con <span class="tx-key">C</span> y desembarca con <span class="tx-key">F</span> cerca de una playa.'],
];

export class WelcomeScreen {
  constructor(parent, { onStart }) {
    this.parent = parent;
    this.onStart = onStart;
    this.done = storage.get(STORAGE_KEYS.tutorial, false);
    this.root = el('div', { class: 'tx-overlay tx-welcome tx-hidden' },
      el('div', { class: 'card' },
        el('h1', {}, 'TROPICAL EXPLORATION'),
        el('p', {}, 'Explore the islands. Discover the ocean.'),
        el('button', { class: 'tx-btn', onclick: () => this.start() }, 'COMENZAR EXPLORACIÓN'),
        el('div', { class: 'credit' }, 'Teclado y ratón · ESC para el menú')));
    parent.append(this.root);
    this.tip = null;
  }

  get firstTime() { return !this.done; }

  show() { this.root.classList.remove('tx-hidden'); this.root.querySelector('button').focus(); }

  start() {
    this.root.classList.add('tx-hidden');
    this.onStart?.();
    if (!this.done) this.showTips();
  }

  showTips(i = 0) {
    this.tip?.remove();
    if (i >= TIPS.length) { this.tip = null; this.done = true; storage.set(STORAGE_KEYS.tutorial, true); return; }
    const [t, d] = TIPS[i];
    this.tip = el('div', { class: 'tx-tip tx-panel' },
      el('div', { class: 'txt', html: `<span class="step">${i + 1} / ${TIPS.length}</span><b>${t}</b>${d}` }),
      el('button', { onclick: () => this.showTips(i + 1) }, i < TIPS.length - 1 ? 'SIGUIENTE' : 'ENTENDIDO'));
    this.parent.append(this.tip);
  }

  /** Avanza el tutorial automáticamente cuando el usuario cumple el paso. */
  progress(event) {
    if (!this.tip) return;
    const step = this.tip.querySelector('.step')?.textContent?.[0];
    if (event === 'boarded' && step === '1') this.showTips(1);
  }
}
