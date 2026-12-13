import * as THREE from 'three';

/**
 * Puntos de interés — sistema modular. Cada POI tiene:
 *   { id, name, type, position (Vector3 mundo), description, island, onFoot }
 * Los POIs se generan a partir de lo que REALMENTE existe en las islas
 * (muelles, cabañas, final del sendero en la playa, cima, islotes rocosos).
 * Para añadir uno a mano: pois.add({ id, name, type, position, description }).
 */
export const POI_TYPES = {
  island: { label: 'Isla', icon: 'island' },
  dock: { label: 'Muelle', icon: 'dock' },
  hut: { label: 'Cabaña', icon: 'hut' },
  beach: { label: 'Playa', icon: 'beach' },
  lookout: { label: 'Mirador', icon: 'lookout' },
  rocks: { label: 'Formación rocosa', icon: 'rocks' },
  special: { label: 'Lugar especial', icon: 'special' },
};

export const ISLAND_NAMES = {
  Main: { name: 'Isla Mayor', description: 'La isla principal: palmeras, una cabaña de madera y un muelle largo.' },
  West: { name: 'Isla Poniente', description: 'Isla tranquila al oeste, con su propia cabaña y un muelle pequeño.' },
  Islet: { name: 'Islote Rocoso', description: 'Islote de roca con un par de palmeras, rodeado de agua turquesa.' },
  Rocks: { name: 'Los Farallones', description: 'Pequeño grupo de rocas con una palmera solitaria.' },
};

export class PointsOfInterest {
  constructor() { this.list = []; this.byId = new Map(); }

  add(poi) {
    const p = { onFoot: false, ...poi, position: poi.position.clone() };
    this.list.push(p);
    this.byId.set(p.id, p);
    return p;
  }

  /** Genera POIs a partir de las islas existentes. */
  static fromIslands(islands) {
    const pois = new PointsOfInterest();
    for (const isl of islands.islands) {
      isl.updateMatrixWorld(true);
      const meta = ISLAND_NAMES[isl.name] || { name: isl.name, description: '' };
      isl.userData.displayName = meta.name;
      const W = (v) => v.clone().applyMatrix4(isl.matrixWorld);
      const L = isl.landmarks || {};
      if (isl.dockInfo) {
        const d = isl.dockInfo;
        const mid = d.start.clone().addScaledVector(d.dir, d.length * 0.85);
        pois.add({ id: `dock-${isl.name}`, name: `Muelle de ${meta.name}`, type: 'dock', island: isl, position: W(mid).setY(d.deckY), description: 'Tablones gastados por el sol. Buen lugar para amarrar la lancha y bajar a tierra.' });
      }
      if (L.hut) pois.add({ id: `hut-${isl.name}`, name: `Cabaña de ${meta.name}`, type: 'hut', island: isl, position: W(L.hut), onFoot: true, description: 'Cabaña de madera sobre pilotes con techo de palma. Un refugio a la sombra.' });
      if (L.pathEnd) pois.add({ id: `beach-${isl.name}`, name: `Playa del sendero`, type: 'beach', island: isl, position: W(L.pathEnd).setY(isl.heightAt(L.pathEnd.x, L.pathEnd.z)), description: `Arena clara donde termina el sendero de piedra de ${meta.name}.` });
      // cima: punto más alto del terreno analítico
      const R = isl.opts.radius;
      let best = { h: -Infinity, x: 0, z: 0 };
      for (let i = 0; i < 900; i++) {
        const a = i * 2.399963, r = R * 0.85 * Math.sqrt(i / 900), x = Math.cos(a) * r, z = Math.sin(a) * r, h = isl.heightAt(x, z);
        if (h > best.h) best = { h, x, z };
      }
      if (!isl.opts.rocky && best.h > 3.5) pois.add({ id: `lookout-${isl.name}`, name: `Mirador de ${meta.name}`, type: 'lookout', island: isl, position: W(new THREE.Vector3(best.x, best.h, best.z)), onFoot: true, description: 'El punto más alto de la isla: desde aquí se ve todo el arrecife.' });
      if (isl.opts.rocky) pois.add({ id: `rocks-${isl.name}`, name: meta.name, type: 'rocks', island: isl, position: W(new THREE.Vector3(best.x, Math.max(0, best.h), best.z)), description: meta.description });
    }
    return pois;
  }
}
