import * as THREE from 'three';
import { Seabed } from './Seabed.js';
import { CoralSystem } from './CoralSystem.js';
import { UnderwaterObjects } from './UnderwaterObjects.js';

/**
 * Underwater World: fondo + corales + rocas/vegetación.
 * Flujo: new UnderwaterWorld(scene, water) -> water.bake(scene)
 *        -> underwater.scatter({...}) -> water.bake(scene) (incluye rocas nuevas)
 */
export class UnderwaterWorld {
  constructor(scene, water, materials = null, seabedOptions = {}) {
    this.scene = scene;
    this.water = water;
    this.seabed = new Seabed(water, { ...seabedOptions, materials });
    this.corals = new CoralSystem(water);
    this.objects = new UnderwaterObjects(water, materials);
    scene.add(this.seabed, this.corals, this.objects);
  }

  scatter({ center = new THREE.Vector3(), radius = 140, seed = 1, corals = 1600, rocks = 140, grass = 900 } = {}) {
    this.corals.scatter({ center, radius, count: corals, seed: seed + 11 });
    this.objects.scatter({ center, radius, rocks, grass, seed: seed + 29 });
  }
}
