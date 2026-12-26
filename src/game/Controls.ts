import { touchDevice, TouchControls } from './TouchControls';
import * as THREE from 'three';
import type { GamepadInput } from './GamepadInput';
import type { KeyboardLayout } from './Bindings';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

export class Controls {
  readonly touch?: TouchControls;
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
  private keys?: Map<string, string>;
  private toggleCrouch = false;
  private crouchLatched = false;
  private touchSprint = false;

  setBindings(layout: KeyboardLayout, toggleCrouch = false): void {
    this.keys = new Map(Object.entries(layout).map(([action, code]) => [code, action]));
    this.toggleCrouch = toggleCrouch;
    this.resetMovement();
  }

  logicalKey(code: string): string {
    if (code === 'Escape' || !this.keys) return code;
    return this.keys.get(code) ?? '';
  }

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
    if (this.touch) return;
    if (this.pad) this.pad.active = false;
    if (!this.gameplayInputLocked && !this.pointerLock.isLocked) {
      this.lockOrigin = { x: event.clientX, y: event.clientY };
      this.pointerLock.lock();
    }
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    this.press(this.logicalKey(event.code), event);
  };

  private pressCrouch(): void {
    this.touchSprint = false;
    if (this.toggleCrouch) this.crouchLatched = !this.crouchLatched;
  }

  private updateStance(): void {
    this.touch?.showStance(this.crouching ? 'KeyC' : this.sprinting ? 'ShiftLeft' : '');
  }

  private press(code: string, event: Event, touch = false): void {
    if (!code || this.gameplayInputLocked) return;
    if (this.pad) this.pad.active = false;
    if (this.isMovementKey(code)) {
      if (!touch) this.pressedKeys.add(code);
      if (code === 'KeyC') {
        this.pressCrouch();
      } else if (code === 'ShiftLeft' || code === 'ShiftRight') {
        this.crouchLatched = false;
        if (touch) this.touchSprint = !this.touchSprint && !this.crouching;
      }
      this.updateStance();
    } else if (/^Digit[1-4]$/.test(code)) this.slotPressed = Number(code.slice(-1)) - 1;
    else if (code === 'KeyE') this.interactPressed = true;
    else if (code === 'KeyF') this.flashlightPressed = true;
    else if (code === 'KeyQ') this.stunPressed = true;
    else if (code === 'KeyG') this.dropPressed = true;
    else if (code === 'Escape') this.onPause?.();
    else if (code === 'KeyI' || code === 'Tab' || code === 'KeyJ' || code === 'KeyM') this.onShortcut?.(code);
    else return;
    event.preventDefault();
  }

  private readonly mouseDown = (event: MouseEvent): void => {
    if (this.pointerLock.isLocked) this.press(this.logicalKey('Mouse' + event.button), event);
  };
  private readonly mouseUp = (event: MouseEvent): void => {
    this.pressedKeys.delete(this.logicalKey('Mouse' + event.button));
    this.updateStance();
  };
  private readonly contextMenu = (event: MouseEvent): void => {
    if (this.pointerLock.isLocked && this.keys?.has('Mouse2')) event.preventDefault();
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    this.pressedKeys.delete(this.logicalKey(event.code));
    this.updateStance();
  };

  private resetMovement(locked?: boolean): void {
    this.touch?.reset(locked);
    this.pressedKeys.clear();
    this.touchSprint = this.crouchLatched = false;
  }

  private readonly handleBlur = (): void => {
    this.resetMovement();
    this.dropPressed = false;
  };

  private readonly handleUnlock = (): void => {
    // Switching to a pad can release the mouse after its first crouch press.
    if (this.pad?.active && !this.gameplayInputLocked) {
      this.pressedKeys.clear();
      return;
    }
    this.handleBlur();
    // Browsers can consume Esc themselves. Ignore releases for the keypad or controller.
    if (!this.gameplayInputLocked && !this.pad?.active) this.onPause?.();
  };

  constructor(camera: THREE.PerspectiveCamera, canvas: HTMLCanvasElement, private readonly onPause?: () => void,
    private readonly onShortcut?: (code: string) => void) {
    this.canvas = canvas;
    this.canvas.title = 'Klik untuk mengendalikan kamera. Lihat Cara Bermain untuk daftar tombol. Esc menjeda permainan.';
    document.addEventListener('mousemove', this.handleFirstMove, true);
    this.pointerLock = new PointerLockControls(camera, this.canvas);
    this.pointerLock.minPolarAngle = 0.01;
    this.pointerLock.maxPolarAngle = Math.PI - 0.01;
    if (touchDevice()) {
      this.touch = new TouchControls(canvas, (code, event) => this.press(code, event, true), (dx, dy) => {
        if (!this.pointerLock.enabled) return;
        if (this.pad) this.pad.active = false;
        const speed = this.pointerLock.pointerSpeed * 2 / Math.min(canvas.clientHeight, canvas.clientWidth);
        camera.rotation.y -= dx * speed;
        camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x + (this.invertMouse ? dy : -dy) * speed,
          .01 - Math.PI / 2, Math.PI / 2 - .01);
      }, () => this.updateStance());
      window.addEventListener('resize', this.handleBlur);
    }
    this.pointerLock.addEventListener('unlock', this.handleUnlock);
    this.canvas.addEventListener('click', this.handleCanvasClick);
    this.canvas.addEventListener('mousedown', this.mouseDown);
    this.canvas.addEventListener('contextmenu', this.contextMenu);
    window.addEventListener('mouseup', this.mouseUp);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  get isLocked(): boolean {
    return !this.gameplayInputLocked && (!!this.touch || this.pointerLock.isLocked || !!this.pad?.active);
  }

  useGamepad(pad: GamepadInput, slot: number, count: number): void {
    this.pad = pad;
    if (!pad.active || this.gameplayInputLocked) return;
    if (pad.pressed(1)) this.pressCrouch();
    else if (pad.pressed(6) || pad.pressed(10)) this.crouchLatched = false;
    this.updateStance();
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
      : Number(this.pressedKeys.has('KeyW')) - Number(this.pressedKeys.has('KeyS')) - (this.touch?.y ?? 0) - (this.pad?.active ? this.pad.y : 0);
  }

  get rightAxis(): number {
    return this.gameplayInputLocked
      ? 0
      : Number(this.pressedKeys.has('KeyD')) - Number(this.pressedKeys.has('KeyA')) + (this.touch?.x ?? 0) + (this.pad?.active ? this.pad.x : 0);
  }

  get sprinting(): boolean {
    return (
      !this.gameplayInputLocked && !this.crouching &&
      (this.touchSprint || this.pressedKeys.has('ShiftLeft') || this.pressedKeys.has('ShiftRight') ||
        !!(this.pad?.active && (this.pad.down(10) || this.pad.down(6))))
    );
  }

  get crouching(): boolean {
    if (this.gameplayInputLocked) return false;
    if (this.toggleCrouch) return this.crouchLatched;
    return !!this.touch?.holdingCrouch || this.pressedKeys.has('KeyC') || !!(this.pad?.active && this.pad.down(1));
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
    this.resetMovement(locked);
    this.pointerLock.enabled = !locked;
    this.slotPressed = undefined;
    this.interactPressed = false;
    this.flashlightPressed = false;
    this.stunPressed = false;
    this.dropPressed = false;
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
    this.touch?.dispose(this.canvas);
    window.removeEventListener('resize', this.handleBlur);
    this.pointerLock.dispose();
    document.removeEventListener('mousemove', this.handleFirstMove, true);
    this.canvas.removeEventListener('click', this.handleCanvasClick);
    this.canvas.removeEventListener('mousedown', this.mouseDown);
    this.canvas.removeEventListener('contextmenu', this.contextMenu);
    window.removeEventListener('mouseup', this.mouseUp);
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
