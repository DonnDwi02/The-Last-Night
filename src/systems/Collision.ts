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

export class CollisionSystem {
  private bedroomDoorOpen = false;
  private colliders: Aabb2D[] = [];
  private modelColliders: ModelCollider[] | undefined;
  private readonly useGreyboxLayout: boolean;
  private modelRoot: THREE.Object3D | undefined;
  private modelOctree: Octree | undefined;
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

  openModelDoor(doorId: string): void {
    if (!this.modelColliders) return;
    this.modelColliders = this.modelColliders.filter(
      ({ id, ownerId }) => id !== doorId && ownerId !== doorId,
    );
    this.colliders = this.modelColliders.map(({ bounds }) => bounds);
  }

  removeDoorFromModelCollision(door: THREE.Object3D): void {
    door.traverse((object) => object.layers.disable(0));
    this.rebuildModelOctree();
  }

  setModelDoorBlocking(door: THREE.Object3D, blocking: boolean): void {
    door.traverse((object) => { object.userData.collisionIgnore = !blocking; });
    this.rebuildModelOctree();
  }

  private rebuildModelOctree(): void {
    if (!this.modelRoot) return;
    this.modelRoot.updateWorldMatrix(true, true);
    const octree = new Octree();
    const pointA = new THREE.Vector3();
    const pointB = new THREE.Vector3();
    const pointC = new THREE.Vector3();

    this.modelRoot.traverse((object) => {
      if (!(object as THREE.Mesh).isMesh || !octree.layers.test(object.layers)) return;
      const mesh = object as THREE.Mesh;
      if (mesh.userData.collisionIgnore === true) return;
      const exteriorOnly = this.modelRoot?.userData.exteriorOnly === true;
      if (
        exteriorOnly &&
        mesh.userData.collisionEligible !== true
      ) return;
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
    });

    this.modelOctree = octree.build();
  }

  private resolveModelPenetration(): void {
    if (!this.modelOctree) return;
    for (let pass = 0; pass < 6; pass += 1) {
      const hit = this.modelOctree.capsuleIntersect(this.playerCapsule);
      if (!hit) break;
      this.playerCapsule.translate(
        hit.normal.multiplyScalar(hit.depth + COLLISION_EPSILON),
      );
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
