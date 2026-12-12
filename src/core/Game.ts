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
import { ClueFeedback } from '../ui/ClueFeedback';
import type { PuzzleClueId } from '../systems/Puzzle';

export class Game {
  private readonly scene: Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: Renderer;
  private readonly controls: Controls;
  private readonly player: Player;
  private readonly collision: CollisionSystem;
  private readonly keypad: KeypadUI;
  private readonly interactionPrompt: InteractionPrompt;
  private readonly unregisterDoors: Array<() => void> = [];
  private activeDoor: THREE.Object3D | undefined;
  private readonly clueFeedback: ClueFeedback;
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
    this.collision = new CollisionSystem(false);
    this.player = new Player(this.camera, this.controls, this.collision);
    this.interaction = new InteractionSystem(this.camera);
    this.puzzle = new PuzzleSystem();
    this.interactionPrompt = new InteractionPrompt();
    this.clueFeedback = new ClueFeedback();
    this.keypad = new KeypadUI(
      this.puzzle,
      (code) => {
        const result = this.puzzle.submitCode(code);
        if (result === 'correct') {
          this.unlockActiveDoor();
        }
        return result;
      },
      (locked) => this.controls.setGameplayInputLocked(locked),
    );
    void this.scene.modelReady.then((loaded) => {
      if (!loaded || !this.scene.mansionModel) return;
      const walkableSurfaces = this.scene.mansionModel.userData.walkableSurfaces as
        | THREE.Mesh[]
        | undefined;
      if (walkableSurfaces) {
        this.player.setWalkableSurfaces(walkableSurfaces);
        const spawnPosition = this.scene.mansionModel.userData
          .playerSpawnPosition as THREE.Vector3 | undefined;
        if (spawnPosition) {
          this.camera.position.copy(spawnPosition);
        } else {
          const bedroomFloor = this.findModelNode(/upper floor bedroom interior/i);
          if (bedroomFloor) {
            const bounds = new THREE.Box3().setFromObject(bedroomFloor);
            this.camera.position.set(0.45, bounds.max.y + 1.65, -0.4);
          }
        }
      }
      this.collision.setModelRoot(this.scene.mansionModel);
      this.registerModelInteractions();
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
    for (const unregister of this.unregisterDoors) unregister();
    this.keypad.dispose();
    this.interactionPrompt.dispose();
    this.clueFeedback.dispose();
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

  private registerModelInteractions(): void {
    const modelDoors = this.scene.mansionModel?.userData.modelDoors as THREE.Object3D[] | undefined;
    for (const door of modelDoors ?? []) {
      const unregister = this.interaction.register({
        object: door,
        prompt: 'Press E to Enter Code',
        onInteract: () => {
          if (this.puzzle.isSolved) {
            this.activeDoor = door;
            this.unlockActiveDoor();
            return;
          }
          this.activeDoor = door;
          this.keypad.setDoorName(door.name);
          this.keypad.open();
        },
      });
      this.unregisterDoors.push(unregister);
    }

    const clues: [RegExp, PuzzleClueId][] = [
      [/note/i, 'note'],
      [/photo|family.*picture|picture/i, 'photograph'],
      [/calendar/i, 'calendar'],
    ];
    for (const [pattern, id] of clues) {
      const node = this.findModelNode(pattern);
      if (!node) continue;
      this.interaction.register({
        ...this.puzzle.createClueInteractable(node, id),
        onInteract: () => {
          const clue = this.puzzle.examineClue(id);
          if (clue) this.clueFeedback.show(clue);
        },
      });
    }
  }

  private unlockActiveDoor(): void {
    const door = this.activeDoor;
    if (!door) return;
    // The GLB does not expose hinge pivots, so hide the unlocked leaf instead
    // of rotating it around an unverified origin.
    door.visible = false;
    door.userData.isOpen = true;
    this.collision.removeDoorFromModelCollision(door);
    this.activeDoor = undefined;
  }

  private findModelNode(pattern: RegExp): THREE.Object3D | undefined {
    let found: THREE.Object3D | undefined;
    this.scene.mansionModel?.traverse((object) => {
      if (!found && pattern.test(object.name)) found = object;
    });
    return found;
  }
}
