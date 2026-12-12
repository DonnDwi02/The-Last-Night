import * as THREE from 'three';
import { GAME_CONFIG } from '../config/GameConfig';
import { CollisionSystem } from '../systems/Collision';
import { Controls } from './Controls';

const WALK_SPEED = 3;
const SPRINT_SPEED = 5;
const CROUCH_SPEED = 1.5;
const CROUCH_HEIGHT = 1.05;

export class Player {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: Controls;
  private readonly collision: CollisionSystem;
  private readonly movement = new THREE.Vector2();
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly displacement = new THREE.Vector3();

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
    this.camera.position.y = crouching
      ? CROUCH_HEIGHT
      : GAME_CONFIG.camera.initialPosition.y;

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

    const resolved = this.collision.movePlayer(
      { x: this.camera.position.x, z: this.camera.position.z },
      this.displacement.x,
      this.displacement.z,
    );
    this.camera.position.x = resolved.x;
    this.camera.position.z = resolved.z;
  }
}
