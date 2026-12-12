import * as THREE from 'three';
import { GAME_CONFIG } from '../config/GameConfig';
import { CollisionSystem } from '../systems/Collision';
import { Controls } from './Controls';

const WALK_SPEED = 3;
const SPRINT_SPEED = 5;
const CROUCH_SPEED = 1.5;
const CROUCH_HEIGHT = 1.05;
const EYE_HEIGHT = 1.65;
const MAX_STEP_UP = 0.32;
const MAX_FALL_SNAP = 0.9;

export class Player {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: Controls;
  private readonly collision: CollisionSystem;
  private readonly movement = new THREE.Vector2();
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly displacement = new THREE.Vector3();
  private readonly downRay = new THREE.Raycaster();
  private walkableSurfaces: THREE.Mesh[] = [];
  private verticalVelocity = 0;
  private previousCrouching = false;

  constructor(
    camera: THREE.PerspectiveCamera,
    controls: Controls,
    collision: CollisionSystem,
  ) {
    this.camera = camera;
    this.controls = controls;
    this.collision = collision;

    this.camera.position.set(
      GAME_CONFIG.camera.initialPosition.x,
      GAME_CONFIG.camera.initialPosition.y,
      GAME_CONFIG.camera.initialPosition.z,
    );
  }

  update(deltaTime: number): void {
    const crouching = this.controls.crouching;
    if (this.walkableSurfaces.length > 0 && crouching !== this.previousCrouching) {
      this.camera.position.y += crouching
        ? CROUCH_HEIGHT - EYE_HEIGHT
        : EYE_HEIGHT - CROUCH_HEIGHT;
    }
    this.previousCrouching = crouching;
    if (this.walkableSurfaces.length === 0) {
      this.camera.position.y = crouching
        ? CROUCH_HEIGHT
        : GAME_CONFIG.camera.initialPosition.y;
    }

    if (!this.controls.isLocked || deltaTime <= 0) {
      return;
    }

    this.movement.set(this.controls.rightAxis, this.controls.forwardAxis);
    if (this.movement.lengthSq() > 1) {
      this.movement.normalize();
    }

    const speed = crouching
      ? CROUCH_SPEED
      : this.controls.sprinting
        ? SPRINT_SPEED
        : WALK_SPEED;
    const distance = speed * deltaTime;

    this.camera.updateMatrixWorld();
    this.forward.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    this.forward.y = 0;
    this.forward.normalize();
    this.right.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    this.right.y = 0;
    this.right.normalize();
    this.displacement
      .copy(this.forward)
      .multiplyScalar(this.movement.y)
      .addScaledVector(this.right, this.movement.x)
      .multiplyScalar(distance);

    if (this.walkableSurfaces.length > 0) {
      this.verticalVelocity = Math.max(this.verticalVelocity - 9.8 * deltaTime, -12);
      this.displacement.y = this.verticalVelocity * deltaTime;
      this.camera.position.copy(
        this.collision.movePlayerInModel(
          this.camera.position,
          this.displacement,
          crouching ? CROUCH_HEIGHT : EYE_HEIGHT,
        ),
      );
    } else {
      const resolved = this.collision.movePlayer(
        { x: this.camera.position.x, z: this.camera.position.z },
        this.displacement.x,
        this.displacement.z,
      );
      this.camera.position.x = resolved.x;
      this.camera.position.z = resolved.z;
    }
    this.followWalkableSurface(crouching);
  }

  setWalkableSurfaces(surfaces: readonly THREE.Mesh[]): void {
    this.walkableSurfaces = [...surfaces];
    this.walkableSurfaces.forEach((surface) => {
      if (
        /staircase .* step|broad entrance stair|runtime staircase|runtime yard/i.test(
          surface.name,
        )
      ) {
        // Keep physical surfaces visible to the camera's default layer while
        // also making them available to the walkable-surface raycaster.
        surface.layers.enable(1);
      }
      surface.updateMatrixWorld(true);
    });
    this.downRay.layers.enable(1);
  }

  private followWalkableSurface(crouching: boolean): void {
    if (this.walkableSurfaces.length === 0) return;
    const eyeHeight = crouching ? CROUCH_HEIGHT : EYE_HEIGHT;
    const currentFloor = this.camera.position.y - eyeHeight;
    this.downRay.set(
      new THREE.Vector3(
        this.camera.position.x,
        currentFloor + MAX_STEP_UP + 0.02,
        this.camera.position.z,
      ),
      new THREE.Vector3(0, -1, 0),
    );
    this.downRay.far = MAX_STEP_UP + MAX_FALL_SNAP + 0.08;

    const floorHit = this.downRay
      .intersectObjects(this.walkableSurfaces, false)
      .find((hit) => {
        if (!hit.face) return false;
        const normal = hit.face.normal
          .clone()
          .transformDirection(hit.object.matrixWorld);
        return (
          normal.y > 0.65 &&
          hit.point.y >= currentFloor - MAX_FALL_SNAP &&
          hit.point.y <= currentFloor + MAX_STEP_UP
        );
      });
    if (floorHit) {
      this.camera.position.y = floorHit.point.y + eyeHeight;
      this.verticalVelocity = 0;
    }
  }
}
