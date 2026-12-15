import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

export class Controls {
  readonly pointerLock: PointerLockControls;

  private readonly canvas: HTMLCanvasElement;
  private readonly pressedKeys = new Set<string>();
  private gameplayInputLocked = false;
  private interactPressed = false;
  private flashlightPressed = false;
  private stunPressed = false;
  private slotPressed?: number;

  private lockOrigin?: { x: number; y: number };

  // Some browsers send a synthetic move back to (0, 0) on pointer capture.
  // Ignore only that initial warp, leaving real mouse movement untouched.
  private readonly handleFirstMove = (event: MouseEvent): void => {
    if (!this.pointerLock.isLocked || !this.lockOrigin) return;
    const { x, y } = this.lockOrigin;
    this.lockOrigin = undefined;
    if (event.movementX === -x && event.movementY === -y &&
        Math.hypot(x, y) > 50) {
      event.stopImmediatePropagation();
    }
  };

  private readonly handleCanvasClick = (event: MouseEvent): void => {
    if (!this.gameplayInputLocked && !this.pointerLock.isLocked) {
      this.lockOrigin = { x: event.clientX, y: event.clientY };
      this.pointerLock.lock();
    }
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (this.gameplayInputLocked) {
      return;
    }

    if (/^Digit[1-4]$/.test(event.code)) {
      if (!event.repeat) this.slotPressed = Number(event.code.slice(-1)) - 1;
      return;
    }

    if (event.code === 'KeyE') {
      event.preventDefault();
      if (!event.repeat) {
        this.interactPressed = true;
      }
      return;
    }

    if (event.code === 'KeyF') {
      if (!event.repeat) this.flashlightPressed = true;
      return;
    }
    if (event.code === 'KeyQ') {
      if (!event.repeat) this.stunPressed = true;
      return;
    }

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
      'Click to control the camera. WASD move, Shift sprint, C crouch, E interact, Esc release mouse.';
    document.addEventListener('mousemove', this.handleFirstMove, true);
    this.pointerLock = new PointerLockControls(camera, this.canvas);
    this.pointerLock.minPolarAngle = 0.01;
    this.pointerLock.maxPolarAngle = Math.PI - 0.01;
    this.pointerLock.addEventListener('unlock', this.handleBlur);
    this.canvas.addEventListener('click', this.handleCanvasClick);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  get isLocked(): boolean {
    return this.pointerLock.isLocked;
  }

  get forwardAxis(): number {
    return this.gameplayInputLocked
      ? 0
      : Number(this.pressedKeys.has('KeyW')) - Number(this.pressedKeys.has('KeyS'));
  }

  get rightAxis(): number {
    return this.gameplayInputLocked
      ? 0
      : Number(this.pressedKeys.has('KeyD')) - Number(this.pressedKeys.has('KeyA'));
  }

  get sprinting(): boolean {
    return (
      !this.gameplayInputLocked &&
      (this.pressedKeys.has('ShiftLeft') || this.pressedKeys.has('ShiftRight'))
    );
  }

  get crouching(): boolean {
    return !this.gameplayInputLocked && this.pressedKeys.has('KeyC');
  }

  consumeSlot(): number | undefined {
    const slot = this.slotPressed;
    this.slotPressed = undefined;
    return slot;
  }

  consumeInteractPressed(): boolean {
    const wasPressed = this.interactPressed && !this.gameplayInputLocked;
    this.interactPressed = false;
    return wasPressed;
  }

  consumeFlashlightPressed(): boolean {
    const pressed = this.flashlightPressed && !this.gameplayInputLocked;
    this.flashlightPressed = false;
    return pressed;
  }

  consumeStunPressed(): boolean {
    const pressed = this.stunPressed && !this.gameplayInputLocked;
    this.stunPressed = false;
    return pressed;
  }

  setGameplayInputLocked(locked: boolean): void {
    this.gameplayInputLocked = locked;
    this.slotPressed = undefined;
    this.interactPressed = false;
    this.flashlightPressed = false;
    this.stunPressed = false;
    this.pressedKeys.clear();
    this.lockOrigin = undefined;
    if (locked && this.pointerLock.isLocked) {
      this.pointerLock.unlock();
    }
  }

  dispose(): void {
    if (this.pointerLock.isLocked) {
      this.pointerLock.unlock();
    }
    this.pointerLock.removeEventListener('unlock', this.handleBlur);
    this.pointerLock.dispose();
    document.removeEventListener('mousemove', this.handleFirstMove, true);
    this.canvas.removeEventListener('click', this.handleCanvasClick);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.pressedKeys.clear();
    this.interactPressed = false;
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
