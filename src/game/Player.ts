import * as THREE from 'three';
import { GAME_CONFIG } from '../config/GameConfig';
import { Controls } from './Controls';

const WALK_SPEED = 3;
const SPRINT_SPEED = 5;
const CROUCH_SPEED = 1.5;
const CROUCH_HEIGHT = 1.05;

export class Player {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: Controls;
  private readonly movement = new THREE.Vector2();

  constructor(camera: THREE.PerspectiveCamera, controls: Controls) {
    this.camera = camera;
    this.controls = controls;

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
    this.controls.pointerLock.moveForward(this.movement.y * distance);
    this.controls.pointerLock.moveRight(this.movement.x * distance);
  }
}
