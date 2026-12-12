import * as THREE from 'three';
import { GAME_CONFIG } from '../config/GameConfig';
import { Controls } from '../game/Controls';
import { Player } from '../game/Player';
import { CollisionSystem } from '../systems/Collision';
import { InteractionSystem } from '../systems/Interaction';
import { PuzzleSystem } from '../systems/Puzzle';
import { Renderer } from './Renderer';
import { Scene } from '../world/Scene';
import { KeypadUI } from '../ui/KeypadUI';
import { InteractionPrompt } from '../ui/InteractionPrompt';

export class Game {
  private readonly scene: Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: Renderer;
  private readonly controls: Controls;
  private readonly player: Player;
  private readonly collision: CollisionSystem;
  private readonly keypad: KeypadUI;
  private readonly interactionPrompt: InteractionPrompt;
  private readonly unregisterBedroomDoor: () => void;
  readonly interaction: InteractionSystem;
  readonly puzzle: PuzzleSystem;
  private frameId: number | undefined;
  private previousFrameTime = 0;
  private running = false;
  private currentDeltaTime = 0;

  constructor(container: HTMLElement) {
    this.scene = new Scene();
    this.camera = new THREE.PerspectiveCamera(
      GAME_CONFIG.camera.fieldOfView,
      1,
      GAME_CONFIG.camera.near,
      GAME_CONFIG.camera.far,
    );
    this.renderer = new Renderer(container, this.camera);
    this.controls = new Controls(this.camera, this.renderer.instance.domElement);
    this.collision = new CollisionSystem();
    this.player = new Player(this.camera, this.controls, this.collision);
    this.interaction = new InteractionSystem(this.camera);
    this.puzzle = new PuzzleSystem();
    this.interactionPrompt = new InteractionPrompt();
    this.keypad = new KeypadUI(
      this.puzzle,
      (code) => {
        const result = this.puzzle.submitCode(code);
        if (result === 'correct') {
          this.scene.house.openBedroomDoor();
          this.collision.setBedroomDoorOpen(true);
          this.unregisterBedroomDoor();
        }
        return result;
      },
      (locked) => this.controls.setGameplayInputLocked(locked),
    );
    this.unregisterBedroomDoor = this.interaction.register({
      object: this.scene.house.bedroomDoor,
      prompt: 'Press E to Enter Code',
      onInteract: () => this.keypad.open(),
    });
  }

  get deltaTime(): number {
    return this.currentDeltaTime;
  }

  start(): void {
    if (this.running) {
      return;
    }

    this.running = true;
    this.previousFrameTime = 0;
    this.frameId = requestAnimationFrame(this.renderFrame);
  }

  stop(): void {
    if (!this.running) {
      return;
    }

    this.running = false;
    if (this.frameId !== undefined) {
      cancelAnimationFrame(this.frameId);
      this.frameId = undefined;
    }
    this.interaction.clear();
    this.unregisterBedroomDoor();
    this.keypad.dispose();
    this.interactionPrompt.dispose();
    this.controls.dispose();
    this.renderer.dispose();
  }

  private readonly renderFrame = (time: number): void => {
    if (!this.running) {
      return;
    }

    this.currentDeltaTime =
      this.previousFrameTime === 0
        ? 0
        : Math.min((time - this.previousFrameTime) / 1000, 0.1);
    this.previousFrameTime = time;

    this.player.update(this.currentDeltaTime);
    const interactionTarget = this.interaction.update();
    this.interactionPrompt.update(interactionTarget);
    if (this.controls.consumeInteractPressed()) {
      this.interaction.interactCurrent();
    }
    this.renderer.render(this.scene.instance, this.camera);
    this.frameId = requestAnimationFrame(this.renderFrame);
  };
}
