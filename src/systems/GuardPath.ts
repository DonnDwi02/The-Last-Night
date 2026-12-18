import * as THREE from 'three';
import type { CollisionSystem } from './Collision';

type Node = { point: THREE.Vector3; cost: number; score: number; parent?: Node };

// Patrol waypoints select a destination. Local routing samples the same ground
// and moving leaves as the player, including when a shortcut closes mid-chase.
export class GuardPath {
  private readonly down = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,-1,0),0,0.68);
  private detour: THREE.Vector3[] = [];
  private goal = new THREE.Vector3();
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
    let expanded = 0;
    const open: Node[] = [{point:start,cost:0,score:0}];
    const visited = new Set<string>();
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
        const key = [Math.round(x*4), Math.round(z*4), Math.round(p.y*4)].join(",");
        if (visited.has(key)) continue;
        visited.add(key);
        const point = this.sample(p,x,z);
        if (!point) continue;
        const cost = node.cost + 0.25;
        open.push({point,cost,score:cost+point.distanceTo(goal)*1.25,parent:node});
      }
    }
    return [];
  }

  advance(at: THREE.Vector3, goal: THREE.Vector3, distance: number, dt: number): boolean {
    this.retry -= dt;
    if (this.goal.distanceToSquared(goal)>0.49) {
      this.pending = undefined;
      this.goal.copy(goal);
      this.detour = [];
    }
    if (this.pending) {
      const batch = this.pending.next();
      if (!batch.done) return false;
      this.pending = undefined;
      this.detour = batch.value;
      this.retry = 0.65;
    }
    if (this.detour[0]?.distanceTo(at)<0.04) this.detour.shift();
    const next = (this.detour[0] ?? goal).clone().sub(at).setY(0);
    if (next.lengthSq()<0.00001) return at.distanceTo(goal)<0.25;
    next.clampLength(0,distance);
    // Sample substeps even on a slow frame, never snap to a path node.
    const steps = Math.ceil(next.length()/0.075);
    for (let i=0;i<steps;i++) {
      const p = this.sample(at,at.x+next.x/steps,at.z+next.z/steps);
      if (!p) {
        // A moving leaf can invalidate a cached path before its next node.
        this.detour = [];
        if (this.retry<=0) {
          this.pending = this.search(at.clone(), goal.clone(), 850);
          this.retry = 0.65;
        }
        return false;
      }
      at.copy(p);
    }
    return true;
  }
}
