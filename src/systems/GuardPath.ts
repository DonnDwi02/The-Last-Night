import * as THREE from 'three';
import type { CollisionSystem } from './Collision';

type Node = { point: THREE.Vector3; cost: number; score: number; parent?: Node };

// Patrol waypoints select a destination. Local routing samples the same ground
// and moving leaves as the player, including when a shortcut closes mid-chase.
export class GuardPath {
  private readonly down = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,-1,0),0,0.68);
  private detour: THREE.Vector3[] = [];
  private readonly goal = new THREE.Vector3();
  private retry = 0;
  private pending?: Generator<void, THREE.Vector3[]>;

  constructor(private readonly collision: CollisionSystem, private readonly surfaces: THREE.Mesh[],
    private readonly height: number, private readonly radius: number,
    private readonly floorRange: readonly [number, number] = [-Infinity, Infinity]) {
    this.down.layers.enable(1);
  }

  get planning(): boolean { return this.pending !== undefined; }

  reset(): void {
    this.pending = undefined;
    this.detour = [];
    this.retry = 0;
  }

  sample(from: THREE.Vector3, x: number, z: number): THREE.Vector3 | undefined {
    this.down.ray.origin.set(x,from.y+0.33,z);
    const hit = this.down.intersectObjects(this.surfaces,false).find(h =>
      h.face && h.face.normal.clone().transformDirection(h.object.matrixWorld).y > 0.65);
    if (!hit || hit.point.y < this.floorRange[0] || hit.point.y > this.floorRange[1]) return;
    const at = new THREE.Vector3(x,hit.point.y+this.height,z);
    if (!this.collision.isModelPositionClear(at,this.height,this.radius)) return;
    return at.setY(hit.point.y);
  }

  // Bounded A* on a local 25 cm grid. Only cardinal neighbors so an agent
  // cannot cut across the corner between two blocked cells.
  route(start: THREE.Vector3, goal: THREE.Vector3, budget = 420): THREE.Vector3[] {
    const plan = this.search(start, goal, budget);
    let batch = plan.next();
    while (!batch.done) batch = plan.next();
    return batch.value;
  }

  private *search(start: THREE.Vector3, goal: THREE.Vector3, budget: number): Generator<void, THREE.Vector3[]> {
    // Reserve the first four expansions for checking the initial edges.
    // A grid point can be clear on the other side of a curved furniture corner.
    let expanded = 4;
    const open: Node[] = [{point:start,cost:0,score:0}];
    const cell = (x: number, y: number, z: number) => [Math.round(x*4), Math.round(z*4), Math.round(y*4)].join(",");
    const visited = new Set([cell(start.x, start.y, start.z)]);
    while (open.length && budget-- > 0) {
      if (expanded === 48) {
        expanded = 0;
        yield;
      }
      expanded++;
      let best = 0;
      for (let i=1;i<open.length;i++) if (open[i].score < open[best].score) best=i;
      const node = open.splice(best,1)[0];
      const p = node.point;
      if (p.distanceTo(goal) < 0.24) {
        const result = [];
        for (let n: Node | undefined=node; n?.parent; n=n.parent) result.push(n.point);
        return result.reverse();
      }
      for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const x = p.x+dx*0.25, z=p.z+dz*0.25;
        const key = cell(x, p.y, z);
        if (visited.has(key)) continue;
        if (!node.parent && !this.clearFirstStep(p, dx, dz)) continue;
        visited.add(key);
        const point = this.sample(p,x,z);
        if (!point) continue;
        const cost = node.cost + 0.25;
        open.push({point,cost,score:cost+point.distanceTo(goal)*1.25,parent:node});
      }
    }
    return [];
  }

  private clearFirstStep(start: THREE.Vector3, dx: number, dz: number): boolean {
    let from = start;
    for (const step of [0.0625, 0.125, 0.1875]) {
      const point = this.sample(from, start.x + dx * step, start.z + dz * step);
      if (!point) return false;
      from = point;
    }
    return true;
  }

  advance(at: THREE.Vector3, goal: THREE.Vector3, distance: number, dt: number): boolean {
    this.retry -= dt;
    // Finish a bounded search even when the player moves during planning.
    if (this.pending) {
      const batch = this.pending.next();
      if (!batch.done) return false;
      this.pending = undefined;
      this.detour = batch.value;
      if (this.goal.distanceToSquared(goal) > 0.49) this.detour.splice(4);
      this.retry = 0.65;
    }
    // Carry unused travel across grid nodes, validating every short step.
    while (distance > 0.00001) {
      if (this.detour[0]?.distanceTo(at) < 0.001) {
        this.detour.shift();
        if (this.goal.distanceToSquared(goal) > 0.49) this.detour.splice(3);
      }
      const next = this.detour[0] ?? goal;
      const dx = next.x - at.x, dz = next.z - at.z;
      const length = Math.hypot(dx,dz);
      if (length < 0.00001) return at.distanceTo(goal) < 0.25;
      const step = Math.min(length, distance, 0.075);
      const p = this.sample(at,at.x+dx*step/length,at.z+dz*step/length);
      if (!p) {
        // A moving leaf can invalidate a cached path before its next node.
        this.detour = [];
        if (this.retry<=0) {
          this.goal.copy(goal);
          this.pending = this.search(at.clone(), goal.clone(), 850);
          this.retry = 0.65;
        }
        return false;
      }
      at.copy(p);
      distance -= step;
    }
    return true;
  }
}
