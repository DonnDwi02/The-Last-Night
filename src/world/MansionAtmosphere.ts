import * as THREE from 'three';

// Positions are in the GLB's world space. Only the nearest local fixture dips.
const zones = [
  { x: -17.6, y: -2.85, z: -3.55, radius: 2.1 },
  { x: -18.4, y: -2.85, z: 0, radius: 1.3 },
  { x: -3.4, y: -2.85, z: 0, radius: 1.8 },
  { x: 0, y: 2.92, z: 4, radius: 2 },
  { x: 2.3, y: 6.39, z: -2.8, radius: 1.5 },
];

export class MansionAtmosphere {
  private readonly lamps: { light: THREE.PointLight; power: number; distance: number }[] = [];
  private readonly entered = new Set<number>();
  private warningDelay = 0;
  private dip?: { light: THREE.PointLight; age: number };

  private readonly upper: THREE.Object3D[];
  private readonly basement: THREE.Object3D[];

  constructor(root: THREE.Group) {
    this.upper = root.children.filter(node => /^(L[12]_|Porch|Exterior_Roofs)/.test(node.name));
    this.basement = root.children.filter(node => /^B1_(?!Entrance)/.test(node.name));
    root.traverse((light) => {
      if (!(light instanceof THREE.PointLight)) return;
      const outside = light.position.y > 12;
      const power = light.intensity * (outside ? 0.14 : light.position.y < 0 ? 0.59 : 0.235);
      light.intensity = power;
      light.castShadow = false;
      this.lamps.push({ light, power, distance: 0 });
    });
  }

  disturbLight(): void {
    if (this.lamps.length) this.dip = { light: this.lamps[0].light, age: 0 };
  }

  warn(dt: number, threat: number): boolean {
    this.warningDelay = Math.max(0, this.warningDelay - dt);
    if (threat < 0.12 || this.warningDelay > 0) return false;
    this.disturbLight();
    this.warningDelay = 5.5 - 3.4 * threat;
    return true;
  }

  update(dt: number, eye: THREE.Vector3): void {
    // Keep the stairwell and courtyard visible throughout the transition.
    for (const node of this.upper) node.visible = eye.y > -0.4 || eye.z > 6;
    for (const node of this.basement) node.visible = eye.y < 1.5 || eye.z > 7;
    // Fixed light count keeps WebGL from recompiling shaders at room boundaries.
    for (const lamp of this.lamps) lamp.distance = lamp.light.position.distanceTo(eye);
    this.lamps.sort((a, b) => a.distance - b.distance);
    if (!this.lamps.length) return;
    const zone = zones.findIndex(({x,y,z,radius}, i) => !this.entered.has(i) &&
      Math.abs(eye.y - y) < 1.15 && Math.hypot(x - eye.x, z - eye.z) < radius);
    if (zone >= 0) {
      this.entered.add(zone);
      this.dip = { light: this.lamps[0].light, age: 0 };
    }
    if (this.dip) {
      this.dip.age += dt;
      if (this.dip.age >= 1.7) this.dip = undefined;
    }
    for (let i = 0; i < this.lamps.length; i++) {
      const {light, power} = this.lamps[i];
      light.visible = i < 8;
      // Fade to zero at the ninth lamp's distance to avoid a hard swap on movement.
      const cutoff = this.lamps[8]?.distance;
      const fade = cutoff === undefined ? 1 :
        THREE.MathUtils.smoothstep(cutoff - this.lamps[i].distance, 0, 1.25);
      const age = this.dip?.light === light ? this.dip.age : 0;
      const factor = age < 0.35 ? 1 : age < 0.5 ? 0.23 : age < 0.72 ? 0.85 :
        age < 1.1 ? 0.04 : THREE.MathUtils.smoothstep(age, 1.1, 1.7);
      light.intensity = power * factor * (i < 8 ? fade : 1);
    }
  }
}
