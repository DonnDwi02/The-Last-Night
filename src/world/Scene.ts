import * as THREE from 'three';
import { House } from './House';

export class Scene {
  readonly instance: THREE.Scene;
  readonly house: House;

  constructor() {
    this.instance = new THREE.Scene();
    this.instance.background = new THREE.Color(0x080a0e);
    this.instance.fog = new THREE.Fog(0x080a0e, 18, 60);
    this.addLighting();
    this.house = new House();
    this.instance.add(this.house);
  }

  private addLighting(): void {
    const ambientLight = new THREE.HemisphereLight(0x9aa8c0, 0x38312a, 1.5);
    const moonlight = new THREE.DirectionalLight(0xc0c9da, 1.2);

    moonlight.position.set(-5, 9, 4);
    this.instance.add(ambientLight, moonlight);
  }

}
