import * as THREE from 'three';

export type GhostState = 'PATROL' | 'INVESTIGATE' | 'CHASE' | 'SEARCH' | 'RETURN';

interface Waypoint {
  readonly name: string;
  readonly position: THREE.Vector3;
  readonly links: string[];
}

const FLOOR_Y = [0.65, 3.1, 5.55, 8.0];
const WAYPOINTS = buildWaypoints();
const WAYPOINT_BY_NAME = new Map(WAYPOINTS.map((waypoint) => [waypoint.name, waypoint]));

/** Four-floor graph navigation for the GDD's Patrol/Investigate/Chase/Search/Return states. */
export class GhostAI {
  readonly root = new THREE.Group();
  private state: GhostState = 'PATROL';
  private active = false;
  private currentWaypoint = 'hall-center-1';
  private patrolTarget = 'hall-north-1';
  private returnTarget = 'hall-center-1';
  private route: string[] = [];
  private lastKnownPosition = new THREE.Vector3();
  private searchTimer = 0;
  private stunTimer = 0;
  private readonly raycaster = new THREE.Raycaster();
  private readonly direction = new THREE.Vector3();
  private stunGlow?: THREE.Mesh;
  private readonly onStateChange?: (state: GhostState) => void;

  constructor(
    private readonly houseRoot: THREE.Object3D,
    onStateChange?: (state: GhostState) => void,
  ) {
    this.onStateChange = onStateChange;
    this.root.name = 'The Presence';
    this.root.visible = false;
    this.buildVisual();
    this.root.position.copy(WAYPOINT_BY_NAME.get(this.currentWaypoint)!.position);
  }

  get currentState(): GhostState { return this.state; }

  activate(): void {
    this.active = true;
    this.root.visible = true;
    this.transition('PATROL');
  }

  deactivate(): void {
    this.active = false;
    this.state = 'PATROL';
    this.currentWaypoint = 'hall-center-1';
    this.patrolTarget = 'hall-north-1';
    this.returnTarget = 'hall-center-1';
    this.route = [];
    this.searchTimer = 0;
    this.stunTimer = 0;
    this.root.position.copy(WAYPOINT_BY_NAME.get(this.currentWaypoint)!.position);
    this.root.visible = false;
    if (this.stunGlow) this.stunGlow.visible = false;
  }

  stun(duration = 4): boolean {
    if (!this.active) return false;
    this.stunTimer = Math.max(this.stunTimer, duration);
    if (this.stunGlow) this.stunGlow.visible = true;
    return true;
  }

  resetNear(position: THREE.Vector3): void {
    const nearest = this.nearestWaypoint(position);
    this.currentWaypoint = nearest.name;
    this.patrolTarget = nearest.links[0] ?? 'hall-center-1';
    this.returnTarget = nearest.name;
    this.route = [];
    this.stunTimer = 0;
    this.searchTimer = 0;
    this.root.position.copy(nearest.position);
    if (this.stunGlow) this.stunGlow.visible = false;
    this.transition('PATROL');
  }

  update(
    deltaTime: number,
    playerPosition: THREE.Vector3,
    sprinting: boolean,
    crouching: boolean,
    hidden: boolean,
  ): { caught: boolean; alerted: boolean } {
    if (!this.active) return { caught: false, alerted: false };
    if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - deltaTime);
      if (this.stunTimer === 0 && this.stunGlow) this.stunGlow.visible = false;
      return { caught: false, alerted: false };
    }

    const distance = this.distanceToPlayer(playerPosition);
    const seesPlayer = !hidden && distance < 8.5 && this.hasLineOfSight(playerPosition) && this.withinVisionCone(playerPosition);
    let alerted = false;
    if (seesPlayer) {
      this.lastKnownPosition.copy(playerPosition);
      this.returnTarget = this.nearestWaypoint(this.root.position, false).name;
      this.searchTimer = 0;
      if (this.state !== 'CHASE') {
        this.transition('CHASE');
        alerted = true;
      }
    } else if (this.state === 'CHASE') {
      this.searchTimer += deltaTime;
      if (this.searchTimer > 2.8) {
        this.searchTimer = 0;
        this.transition('SEARCH');
      }
    } else if (sprinting && !crouching && distance < 11 && this.state === 'PATROL') {
      this.lastKnownPosition.copy(playerPosition);
      this.returnTarget = this.nearestWaypoint(this.root.position, false).name;
      this.transition('INVESTIGATE');
      alerted = true;
    }

    this.move(deltaTime, playerPosition);
    if (this.state === 'SEARCH') {
      this.searchTimer += deltaTime;
      if (this.searchTimer > 12) {
        this.searchTimer = 0;
        this.transition('RETURN');
      }
    }
    return { caught: this.state === 'CHASE' && distance < 0.8, alerted };
  }

  private move(deltaTime: number, playerPosition: THREE.Vector3): void {
    let speed = 1.15;
    let destination: THREE.Vector3;
    if (this.state === 'CHASE') {
      speed = 2.55;
      const targetNode = this.nearestWaypoint(playerPosition).name;
      this.followRoute(targetNode);
      destination = this.route.length > 0
        ? WAYPOINT_BY_NAME.get(this.route[0])!.position
        : playerPosition;
    } else if (this.state === 'INVESTIGATE' || this.state === 'SEARCH') {
      speed = this.state === 'INVESTIGATE' ? 1.8 : 1.25;
      const targetNode = this.nearestWaypoint(this.lastKnownPosition).name;
      this.followRoute(targetNode);
      destination = this.route.length > 0
        ? WAYPOINT_BY_NAME.get(this.route[0])!.position
        : this.lastKnownPosition;
      if (this.root.position.distanceTo(destination) < 0.22 && this.state === 'INVESTIGATE') {
        this.searchTimer = 0;
        this.transition('SEARCH');
      }
    } else if (this.state === 'RETURN') {
      this.followRoute(this.returnTarget);
      destination = this.route.length > 0
        ? WAYPOINT_BY_NAME.get(this.route[0])!.position
        : WAYPOINT_BY_NAME.get(this.returnTarget)!.position;
      speed = 1.35;
      if (this.root.position.distanceTo(destination) < 0.22 && this.route.length === 0) {
        this.currentWaypoint = this.returnTarget;
        this.patrolTarget = WAYPOINT_BY_NAME.get(this.currentWaypoint)!.links[0] ?? 'hall-center-1';
        this.transition('PATROL');
      }
    } else {
      destination = WAYPOINT_BY_NAME.get(this.patrolTarget)!.position;
      if (this.root.position.distanceTo(destination) < 0.22) {
        this.currentWaypoint = this.patrolTarget;
        const neighbors = [...WAYPOINT_BY_NAME.get(this.currentWaypoint)!.links];
        this.patrolTarget = neighbors[Math.floor(Math.random() * neighbors.length)] ?? 'hall-center-1';
        destination = WAYPOINT_BY_NAME.get(this.patrolTarget)!.position;
      }
    }

    this.direction.subVectors(destination, this.root.position);
    const remaining = this.direction.length();
    if (remaining > 0.01) {
      this.direction.normalize();
      this.root.position.addScaledVector(this.direction, Math.min(remaining, speed * deltaTime));
      this.root.rotation.y = Math.atan2(this.direction.x, this.direction.z);
    }
  }

  private followRoute(target: string): void {
    const closest = this.nearestWaypoint(this.root.position, false).name;
    if (this.route.length > 0 && this.route[this.route.length - 1] === target) {
      const next = WAYPOINT_BY_NAME.get(this.route[0]);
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
      for (const neighbor of WAYPOINT_BY_NAME.get(current)?.links ?? []) {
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
    return WAYPOINTS.reduce((best, waypoint) =>
      waypoint.position.distanceToSquared(groundPosition) < best.position.distanceToSquared(groundPosition)
        ? waypoint
        : best,
    );
  }

  private distanceToPlayer(position: THREE.Vector3): number {
    return Math.hypot(this.root.position.x - position.x, this.root.position.y - (position.y - 1.65), this.root.position.z - position.z);
  }

  private withinVisionCone(player: THREE.Vector3): boolean {
    this.direction.subVectors(player, this.root.position).setY(0).normalize();
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.root.quaternion).setY(0).normalize();
    return forward.dot(this.direction) > Math.cos(Math.PI / 3);
  }

  private hasLineOfSight(player: THREE.Vector3): boolean {
    const origin = this.root.position.clone().add(new THREE.Vector3(0, 1.5, 0));
    const target = player.clone();
    const distance = origin.distanceTo(target);
    this.direction.subVectors(target, origin).normalize();
    this.raycaster.set(origin, this.direction);
    this.raycaster.far = Math.max(0, distance - 0.45);
    return this.raycaster.intersectObject(this.houseRoot, true).length === 0;
  }

  private transition(state: GhostState): void {
    if (this.state === state) return;
    this.state = state;
    this.route = [];
    this.onStateChange?.(state);
  }

  private buildVisual(): void {
    this.stunGlow = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.035, 6, 24),
      new THREE.MeshBasicMaterial({ color: 0x8cdcff, transparent: true, opacity: 0.85 }),
    );
    this.stunGlow.name = 'Stun visual effect';
    this.stunGlow.position.y = 0.9;
    this.stunGlow.rotation.x = Math.PI / 2;
    this.stunGlow.visible = false;
    this.root.add(this.stunGlow);
    const robe = new THREE.Mesh(
      new THREE.ConeGeometry(0.48, 1.55, 8, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.78 }),
    );
    robe.name = 'Ghost silhouette';
    robe.position.y = 0.88;
    this.root.add(robe);
    const face = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x777b82, emissive: 0x24272d, roughness: 0.82 }),
    );
    face.position.y = 1.72;
    this.root.add(face);
    const eyeMaterial = new THREE.MeshBasicMaterial({ color: 0xb2222a });
    for (const x of [-0.1, 0.1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), eyeMaterial);
      eye.position.set(x, 1.76, 0.245);
      this.root.add(eye);
    }
  }
}

function buildWaypoints(): Waypoint[] {
  const nodes = new Map<string, Waypoint>();
  const add = (name: string, x: number, y: number, z: number): Waypoint => {
    const node = { name, position: new THREE.Vector3(x, y, z), links: [] };
    nodes.set(name, node);
    return node;
  };
  const connect = (a: string, b: string): void => {
    nodes.get(a)!.links.push(b);
    nodes.get(b)!.links.push(a);
  };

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

  for (let floor = 0; floor < 3; floor += 1) {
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
    ['living-room', 'hall-north-3', -1.5, FLOOR_Y[2], -3.4],
    ['master-bedroom', 'hall-north-3', 1.5, FLOOR_Y[2], -3.4],
    ['storage-room', 'hall-center-3', -1.5, FLOOR_Y[2], 0.1],
    ['bedroom-d', 'hall-south-3', -1.5, FLOOR_Y[2], 3.6],
    ['bedroom-e', 'hall-south-3', 1.5, FLOOR_Y[2], 4.5],
    ['rooftop', 'hall-north-4', -1.5, FLOOR_Y[3], -3.4],
    ['roof-lounge', 'hall-south-4', -1.5, FLOOR_Y[3], 3.8],
  ];
  for (const [name, hall, x, y, z] of roomLinks) {
    add(name, x, y, z);
    connect(name, hall);
  }
  const exit = add('main-exit', 0, FLOOR_Y[0], 5.25);
  connect(exit.name, 'hall-south-1');
  return [...nodes.values()];
}
