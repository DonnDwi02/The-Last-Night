import * as THREE from 'three';
import { GAME_CONFIG } from '../config/GameConfig';
import { Controls } from '../game/Controls';
import { Player } from '../game/Player';
import { CollisionSystem } from '../systems/Collision';
import { InteractionSystem } from '../systems/Interaction';
import { PuzzleSystem } from '../systems/Puzzle';
import { GhostAI } from '../systems/GhostAI';
import { Renderer } from './Renderer';
import { Scene } from '../world/Scene';
import { KeypadUI } from '../ui/KeypadUI';
import { InteractionPrompt } from '../ui/InteractionPrompt';
import { ClueFeedback } from '../ui/ClueFeedback';
import type { PuzzleClueId } from '../systems/Puzzle';

export class Game {
  private readonly hud = document.createElement('aside');
  private readonly flashlight = new THREE.SpotLight(0xd7e6ff, 26, 15, Math.PI / 7, 0.42, 1.4);
  private readonly flashlightTarget = new THREE.Object3D();
  private readonly inventory = new Set<string>();
  private checkpoint = new THREE.Vector3(-3.55, 2.2, 2.05);
  private checkpointName = 'Bedroom';
  private currentFloorLabel = 'Floor 2';
  private fuseInstalled = false;
  private ended = false;
  private ghost: GhostAI | undefined;
  private lives = 3;
  private stunCharges = 0;
  private stunCooldown = 0;
  private hiddenSpot: THREE.Object3D | undefined;
  private safeRespawnTime = 0;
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
    this.hud.className = 'game-hud';
    container.appendChild(this.hud);
    this.flashlight.visible = false;
    this.flashlight.position.set(0, 0, 0);
    this.flashlightTarget.position.set(0, 0, -1);
    this.camera.add(this.flashlight, this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;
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
          this.ghost?.activate();
          this.showMessage('The Bedroom Unlocked', 'A sound moves somewhere in the hallway.');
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
      this.checkpoint.copy(this.camera.position);
      this.collision.setModelRoot(this.scene.mansionModel);
      this.ghost = new GhostAI(this.scene.mansionModel, (state) => {
        if (state === 'CHASE') this.showMessage('The Presence', 'It saw you. Run or hide.');
      });
      this.scene.instance.add(this.ghost.root);
      this.registerModelInteractions();
      this.updateHud();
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
    this.hud.remove();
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

    if (!this.hiddenSpot) this.player.update(this.currentDeltaTime);
    this.updateFloorIndicator();
    this.scene.updateEffects(this.currentDeltaTime);
    this.updateStorageCheckpoint();
    this.safeRespawnTime = Math.max(0, this.safeRespawnTime - this.currentDeltaTime);
    if (this.ghost && this.safeRespawnTime === 0) {
      const result = this.ghost.update(
        this.currentDeltaTime,
        this.camera.position,
        this.controls.sprinting,
        this.controls.crouching,
        this.hiddenSpot !== undefined,
      );
      if (result.alerted && this.ghost.currentState === 'INVESTIGATE') {
        this.showMessage('Noise Heard', 'The presence is investigating your footsteps.');
      }
      if (result.caught) this.handlePlayerCaught();
    }
    this.stunCooldown = Math.max(0, this.stunCooldown - this.currentDeltaTime);
    const interactionTarget = this.interaction.update();
    this.interactionPrompt.update(interactionTarget);
    if (this.controls.consumeInteractPressed()) {
      if (this.hiddenSpot) {
        const exit = this.hiddenSpot.userData.hideExitPosition as THREE.Vector3 | undefined;
        if (exit) this.camera.position.copy(exit);
        this.hiddenSpot = undefined;
        this.showMessage('Hiding Place', 'You left the hiding place.');
      } else {
        this.interaction.interactCurrent();
      }
    }
    if (this.controls.consumeFlashlightPressed() && this.inventory.has('Flashlight')) {
      this.flashlight.visible = !this.flashlight.visible;
      this.updateHud();
    }
    if (this.controls.consumeStunPressed()) {
      if (!this.inventory.has('Stun Device')) {
        this.showMessage('Stun Device', 'Find the device in the Bedroom first.');
      } else if (this.stunCooldown > 0) {
        this.showMessage('Stun Device Cooling', `${this.stunCooldown.toFixed(0)} seconds until ready.`);
      } else if (this.stunCharges > 0) {
        if (this.ghost?.stun(4)) {
          this.stunCharges -= 1;
          this.stunCooldown = 8;
          this.showMessage('Presence Stunned', 'The device stopped it briefly. Keep moving.');
          this.updateHud();
        } else {
          this.showMessage('Stun Device', 'The presence has not appeared yet.');
        }
      } else {
        this.showMessage('Stun Device Empty', 'No charges remain.');
      }
    }
    this.renderer.render(this.scene.instance, this.camera);
    this.frameId = requestAnimationFrame(this.renderFrame);
  };

  private registerModelInteractions(): void {
    const modelDoors = this.scene.mansionModel?.userData.modelDoors as THREE.Object3D[] | undefined;
    for (const door of modelDoors ?? []) {
      const unregister = this.interaction.register({
        object: door,
        prompt: door.name === 'Bedroom Door'
          ? 'Press E to Enter Code'
          : 'Press E to Use',
        onInteract: () => {
          if (door.name === 'Bedroom Door') {
            this.activeDoor = door;
            if (this.puzzle.isSolved) this.unlockActiveDoor();
            else {
              this.keypad.setDoorName('Bedroom Door');
              this.keypad.open();
            }
            return;
          }
          if (door.name === 'Main Exit Door') {
            const hasKey = this.inventory.has('Master Key');
            if (!this.fuseInstalled || !hasKey) {
              const missing = [
                !this.fuseInstalled ? 'install the Fuse at the panel' : '',
                !hasKey ? 'find the Master Key' : '',
              ].filter(Boolean).join(' and ');
              this.showMessage('Main Exit Locked', `You must ${missing}.`);
              return;
            }
            door.visible = false;
            this.collision.removeDoorFromModelCollision(door);
            this.showVictory();
            return;
          }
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
          this.updateHud();
        },
      });
    }

    for (const name of ['Fuse', 'Master Key', 'Flashlight', 'Stun Device']) {
      const item = this.findModelNode(new RegExp(`^${name}$`, 'i'));
      if (!item) continue;
      this.interaction.register({
        object: item,
        prompt: 'Press E to Pick Up',
        onInteract: () => {
          item.visible = false;
          this.inventory.add(name);
          if (name === 'Stun Device') this.stunCharges = 3;
          this.showMessage('Item Collected', `${name} added to inventory.`);
          this.updateHud();
        },
      });
    }

    const panel = this.findModelNode(/^Fuse Panel$/i);
    if (panel) {
      this.interaction.register({
        object: panel,
        prompt: 'Press E to Install Fuse',
        onInteract: () => {
          if (!this.inventory.has('Fuse')) {
            this.showMessage('Fuse Panel', 'Find the Fuse in the Living Room first.');
            return;
          }
          this.fuseInstalled = true;
          this.showMessage('Objective Updated', 'Fuse installed. Find the Master Key in Storage.');
          this.updateHud();
        },
      });
    }

    for (const name of ['Bedroom Wardrobe', 'Hallway Cabinet', 'Storage Cover']) {
      const spot = this.findModelNode(new RegExp(`^${name}$`, 'i'));
      if (!spot) continue;
      this.interaction.register({
        object: spot,
        prompt: 'Press E to Hide',
        onInteract: () => {
          if (this.hiddenSpot === spot) {
            this.hiddenSpot = undefined;
            return;
          }
          const position = spot.userData.hidePosition as THREE.Vector3 | undefined;
          if (position) this.camera.position.copy(position);
          this.hiddenSpot = spot;
          this.showMessage('Hidden', 'Stay quiet. Press E to leave.');
        },
      });
    }
  }

  private updateStorageCheckpoint(): void {
    if (this.checkpointName !== 'Bedroom') return;
    const bounds = this.scene.mansionModel?.userData.roomBounds as
      | Record<string, { minX: number; maxX: number; minZ: number; maxZ: number; minY?: number; maxY?: number }>
      | undefined;
    const storage = bounds?.['Storage Room'];
    if (!storage || (storage.minY !== undefined && this.camera.position.y < storage.minY + 1.1) ||
      (storage.maxY !== undefined && this.camera.position.y > storage.maxY + 1.65) ||
      this.camera.position.x < storage.minX || this.camera.position.x > storage.maxX ||
      this.camera.position.z < storage.minZ || this.camera.position.z > storage.maxZ) return;
    const checkpoints = this.scene.mansionModel?.userData.checkpoints as
      | { storage?: THREE.Vector3 }
      | undefined;
    if (!checkpoints?.storage) return;
    this.checkpoint.copy(checkpoints.storage);
    this.checkpointName = 'Storage Room';
    this.showMessage('Checkpoint Reached', 'Storage Room checkpoint activated.');
    this.updateHud();
  }

  private updateFloorIndicator(): void {
    const levels = this.scene.mansionModel?.userData.floorHeights as number[] | undefined;
    if (!levels?.length) return;
    const feetY = this.camera.position.y - 1.65;
    let floor = 1;
    for (let index = 0; index < levels.length; index += 1) {
      if (feetY >= levels[index] - 0.1) floor = index + 1;
    }
    const label = `Floor ${floor}`;
    if (label === this.currentFloorLabel) return;
    this.currentFloorLabel = label;
    this.updateHud();
  }

  private updateHud(): void {
    const clues = this.puzzle.getState().cluesExamined;
    const items = [...this.inventory].join(', ') || 'Empty';
    const flashlight = this.inventory.has('Flashlight')
      ? `Flashlight: ${this.flashlight.visible ? 'ON' : 'OFF'} (F)`
      : 'Flashlight: not found';
    this.hud.innerHTML = '';
    const title = document.createElement('strong');
    title.textContent = 'THE LAST NIGHT';
    const objective = document.createElement('span');
    objective.textContent = this.fuseInstalled
      ? 'Objective: Find the Master Key, then leave.'
      : 'Objective: Escape Bedroom • Find Fuse • Find Master Key';
    const inventory = document.createElement('span');
    inventory.textContent = `Inventory: ${items}`;
    const progress = document.createElement('span');
    progress.textContent = `${this.currentFloorLabel} • Clues: ${clues}/3 • Lives: ${this.lives} • Checkpoint: ${this.checkpointName}`;
    const light = document.createElement('span');
    light.textContent = flashlight;
    const stun = document.createElement('span');
    stun.textContent = this.inventory.has('Stun Device')
      ? `Stun Device: ${this.stunCharges} charges (Q)`
      : 'Stun Device: not found';
    const controls = document.createElement('span');
    controls.textContent = 'WASD Move • Shift Sprint • C Crouch • E Interact • F Flashlight • Q Stun';
    this.hud.append(title, objective, inventory, progress, light, stun, controls);
  }

  private handlePlayerCaught(): void {
    this.lives -= 1;
    this.hiddenSpot = undefined;
    if (this.lives <= 0) {
      this.showGameOver();
      return;
    }
    this.camera.position.copy(this.checkpoint);
    this.safeRespawnTime = 2.5;
    this.ghost?.resetNear(this.checkpoint);
    this.showMessage('Caught', `You lost a life. ${this.lives} remaining.`);
    this.updateHud();
  }

  private showGameOver(): void {
    this.ended = true;
    const overlay = document.createElement('div');
    overlay.className = 'victory-overlay';
    overlay.innerHTML = '<section><h1>GAME OVER</h1><p>The house took its last chance.</p><button type="button">RETRY</button></section>';
    overlay.querySelector('button')?.addEventListener('click', () => window.location.reload());
    document.body.append(overlay);
    this.controls.setGameplayInputLocked(true);
  }

  private showMessage(title: string, information: string): void {
    this.clueFeedback.show({ id: 'note', title, information, examined: true });
  }

  private showVictory(): void {
    if (this.ended) return;
    this.ended = true;
    const overlay = document.createElement('div');
    overlay.className = 'victory-overlay';
    overlay.innerHTML = '<section><h1>YOU ESCAPED</h1><p>You survived the last night.</p><button type="button">PLAY AGAIN</button></section>';
    overlay.querySelector('button')?.addEventListener('click', () => window.location.reload());
    document.body.append(overlay);
    this.controls.setGameplayInputLocked(true);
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
