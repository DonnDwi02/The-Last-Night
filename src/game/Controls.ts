import * as THREE from 'three';
import type { GamepadInput } from './GamepadInput';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

export class Controls {
  readonly pointerLock: PointerLockControls;

  private readonly canvas: HTMLCanvasElement;
  private readonly pressedKeys = new Set<string>();
  private gameplayInputLocked = false;
  private interactPressed = false;
  private flashlightPressed = false;
  private stunPressed = false;
  private dropPressed = false;
  private slotPressed?: number;
  private pad?: GamepadInput;

  invertMouse = false;
  private lockOrigin?: { x: number; y: number };

  // Some browsers send a synthetic move back to (0, 0) on pointer capture.
  // Ignore only that initial warp, leaving real mouse movement untouched.
  private readonly handleFirstMove = (event: MouseEvent): void => {
    if (!this.pointerLock.isLocked || this.gameplayInputLocked) return;
    const origin = this.lockOrigin;
    this.lockOrigin = undefined;
    if (origin && event.movementX === -origin.x && event.movementY === -origin.y &&
        Math.hypot(origin.x, origin.y) > 50) {
      event.stopImmediatePropagation();
      return;
    }
    if (this.invertMouse) {
      // Same YXZ order and radians per mouse count as PointerLockControls r180.
      const camera = this.pointerLock.object;
      const view = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
      const speed = 0.002 * this.pointerLock.pointerSpeed;
      view.y -= event.movementX * speed;
      view.x = THREE.MathUtils.clamp(view.x + event.movementY * speed,
        Math.PI / 2 - this.pointerLock.maxPolarAngle, Math.PI / 2 - this.pointerLock.minPolarAngle);
      camera.quaternion.setFromEuler(view);
      event.stopImmediatePropagation();
    }
  };

  private readonly handleCanvasClick = (event: MouseEvent): void => {
    if (this.pad) this.pad.active = false;
    if (!this.gameplayInputLocked && !this.pointerLock.isLocked) {
      this.lockOrigin = { x: event.clientX, y: event.clientY };
      this.pointerLock.lock();
    }
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    if (this.pad && (this.isMovementKey(event.code) || /^(Key[EFGQ]|Digit[1-4]|Escape)$/.test(event.code))) {
      this.pad.active = false;
    }
    if (this.gameplayInputLocked) {
      return;
    }

    if (event.code === 'Escape') {
      event.preventDefault();
      if (!event.repeat) this.onPause?.();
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
    if (event.code === 'KeyG') {
      event.preventDefault();
      if (!event.repeat) this.dropPressed = true;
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
    this.dropPressed = false;
  };

  private readonly handleUnlock = (): void => {
    this.handleBlur();
    // Browsers can consume Esc themselves. Ignore releases for the keypad or controller.
    if (!this.gameplayInputLocked && !this.pad?.active) this.onPause?.();
  };

  constructor(camera: THREE.PerspectiveCamera, canvas: HTMLCanvasElement, private readonly onPause?: () => void) {
    this.canvas = canvas;
    this.canvas.title =
      'Klik untuk mengendalikan kamera. WASD bergerak, Shift berlari, C merunduk, E berinteraksi, G menjatuhkan barang, Esc menjeda permainan.';
    document.addEventListener('mousemove', this.handleFirstMove, true);
    this.pointerLock = new PointerLockControls(camera, this.canvas);
    this.pointerLock.minPolarAngle = 0.01;
    this.pointerLock.maxPolarAngle = Math.PI - 0.01;
    this.pointerLock.addEventListener('unlock', this.handleUnlock);
    this.canvas.addEventListener('click', this.handleCanvasClick);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  get isLocked(): boolean {
    return !this.gameplayInputLocked && (this.pointerLock.isLocked || !!this.pad?.active);
  }

  useGamepad(pad: GamepadInput, slot: number, count: number): void {
    this.pad = pad;
    if (!pad.active || this.gameplayInputLocked) return;
    this.interactPressed ||= pad.pressed(0);
    this.flashlightPressed ||= pad.pressed(2);
    this.stunPressed ||= pad.pressed(7);
    this.dropPressed ||= pad.pressed(11);
    const step = Number(pad.pressed(5)) - Number(pad.pressed(4));
    if (step && count) {
      const start = slot < count ? slot : (step > 0 ? -1 : 0);
      this.slotPressed = (start + count + step) % count;
    }
  }

  get forwardAxis(): number {
    return this.gameplayInputLocked
      ? 0
      : Number(this.pressedKeys.has('KeyW')) - Number(this.pressedKeys.has('KeyS')) - (this.pad?.active ? this.pad.y : 0);
  }

  get rightAxis(): number {
    return this.gameplayInputLocked
      ? 0
      : Number(this.pressedKeys.has('KeyD')) - Number(this.pressedKeys.has('KeyA')) + (this.pad?.active ? this.pad.x : 0);
  }

  get sprinting(): boolean {
    return (
      !this.gameplayInputLocked &&
      (this.pressedKeys.has('ShiftLeft') || this.pressedKeys.has('ShiftRight') ||
        !!(this.pad?.active && (this.pad.down(10) || this.pad.down(6))))
    );
  }

  get crouching(): boolean {
    return !this.gameplayInputLocked && (this.pressedKeys.has('KeyC') || !!(this.pad?.active && this.pad.down(1)));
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

  consumeDropPressed(): boolean {
    const pressed = this.dropPressed && !this.gameplayInputLocked;
    this.dropPressed = false;
    return pressed;
  }

  setGameplayInputLocked(locked: boolean): void {
    this.gameplayInputLocked = locked;
    this.pointerLock.enabled = !locked;
    this.slotPressed = undefined;
    this.interactPressed = false;
    this.flashlightPressed = false;
    this.stunPressed = false;
    this.dropPressed = false;
    this.pressedKeys.clear();
    this.lockOrigin = undefined;
    if (locked && this.canvas.ownerDocument.pointerLockElement === this.canvas) {
      this.pointerLock.unlock();
    }
  }

  dispose(): void {
    this.pointerLock.removeEventListener('unlock', this.handleUnlock);
    if (this.pointerLock.isLocked) {
      this.pointerLock.unlock();
    }
    this.pointerLock.dispose();
    document.removeEventListener('mousemove', this.handleFirstMove, true);
    this.canvas.removeEventListener('click', this.handleCanvasClick);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.pressedKeys.clear();
    this.interactPressed = false;
    this.dropPressed = false;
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
