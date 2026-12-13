/**
 * NavigationInput — teclado y ratón, con un único juego de listeners.
 *  - Estado de teclas por código físico (KeyW, ArrowUp, ...), sin repetición.
 *  - Acciones de un solo disparo (M, C, F, ESC) por callbacks.
 *  - Se liberan todas las teclas si la ventana pierde el foco o la pestaña se oculta.
 *  - `enabled = false` (menú, mapa, pausa) => los ejes valen 0 y no hay acciones.
 *  - El ratón solo afecta a la cámara cuando el evento nace en el canvas (o con pointer lock).
 */
const AXES = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  brake: ['Space'],
  boost: ['ShiftLeft', 'ShiftRight'],
};
const ACTIONS = { KeyM: 'map', KeyC: 'camera', KeyF: 'interact', Escape: 'pause', KeyH: 'help', Space: 'jump' };

export class NavigationInput {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.enabled = true;
    this.mouse = { dx: 0, dy: 0, wheel: 0, dragging: false, lastMove: -1e9 };
    this.listeners = {};
    this.used = new Set(); // acciones que el usuario ya usó (para minimizar la guía)
    this._bind();
  }

  on(action, fn) { (this.listeners[action] ||= []).push(fn); return this; }
  _emit(action, e) { (this.listeners[action] || []).forEach((fn) => fn(e)); }

  _bind() {
    const isTyping = (e) => /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName) || e.target?.isContentEditable;
    this._onKeyDown = (e) => {
      if (isTyping(e)) return;
      const code = e.code;
      if (Object.values(AXES).some((k) => k.includes(code)) || ACTIONS[code]) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(code);
      const a = ACTIONS[code];
      if (a === 'pause') { this._emit('pause', e); return; }
      if (a === 'map' && !this.enabled) { this._emit('map', e); return; } // cerrar el mapa con M
      if (!this.enabled) return;
      for (const [axis, codes] of Object.entries(AXES)) if (codes.includes(code)) this.used.add(axis);
      if (a) { this.used.add(a); this._emit(a, e); }
    };
    this._onKeyUp = (e) => this.keys.delete(e.code);
    this._release = () => { this.keys.clear(); this.mouse.dragging = false; };
    this._onVis = () => { if (document.hidden) { this._release(); this._emit('blur'); } };
    this._onBlur = () => { this._release(); this._emit('blur'); };

    const c = this.canvas;
    this._onDown = (e) => {
      if (e.button !== 0 && e.button !== 2) return;
      this.mouse.dragging = true;
      this._px = e.clientX; this._py = e.clientY;
      c.setPointerCapture?.(e.pointerId);
    };
    this._onMove = (e) => {
      if (!this.enabled) return;
      const locked = document.pointerLockElement === c;
      if (!locked && !this.mouse.dragging) return;
      const dx = locked ? e.movementX : e.clientX - this._px, dy = locked ? e.movementY : e.clientY - this._py;
      this._px = e.clientX; this._py = e.clientY;
      this.mouse.dx += dx; this.mouse.dy += dy;
      this.mouse.lastMove = performance.now();
    };
    this._onUp = (e) => { this.mouse.dragging = false; c.releasePointerCapture?.(e.pointerId); };
    this._onWheel = (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      this.mouse.wheel += Math.sign(e.deltaY) * Math.min(3, Math.abs(e.deltaY) / 60 + 0.5);
    };
    this._onContext = (e) => e.preventDefault();

    addEventListener('keydown', this._onKeyDown);
    addEventListener('keyup', this._onKeyUp);
    addEventListener('blur', this._onBlur);
    document.addEventListener('visibilitychange', this._onVis);
    c.addEventListener('pointerdown', this._onDown);
    c.addEventListener('pointermove', this._onMove);
    document.addEventListener('pointermove', (e) => { if (document.pointerLockElement === c) this._onMove(e); });
    c.addEventListener('pointerup', this._onUp);
    c.addEventListener('pointercancel', this._onUp);
    c.addEventListener('wheel', this._onWheel, { passive: false });
    c.addEventListener('contextmenu', this._onContext);
  }

  down(axis) { return this.enabled && AXES[axis].some((k) => this.keys.has(k)); }
  /** Ejes de navegación: throttle -1..1, steer -1..1 (+ = izquierda). */
  get throttle() { return (this.down('forward') ? 1 : 0) - (this.down('back') ? 1 : 0); }
  get steer() { return (this.down('left') ? 1 : 0) - (this.down('right') ? 1 : 0); }
  get brake() { return this.down('brake'); }
  get boost() { return this.down('boost'); }

  /** Devuelve y vacía el movimiento acumulado del ratón. */
  consumeMouse() {
    const m = { dx: this.mouse.dx, dy: this.mouse.dy, wheel: this.mouse.wheel };
    this.mouse.dx = this.mouse.dy = this.mouse.wheel = 0;
    return m;
  }

  setEnabled(on) {
    this.enabled = on;
    if (!on) { this._release(); this.consumeMouse(); }
  }

  requestPointerLock() {
    if (document.pointerLockElement !== this.canvas) this.canvas.requestPointerLock?.()?.catch?.(() => {});
  }
  exitPointerLock() { if (document.pointerLockElement) document.exitPointerLock?.(); }

  dispose() {
    removeEventListener('keydown', this._onKeyDown);
    removeEventListener('keyup', this._onKeyUp);
    removeEventListener('blur', this._onBlur);
    document.removeEventListener('visibilitychange', this._onVis);
  }
}
