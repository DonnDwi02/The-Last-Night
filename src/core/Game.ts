import { Ambience } from '../systems/Ambience';
import * as THREE from 'three';
import { GAME_CONFIG } from '../config/GameConfig';
import { Controls } from '../game/Controls';
import { Player } from '../game/Player';
import { FlashlightRig } from '../game/FlashlightRig';
import { CollisionSystem } from '../systems/Collision';
import { InteractionSystem } from '../systems/Interaction';
import { PuzzleSystem } from '../systems/Puzzle';
import { EndingSystem } from '../systems/Ending';
import { GhostAI } from '../systems/GhostAI';
import { Renderer } from './Renderer';
import { Scene } from '../world/Scene';
import { KeypadUI } from '../ui/KeypadUI';
import { InteractionPrompt } from '../ui/InteractionPrompt';
import { ClueFeedback } from '../ui/ClueFeedback';
import type { PuzzleClueId } from '../systems/Puzzle';
import {
  GameSaveStore,
  type CheckpointId,
  type GameSaveData,
  type Vector3Save,
} from '../systems/GameSave';

export class Game {
  private readonly ambience = new Ambience();
  private readonly hud = document.createElement('aside');
  private readonly flashlight: FlashlightRig;
  private readonly saveGroundRay = new THREE.Raycaster();
  private readonly saveGroundDirection = new THREE.Vector3(0, -1, 0);
  private readonly inventory = new Set<string>();
  private readonly saveStore = new GameSaveStore();
  private checkpoint = new THREE.Vector3(-3.55, 2.2, 2.05);
  private checkpointName = 'Bedroom';
  private currentFloorLabel = 'Floor 2';
  private fuseInstalled = false;
  private ended = false;
  private readonly endings = new EndingSystem();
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
  private terminalOverlay: HTMLDivElement | undefined;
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
    // A camera's children are rendered only when the camera is part of the scene graph.
    this.scene.instance.add(this.camera);
    this.flashlight = new FlashlightRig(this.camera);
    this.renderer = new Renderer(container, this.camera);
    this.renderer.instance.domElement.addEventListener('click', this.ambience.start);
    document.addEventListener('visibilitychange', this.updateAmbience);
    this.hud.className = 'game-hud';
    container.appendChild(this.hud);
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
          this.showMessage(this.prisonStart ? 'Cell unlocked' : 'The Bedroom Unlocked', this.prisonStart ? 'Cross the corridor and take the stairs outside. Click to resume.' : 'A sound moves somewhere in the hallway.');
          this.updateHud();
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
          this.player.setView(this.prisonStart ? Math.PI : 0);
          this.player.resetMotion();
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
      this.updateFloorIndicator();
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
    this.renderer.instance.domElement.removeEventListener('click', this.ambience.start);
    document.removeEventListener('visibilitychange', this.updateAmbience);
    this.ambience.dispose();
    this.renderer.dispose();
  }

  private readonly updateAmbience = (): void => {
    this.ambience.update(this.camera.position.y < 0, this.ended || document.hidden);
  };

  private readonly renderFrame = (time: number): void => {
    if (!this.running) {
      return;
    }

    this.currentDeltaTime =
      this.previousFrameTime === 0
        ? 0
        : Math.min((time - this.previousFrameTime) / 1000, 0.1);
    this.previousFrameTime = time;

    this.updateAmbience();
    if (this.ended) {
      this.renderer.render(this.scene.instance, this.camera);
      this.frameId = requestAnimationFrame(this.renderFrame);
      return;
    }

    if (!this.hiddenSpot) this.player.update(this.currentDeltaTime);
    const floors = this.scene.mansionModel?.userData.floorHeights as number[] | undefined;
    if (floors?.length && this.camera.position.y < floors[0] - 2) {
      this.returnToCheckpoint();
      this.showMessage('Back at checkpoint', 'You fell outside the playable area.');
    }
    this.updateFloorIndicator();
    this.scene.updateEffects(this.currentDeltaTime, this.camera.position);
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
    const interactionTarget = this.hiddenSpot ? undefined : this.interaction.update();
    this.interactionPrompt.update(interactionTarget, !!this.hiddenSpot);
    if (this.controls.consumeInteractPressed()) {
      if (this.hiddenSpot) {
        const exit = this.hiddenSpot.userData.hideExitPosition as THREE.Vector3 | undefined;
        if (exit && this.collision.isModelPositionClear(exit) && this.isSafeSavePosition(exit)) {
          this.camera.position.copy(exit);
          this.player.resetMotion();
          this.hiddenSpot = undefined;
          this.showMessage('Hiding Place', 'You left the hiding place.');
        } else {
          this.showMessage('Hiding Place', 'There is no clear space to leave here. Try again.');
        }
      } else {
        this.interaction.interactCurrent();
      }
    }
    if (this.controls.consumeFlashlightPressed() && this.inventory.has('Flashlight')) {
      this.flashlight.toggle();
      this.updateHud();
    }
    if (this.controls.consumeStunPressed()) {
      if (!this.inventory.has('Stun Device')) {
        this.showMessage('Stun Device', 'Find the device near your starting point.');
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
    const bedroomDoor = modelDoors?.find((door) => door.name === 'Bedroom Door');
    const openBedroomKeypad = (): void => {
      if (!bedroomDoor) return;
      this.activeDoor = bedroomDoor;
      if (this.puzzle.isSolved) {
        this.unlockActiveDoor();
      } else {
        this.keypad.setDoorName(this.prisonStart ? 'Cell Door' : 'Bedroom Door');
        this.keypad.open();
      }
    };

    for (const door of modelDoors ?? []) {
      const unregister = this.interaction.register({
        object: door,
        prompt: door.name === 'Bedroom Door'
          ? 'Press E to Use Keypad'
          : 'Press E to Use',
        onInteract: () => {
          if (door.name === 'Bedroom Door') {
            openBedroomKeypad();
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
            door.userData.isOpen = true;
            this.collision.removeDoorFromModelCollision(door);
            this.showVictory();
            return;
          }
        },
      });
      this.unregisterDoors.push(unregister);
    }

    const bedroomKeypad = this.findModelNode(/^Keypad$/i);
    if (bedroomDoor && bedroomKeypad) {
      this.interaction.register({
        object: bedroomKeypad,
        prompt: 'Press E to Use Keypad',
        onInteract: openBedroomKeypad,
      });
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
          if (name === 'Flashlight') this.flashlight.setOwned(true);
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
            this.showMessage('Fuse Panel', this.prisonStart ? 'Find the Fuse on the foyer console.' : 'Find the Fuse in the Living Room first.');
            return;
          }
          this.fuseInstalled = true;
          this.showMessage('Objective Updated', this.prisonStart ? 'Fuse installed.' : 'Fuse installed. Find the Master Key in Storage.');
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
    this.showMessage('Checkpoint Reached', this.prisonStart ? 'L2 landing checkpoint activated.' : 'Storage Room checkpoint activated.');
    this.updateHud();
  }

  private updateFloorIndicator(): void {
    const levels = this.scene.mansionModel?.userData.floorHeights as number[] | undefined;
    if (!levels?.length) return;
    const feetY = this.camera.position.y - (this.controls.crouching ? 1.05 : 1.65);
    let floor = 1;
    for (let index = 0; index < levels.length; index += 1) {
      if (feetY >= levels[index] - 0.1) floor = index + 1;
    }
    const label = this.prisonStart
      ? ['B2 · Tunnels', 'B1 · Prison', 'Courtyard', 'L1 · Mansion', 'L2 · Mansion'][floor - 1]
      : `Floor ${floor}`;
    if (label === this.currentFloorLabel) return;
    this.currentFloorLabel = label;
    this.updateHud();
  }

  private get prisonStart(): boolean {
    return this.scene.mansionModel?.userData.authoredMansion === true;
  }

  private prisonObjective(): string {
    if (!this.puzzle.isSolved) return 'Unlock the cell • Find three clues';
    if (this.camera.position.y < 0) return 'Take the prison stairs to the courtyard';
    if (!this.inventory.has('Fuse')) return 'Find the Fuse on the left console in the L1 foyer';
    if (!this.inventory.has('Master Key')) return 'Find the Master Key on the L2 landing';
    return this.fuseInstalled ? 'Reach the gate at the end of the front path' : 'Install the Fuse by the L1 front door';
  }

  private updateHud(): void {
    const clues = this.puzzle.getState().cluesExamined;
    const items = [...this.inventory].join(', ') || 'Empty';
    const flashlight = this.inventory.has('Flashlight')
      ? `Flashlight: ${this.flashlight.light.visible ? 'ON' : 'OFF'} (F)`
      : 'Flashlight: not found';
    this.hud.innerHTML = '';
    const title = document.createElement('strong');
    title.textContent = 'THE LAST NIGHT';
    const objective = document.createElement('span');
    objective.textContent = this.fuseInstalled
      ? 'Objective: Find the Master Key, then leave.'
      : 'Objective: Escape Bedroom • Find Fuse • Find Master Key';
    if (this.prisonStart) objective.textContent = 'Objective: ' + this.prisonObjective();
    const inventory = document.createElement('span');
    inventory.textContent = `Inventory: ${items}`;
    const progress = document.createElement('span');
    progress.textContent = `${this.currentFloorLabel} • Clues: ${clues}/3 • Lives: ${this.lives} • Checkpoint: ${this.checkpointName}`;
    const light = document.createElement('span');
    if (this.prisonStart) progress.textContent = progress.textContent.replace('Checkpoint: Bedroom', 'Checkpoint: Prison').replace('Checkpoint: Storage Room', 'Checkpoint: L2 landing');
    light.textContent = flashlight;
    const stun = document.createElement('span');
    stun.textContent = this.inventory.has('Stun Device')
      ? `Stun Device: ${this.stunCharges} charges (Q)`
      : 'Stun Device: not found';
    const controls = document.createElement('span');
    controls.textContent = 'WASD Move • Shift Sprint • C Crouch • E Interact • F Flashlight • Q Stun';
    const saveActions = document.createElement('div');
    saveActions.className = 'game-save-actions';
    saveActions.append(
      this.createHudButton('Save', () => this.saveGame()),
      this.createHudButton('Load', () => this.loadGame()),
      this.createHudButton('New Game', () => this.startNewGame()),
    );
    this.hud.append(title, objective, inventory, progress, light, stun, controls, saveActions);
  }

  private createHudButton(label: string, action: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', action);
    return button;
  }

  private saveGame(): void {
    if (!this.scene.mansionModel) {
      this.showMessage('Save Unavailable', 'Wait for the mansion to finish loading.');
      return;
    }
    if (!this.saveStore.save(this.createSaveData())) {
      this.showMessage('Save Failed', 'Browser storage is unavailable or the game state is invalid.');
      return;
    }
    this.showMessage('Game Saved', 'Progress saved in this browser.');
  }

  private loadGame(): void {
    const result = this.saveStore.load();
    if (result.status === 'missing') {
      this.showMessage('No Save Found', 'Save a game before loading.');
      return;
    }
    if (result.status === 'invalid') {
      this.showMessage('Save Could Not Load', 'The save is damaged or uses an unsupported version.');
      return;
    }
    if (result.status === 'unavailable') {
      this.showMessage('Load Unavailable', 'Browser storage could not be accessed.');
      return;
    }
    if (!this.restoreSaveData(result.data)) {
      this.showMessage('Load Failed', 'The save does not match the loaded mansion state.');
      return;
    }
    this.showMessage('Game Loaded', 'Saved progress restored.');
  }

  private startNewGame(): void {
    if (!window.confirm('Start a new game and delete the saved progress?')) return;
    if (!this.saveStore.clear()) {
      this.showMessage('New Game Failed', 'Browser storage could not clear the old save.');
      return;
    }
    window.location.reload();
  }

  private createSaveData(): GameSaveData {
    const position = !this.hiddenSpot && this.isSafeSavePosition(this.camera.position)
      ? { x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z }
      : null;
    const progress = this.puzzle.exportProgress();
    const checkpoint: CheckpointId = this.checkpointName === 'Storage Room' ? 'storage' : 'bedroom';
    return {
      version: 1,
      ...(this.prisonStart ? { layout: 'prison' as const } : {}),
      savedAt: Date.now(),
      player: {
        position,
        pitch: this.camera.rotation.x,
        yaw: this.camera.rotation.y,
      },
      inventory: [...this.inventory] as GameSaveData['inventory'],
      fuseInstalled: this.fuseInstalled,
      masterKeyOwned: this.inventory.has('Master Key'),
      puzzle: {
        difficulty: this.puzzle.getState().difficulty,
        solved: progress.solved,
        examinedClues: progress.examinedClues,
        attemptsUsed: progress.attemptsUsed,
      },
      checkpoint,
      lives: this.lives,
      stunCharges: this.stunCharges,
      doors: {
        bedroomOpen: progress.solved,
        mainExitOpen: this.endings.current === 'escape',
      },
      ending: this.endings.current,
    };
  }

  private restoreSaveData(data: GameSaveData): boolean {
    const model = this.scene.mansionModel;
    if (!model) return false;
    const checkpoints = model.userData.checkpoints as
      | { bedroom?: THREE.Vector3; storage?: THREE.Vector3 }
      | undefined;
    const checkpointPosition = data.checkpoint === 'storage'
      ? checkpoints?.storage
      : checkpoints?.bedroom;
    const doors = model.userData.modelDoors as THREE.Object3D[] | undefined;
    const bedroomDoor = doors?.find((door) => door.name === 'Bedroom Door');
    const mainExitDoor = doors?.find((door) => door.name === 'Main Exit Door');
    if (!checkpointPosition || !bedroomDoor || !mainExitDoor) return false;

    this.keypad.close();
    this.controls.setGameplayInputLocked(false);
    this.hiddenSpot = undefined;
    this.activeDoor = undefined;
    this.terminalOverlay?.remove();
    this.terminalOverlay = undefined;
    this.ended = false;
    this.inventory.clear();
    data.inventory.forEach((item) => this.inventory.add(item));
    for (const name of ['Fuse', 'Master Key', 'Flashlight', 'Stun Device']) {
      const item = model.getObjectByName(name);
      if (item) item.visible = !this.inventory.has(name);
    }
    this.flashlight.setOwned(this.inventory.has('Flashlight'));
    this.fuseInstalled = data.fuseInstalled;
    this.lives = data.lives;
    this.stunCharges = data.stunCharges;
    this.stunCooldown = 0;
    this.puzzle.setDifficulty(data.puzzle.difficulty);
    this.puzzle.restoreProgress({
      solved: data.puzzle.solved,
      examinedClues: data.puzzle.examinedClues,
      attemptsUsed: data.puzzle.attemptsUsed,
    });
    bedroomDoor.visible = !data.doors.bedroomOpen;
    const keypad = model.getObjectByName('Keypad');
    if (keypad && this.prisonStart) keypad.visible = bedroomDoor.visible;
    bedroomDoor.userData.isOpen = data.doors.bedroomOpen;
    this.collision.setModelDoorBlocking(bedroomDoor, !data.doors.bedroomOpen);
    mainExitDoor.visible = !data.doors.mainExitOpen;
    mainExitDoor.userData.isOpen = data.doors.mainExitOpen;
    this.collision.setModelDoorBlocking(mainExitDoor, !data.doors.mainExitOpen);
    bedroomDoor.userData.locked = !data.doors.bedroomOpen;
    this.checkpoint.copy(checkpointPosition);
    this.checkpointName = data.checkpoint === 'storage' ? 'Storage Room' : 'Bedroom';
    this.camera.position.copy(
      data.player.position && (data.layout === 'prison') === this.prisonStart &&
        this.isSafeSavePosition(data.player.position) &&
        this.collision.isModelPositionClear(new THREE.Vector3().copy(data.player.position))
        ? data.player.position
        : checkpointPosition,
    );
    this.player.setView(data.player.yaw, data.player.pitch);
    this.updateFloorIndicator();
    this.player.resetMotion();
    this.endings.restore(data.ending);

    if (this.puzzle.isSolved) {
      this.safeRespawnTime = 2.5;
      this.ghost?.activate();
      this.ghost?.resetNear(this.checkpoint);
    } else {
      this.ghost?.deactivate();
    }

    this.updateHud();
    if (this.endings.current === 'escape') this.showVictory();
    else if (this.lives === 0) this.showGameOver();
    return true;
  }

  private isSafeSavePosition(position: THREE.Vector3 | Vector3Save): boolean {
    const model = this.scene.mansionModel;
    const floors = model?.userData.floorHeights as number[] | undefined;
    const walkable = model?.userData.walkableSurfaces as THREE.Mesh[] | undefined;
    const maxX = this.prisonStart ? 55 : 4.7;
    const maxZ = this.prisonStart ? 30 : 5.7;
    if (!floors?.length || !walkable?.length ||
        Math.abs(position.x) > maxX ||
        Math.abs(position.z) > maxZ ||
        position.y < floors[0] + 1.0 || position.y > floors[floors.length - 1] + 2.5) {
      return false;
    }

    this.saveGroundRay.layers.enable(1);
    this.saveGroundRay.far = 0.55;
    this.saveGroundRay.set(
      new THREE.Vector3(position.x, position.y - 1.4, position.z),
      this.saveGroundDirection,
    );
    return this.saveGroundRay.intersectObjects(walkable, false).some((hit) =>
      hit.face && hit.face.normal.clone().transformDirection(hit.object.matrixWorld).y > 0.65 &&
      Math.abs(hit.point.y - (position.y - 1.65)) <= 0.35,
    );
  }

  private handlePlayerCaught(): void {
    this.lives -= 1;
    this.hiddenSpot = undefined;
    if (this.lives <= 0) {
      this.showGameOver();
      return;
    }
    this.returnToCheckpoint();
    this.showMessage('Caught', `You lost a life. ${this.lives} remaining.`);
    this.updateHud();
  }

  private returnToCheckpoint(): void {
    this.camera.position.copy(this.checkpoint);
    this.player.setView(this.prisonStart && this.checkpointName === 'Bedroom' ? Math.PI : 0);
    this.player.resetMotion();
    this.safeRespawnTime = 2.5;
    if (this.puzzle.isSolved) this.ghost?.resetNear(this.checkpoint);
    this.updateFloorIndicator();
  }

  private showGameOver(): void {
    if (this.ended) return;
    this.ended = true;
    const overlay = document.createElement('div');
    overlay.className = 'victory-overlay';
    overlay.innerHTML = '<section><h1>GAME OVER</h1><p>The house took its last chance.</p><button type="button">RETRY</button></section>';
    overlay.querySelector('button')?.addEventListener('click', () => this.startNewGame());
    this.terminalOverlay = overlay;
    document.body.append(overlay);
    this.controls.setGameplayInputLocked(true);
  }

  private showMessage(title: string, information: string): void {
    this.clueFeedback.show({ id: 'note', title, information, examined: true });
  }

  private showVictory(): void {
    if (this.ended) return;
    if (this.endings.current === 'none' &&
        !this.endings.completeEscape(this.fuseInstalled, this.inventory.has('Master Key'))) return;
    if (this.endings.current !== 'escape') return;
    this.ended = true;
    const overlay = document.createElement('div');
    overlay.className = 'victory-overlay';
    overlay.innerHTML = '<section><h1>YOU ESCAPED</h1><p>You survived the last night.</p><button type="button">PLAY AGAIN</button></section>';
    overlay.querySelector('button')?.addEventListener('click', () => this.startNewGame());
    this.terminalOverlay = overlay;
    document.body.append(overlay);
    this.controls.setGameplayInputLocked(true);
    this.saveStore.save(this.createSaveData());
  }

  private unlockActiveDoor(): void {
    const door = this.activeDoor;
    if (!door) return;
    // The GLB does not expose hinge pivots, so hide the unlocked leaf instead
    // of rotating it around an unverified origin.
    door.visible = false;
    const keypad = this.scene.mansionModel?.getObjectByName('Keypad');
    if (keypad && this.prisonStart) keypad.visible = false;
    door.userData.locked = false;
    door.userData.isOpen = true;
    this.collision.removeDoorFromModelCollision(door);
    this.ambience.playLatch();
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
