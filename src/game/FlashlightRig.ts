import * as THREE from 'three';

/** Camera-local torch. The focus is aligned with the interaction ray. */
export class FlashlightRig {
  readonly model = new THREE.Group();
  readonly light = new THREE.SpotLight(0xffefd2, 24, 19, Math.PI / 6, 0.72, 1.38);
  private readonly target = new THREE.Object3D();
  private readonly lens = new THREE.MeshBasicMaterial({ color: 0x527070 });
  private owned = false;

  constructor(camera: THREE.Camera) {
    this.model.name = 'Player Flashlight Model';
    // Scale around the optical centre to preserve framing while keeping
    // the whole prop inside the 24 cm player radius beside a wall.
    const viewScale = 0.48;
    this.model.position.set(0.168, -0.147, -0.26).multiplyScalar(viewScale);
    this.model.scale.setScalar(0.56 * viewScale);
    const barrel = new THREE.Group();
    barrel.rotation.set(0.19, 0.28, 0);
    this.model.add(barrel);
    const rubber = new THREE.MeshStandardMaterial({color: 0x2a3136, roughness: 0.67, emissive: 0x080a0d});
    const alloy = new THREE.MeshStandardMaterial({color: 0x9d9589, metalness: 0.48, emissive: 0x14110f});
    const band = new THREE.MeshStandardMaterial({color: 0xe2a14e, emissive: 0x492905});
    const ring = (z: number, radius: number, depth: number, mat: THREE.Material, front = radius) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, front, depth, 24), mat);
      mesh.position.z = z;
      mesh.rotation.x = Math.PI / 2;
      barrel.add(mesh);
    };
    ring(0.035, 0.049, 0.32, rubber);
    for (let i = 0; i < 5; i++) ring(0.05 + i * 0.024, 0.052, 0.007, alloy);
    ring(-0.058, 0.054, 0.019, band);
    ring(-0.138, 0.05, 0.09, alloy, 0.076);
    ring(-0.2, 0.078, 0.038, rubber);
    ring(-0.221, 0.072, 0.008, this.lens);
    const switchCap = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 8), this.lens);
    switchCap.position.set(0, 0.049, 0.001);
    barrel.add(switchCap);
    // Start just beyond the lens, still inside the capsule, so the beam cannot light its own casing.
    this.light.position.set(0.062, -0.058, -0.203);
    this.target.position.set(0, 0, -4);
    this.light.target = this.target;
    camera.add(this.model, this.light, this.target);
    this.setOwned(false);
  }

  setOwned(owned: boolean): void {
    this.owned = owned;
    this.model.visible = owned;
    this.light.visible = false;
    this.lens.color.setHex(0x527070);
  }

  toggle(): boolean {
    if (!this.owned) return false;
    this.light.visible = !this.light.visible;
    this.lens.color.setHex(this.light.visible ? 0xffeabd : 0x527070);
    return this.light.visible;
  }
}
