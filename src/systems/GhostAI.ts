import { GuardPath } from './GuardPath';
import { GhostMotion } from './GhostMotion';
import type { CollisionSystem } from './Collision';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export type GhostState = 'PATROL' | 'INVESTIGATE' | 'CHASE' | 'SEARCH' | 'RETURN' | 'STUN';

interface Waypoint {
  readonly name: string;
  readonly position: THREE.Vector3;
  readonly links: string[];
  readonly pause?: number;
}

export const GHOST_DIFFICULTY = {
  easy: { pace: 0.82, detection: 6.5, chase: 2.8, search: 8, hearing: 4.5, attack: 3.4 },
  normal: { pace: 1, detection: 8.5, chase: 3.8, search: 12, hearing: 7, attack: 2.4 },
  hard: { pace: 1.18, detection: 10.5, chase: 5.2, search: 16, hearing: 9, attack: 1.6 },
} as const;

const FLOOR_Y = [0.65, 3.1];
const ENEMY_MODELS = {
  child: './assets/models/files/child_slendrina.glb',
  husband: './assets/models/files/slendrinas_husband_nosferatu.glb',
} as const;

export class GhostAI {
  private readonly waypoints: Waypoint[];
  private readonly byName: Map<string, Waypoint>;
  readonly root = new THREE.Group();
  private state: GhostState = 'PATROL';
  private active = false;
  private currentWaypoint: string;
  private patrolTarget: string;
  private returnTarget: string;
  private route: string[] = [];
  private readonly playerFeet = new THREE.Vector3();
  private lastKnownPosition = new THREE.Vector3();
  private pace = 1;
  private searchDuration = 12;
  private detectionRange = 8.5;
  private hearingRange = 7;
  private chaseDuration = 3.8;
  private attackCooldown = 2.4;
  private readonly searchSpot = new THREE.Vector3();
  private searchLeg = -1;
  private chaseTimer = 0;
  private attackTimer = 0;

  setDifficulty(level: 'easy' | 'normal' | 'hard'): void {
    const profile = GHOST_DIFFICULTY[level];
    this.pace = profile.pace;
    this.detectionRange = profile.detection;
    this.chaseDuration = profile.chase;
    this.searchDuration = profile.search;
    this.hearingRange = profile.hearing;
    this.attackCooldown = profile.attack;
  }

  private searchTimer = 0;
  private stunTimer = 0;
  private readonly raycaster = new THREE.Raycaster();
  private readonly direction = new THREE.Vector3();
  private readonly onStateChange?: (state: GhostState) => void;
  private ready = false;
  private loading = false;
  private walk?: THREE.AnimationAction;
  private idle?: THREE.AnimationAction;
  private readonly authored: boolean;
  private readonly navigation?: GuardPath;
  private stalled = 0;
  private motionWindow = 0;
  private readonly motionOrigin = new THREE.Vector3();
  private readonly blockedUntil = new Map<string, number>();
  private elapsed = 0;
  private resumeSearch = false;
  private stunElapsed = 0;
  private readonly lastEye = new THREE.Vector3();
  private hasEye = false;
  private mixer?: THREE.AnimationMixer;
  motion?: GhostMotion;
  private patrolPauseTimer = 0;
  private head?: THREE.Bone;
  private watch?: { center: THREE.Vector3; pose?: THREE.Quaternion; axis?: THREE.Vector3 };
  private readonly checkedDoors = new Set<THREE.Object3D>();
  private nextDoorScan = 0;
  private inspecting = false;
  private readonly wayBack: THREE.Vector3[] = [];
  private sweepWings = false;

  constructor(
    private readonly houseRoot: THREE.Object3D,
    onStateChange?: (state: GhostState) => void,
    readonly modelKind: 'child' | 'husband' = 'husband',
    private readonly collision?: CollisionSystem,
    deferModel = false,
  ) {
    this.authored = houseRoot.userData.authoredMansion === true;

    if (collision && this.authored) {
      const child = modelKind === 'child';
      this.navigation = new GuardPath(collision,houseRoot.userData.walkableSurfaces,child ? 0.82 : 1.89,child ? 0.32 : 0.24,
        child ? [-Infinity,-4] : [-0.1,Infinity]);
    }
    this.waypoints = buildWaypoints(this.authored, modelKind);
    this.byName = new Map(this.waypoints.map((waypoint) => [waypoint.name, waypoint]));
    this.onStateChange = onStateChange;
    this.currentWaypoint = this.waypoints[0].name;
    this.patrolTarget = this.waypoints[0].links[0];
    this.returnTarget = this.currentWaypoint;
    this.root.name = modelKind === 'child' ? 'Child — Basement Guard' : 'Husband — Upper Floor Guard';
    this.root.visible = false;
    this.root.position.copy(this.byName.get(this.currentWaypoint)!.position);
    if (!deferModel) this.loadModel();
  }

  loadModel(): void {
    if (this.loading || this.ready) return;
    this.loading = true;
    const { modelKind, houseRoot } = this;
    new GLTFLoader().load(ENEMY_MODELS[modelKind], ({scene, animations}) => {
      const child = modelKind === 'child';
      this.mixer = new THREE.AnimationMixer(scene);
      for (const clip of animations) {
        if (/^walk$/i.test(clip.name)) this.walk = this.mixer.clipAction(clip);
        if (/^idle$/i.test(clip.name)) this.idle = this.mixer.clipAction(clip);
      }
      this.walk?.play();
      this.idle?.play().setEffectiveWeight(0);
      this.mixer.update(0);
      scene.updateMatrixWorld(true);
      // Measure skinned vertices in pose, excluding the baked floor shadow.
      const bounds = new THREE.Box3();
      scene.traverse(node => {
        if (node instanceof THREE.Bone && /Head_\d+$/i.test(node.name)) this.head = node;
        if (!(node instanceof THREE.Mesh)) return;
        if (node.material.name === 'SlendrinaSkugga2') {
          node.visible = false;
          return;
        }
        node.frustumCulled = false;
        bounds.expandByObject(node, true);
        if (node.material instanceof THREE.MeshStandardMaterial && node.material.map) {
          node.material.emissiveMap = node.material.map;
          node.material.emissive.setScalar(0.32);
          node.material.needsUpdate = true;
        }
      });
      const center = bounds.getCenter(new THREE.Vector3());
      scene.position.sub(center.setY(bounds.min.y));
      const pivot = new THREE.Group();
      pivot.scale.setScalar((child ? 0.78 : 1.93) / (bounds.max.y - bounds.min.y));
      pivot.rotation.y = child ? -Math.PI / 2 : Math.PI;
      pivot.add(scene);
      // A cutscene can animate a copy without seeking the patrol mixer.
      this.root.animations = animations;
      this.root.add(pivot);
      this.motion = new GhostMotion(this.root, pivot, houseRoot.userData.walkableSurfaces ?? [], child);
      this.loading = false;
      this.ready = true;
      this.root.visible = this.active;
    }, undefined, error => {
      this.loading = false;
      console.warn('Enemy unavailable', modelKind, error);
    });
  }

  proximity(eye: THREE.Vector3): number {
    if (!this.root.visible || this.stunTimer > 0) return 0;
    const dy = eye.y - 1.45 - this.root.position.y;
    const distance = Math.hypot(eye.x - this.root.position.x, dy * 3, eye.z - this.root.position.z);
    return 1 - THREE.MathUtils.smoothstep(distance, 1.2, 10);
  }

  get currentState(): GhostState { return this.state; }
  activate(): void {
    this.loadModel();
    if (this.active) return;
    this.active = true;
    this.root.visible = this.ready;
    this.transition('PATROL');
  }

  distanceToPlayer(eye: THREE.Vector3, crouching: boolean): number {
    const feet = eye.clone();
    feet.y -= crouching ? 1.05 : 1.65;
    return this.root.visible && Math.abs(feet.y - this.root.position.y) < 1
      ? feet.distanceTo(this.root.position) : Infinity;
  }

  restartPatrol(checkpointEye?: THREE.Vector3): void {
    const avoid = checkpointEye ?? (this.hasEye ? this.lastEye : undefined);
    this.deactivate();
    const checkpoints = Object.values(this.houseRoot.userData.checkpoints ?? {})
      .filter((point): point is THREE.Vector3 => point instanceof THREE.Vector3);
    const candidates = this.waypoints.filter(point =>
      checkpoints.every(eye => eye.distanceTo(point.position) > 4) &&
      (!avoid || point.position.distanceTo(avoid) > 6) &&
      (!this.navigation || this.navigation.sample(point.position, point.position.x, point.position.z)));
    const spawn = (avoid && candidates.find(point => !this.hasLineOfSight(avoid, point.position)))
      || candidates[0];
    if (spawn) {
      this.root.position.copy(spawn.position);
      this.currentWaypoint = this.returnTarget = spawn.name;
      this.patrolTarget = spawn.links[0] ?? spawn.name;
    }
    this.activate();
  }

  deactivate(): void {
    this.motion?.reset();
    this.wayBack.length = 0;
    this.sweepWings = false;
    this.clearWatch();
    this.checkedDoors.clear();
    this.inspecting = false;
    this.navigation?.reset();
    this.stalled = 0;
    this.motionWindow = 0;
    this.attackTimer = 0;
    this.chaseTimer = 0;
    this.patrolPauseTimer = 0;
    this.hasEye = false;
    this.blockedUntil.clear();
    this.active = false;
    this.state = 'PATROL';
    this.currentWaypoint = this.waypoints[0].name;
    this.patrolTarget = this.waypoints[0].links[0];
    this.returnTarget = this.currentWaypoint;
    this.route = [];
    this.searchTimer = 0;
    this.stunTimer = 0;
    this.root.position.copy(this.byName.get(this.currentWaypoint)!.position);
    this.root.visible = false;
  }

  /** The range is measured at floor level, the hit is tested on the posed mesh. */
  stunTarget(ray: THREE.Ray, crouching: boolean): THREE.Vector3 | undefined {
    if (this.stunTimer > 0 || this.distanceToPlayer(ray.origin, crouching) > 2.2) return;
    // SkinnedMesh updates its inverse bind matrix here, before the next render.
    this.root.updateMatrixWorld(true);
    this.root.traverse(node => {
      if (node instanceof THREE.SkinnedMesh) node.computeBoundingSphere();
    });
    this.raycaster.set(ray.origin, ray.direction);
    this.raycaster.far = 3.5;
    const hit = this.raycaster.intersectObject(this.root, true).find(({ object }) => {
      for (let part: THREE.Object3D | null = object; part; part = part.parent) {
        if (!part.visible) return false;
      }
      return object instanceof THREE.Mesh;
    });
    return hit?.point;
  }

  stun(eye: THREE.Vector3, crouching: boolean, duration = 4): boolean {
    if (this.distanceToPlayer(eye, crouching) > 2.2 || !this.hasLineOfSight(eye)) return false;
    if (!Number.isFinite(duration) || duration <= 0) return false;
    if (this.stunTimer > 0) return false;
    this.resumeSearch = ['CHASE','SEARCH','INVESTIGATE'].includes(this.state);
    this.stunTimer = duration;
    this.stunElapsed = 0;
    this.transition('STUN');
    this.motion?.restore();
    this.motion?.shock(0, duration);
    return true;
  }

  /** Existing door callers and the A1 drop adapter share the same acoustic rules. */
  hearDoor(position: THREE.Vector3): boolean {
    return this.hearSound(position);
  }

  hearSound(position: THREE.Vector3): boolean {
    if (!this.root.visible || this.stunTimer > 0 || this.state === 'CHASE') return false;
    if (this.authored && (this.modelKind === 'child' ? position.y > -3.4 : position.y < -0.1)) return false;
    const floorDelta = Math.abs(this.root.position.y - position.y);
    if (floorDelta > 1.1 || this.root.position.distanceTo(position) > this.hearingRange) return false;
    this.clearWatch();
    this.wayBack.length = 0;
    this.inspecting = false;
    this.navigation?.reset();
    this.route = [];
    this.lastKnownPosition.copy(position);
    this.returnTarget = this.nearestWaypoint(this.root.position, false).name;
    this.searchTimer = 0;
    this.transition('INVESTIGATE');
    return true;
  }

  resetNear(position: THREE.Vector3): void {
    this.motion?.reset();
    this.wayBack.length = 0;
    this.clearWatch();
    this.checkedDoors.clear();
    this.inspecting = false;
    this.navigation?.reset();
    this.blockedUntil.clear();
    this.stalled = 0;
    this.motionWindow = 0;
    this.patrolPauseTimer = 0;
    const nearest = this.nearestWaypoint(position);
    this.currentWaypoint = nearest.name;
    this.patrolTarget = nearest.links[0] ?? this.waypoints[0].name;
    this.returnTarget = nearest.name;
    this.route = [];
    this.stunTimer = 0;
    this.searchTimer = 0;
    this.chaseTimer = 0;
    this.attackTimer = 0;
    this.root.position.copy(nearest.position);
    this.transition('PATROL');
  }

  update(
    deltaTime: number,
    playerPosition: THREE.Vector3,
    sprinting: boolean,
    crouching: boolean,
    hidden: boolean,
  ): { caught: boolean; alerted: boolean } {
    if (!this.root.visible) return { caught: false, alerted: false };
    if (!hidden) {
      this.lastEye.copy(playerPosition);
      this.hasEye = true;
    }
    this.elapsed += deltaTime;
    this.attackTimer = Math.max(0, this.attackTimer - deltaTime);
    if (this.stunTimer > 0) {
      this.stunElapsed += deltaTime;
      this.stunTimer = Math.max(0, this.stunTimer - deltaTime);
      if (!this.stunTimer) {
        this.searchTimer = 0;
        this.transition(this.resumeSearch ? 'SEARCH' : 'RETURN');
      }
      this.animate(deltaTime, false);
      if (this.stunTimer) this.motion?.shock(this.stunElapsed, this.stunTimer);
      return { caught: false, alerted: false };
    }

    // Sight targets the eyes, but routes and the ghost root are at ground level.
    this.playerFeet.copy(playerPosition);
    this.playerFeet.y -= crouching ? 1.05 : 1.65;
    const outsideArea = this.authored && (this.modelKind === 'child' ? this.playerFeet.y > -4 : this.playerFeet.y < -0.1);
    const distance = this.root.position.distanceTo(this.playerFeet);
    const canSpot = !hidden && (distance < 1.2 || this.withinVisionCone(playerPosition));
    const seesPlayer = !outsideArea && distance < this.detectionRange * (crouching ? 0.62 : 1)
      && canSpot && this.hasLineOfSight(playerPosition);
    let alerted = false;
    if (seesPlayer) {
      this.chaseTimer = 0;
      this.lastKnownPosition.copy(this.playerFeet);
      this.returnTarget = this.nearestWaypoint(this.root.position, false).name;
      this.searchTimer = 0;
      if (this.state !== 'CHASE') {
        this.transition('CHASE');
        alerted = true;
      }
    } else if (this.state === 'CHASE') {
      this.chaseTimer += deltaTime;
      if (this.chaseTimer >= this.chaseDuration) {
        this.searchTimer = 0;
        this.transition('SEARCH');
      }
    } else if (!outsideArea && !hidden && sprinting && !crouching && distance < this.hearingRange * 1.5 && Math.abs(this.playerFeet.y - this.root.position.y) < 1.5 && this.state === 'PATROL') {
      this.lastKnownPosition.copy(this.playerFeet);
      this.returnTarget = this.nearestWaypoint(this.root.position, false).name;
      this.transition('INVESTIGATE');
      alerted = true;
    }

    if (this.state === 'SEARCH' && this.watch) {
      this.lookAround(deltaTime);
      return { caught: false, alerted: false };
    }
    if (this.modelKind === 'husband') this.checkDoors();
    const {x, z} = this.root.position;
    this.move(deltaTime, this.lastKnownPosition);
    if (this.watch && this.currentState === 'SEARCH') {
      this.walk?.setEffectiveWeight(0);
      this.idle?.setEffectiveWeight(1);
      this.mixer?.update(0);
      return { caught: false, alerted: false };
    }
    this.animate(deltaTime, x !== this.root.position.x || z !== this.root.position.z);
    if (this.state === 'SEARCH') {
      this.searchTimer += deltaTime;
      if (this.searchTimer > (this.inspecting ? 3.5 : this.searchDuration)) {
        this.searchTimer = 0;
        this.transition('RETURN');
      }
    }
    const caught = seesPlayer && this.state === 'CHASE' && distance < 0.78 && this.attackTimer <= 0;
    if (caught) this.attackTimer = this.attackCooldown;
    return { caught, alerted };
  }

  witnessHide(eye: THREE.Vector3, crouching: boolean, exit: THREE.Vector3, center: THREE.Vector3): void {
    if (!this.root.visible || this.stunTimer > 0 ||
        this.distanceToPlayer(eye, crouching) >= this.detectionRange * (crouching ? 0.62 : 1) ||
        !this.withinVisionCone(eye) || !this.hasLineOfSight(eye) || !this.hasLineOfSight(exit)) return;
    const front = exit.clone().setY(exit.y - 1.65);
    const target = this.navigation ? this.navigation.sample(front, front.x, front.z) : front;
    if (!target) return;
    this.clearWatch();
    this.wayBack.length = 0;
    this.transition('INVESTIGATE');
    this.navigation?.reset();
    this.route = [];
    this.inspecting = false;
    this.watch = { center };
    this.lastKnownPosition.copy(target);
    this.returnTarget = this.nearestWaypoint(target, false).name;
    this.searchTimer = 0;
  }

  private clearWatch(): void {
    if (this.head && this.watch?.pose) this.head.quaternion.copy(this.watch.pose);
    this.watch = undefined;
  }

  private lookAround(dt: number): void {
    const watch = this.watch!;
    this.searchTimer += dt;
    if (this.searchTimer >= 3) {
      this.transition('RETURN');
      return;
    }
    // Freeze the mixer and rotate only the head about world up in its parent's space.
    if (!this.head?.parent) return;
    watch.pose ??= this.head.quaternion.clone();
    watch.axis ??= new THREE.Vector3(0, 1, 0).applyQuaternion(
      this.head.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
    const yaw = 0.46 * Math.sin(this.searchTimer * 2 * Math.PI / 3);
    this.head.quaternion.setFromAxisAngle(watch.axis, yaw).multiply(watch.pose);
  }

  private animate(dt: number, moving: boolean): void {
    this.motion?.restore();
    if (this.walk && this.idle) {
      const weight = THREE.MathUtils.damp(this.walk.weight, moving ? 1 : 0, 12, dt);
      this.walk.setEffectiveWeight(weight);
      this.idle.setEffectiveWeight(1 - weight);
      const speed = this.state === 'CHASE' ? 1.65 : 1;
      this.walk.timeScale = THREE.MathUtils.damp(this.walk.timeScale, speed * this.pace, 9, dt);
    }
    this.mixer?.update(dt);
    this.motion?.walk(dt);
  }

  private turnToward(point: THREE.Vector3, dt: number): boolean {
    const at = this.root.position;
    const delta = Math.atan2(point.x - at.x, point.z - at.z) - this.root.rotation.y;
    const shortest = Math.atan2(Math.sin(delta), Math.cos(delta));
    this.root.rotation.y += THREE.MathUtils.clamp(shortest, -5 * dt, 5 * dt);
    return Math.abs(shortest) <= 5 * dt;
  }

  private checkDoors(): void {
    for (const door of this.checkedDoors) if (!door.userData.isOpen) this.checkedDoors.delete(door);
    const returning = this.state === 'RETURN' && this.wayBack.length > 0;
    if (!this.navigation || this.elapsed < this.nextDoorScan ||
        !(this.state === 'PATROL' || returning || (this.inspecting && this.state === 'SEARCH' && this.searchTimer > 1))) return;
    this.nextDoorScan = this.elapsed + 0.25;
    const at = this.root.position;
    const doors: THREE.Object3D[] = this.houseRoot.userData.modelDoors ?? [];
    for (const door of doors) {
      if (!door.userData.roomDoor || !door.userData.isOpen || this.checkedDoors.has(door)) continue;
      const threshold = door.getWorldPosition(new THREE.Vector3());
      if (Math.abs(at.y - threshold.y) > 0.35 || at.distanceTo(threshold) > 7 ||
          (!this.withinVisionCone(threshold) && at.distanceTo(threshold) > 1.8) ||
          !this.hasLineOfSight(threshold.clone().setY(threshold.y + 1.4))) continue;
      const normal = door.getWorldDirection(new THREE.Vector3());
      if (normal.dot(threshold.clone().sub(at)) < 0) normal.negate();
      for (const depth of [2.4, 1.5, 0.9]) {
        const target = this.navigation.sample(threshold, threshold.x + normal.x * depth, threshold.z + normal.z * depth);
        if (!target) continue;
        this.checkedDoors.add(door);
        this.transition('INVESTIGATE');
        this.wayBack.push(at.clone());
        this.wayBack.push(threshold);
        this.inspecting = true;
        this.lastKnownPosition.copy(target);
        this.searchTimer = 0;
        return;
      }
    }
  }

  private move(deltaTime: number, playerPosition: THREE.Vector3): void {
    if (this.state === 'PATROL' && this.patrolPauseTimer > 0) {
      this.patrolPauseTimer = Math.max(0, this.patrolPauseTimer - deltaTime);
      return;
    }
    const searchGoal = this.state === 'SEARCH' ? this.searchSpot : this.lastKnownPosition;
    if (this.state === 'SEARCH' && this.root.position.distanceTo(searchGoal) < 0.32) {
      const leg = Math.floor(this.searchTimer / 2);
      if (leg > 0 && leg !== this.searchLeg) {
        this.searchLeg = leg;
        const angle = leg * Math.PI / 2;
        const p = this.lastKnownPosition;
        const spot = this.navigation?.sample(p, p.x + Math.cos(angle), p.z + Math.sin(angle));
        if (spot) this.searchSpot.copy(spot);
      }
      return;
    }
    let speed = 1.15;
    let destination: THREE.Vector3;
    if (this.state === 'CHASE') {
      speed = this.modelKind === 'child' ? 2.35 : 2.75;
      const targetNode = this.nearestWaypoint(playerPosition, false).name;
      if (Math.abs(playerPosition.y-this.root.position.y)<0.35 && this.root.position.distanceTo(playerPosition)<9) this.route = [];
      else this.followRoute(targetNode);
      destination = this.route.length > 0
        ? this.byName.get(this.route[0])!.position
        : playerPosition;
    } else if (this.state === 'INVESTIGATE' || this.state === 'SEARCH') {
      speed = this.state === 'INVESTIGATE' ? 1.8 : 1.25;
      const targetNode = this.nearestWaypoint(searchGoal, false).name;
      if (Math.abs(this.root.position.y - searchGoal.y) < 0.35) this.route = [];
      else this.followRoute(targetNode);
      destination = this.route.length > 0
        ? this.byName.get(this.route[0])!.position
        : searchGoal;
      if (this.root.position.distanceTo(this.lastKnownPosition) < 0.32 && this.state === 'INVESTIGATE') {
        if (this.watch && !this.turnToward(this.watch.center, deltaTime)) return;
        this.searchTimer = 0;
        this.transition('SEARCH');
        return;
      }
    } else if (this.state === 'RETURN' && this.wayBack.length) {
      destination = this.wayBack[this.wayBack.length - 1];
      speed = 1.35;
      if (this.root.position.distanceTo(destination) < 0.22) {
        this.wayBack.pop();
        this.motionWindow = 0;
        if (!this.wayBack.length) this.transition('PATROL');
        return;
      }
    } else if (this.state === 'RETURN') {
      this.followRoute(this.returnTarget);
      destination = this.route.length > 0
        ? this.byName.get(this.route[0])!.position
        : this.byName.get(this.returnTarget)!.position;
      speed = 1.35;
      if (this.root.position.distanceTo(destination) < 0.22 && this.route.length === 0) {
        this.currentWaypoint = this.returnTarget;
        this.patrolTarget = this.currentWaypoint;
        this.transition('PATROL');
      }
    } else {
      destination = this.byName.get(this.patrolTarget)!.position;
      if (this.root.position.distanceTo(destination) < 0.22) {
        this.motionWindow = 0;
        this.navigation?.reset();
        const previous = this.currentWaypoint;
        this.currentWaypoint = this.patrolTarget;
        const waypoint = this.byName.get(this.currentWaypoint)!;
        const links = waypoint.links;
        const available = links.filter(name => (this.blockedUntil.get(name) ?? 0) <= this.elapsed);
        if (!available.length) {
          this.patrolTarget = waypoint.name;
          this.patrolPauseTimer = 0.8;
          return;
        }
        const neighbors = available.length > 1 ? available.filter(name => name !== previous) : available;
        // Alternate the short courtyard circuit and the longer indoor sweep.
        if (waypoint.name === 'bathroom-hall') this.sweepWings = !this.sweepWings;
        const preferred = this.sweepWings ? WING_TURNS[waypoint.name]?.[previous] :
          neighbors.find(name => !name.startsWith('wing-'));
        this.patrolTarget = this.authored && this.modelKind === 'husband' && preferred && neighbors.includes(preferred)
          ? preferred : neighbors[Math.floor(Math.random() * neighbors.length)] ?? this.waypoints[0].name;
        this.patrolPauseTimer = waypoint.pause ?? 0;
        if (this.patrolPauseTimer > 0) return;
        destination = this.byName.get(this.patrolTarget)!.position;
      }
    }

    speed *= this.pace;
    this.direction.subVectors(destination, this.root.position);
    const remaining = this.direction.length();
    if (remaining > 0.01) {
      this.direction.normalize();
      if (this.navigation) {
        const at = this.root.position;
        const oldX = at.x, oldZ = at.z;
        if (!this.motionWindow) this.motionOrigin.copy(at);
        const moved = this.navigation.advance(at,destination,speed*deltaTime,deltaTime);
        // A bounded search may span more than the stall timeout at low FPS.
        if (this.navigation.planning) return;
        this.motionWindow += deltaTime;
        if (moved) this.stalled = 0;
        else this.stalled += deltaTime;
        // A corner can alternate successful tiny steps and blocked ones.
        if (this.motionWindow >= 2.5) {
          if (at.distanceToSquared(this.motionOrigin) < 0.04) this.stalled = this.motionWindow;
          this.motionWindow = 0;
        }
        if (this.stalled > 1.2) {
          this.navigation.reset();
          this.stalled = 0;
          // A visible player still takes priority over returning to patrol.
          if (this.state === 'CHASE' && this.chaseTimer === 0) {
            this.route = [];
            return;
          }
          if (this.state === 'PATROL') this.blockedUntil.set(this.patrolTarget, this.elapsed + 10);
          this.returnTarget = this.nearestWaypoint(at,false).name;
          if (this.state === 'RETURN') {
            this.wayBack.length = 0;
            this.currentWaypoint = this.returnTarget;
            this.patrolTarget = this.byName.get(this.currentWaypoint)!.links.find(name =>
              (this.blockedUntil.get(name) ?? 0) <= this.elapsed) ?? this.currentWaypoint;
            this.transition('PATROL');
            return;
          }
          this.transition('RETURN');
        }
        this.direction.set(at.x-oldX,0,at.z-oldZ);
        if (!this.direction.lengthSq()) return;
      } else this.root.position.addScaledVector(this.direction, Math.min(remaining, speed * deltaTime));
      this.turnToward(this.direction.add(this.root.position), deltaTime);
    }
  }

  private followRoute(target: string): void {
    const closest = this.nearestWaypoint(this.root.position, false).name;
    if (this.route.length > 0 && this.route[this.route.length - 1] === target) {
      const next = this.byName.get(this.route[0]);
      if (next && this.root.position.distanceTo(next.position) < 0.22) {
        this.currentWaypoint = this.route.shift() ?? closest;
      }
      return;
    }
    this.route = this.findPath(closest, target);
  }

  private findPath(start: string, goal: string): string[] {
    if (start === goal) return [];
    const queue = [start];
    const previous = new Map<string, string | undefined>([[start, undefined]]);
    while (queue.length > 0) {
      const current = queue.shift()!;
      if (current === goal) break;
      for (const neighbor of this.byName.get(current)?.links ?? []) {
        if (previous.has(neighbor)) continue;
        previous.set(neighbor, current);
        queue.push(neighbor);
      }
    }
    if (!previous.has(goal)) return [];
    const path: string[] = [];
    let current: string | undefined = goal;
    while (current && current !== start) {
      path.unshift(current);
      current = previous.get(current);
    }
      return path;
  }

  private nearestWaypoint(position: THREE.Vector3, eyePosition = true): Waypoint {
    const groundPosition = position.clone();
    // Player positions are camera eye coordinates; route positions are feet.
    if (eyePosition) groundPosition.y -= 1.65;
    return this.waypoints.reduce((best, waypoint) =>
      waypoint.position.distanceToSquared(groundPosition) < best.position.distanceToSquared(groundPosition)
        ? waypoint
        : best,
    );
  }

  private withinVisionCone(player: THREE.Vector3): boolean {
    this.direction.subVectors(player, this.root.position).setY(0).normalize();
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.root.quaternion).setY(0).normalize();
    return forward.dot(this.direction) > Math.cos(Math.PI / 3);
  }

  private hasLineOfSight(player: THREE.Vector3, feet = this.root.position): boolean {
    const origin = feet.clone().add(new THREE.Vector3(0, this.modelKind === 'child' ? 0.55 : 1.5, 0));
    const target = player.clone();
    const distance = origin.distanceTo(target);
    this.direction.subVectors(target, origin).normalize();
    if (this.collision?.blocksAim(new THREE.Ray(origin, this.direction), distance)) return false;
    this.raycaster.set(origin, this.direction);
    this.raycaster.far = Math.max(0, distance - 0.025);
    return !this.raycaster.intersectObject(this.houseRoot, true).some(({object}) => {
      for (let node: THREE.Object3D | null = object; node; node = node.parent) {
        if (!node.visible) return false;
      }
      return true;
    });
  }

  private transition(state: GhostState): void {
    if (state === 'CHASE' || state === 'STUN' || state === 'PATROL') this.wayBack.length = 0;
    if (this.state === state) return;
    if (state !== 'SEARCH') {
      this.clearWatch();
      this.inspecting = false;
    }
    if (state === 'SEARCH') {
      this.searchSpot.copy(this.lastKnownPosition);
      this.searchLeg = -1;
    }
    if (state !== 'PATROL') this.patrolPauseTimer = 0;
    this.navigation?.reset();
    this.stalled = 0;
    this.motionWindow = 0;
    this.state = state;
    this.route = [];
    this.onStateChange?.(state);
  }

}

// Junction -> arrival edge -> next edge, for both directions of the long circuit.
const WING_TURNS: Record<string, Record<string, string>> = {
  'west-hall': { 'stair-bottom': 'wing-dining', 'wing-dining': 'stair-bottom' },
  center: { 'wing-west-return': 'wing-study', 'wing-study': 'wing-west-return' },
  foyer: { 'wing-east-return': 'porch', porch: 'wing-east-return' },
};

function buildWaypoints(authored: boolean, kind: 'child' | 'husband'): Waypoint[] {
  const nodes = new Map<string, Waypoint>();
  const add = (name: string, x: number, y: number, z: number, pause?: number): Waypoint => {
    const node = { name, position: new THREE.Vector3(x, y, z), links: [], ...(pause ? { pause } : {}) };
    nodes.set(name, node);
    return node;
  };
  const connect = (a: string, b: string): void => {
    nodes.get(a)!.links.push(b);
    nodes.get(b)!.links.push(a);
  };

  if (authored) {
    // Separate floor graphs keep each character assigned to its intended area.
    const path: [string, number, number, number][] = kind === 'child'
      ? [
        ['east', -6, -4.48, 0], ['cells-east', -9.5, -4.48, 0],
        ['cells-west', -13.5, -4.48, 0], ['cell', -17.61, -4.48, 0],
        ['crossing', -18.6, -4.48, 0], ['stairs', -18.6, -4.48, 2.8],
        ['stair-corner', -19.2, -4.48, 3.8],
        ['west-turn', -18.6, -4.48, 0], ['far-corner', -21.8, -4.48, 0],
        ['west-corridor', -21.8, -4.48, -3], ['west-corner', -21, -4.48, -5],
      ]
      : [
        ['study', 4.1, 4.74, 1.47], ['east', 4.1, 4.74, -0.2],
        ['hall', 2.45, 4.74, -0.2],
        ['stair-top', 2.45, 4.74, -2.8], ['stair-bottom', -2.45, 1.27, -2.8],
        ['west-hall', -2.45, 1.27, 1], ['center', 0, 1.27, 2],
        ['foyer', 0, 1.27, 6.32], ['porch', 0, 0.7, 8],
        ['steps', 0, 0.7, 11.2], ['path', 0, 0, 14], ['yard', 0, 0, 25],
      ];
    const childPauses: Readonly<Record<string, number>> = {
      east: 0.45, 'cells-west': 0.7, 'stair-corner': 0.45,
    };
    path.forEach(([name, x, y, z], i) => {
      add(name, x, y, z, kind === 'child' ? childPauses[name] : undefined);
      if (i) connect(path[i - 1][0], name);
    });
    if (kind === 'husband') {
      add('wing-dining', -4.1, 1.27, 1.42);
      add('wing-kitchen', -4.1, 1.27, -5.54);
      add('wing-west-return', -4.1, 1.27, 1.42);
      add('wing-study', 4.1, 1.27, 1.47);
      add('wing-music', 4.1, 1.27, -5.54);
      add('wing-east-return', 4.1, 1.27, 1.47);
      connect('west-hall', 'wing-dining');
      connect('wing-dining', 'wing-kitchen');
      connect('wing-kitchen', 'wing-west-return');
      connect('wing-west-return', 'center');
      connect('center', 'wing-study');
      connect('wing-study', 'wing-music');
      connect('wing-music', 'wing-east-return');
      connect('wing-east-return', 'foyer');
      // Sweep the upper wings on the way back from the courtyard.
      add('bedroom-hall', 4.1, 4.74, -5.54);
      add('rail', 2.45, 4.74, 2.47);
      add('passage', -1, 4.74, 2.47);
      add('landing', 2.1, 4.74, 4.1);
      add('west', -1, 4.74, 4.1);
      add('family-hall', -4.1, 4.74, 1.42);
      add('bathroom-hall', -4.1, 4.74, -5.54);
      connect('study', 'bedroom-hall');
      connect('bedroom-hall', 'rail');
      connect('rail', 'passage');
      connect('passage', 'landing');
      connect('landing', 'west');
      connect('west', 'family-hall');
      connect('family-hall', 'bathroom-hall');
    } else {
      add('vault-entry', 4, -4.48, -5);
      add('gold-room', 5, -4.48, -5);
      add('beyond-gold', 9, -4.48, -3);
      add('east-corridor', 10, -4.48, -3);
      add('vault-junction', 4, -4.48, 0);
      add('east-hall', 12, -4.48, 0);
      add('east-end', 20, -4.48, 0, 0.7);
      connect('west-corner', 'vault-entry');
      connect('vault-entry', 'gold-room');
      connect('gold-room', 'beyond-gold');
      connect('beyond-gold', 'east-corridor');
      connect('east-corridor', 'vault-junction');
      connect('vault-junction', 'east-hall');
      connect('east-hall', 'east-end');
      // Return through the central corridor instead of crossing the vault twice.
      connect('east-end', 'east');
    }
    return [...nodes.values()];
  }

  for (let floor = 0; floor < FLOOR_Y.length; floor += 1) {
    const y = FLOOR_Y[floor];
    add(`hall-north-${floor + 1}`, 0, y, -4.7);
    add(`hall-center-${floor + 1}`, 0, y, 0);
    add(`hall-south-${floor + 1}`, 0, y, 4.7);
    add(`stair-upper-${floor + 1}`, 2.0, y, -0.8);
    add(`stair-lower-${floor + 1}`, 2.0, y, 3.25);
    connect(`hall-north-${floor + 1}`, `hall-center-${floor + 1}`);
    connect(`hall-center-${floor + 1}`, `hall-south-${floor + 1}`);
    connect(`hall-center-${floor + 1}`, `stair-upper-${floor + 1}`);
    connect(`hall-south-${floor + 1}`, `stair-lower-${floor + 1}`);
  }

  for (let floor = 0; floor < FLOOR_Y.length - 1; floor += 1) {
    const y = FLOOR_Y[floor];
    const rise = FLOOR_Y[floor + 1] - y;
    const steps = 14;
    for (let step = 0; step < steps; step += 1) {
      add(`flight-${floor + 1}-${step}`, 3.35, y + rise * (step + 1) / steps, 3.38 - step * 0.35);
      if (step > 0) connect(`flight-${floor + 1}-${step - 1}`, `flight-${floor + 1}-${step}`);
    }
    connect(`stair-lower-${floor + 1}`, `flight-${floor + 1}-0`);
    connect(`flight-${floor + 1}-${steps - 1}`, `stair-upper-${floor + 2}`);
  }

  const roomLinks: Array<[string, string, number, number, number]> = [
    ['kitchen', 'hall-north-1', -1.65, FLOOR_Y[0], -2.8],
    ['dining', 'hall-north-1', 1.65, FLOOR_Y[0], -2.8],
    ['bathroom-1', 'hall-center-1', -1.65, FLOOR_Y[0], -0.3],
    ['living-1', 'hall-south-1', -1.65, FLOOR_Y[0], 3.0],
    ['bedroom-a', 'hall-north-2', -1.35, FLOOR_Y[1], -3.35],
    ['bedroom-b', 'hall-north-2', 1.75, FLOOR_Y[1], -3.35],
    ['bathroom-2', 'hall-center-2', -1.35, FLOOR_Y[1], -0.2],
    ['study', 'hall-south-2', -1.35, FLOOR_Y[1], 3.15],
    ['bedroom-c', 'hall-south-2', 1.75, FLOOR_Y[1], 4.4],
  ];
  for (const [name, hall, x, y, z] of roomLinks) {
    add(name, x, y, z);
    connect(name, hall);
  }
  const exit = add('main-exit', 0, FLOOR_Y[0], 5.25);
  connect(exit.name, 'hall-south-1');
  const yardPath = add('yard-path', 0, 0.05, 8.5);
  const yard = add('yard', 0, 0.05, 14);
  const yardGate = add('yard-gate', 0, 0.05, 20);
  connect('main-exit', yardPath.name);
  connect(yardPath.name, yard.name);
  connect(yard.name, yardGate.name);
  return [...nodes.values()];
}
