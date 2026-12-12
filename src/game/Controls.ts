import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

export class Controls {
  readonly pointerLock: PointerLockControls;

  private readonly canvas: HTMLCanvasElement;
  private readonly pressedKeys = new Set<string>();

  private readonly handleCanvasClick = (): void => {
    if (!this.pointerLock.isLocked) {
      this.pointerLock.lock();
    }
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (this.isMovementKey(event.code)) {
      event.preventDefault();
      this.pressedKeys.add(event.code);
    }
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    this.pressedKeys.delete(event.code);
  };

  private readonly handleBlur = (): void => {
    this.pressedKeys.clear();
  };

  constructor(camera: THREE.PerspectiveCamera, canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.canvas.title =
      'Click to control the camera. WASD move, Shift sprint, C crouch, Esc release mouse.';
    this.pointerLock = new PointerLockControls(camera, this.canvas);
    this.canvas.addEventListener('click', this.handleCanvasClick);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  get isLocked(): boolean {
    return this.pointerLock.isLocked;
  }

  get forwardAxis(): number {
    return Number(this.pressedKeys.has('KeyW')) - Number(this.pressedKeys.has('KeyS'));
  }

  get rightAxis(): number {
    return Number(this.pressedKeys.has('KeyD')) - Number(this.pressedKeys.has('KeyA'));
  }

  get sprinting(): boolean {
    return this.pressedKeys.has('ShiftLeft') || this.pressedKeys.has('ShiftRight');
  }

  get crouching(): boolean {
    return this.pressedKeys.has('KeyC');
  }

  dispose(): void {
    this.pointerLock.unlock();
    this.pointerLock.dispose();
    this.canvas.removeEventListener('click', this.handleCanvasClick);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.pressedKeys.clear();
  }

  private isMovementKey(code: string): boolean {
    return (
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD' ||
      code === 'ShiftLeft' ||
      code === 'ShiftRight' ||
      code === 'KeyC'
    );
  }
}
