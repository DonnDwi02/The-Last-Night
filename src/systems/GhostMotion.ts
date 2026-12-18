import * as THREE from 'three';

const { clamp, damp, smoothstep, lerp } = THREE.MathUtils;
const up = new THREE.Vector3(0, 1, 0);
const world = (node: THREE.Object3D) => node.getWorldPosition(new THREE.Vector3());
const orientation = (node: THREE.Object3D) => node.getWorldQuaternion(new THREE.Quaternion());
type Limb = { upper: THREE.Bone; lower: THREE.Bone; end: THREE.Bone };
type Step = {
  leg: Limb; side: number; pitch: number;
  planted?: THREE.Vector3; target?: THREE.Vector3; ankle?: THREE.Vector3;
};

// Visual offsets are applied to the model only. The AI root stays on its collision surface.
export class GhostMotion {
  private readonly saved = new Map<THREE.Bone, THREE.Quaternion>();
  private readonly feet: Step[] = [];
  private readonly arm?: Limb;
  private readonly head?: THREE.Bone;
  private readonly neck?: THREE.Bone;
  private readonly chest?: THREE.Bone;
  private readonly down = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,-1,0), 0, 1.2);
  private previous?: THREE.Vector3;
  private height = 0;
  private slope = 0;
  private blend = 0;
  private phase = 0;
  private attackHeight = 0;

  constructor(private readonly root: THREE.Group, private readonly pivot: THREE.Group,
    private readonly surfaces: THREE.Mesh[], private readonly child: boolean) {
    const bones = new Map<string, THREE.Bone>();
    pivot.traverse(node => {
      if (node instanceof THREE.Bone) bones.set(node.name.replace(/^Bip01_/, '').replace(/_\d+$/, ''), node);
    });
    this.head = bones.get('Head');
    this.neck = bones.get('Neck');
    this.chest = bones.get('Spine3');
    const limb = (a: string, b: string, c: string) => {
      const upper = bones.get(a), lower = bones.get(b), end = bones.get(c);
      if (upper && lower && end) return { upper, lower, end };
    };
    this.arm = limb('R_UpperArm', 'R_Forearm', 'R_Hand');
    for (const side of [-1, 1]) {
      const prefix = side === 1 ? 'L_' : 'R_';
      const leg = limb(prefix + 'Thigh', prefix + 'Calf', prefix + 'Foot');
      if (leg) this.feet.push({ leg, side, pitch: 0 });
    }
    this.down.layers.enable(1);
  }

  // Restore before the mixer evaluates its clips, including bones without tracks.
  restore(): void {
    for (const [bone, value] of this.saved) bone.quaternion.copy(value);
    this.saved.clear();
  }

  reset(): void {
    this.restore();
    this.previous = undefined;
    this.pivot.position.y = this.phase = this.blend = this.slope = 0;
    this.releaseFeet();
  }

  private releaseFeet(): void {
    for (const step of this.feet) {
      step.planted = step.target = step.ankle = undefined;
      step.pitch = 0;
    }
  }

  private rotate(bone: THREE.Bone, delta: THREE.Quaternion, weight = 1): void {
    if (!this.saved.has(bone)) this.saved.set(bone, bone.quaternion.clone());
    const parent = orientation(bone.parent!);
    const local = parent.clone().invert().multiply(delta).multiply(parent).multiply(bone.quaternion);
    bone.quaternion.slerp(local, weight);
  }

  private tilt(bone: THREE.Bone | undefined, axis: THREE.Vector3, angle: number): void {
    if (bone) this.rotate(bone, new THREE.Quaternion().setFromAxisAngle(axis, angle));
  }

  // Two rigid segments, with a pole defining the plane of the knee or elbow.
  private reach({ upper, lower, end }: Limb, goal: THREE.Vector3, pole: THREE.Vector3, weight: number): void {
    const base = world(upper), joint = world(lower);
    const a = base.distanceTo(joint), b = joint.distanceTo(world(end));
    const axis = goal.clone().sub(base);
    if (axis.lengthSq() < 1e-8 || Math.min(a,b) < .001) return;
    const distance = clamp(axis.length(), Math.abs(a-b)+.001, a+b-.001);
    axis.normalize();
    const along = (a*a - b*b + distance*distance) / (2*distance);
    const bend = pole.clone().projectOnPlane(axis).normalize();
    const desired = axis.clone().multiplyScalar(along).addScaledVector(bend, Math.sqrt(Math.max(0,a*a-along*along)));
    this.rotate(upper, new THREE.Quaternion().setFromUnitVectors(joint.sub(base).normalize(), desired.normalize()), weight);
    const elbow = world(lower);
    const forearm = world(end).sub(elbow).normalize();
    const target = base.addScaledVector(axis, distance).sub(elbow).normalize();
    this.rotate(lower, new THREE.Quaternion().setFromUnitVectors(forearm, target), weight);
  }

  private floor(point: THREE.Vector3): number | undefined {
    this.down.ray.origin.set(point.x, this.root.position.y + .6, point.z);
    return this.down.intersectObjects(this.surfaces, false).find(h =>
      h.face && h.face.normal.clone().transformDirection(h.object.matrixWorld).y > .65)?.point.y;
  }

  walk(dt: number): void {
    if (this.child || !this.surfaces.length) return;
    const at = this.root.position;
    if (!this.previous || this.previous.distanceTo(at) > 1) {
      this.reset();
      this.previous = at.clone();
      this.height = at.y;
    }
    const travel = Math.hypot(at.x-this.previous.x, at.z-this.previous.z);
    this.previous.copy(at);
    const forward = this.root.getWorldDirection(new THREE.Vector3());
    const side = new THREE.Vector3().crossVectors(up,forward);
    const ahead = this.floor(at.clone().addScaledVector(forward,.32)) ?? at.y;
    const behind = this.floor(at.clone().addScaledVector(forward,-.32)) ?? at.y;
    const grade = (ahead-behind)/.64;
    this.slope = damp(this.slope, clamp(grade,-1,1), 13, dt);
    this.blend = damp(this.blend, smoothstep(Math.abs(grade), .04, .26), 15, dt);
    this.height = damp(this.height, (ahead+behind+at.y*2)/4, 19, dt);
    this.pivot.position.y = clamp(this.height-at.y,-.24,.24) - .115*this.blend;
    if (this.blend < .01) {
      this.releaseFeet();
      return;
    }
    this.tilt(this.chest, side, this.slope * .22);
    // Drive alternating support and swing by distance, independent of frame rate.
    this.phase = (this.phase + travel / .86) % 1;
    for (const step of this.feet) {
      const phase = (this.phase + (step.side === 1 ? .5 : 0)) % 1;
      const swing = smoothstep(phase, .5, 1);
      if (!step.planted) {
        step.planted = at.clone().addScaledVector(side, step.side*.115)
          .addScaledVector(forward, .07 - Math.min(phase,.5)*.86);
        step.planted.y = (this.floor(step.planted) ?? at.y) + .12;
      }
      if (phase < .5 && step.target) {
        step.planted = step.target;
        step.target = undefined;
      }
      if (phase >= .5) {
        const point = at.clone().addScaledVector(side, step.side*.115)
          .addScaledVector(forward, (1-phase)*.86 + .07);
        point.y = (this.floor(point) ?? at.y) + .12;
        step.target = point;
      }
      const goal = step.planted.clone();
      if (step.target) goal.lerp(step.target, swing);
      goal.y += .17 * Math.sin(Math.PI*swing);
      // Keep the toes above the leading edge of the next tread.
      const heel = this.floor(goal), toe = this.floor(goal.clone().addScaledVector(forward,.22));
      if (toe !== undefined) goal.y = Math.max(goal.y, toe+.055);
      if (heel !== undefined) goal.y = Math.max(goal.y, heel+.12);
      // Avoid snapping when the toe crosses a vertical riser or the guard turns.
      step.ankle ??= goal.clone();
      step.ankle.add(goal.sub(step.ankle).clampLength(0, 3.2*travel + .6*dt));
      const ankle = orientation(step.leg.end);
      this.reach(step.leg, step.ankle, forward, this.blend);
      this.rotate(step.leg.end, ankle.multiply(orientation(step.leg.end).invert()));
      // Preserve the clip's ankle roll, then pitch the sole to clear the actual tread.
      const tip = step.leg.end.children[0];
      if (tip) {
        const origin = world(step.leg.end);
        const toePoint = world(tip);
        const offset = toePoint.sub(origin);
        const surface = this.floor(origin.clone().addScaledVector(forward,offset.length()));
        if (surface !== undefined) {
          const pitch = Math.atan2(offset.y, offset.dot(forward));
          const tread = Math.max(surface, this.floor(origin) ?? surface);
          const minimum = Math.asin(clamp((tread + .045 - origin.y)/offset.length(), -.85, .8));
          const correction = clamp(Math.max(this.slope*.32, minimum-pitch), -.25, 1.05);
          step.pitch = Math.max(correction, damp(step.pitch,correction,16,dt));
          this.tilt(step.leg.end, side, -step.pitch * Math.min(1,this.blend*8));
        }
      }
    }
  }

  beginAttack(): void {
    this.attackHeight = this.pivot.position.y;
    this.restore();
  }

  shock(elapsed: number, remaining: number): void {
    const forward = this.root.getWorldDirection(new THREE.Vector3());
    const side = new THREE.Vector3().crossVectors(up, forward);
    const recoil = Math.exp(-elapsed * 5);
    const twitch = Math.sin(36 * elapsed) * Math.exp(-elapsed * 3.5);
    const fold = smoothstep(elapsed, .08, .5) * smoothstep(remaining, 0, .42);
    // The crawling guard braces low. Husband recoils, then sags until release.
    this.tilt(this.chest, side, (this.child ? -.18 : -.38)*recoil + (this.child ? .10 : .31)*fold);
    this.tilt(this.chest, forward, .13*twitch + .08*fold);
    this.tilt(this.neck, side, -.16*recoil + .15*fold);
    this.tilt(this.head, up, .26*twitch - .18*fold);
    if (this.arm && !this.child) this.tilt(this.arm.upper, forward, -.34*recoil + .12*twitch);
  }

  attack(t: number, eye: THREE.Vector3): THREE.Vector3 | undefined {
    this.restore();
    const forward = this.root.getWorldDirection(new THREE.Vector3());
    const side = new THREE.Vector3().crossVectors(up, forward);
    if (this.child) {
      // The crawling rig's face points along the head's local Y, not the root's Z.
      this.tilt(this.chest, side, -.19 * smoothstep(t, 0, .32));
      this.tilt(this.neck, side, -.29 * smoothstep(t, .04, .38));
      if (this.head) {
        const target = eye.clone().sub(world(this.head)).normalize();
        const gaze = new THREE.Vector3(0,1,0).applyQuaternion(orientation(this.head));
        const look = new THREE.Quaternion().setFromUnitVectors(gaze, target);
        const angle = look.angleTo(new THREE.Quaternion());
        this.rotate(this.head, look, smoothstep(t,.08,.44) * Math.min(1,.82 / Math.max(angle,.001)));
      }
    } else if (this.arm) {
      const wind = smoothstep(t,0,.3);
      const strike = smoothstep(t,.29,.55);
      const contact = Math.sin(strike*Math.PI);
      const follow = smoothstep(t,.55,.88);
      const low = clamp(this.root.position.y+1.6-eye.y,0,.65);
      this.pivot.position.y = this.attackHeight - wind * (.05 + .36 * low);
      this.tilt(this.chest, up, -.36*wind + .83*strike - .25*follow);
      this.tilt(this.chest, side, (.16 + low*.43)*wind);
      const reach = clamp(eye.clone().sub(this.root.position).dot(forward) - .21,.18,.54);
      const hand = this.root.position.clone().addScaledVector(side,lerp(-.69,.49,strike))
        .addScaledVector(forward, lerp(.18+.12*strike, reach, contact));
      hand.y = eye.y + .08 + .3*low - .17*strike - .42*follow;
      this.reach(this.arm, hand, side.clone().negate().addScaledVector(up,-.7), wind);
      this.tilt(this.arm.end, up, (.5-strike)*wind + .67*contact);
    }
    if (this.head) return world(this.head).addScaledVector(up, this.child ? .13 : .08);
  }
}
