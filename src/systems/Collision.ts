import { HOUSE_LAYOUT, type HouseWallLayout } from '../world/HouseLayout';
import {
  buildWallColliders,
  resolveCircleMovement,
  type Aabb2D,
  type Position2D,
} from './CollisionMath';
import type { ModelCollider } from '../world/MansionModelLoader';
import * as THREE from 'three';
import { Capsule } from 'three/addons/math/Capsule.js';
import { Octree } from 'three/addons/math/Octree.js';

const PLAYER_RADIUS = 0.28;
const MODEL_PLAYER_RADIUS = 0.24;
const COLLISION_EPSILON = 1e-6;

interface DoorCollisionTree {
  readonly octree: Octree;
  blocking: boolean;
}

export class CollisionSystem {
  private bedroomDoorOpen = false;
  private colliders: Aabb2D[] = [];
  private modelColliders: ModelCollider[] | undefined;
  private readonly useGreyboxLayout: boolean;
  private modelRoot: THREE.Object3D | undefined;
  private modelOctree: Octree | undefined;
  private readonly doorCollisionTrees = new Map<THREE.Object3D, DoorCollisionTree>();
  private readonly modelLayerSet = new THREE.Layers();
  private readonly playerCapsule = new Capsule();
  private readonly axisDisplacement = new THREE.Vector3();

  constructor(useGreyboxLayout = true) {
    this.useGreyboxLayout = useGreyboxLayout;
    this.rebuildColliders();
  }

  movePlayer(position: Position2D, deltaX: number, deltaZ: number): Position2D {
    return resolveCircleMovement(
      position,
      deltaX,
      deltaZ,
      PLAYER_RADIUS,
      this.colliders,
    );
  }

  setBedroomDoorOpen(open: boolean): void {
    if (this.bedroomDoorOpen === open) {
      return;
    }
    this.bedroomDoorOpen = open;
    this.rebuildColliders();
  }

  setModelColliders(colliders: readonly ModelCollider[]): void {
    this.modelColliders = [...colliders];
    this.colliders = this.modelColliders.map(({ bounds }) => bounds);
  }

  setModelRoot(root: THREE.Object3D): void {
    this.modelRoot = root;
    this.rebuildModelOctree();
  }

  movePlayerInModel(
    position: THREE.Vector3,
    displacement: THREE.Vector3,
    bodyHeight: number,
    radius = MODEL_PLAYER_RADIUS,
  ): THREE.Vector3 {
    if (!this.modelOctree) {
      return position.clone().add(displacement);
    }

    this.playerCapsule.set(
      new THREE.Vector3(position.x, position.y - bodyHeight + radius, position.z),
      new THREE.Vector3(position.x, position.y - radius, position.z),
      radius,
    );
    const steps = Math.max(
      1,
      Math.ceil(
        Math.max(
          Math.abs(displacement.x),
          Math.abs(displacement.y),
          Math.abs(displacement.z),
        ) / 0.08,
      ),
    );
    const stepX = displacement.x / steps;
    const stepY = displacement.y / steps;
    const stepZ = displacement.z / steps;

    for (let step = 0; step < steps; step += 1) {
      if (stepY !== 0) {
        this.axisDisplacement.set(0, stepY, 0);
        this.playerCapsule.translate(this.axisDisplacement);
        this.resolveModelPenetration();
      }
      if (stepX !== 0) {
        this.axisDisplacement.set(stepX, 0, 0);
        this.playerCapsule.translate(this.axisDisplacement);
        this.resolveModelPenetration();
      }
      if (stepZ !== 0) {
        this.axisDisplacement.set(0, 0, stepZ);
        this.playerCapsule.translate(this.axisDisplacement);
        this.resolveModelPenetration();
      }
    }

    return new THREE.Vector3(
      this.playerCapsule.end.x,
      this.playerCapsule.end.y + radius,
      this.playerCapsule.end.z,
    );
  }

  /** Checks whether the standing player capsule can occupy a proposed camera position. */
  isModelPositionClear(
    position: THREE.Vector3,
    bodyHeight = 1.65,
    radius = MODEL_PLAYER_RADIUS,
  ): boolean {
    if (!this.modelOctree) return true;
    const capsule = new Capsule(
      // Lift the probe slightly so exact floor contact is not mistaken for an
      // obstacle; authored exit coordinates still remain at the floor level.
      new THREE.Vector3(position.x, position.y - bodyHeight + radius + 0.04, position.z),
      new THREE.Vector3(position.x, position.y - radius + 0.04, position.z),
      radius,
    );
    if (this.modelOctree.capsuleIntersect(capsule)) return false;
    for (const { octree, blocking } of this.doorCollisionTrees.values()) {
      if (blocking && octree.capsuleIntersect(capsule)) return false;
    }
    return true;
  }

  openModelDoor(doorId: string): void {
    for (const [door, entry] of this.doorCollisionTrees) {
      if (door.uuid === doorId) entry.blocking = false;
    }
    if (!this.modelColliders) return;
    this.modelColliders = this.modelColliders.filter(
      ({ id, ownerId }) => id !== doorId && ownerId !== doorId,
    );
    this.colliders = this.modelColliders.map(({ bounds }) => bounds);
  }

  removeDoorFromModelCollision(door: THREE.Object3D): void {
    this.setModelDoorBlocking(door, false);
  }

  setModelDoorBlocking(door: THREE.Object3D, blocking: boolean): void {
    door.traverse((object) => {
      object.userData.collisionIgnore = !blocking;
      if (blocking) object.layers.enable(0);
      else object.layers.disable(0);
    });
    const collisionTree = this.doorCollisionTrees.get(door);
    if (collisionTree) {
      collisionTree.blocking = blocking;
    } else if (this.modelRoot) {
      // Unknown/non-authored doors retain the conservative legacy behavior.
      this.rebuildModelOctree();
    }
  }

  private rebuildModelOctree(): void {
    if (!this.modelRoot) return;
    this.modelRoot.updateWorldMatrix(true, true);
    const staticMeshes: THREE.Mesh[] = [];
    const doorMeshes = new Map<THREE.Object3D, THREE.Mesh[]>();

    this.modelRoot.traverse((object) => {
      if (!(object as THREE.Mesh).isMesh || !this.modelLayerSet.test(object.layers)) return;
      const mesh = object as THREE.Mesh;
      if (mesh.userData.collisionIgnore === true) return;
      const exteriorOnly = this.modelRoot?.userData.exteriorOnly === true;
      if (
        exteriorOnly &&
        mesh.userData.collisionEligible !== true
      ) return;
      const door = this.findGameplayDoor(mesh);
      if (door) {
        const meshes = doorMeshes.get(door) ?? [];
        meshes.push(mesh);
        doorMeshes.set(door, meshes);
      } else {
        staticMeshes.push(mesh);
      }
    });

    this.modelOctree = this.buildOctree(staticMeshes);
    this.doorCollisionTrees.clear();
    for (const [door, meshes] of doorMeshes) {
      this.doorCollisionTrees.set(door, {
        octree: this.buildOctree(meshes),
        blocking: door.userData.collisionIgnore !== true,
      });
    }
  }

  private findGameplayDoor(mesh: THREE.Mesh): THREE.Object3D | undefined {
    let owner = mesh.parent;
    while (owner && owner !== this.modelRoot) {
      if (
        owner.userData.isBedroomDoor === true ||
        owner.userData.isMainExit === true ||
        /^(Bedroom Door|Main Exit Door)$/i.test(owner.name)
      ) {
        return owner;
      }
      owner = owner.parent;
    }
    return undefined;
  }

  private buildOctree(meshes: readonly THREE.Mesh[]): Octree {
    const octree = new Octree();
    const pointA = new THREE.Vector3();
    const pointB = new THREE.Vector3();
    const pointC = new THREE.Vector3();

    for (const mesh of meshes) {
      const geometry = mesh.geometry.index
        ? mesh.geometry.toNonIndexed()
        : mesh.geometry;
      const positions = geometry.getAttribute('position');

      for (let index = 0; index + 2 < positions.count; index += 3) {
        pointA.fromBufferAttribute(positions, index).applyMatrix4(mesh.matrixWorld);
        pointB.fromBufferAttribute(positions, index + 1).applyMatrix4(mesh.matrixWorld);
        pointC.fromBufferAttribute(positions, index + 2).applyMatrix4(mesh.matrixWorld);
        octree.addTriangle(new THREE.Triangle(pointA.clone(), pointB.clone(), pointC.clone()));
        // Preserve two-sided collision for the thin shell and runtime rooms.
        octree.addTriangle(new THREE.Triangle(pointA.clone(), pointC.clone(), pointB.clone()));
      }

      if (geometry !== mesh.geometry) geometry.dispose();
    }

    // Large coplanar GLB faces otherwise get copied down to millimetre-sized
    // cells. Keep six subdivisions and the same exact triangle narrow phase.
    if (this.modelRoot?.userData.authoredMansion && meshes.length > 1) {
      octree.calcBox();
      octree.split(Math.max(0, octree.maxLevel - 5));
      return octree;
    }
    return octree.build();
  }

  private resolveModelPenetration(): void {
    if (!this.modelOctree) return;
    for (let pass = 0; pass < 6; pass += 1) {
      let collided = false;
      const staticHit = this.modelOctree.capsuleIntersect(this.playerCapsule);
      if (staticHit) {
        collided = true;
        this.playerCapsule.translate(
          staticHit.normal.multiplyScalar(staticHit.depth + COLLISION_EPSILON),
        );
      }
      for (const { octree, blocking } of this.doorCollisionTrees.values()) {
        if (!blocking) continue;
        const hit = octree.capsuleIntersect(this.playerCapsule);
        if (!hit) continue;
        collided = true;
        this.playerCapsule.translate(
          hit.normal.multiplyScalar(hit.depth + COLLISION_EPSILON),
        );
      }
      if (!collided) break;
    }
  }

  private rebuildColliders(): void {
    if (this.modelColliders) {
      this.colliders = this.modelColliders.map(({ bounds }) => bounds);
      return;
    }
    if (!this.useGreyboxLayout) {
      this.colliders = [];
      return;
    }
    this.colliders = buildWallColliders(
      HOUSE_LAYOUT.walls,
      HOUSE_LAYOUT.wallThickness,
      (wall) =>
        this.isMainExitDoor(wall) ||
        (this.isBedroomDoor(wall) && !this.bedroomDoorOpen),
    );
  }

  private isMainExitDoor(wall: HouseWallLayout): boolean {
    const mainExit = HOUSE_LAYOUT.rooms.find((room) => room.id === 'mainExit');
    if (!mainExit || wall.axis !== 'x' || !wall.opening) {
      return false;
    }

    const northWallZ = mainExit.center.z + mainExit.depth / 2;
    return Math.abs(wall.line - northWallZ) < COLLISION_EPSILON;
  }

  private isBedroomDoor(wall: HouseWallLayout): boolean {
    const bedroom = HOUSE_LAYOUT.rooms.find((room) => room.id === 'bedroom');
    if (!bedroom || wall.axis !== 'x' || !wall.opening) {
      return false;
    }

    const southWallZ = bedroom.center.z - bedroom.depth / 2;
    return Math.abs(wall.line - southWallZ) < COLLISION_EPSILON;
  }
}
