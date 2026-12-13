/**
 * InteractionSystem — decide la indicación contextual (tecla + texto) y el
 * punto de interés cercano, sin saturar la pantalla: una sola indicación a la vez.
 */
export class InteractionSystem {
  constructor(cfg) { this.cfg = cfg; this.prompt = null; this.nearPoi = null; }

  update({ mode, boatSpeed, landing, canBoard, pois, userPos, onFoot, transition }) {
    let prompt = null;
    if (!transition) {
      if (mode === 'boat' && landing) {
        const where = landing.kind === 'dock' ? 'en el muelle' : landing.island?.userData.displayName ? `en ${landing.island.userData.displayName}` : 'en la playa';
        prompt = boatSpeed < 2.6 ? { key: 'F', text: `Desembarcar ${where}` } : { key: 'SPACE', text: 'Reduce la velocidad para desembarcar' };
      } else if (mode === 'foot' && canBoard) prompt = { key: 'F', text: 'Abordar la lancha' };
    }
    this.prompt = prompt;

    // POI cercano (tarjeta pequeña); los "a pie" solo cuando caminas
    let near = null, nd = Infinity;
    for (const p of pois.list) {
      if (p.onFoot && !onFoot) continue;
      const d = Math.hypot(p.position.x - userPos.x, p.position.z - userPos.z);
      const r = this.cfg.interactionDistance * (p.type === 'rocks' ? 3 : 1.6);
      if (d < r && d < nd) { nd = d; near = p; }
    }
    this.nearPoi = near;
    return this;
  }
}
