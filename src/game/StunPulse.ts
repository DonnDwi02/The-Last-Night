import * as THREE from 'three';

const duration = .44;
const arcTime = .14;
const segments = 12;
const sparks = 14;
const { smoothstep } = THREE.MathUtils;

/** One reusable burst in world space. Only the coil end follows the player's hand. */
export class StunPulse {
  private readonly rest: THREE.Vector3;
  private readonly rotation: THREE.Quaternion;
  private readonly impact = new THREE.Vector3();
  private readonly positions = new THREE.BufferAttribute(new Float32Array((segments+sparks)*6*3), 3);
  private readonly geometry = new THREE.BufferGeometry();
  private readonly material = new THREE.MeshBasicMaterial({
    color: 0x92edff, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false,
  });
  private readonly burst = new THREE.Mesh(this.geometry, this.material);
  private elapsed = duration;
  private reduced = false;

  constructor(private readonly prop: THREE.Object3D, scene: THREE.Scene) {
    this.rest = prop.position.clone();
    this.rotation = prop.quaternion.clone();
    this.geometry.setAttribute('position', this.positions.setUsage(THREE.DynamicDrawUsage));
    this.burst.name = 'Stun pulse';
    this.burst.frustumCulled = false;
    this.burst.visible = false;
    scene.add(this.burst);
  }

  get active(): boolean { return this.elapsed < duration; }

  fire(point: THREE.Vector3, reduced: boolean): void {
    if (this.active) return;
    this.elapsed = 0;
    this.reduced = reduced;
    this.impact.copy(point);
    this.update(0);
  }

  update(dt: number): void {
    if (!this.active) return;
    const t = this.elapsed += dt;
    if (!this.prop.visible || t >= duration) return this.cancel();
    const kick = (1 - smoothstep(t, .045, duration)) * (this.reduced ? .18 : 1);
    this.prop.position.copy(this.rest).addScaledVector(new THREE.Vector3(-.021,.017,.011), kick);
    this.prop.quaternion.copy(this.rotation);
    this.prop.rotateOnWorldAxis(new THREE.Vector3(1,0,0), .21*kick);
    this.prop.rotateZ(-.12*kick);
    this.burst.visible = t < .29;
    if (!this.burst.visible) return;

    const start = this.prop.localToWorld(new THREE.Vector3(0,0,.17));
    const axis = this.impact.clone().sub(start);
    const width = Math.min(.055, axis.length()*.042);
    axis.normalize();
    const side = new THREE.Vector3(1,0,0).transformDirection(this.prop.matrixWorld).projectOnPlane(axis).normalize();
    const up = new THREE.Vector3().crossVectors(axis,side);
    let count = 0;
    // Tapered ribbons stay visible even when WebGL line widths are limited to 1 px.
    const strip = (a: THREE.Vector3, b: THREE.Vector3, normal: THREE.Vector3, w: number) => {
      const vertex = (point: THREE.Vector3, scale: number) => this.positions.setXYZ(count++,
        point.x+normal.x*scale, point.y+normal.y*scale, point.z+normal.z*scale);
      vertex(a,-w); vertex(a,w); vertex(b,-w*.6);
      vertex(b,-w*.6); vertex(a,w); vertex(b,w*.6);
    };
    if (t < arcTime) {
      let last = start;
      for (let i=1;i<=segments;i++) {
        const u = i/segments;
        const jitter = width*Math.sin(Math.PI*u)*(this.reduced ? .25 : 1);
        const next = start.clone().lerp(this.impact,u)
          .addScaledVector(side,jitter*Math.sin(i*8.7+t*43))
          .addScaledVector(up,jitter*Math.sin(i*4.1-t*52));
        strip(last,next,side,(.002+.008*u)*(1-t/arcTime));
        last = next;
      }
    }
    for (let i=0;i<(this.reduced ? 5 : sparks);i++) {
      const angle = i*2.4;
      const radial = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up,Math.sin(angle));
      const normal = new THREE.Vector3().crossVectors(axis,radial);
      const end = this.impact.clone().addScaledVector(radial,(.04+t)*(.48+i%5*.18))
        .addScaledVector(axis,-.035-t*.5);
      end.y -= 2.4*t*t;
      strip(end.clone().addScaledVector(radial,-.045),end,normal,.006);
    }
    this.material.opacity = (this.reduced ? .45 : 1)*(1-smoothstep(t,.04,.29));
    this.geometry.setDrawRange(0,count);
    this.positions.needsUpdate = true;
  }

  cancel(): void {
    this.elapsed = duration;
    this.burst.visible = false;
    this.prop.position.copy(this.rest);
    this.prop.quaternion.copy(this.rotation);
  }

  dispose(): void {
    this.cancel();
    this.burst.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
