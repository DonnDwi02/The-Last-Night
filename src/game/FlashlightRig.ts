import * as THREE from 'three';

/** First-person flashlight model and beam, attached to the active camera. */
export class FlashlightRig {
  readonly model = new THREE.Group();
  readonly light = new THREE.SpotLight(0xd7e6ff, 32, 17, Math.PI / 8, 0.48, 1.4);
  private readonly target = new THREE.Object3D();
  private owned = false;

  constructor(camera: THREE.Camera) {
    this.model.name = 'Player Flashlight Model';
    this.model.position.set(0.28, -0.24, -0.48);

    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: 0x242a30,
      metalness: 0.72,
      roughness: 0.38,
    });
    const lensMaterial = new THREE.MeshStandardMaterial({
      color: 0xb8c7ce,
      emissive: 0x607987,
      emissiveIntensity: 0.25,
      metalness: 0.35,
      roughness: 0.22,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.32, 12), bodyMaterial);
    body.name = 'Flashlight body';
    body.rotation.x = Math.PI / 2;
    body.position.z = 0.04;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.05, 0.1, 12), bodyMaterial);
    head.name = 'Flashlight head';
    head.rotation.x = Math.PI / 2;
    head.position.z = -0.17;
    head.castShadow = true;
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.055, 12), lensMaterial);
    lens.name = 'Flashlight lens';
    lens.position.z = -0.222;
    this.model.add(body, head, lens);

    this.light.name = 'Player Flashlight Beam';
    // Dynamic shadow maps for a player-following spotlight are intentionally off;
    // the renderer's existing world shadows remain enabled.
    this.light.position.set(0.28, -0.24, -0.68);
    this.light.castShadow = false;
    this.target.position.set(0.28, -0.24, -1.68);
    this.light.target = this.target;
    this.light.visible = false;
    this.model.visible = false;
    camera.add(this.model, this.light, this.target);
  }

  setOwned(owned: boolean): void {
    this.owned = owned;
    this.model.visible = owned;
    this.light.visible = false;
  }

  toggle(): boolean {
    if (!this.owned) return false;
    this.light.visible = !this.light.visible;
    return this.light.visible;
  }
}
