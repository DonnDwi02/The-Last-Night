import { RoomMap } from '../ui/RoomMap';
import { Hotbar, SLOT_COUNT } from '../ui/Hotbar';
import { Ambience } from '../systems/Ambience';
import * as THREE from 'three';
import { GAME_CONFIG } from '../config/GameConfig';
import { Controls } from '../game/Controls';
import { GamepadInput } from '../game/GamepadInput';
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
  GameSaveStore, KEY_IDS, type RingKey,
  type CheckpointId,
  type GameSaveData,
  type Vector3Save,
} from '../systems/GameSave';

export class Game {
  private readonly ambience = new Ambience();
  private readonly hud = document.createElement('aside');
  private readonly flashlight: FlashlightRig;
  private readonly saveGroundRay = new THREE.Raycaster();
  private readonly dropGroundRay = new THREE.Raycaster();
  private readonly saveGroundDirection = new THREE.Vector3(0, -1, 0);
  private readonly dropDirection = new THREE.Vector3(0, -1, 0);
  private readonly dropForward = new THREE.Vector3();
  private readonly roomMap = new RoomMap();
  private readonly handItems = new Map<string, THREE.Object3D>();
  private readonly hotbar = new Hotbar(index => {
    if (this.ended) return;
    this.activeSlot = index;
    this.updateHud();
    if (!this.controls.isLocked) this.controls.pointerLock.lock();
  });
  private activeSlot = 0;
  private threat = 0;
  private readonly keys = new Set<RingKey>();
  private readonly inventory = new Set<string>();
  private readonly saveStore = new GameSaveStore();
  private checkpoint = new THREE.Vector3(-3.55, 2.2, 2.05);
  private checkpointName = 'Bedroom';
  private currentFloorLabel = 'Floor 2';
  private fuseInstalled = false;
  private ended = false;
  private readonly endings = new EndingSystem();
  private readonly enemies: GhostAI[] = [];
  private lives = 3;
  private stunCharges = 0;
  private stunCooldown = 0;
  private hiddenSpot: THREE.Object3D | undefined;
  private safeRespawnTime = 0;
  private readonly scene: Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: Renderer;
  private readonly controls: Controls;
  private readonly pad = new GamepadInput();
  private padHints = false;
  private readonly padMenu = document.createElement('dialog');
  private menuIndex = 0;
  private readonly player: Player;
  private readonly collision: CollisionSystem;
  private readonly keypad: KeypadUI;
  private readonly interactionPrompt: InteractionPrompt;
  private readonly unregisterDoors: Array<() => void> = [];
  private readonly roomDoors: THREE.Object3D[] = [];
  private readonly opening = new Map<THREE.Object3D, { time: number; open: boolean }>();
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
    const preview = document.createElement('div');
    preview.className = 'mansion-preview';
    preview.setAttribute('role', 'status');
    preview.textContent = 'The Last Night • Entering the estate…';
    container.append(preview);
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
    container.append(this.hud, this.hotbar.element, this.roomMap.element);
    this.controls = new Controls(this.camera, this.renderer.instance.domElement);
    this.collision = new CollisionSystem(false);
    this.player = new Player(this.camera, this.controls, this.collision);
    this.interaction = new InteractionSystem(this.camera, 2.5,
      (ray, distance) => this.prisonStart && this.collision.blocksAim(ray, distance));
    this.puzzle = new PuzzleSystem();
    this.interactionPrompt = new InteractionPrompt();
    this.clueFeedback = new ClueFeedback();
    this.keypad = new KeypadUI(
      this.puzzle,
      (code) => {
        const result = this.puzzle.submitCode(code);
        if (result === 'correct') {
          this.unlockActiveDoor();
          this.enemies.forEach((enemy) => enemy.activate());
          this.showMessage(this.prisonStart ? 'Cell unlocked' : 'The Bedroom Unlocked', this.prisonStart ? 'Search the cells east of the crossing for the stair key.' : 'A sound moves somewhere in the hallway.');
          this.updateHud();
        }
        return result;
      },
      (locked) => this.controls.setGameplayInputLocked(locked),
    );
    void this.scene.modelReady.then((loaded) => {
      if (!loaded || !this.scene.mansionModel) {
        preview.textContent = 'Mansion failed to load. Refresh to try again.';
        return;
      }
      preview.remove();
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
      const child = new GhostAI(this.scene.mansionModel, (state) => {
        if (state === 'CHASE') this.showMessage('The Child', 'It saw you. Run or hide.');
      }, 'child', this.collision);
      const husband = new GhostAI(this.scene.mansionModel, (state) => {
        if (state === 'CHASE') this.showMessage('The Husband', 'He saw you. Run or hide.');
      }, 'husband', this.collision);
      this.enemies.push(child, husband);
      this.scene.instance.add(child.root, husband.root);
      this.registerModelInteractions();
      for (const name of ['Stun Device', 'Master Key', 'Fuse']) {
        const pickup = this.scene.mansionModel.getObjectByName(name);
        if (!pickup) continue;
        const prop = pickup.clone();
        prop.name = 'Held ' + name;
        prop.position.set(0.079, -0.066, -0.15);
        prop.scale.setScalar(0.26);
        if (name === 'Stun Device') prop.rotation.set(-0.78, Math.PI + 0.4, 0.12, 'YXZ');
        else prop.rotation.set(Math.PI / 2, 0, name === 'Master Key' ? 2.25 : 0.95, 'ZXY');
        prop.traverse(part => {
          if (!(part instanceof THREE.Mesh) || !(part.material instanceof THREE.MeshStandardMaterial)) return;
          part.material = part.material.clone();
          part.material.emissive.add(part.material.color.clone().multiplyScalar(0.38));
        });
        this.camera.add(prop);
        this.handItems.set(name, prop);
      }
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
    this.roomMap.element.remove();
    this.hotbar.element.remove();
    this.padMenu.remove();
    this.controls.dispose();
    this.renderer.instance.domElement.removeEventListener('click', this.ambience.start);
    document.removeEventListener('visibilitychange', this.updateAmbience);
    this.ambience.dispose();
    this.renderer.dispose();
  }

  private readonly updateAmbience = (): void => {
    this.ambience.update(this.camera.position.y < 0, this.ended || document.hidden, this.threat);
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

    if (this.scene.mansionModel) this.updateController();
    if (this.padMenu.open) {
      this.frameId = requestAnimationFrame(this.renderFrame);
      return;
    }

    for (const [door, motion] of this.opening) {
      motion.time = Math.min(1, motion.time + this.currentDeltaTime / 0.58);
      const progress = THREE.MathUtils.smootherstep(motion.time, 0, 1);
      const angle = door.userData.swing * (motion.open ? progress : 1 - progress);
      if (!this.collision.rotateDoor(door, angle, this.camera.position, this.enemies.filter(e=>e.root.visible).map(e=>e.root.position))) {
        // Reverse along the travelled arc instead of pushing the player.
        motion.open = !motion.open;
        motion.time = 1 - motion.time;
        this.showMessage('Door blocked', 'Step clear of the doorway.');
      } else if (motion.time === 1) {
        door.userData.isOpen = motion.open;
        this.opening.delete(door);
        this.ambience.playLatch();
      }
    }
    this.threat = this.hiddenSpot || this.safeRespawnTime > 0 || this.ended ? 0 :
      Math.max(0, ...this.enemies.map((enemy) => enemy.proximity(this.camera.position)));
    if (this.scene.warn(this.currentDeltaTime, this.threat)) this.ambience.knock();
    this.updateAmbience();
    if (this.ended) {
      this.renderer.render(this.scene.instance, this.camera);
      this.frameId = requestAnimationFrame(this.renderFrame);
      return;
    }

    const before = this.camera.position.clone();
    if (!this.hiddenSpot) this.player.update(this.currentDeltaTime);
    this.ambience.step(Math.hypot(before.x-this.camera.position.x,before.z-this.camera.position.z),this.controls.crouching,this.threat);
    const floors = this.scene.mansionModel?.userData.floorHeights as number[] | undefined;
    if (floors?.length && this.camera.position.y < floors[0] - 2) {
      this.returnToCheckpoint();
      this.showMessage('Back at checkpoint', 'You fell outside the playable area.');
    }
    this.updateFloorIndicator();
    this.scene.updateEffects(this.currentDeltaTime, this.camera.position);
    this.updateStorageCheckpoint();
    this.safeRespawnTime = Math.max(0, this.safeRespawnTime - this.currentDeltaTime);
    if (this.controls.isLocked && this.safeRespawnTime === 0) {
      for (const enemy of this.enemies) {
        const result = enemy.update(
          this.currentDeltaTime,
          this.camera.position,
          this.controls.sprinting,
          this.controls.crouching,
          this.hiddenSpot !== undefined,
        );
        if (result.alerted && enemy.currentState === 'INVESTIGATE') {
          this.showMessage('Noise Heard', `${enemy.root.name} is investigating your footsteps.`);
        }
        if (result.caught) { this.handlePlayerCaught(); break; }
      }
    }
    this.stunCooldown = Math.max(0, this.stunCooldown - this.currentDeltaTime);
    const interactionTarget = this.hiddenSpot ? undefined : this.interaction.update();
    this.interactionPrompt.update(interactionTarget, !!this.hiddenSpot, this.pad.active);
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
    const selected = this.controls.consumeSlot();
    if (selected !== undefined) {
      this.activeSlot = selected;
      this.updateHud();
    }
    if (this.controls.consumeFlashlightPressed() && this.inventory.has('Flashlight')) {
      this.activeSlot = [...this.inventory].indexOf('Flashlight');
      this.flashlight.toggle();
      this.updateHud();
    }
    if (this.controls.consumeStunPressed()) {
      if (!this.inventory.has('Stun Device')) {
        this.showMessage('Stun Device', 'Check the last cell in the west wing.');
      } else if (this.stunCooldown > 0) {
        this.showMessage('Stun Device Cooling', `${this.stunCooldown.toFixed(0)} seconds until ready.`);
      } else if (this.stunCharges > 0) {
        const distance = (enemy: GhostAI) => enemy.distanceToPlayer(this.camera.position, this.controls.crouching);
        const nearestEnemy = [...this.enemies].sort((a,b) => distance(a) - distance(b))[0];
        if (!this.hiddenSpot && nearestEnemy?.stun(this.camera.position, this.controls.crouching)) {
          this.activeSlot = [...this.inventory].indexOf('Stun Device');
          this.stunCharges -= 1;
          this.stunCooldown = 8;
          this.showMessage('Enemy Stunned', 'The nearby enemy is stopped briefly. Keep moving.');
          this.updateHud();
        } else {
          this.showMessage('Stun Device', 'Move within 3.2 m with a clear view of the enemy.');
        }
      } else {
        this.showMessage('Stun Device Empty', 'No charges remain.');
      }
    }
    if (this.controls.consumeDropPressed()) this.dropSelectedItem();
    this.renderer.render(this.scene.instance, this.camera);
    this.frameId = requestAnimationFrame(this.renderFrame);
  };

  private setFuseInstalled(installed: boolean): void {
    this.fuseInstalled = installed;
    const indicator = this.scene.mansionModel?.getObjectByName('Panel indicator');
    if (indicator instanceof THREE.Mesh) indicator.material.color.setHex(installed ? 0x94d9aa : 0xe95b36);
  }

  private dropSelectedItem(): void {
    const items = [...this.inventory];
    const name = items[this.activeSlot];
    if (!name) {
      this.showMessage('Inventory Empty', 'Select an item before dropping it.');
      return;
    }
    if (name === 'Master Key' && this.camera.position.x > 12 && this.camera.position.y > 5 && this.camera.position.z > -2) {
      this.showMessage('Keep the key', 'Leave the archive before dropping its key.');
      return;
    }
    if (name === 'Fuse' && this.fuseInstalled) {
      this.showMessage('Fuse Installed', 'The installed Fuse cannot be removed.');
      return;
    }

    const item = this.scene.mansionModel?.getObjectByName(name);
    const parent = item?.parent;
    const surfaces = this.scene.mansionModel?.userData.walkableSurfaces as THREE.Mesh[] | undefined;
    if (!item || !parent || !surfaces?.length) {
      this.showMessage('Cannot Drop Item', 'There is no safe place to drop this item.');
      return;
    }

    this.camera.getWorldDirection(this.dropForward);
    this.dropForward.y = 0;
    if (this.dropForward.lengthSq() < 0.001) {
      this.showMessage('Cannot Drop Item', 'There is no safe place to drop this item.');
      return;
    }
    this.dropForward.normalize();
    const x = this.camera.position.x + this.dropForward.x * 0.85;
    const z = this.camera.position.z + this.dropForward.z * 0.85;
    this.dropGroundRay.layers.enable(1);
    this.dropGroundRay.far = 5;
    this.dropGroundRay.set(new THREE.Vector3(x, this.camera.position.y, z), this.dropDirection);
    const floor = this.dropGroundRay.intersectObjects(surfaces, false).find(hit =>
      hit.face && hit.face.normal.clone().transformDirection(hit.object.matrixWorld).y > 0.65);
    if (!floor || Math.abs(floor.point.y - this.camera.position.y + (this.controls.crouching ? 1.05 : 1.65)) > 0.4 ||
        this.collision.blocksAim(new THREE.Ray(this.camera.position,this.dropForward),0.9)) {
      this.showMessage('Cannot Drop Item', 'There is no safe place to drop this item.');
      return;
    }

    const playerPosition = new THREE.Vector3(x, floor.point.y + 1.65, z);
    if (!this.isSafeSavePosition(playerPosition) || !this.collision.isModelPositionClear(playerPosition)) {
      this.showMessage('Cannot Drop Item', 'The space ahead is blocked.');
      return;
    }

    item.updateWorldMatrix(true, false);
    parent.updateWorldMatrix(true, false);
    const dropPosition = new THREE.Vector3(x, floor.point.y + (name === "Master Key" ? 0.018 : name === "Fuse" ? 0.059 : 0.082), z);
    item.position.copy(parent.worldToLocal(dropPosition));
    item.visible = true;
    if (name === 'Stun Device') item.userData.stunCharges = this.stunCharges;
    this.inventory.delete(name);
    if (name === 'Flashlight') this.flashlight.setOwned(false);
    this.activeSlot = Math.min(this.activeSlot, Math.max(0, this.inventory.size - 1));
    this.showMessage('Item Dropped', `${name} dropped nearby. Press E to pick it up again.`);
    this.updateHud();
  }

  private setRoomOpen(door: THREE.Object3D, open: boolean): void {
    this.opening.delete(door);
    door.userData.isOpen = open;
    this.collision.rotateDoor(door, open ? door.userData.swing : 0);
  }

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
      if (door.userData.roomDoor) {
        this.roomDoors.push(door);
        const motion = this.opening;

        this.unregisterDoors.push(this.interaction.register({
          object: door,
          get prompt() { return motion.has(door) ? door.name : 'E • ' + (door.userData.isOpen ? 'Close ' : 'Open ') + door.name; },
          onInteract: () => {
            if (this.opening.has(door)) return;
            if (door.userData.isOpen) {
              this.opening.set(door, { time: 0, open: false });
              return;
            }
            const key = door.userData.key;
            const insideArchive = key === 'Master Key' && this.camera.position.x > 13 && this.camera.position.z > -1;
            if (key && !insideArchive && !this.inventory.has(key) && !this.keys.has(key)) {
              this.showMessage('Locked - ' + key, this.keyHint(key));
              this.ambience.knock();
              return;
            }
            this.opening.set(door, { time: 0, open: true });
            this.ambience.playLatch();
            if (door.userData.key === 'Master Key') {
              this.showMessage('A ledger lies open', 'Every name is crossed out. The last line is still wet.');
              this.scene.disturbLight();
              this.ambience.knock();
            }
          },
        }));
        continue;
      }
      const unregister = this.interaction.register({
        object: door,
        prompt: door.name === 'Bedroom Door'
          ? 'Press E to Use Keypad'
          : 'Press E to Use Main Gate',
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

    const ledger = this.findModelNode(/^Caretaker ledger$/);
    if (ledger) this.interaction.register({
      object: ledger, prompt: 'E • Read the caretaker’s log',
      onInteract: () => this.showMessage('14 October', 'The master kept the archive key in his private quarters. Look for ivory where guests ate.'),
    });

    for (const key of KEY_IDS) {
      const object = this.scene.mansionModel?.getObjectByName(key);
      if (!object) continue;
      this.interaction.register({object, prompt: 'E - Take ' + key, onInteract: () => {
        this.keys.add(key);
        object.visible = false;
        this.showMessage(key, 'Added to the key ring. Use it at the matching lock.');
        this.updateHud();
      }});
    }
    for (const [name, hint] of [
      ['Panel note','The power socket is downstairs beside the front entrance.'],
      ['Archive note','Follow the east study to the archive. Check the wooden crates.'],
    ]) {
      const object = this.scene.mansionModel?.getObjectByName(name);
      if (object) this.interaction.register({object,prompt:'E - Read note',onInteract:()=>this.showMessage(name,hint)});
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
      item.userData.home = item.position.clone();
      this.interaction.register({
        object: item,
        prompt: 'E • Pick up ' + name,
        onInteract: () => {
          if (this.inventory.has(name) || this.inventory.size >= SLOT_COUNT) return;
          item.visible = false;
          this.inventory.add(name);
          this.activeSlot = this.inventory.size - 1;
          if (name === 'Flashlight') this.flashlight.setOwned(true);
          if (name === 'Stun Device') {
            this.stunCharges = typeof item.userData.stunCharges === 'number' ? item.userData.stunCharges : 3;
            delete item.userData.stunCharges;
          }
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
            this.showMessage('Fuse Panel', this.prisonStart ? 'The upstairs east archive holds the Fuse.' : 'Find the Fuse in the Living Room first.');
            return;
          }
          this.setFuseInstalled(true);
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
          this.showMessage('Hidden', this.pad.active ? 'Stay quiet. Press A to leave.' : 'Stay quiet. Press E to leave.');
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
    if (this.prisonStart) {
      this.ambience.knock();
      this.scene.disturbLight();
    }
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
      ? ['B1 · Prison', 'Courtyard', 'L1 · Mansion', 'L2 · Mansion'][floor - 1]
      : `Floor ${floor}`;
    if (this.prisonStart) this.roomMap.update(this.scene.mansionModel!, this.camera, label);
    if (label === this.currentFloorLabel) return;
    this.currentFloorLabel = label;
    this.updateHud();
  }

  private get prisonStart(): boolean {
    return this.scene.mansionModel?.userData.authoredMansion === true;
  }

  private keyHint(key: string): string {
    switch (key) {
      case 'Basement Key': return 'Search the cells east of the crossing.';
      case 'Ivory Key': return 'Downstairs, where guests gathered for supper.';
      case 'Cobalt Key': return 'Downstairs, near the old writing desks.';
      case 'Copper Key': return 'Downstairs, where the pots have gone cold.';
      default: return 'Search the private quarters in the west wing upstairs.';
    }
  }

  private prisonObjective(): string {
    if (!this.puzzle.isSolved) return 'Unlock the cell • Find three clues';
    if (!this.keys.has('Basement Key')) return this.keyHint('Basement Key');
    if (this.camera.position.y < 0) return 'Take the prison stairs to the courtyard';
    if (!this.inventory.has('Master Key')) {
      return this.keyHint(this.keys.has('Ivory Key') ? 'Master Key' : 'Ivory Key');
    }
    if (!this.inventory.has('Fuse') && !this.fuseInstalled) return 'L2 • Go through the east study. Search the archive crates.';
    return this.fuseInstalled ? 'Reach the gate at the end of the front path' : 'Install the Fuse by the L1 front door';
  }

  private updateController(): void {
    const pad = this.pad;
    pad.poll();
    if (pad.active !== this.padHints) {
      this.padHints = pad.active;
      if (pad.active) {
        if (this.controls.pointerLock.isLocked) this.controls.pointerLock.unlock();
        this.ambience.start();
      }
      this.updateHud();
    }
    if (!pad.active) return;
    if (this.padMenu.open) {
      const buttons = this.padMenu.querySelectorAll('button');
      if (pad.pressed(1) || pad.pressed(9)) this.padMenu.close();
      else if (pad.pressed(0)) buttons[this.menuIndex].click();
      else if (pad.dx || pad.dy) {
        this.menuIndex = (this.menuIndex + (pad.dy || pad.dx) + buttons.length) % buttons.length;
        buttons[this.menuIndex].focus();
      }
      return;
    }
    if (this.ended) {
      if (pad.pressed(0)) this.openPadMenu(true);
      return;
    }
    if (this.keypad.isOpen) {
      this.keypad.navigate(pad);
      return;
    }
    if (pad.pressed(9)) return this.openPadMenu();
    this.controls.useGamepad(pad, this.activeSlot, this.inventory.size);
    if (pad.lookX || pad.lookY) {
      const dt = this.currentDeltaTime;
      this.player.setView(this.camera.rotation.y - pad.lookX * 2.7 * dt,
        this.camera.rotation.x - pad.lookY * 2.1 * dt);
    }
  }

  private openPadMenu(confirmReset = false): void {
    const menu = this.padMenu;
    if (!menu.isConnected) {
      document.body.append(menu);
      menu.className = 'pad-menu';
      menu.onclose = () => this.controls.setGameplayInputLocked(this.ended);
    }
    this.controls.setGameplayInputLocked(true);
    this.menuIndex = 0;
    const title = document.createElement('h2');
    title.textContent = confirmReset ? 'Delete your save and start over?' : 'Paused';
    const action = (label: string, run?: () => void) => this.createHudButton(label, () => {
      menu.close();
      run?.();
    });
    menu.replaceChildren(title);
    if (confirmReset) {
      menu.append(action('Cancel'), action('Start over', () => this.resetGame()));
    } else {
      menu.append(action('Resume'), action('Save', () => this.saveGame()),
        action('Load', () => this.loadGame()), this.createHudButton('New Game', () => this.openPadMenu(true)));
    }
    const hint = document.createElement('small');
    hint.textContent = 'D-pad Move · A Select · B Back';
    menu.append(hint);
    if (!menu.open) menu.showModal();
    menu.querySelector('button')?.focus();
  }

  private updateHud(): void {
    const clues = this.puzzle.getState().cluesExamined;
    const items = [...this.inventory];
    const held = items[this.activeSlot];
    this.flashlight.model.visible = held === 'Flashlight';
    for (const [name, prop] of this.handItems) {
      prop.visible = name === held && !(name === 'Fuse' && this.fuseInstalled);
    }
    this.hotbar.render(items, this.activeSlot, this.stunCharges, this.flashlight.light.visible, this.fuseInstalled);
    this.hud.innerHTML = '';
    const title = document.createElement('strong');
    title.textContent = 'THE LAST NIGHT';
    const objective = document.createElement('span');
    objective.textContent = this.fuseInstalled
      ? 'Objective: Find the Master Key, then leave.'
      : 'Objective: Escape Bedroom • Find Fuse • Find Master Key';
    if (this.prisonStart) objective.textContent = 'Objective: ' + this.prisonObjective();
    const progress = document.createElement('span');
    progress.textContent = `${this.currentFloorLabel} • Clues: ${clues}/3 • Lives: ${this.lives} • Checkpoint: ${this.checkpointName}`;
    if (this.prisonStart) progress.textContent = progress.textContent.replace('Checkpoint: Bedroom', 'Checkpoint: Prison').replace('Checkpoint: Storage Room', 'Checkpoint: L2 landing');
    const controls = document.createElement('span');
    controls.textContent = this.pad.active
      ? 'LS Move • RS Look • A Interact • X Light • RT Stun • R3 Drop • LT/L3 Sprint • B Crouch • LB/RB Item • Start Menu'
      : '1–4 Select • E Interact • G Drop Item • F Light • Q Stun • Shift Sprint • C Crouch • Press a controller button to play';
    const saveActions = document.createElement('div');
    saveActions.className = 'game-save-actions';
    saveActions.append(
      this.createHudButton('Save', () => this.saveGame()),
      this.createHudButton('Load', () => this.loadGame()),
      this.createHudButton('New Game', () => this.startNewGame()),
    );
    this.hud.append(title, objective, progress);
    if (this.keys.size) {
      const ring = document.createElement('span');
      ring.textContent = 'Key ring - ' + [...this.keys].join(' / ');
      this.hud.append(ring);
    }
    this.hud.append(controls, saveActions);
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
    this.resetGame();
  }

  private resetGame(): void {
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
      activeSlot: this.activeSlot,
      ...(this.prisonStart ? {
        layout: 'prison' as const,
        keys: [...this.keys],
        openedRooms: this.roomDoors.filter(d => d.userData.isOpen).map(d => d.name),
      } : {}),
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
    this.keys.clear();
    // Previous saves had no stair gate or room locks. Allow the return trip.
    for (const key of data.keys ?? (data.puzzle.solved ? KEY_IDS : [])) this.keys.add(key);
    for (const key of KEY_IDS) {
      const object = model.getObjectByName(key);
      if (object) object.visible = !this.keys.has(key);
    }
    this.activeSlot = data.activeSlot ?? 0;
    data.inventory.forEach((item) => this.inventory.add(item));
    for (const name of ['Fuse', 'Master Key', 'Flashlight', 'Stun Device']) {
      const item = model.getObjectByName(name);
      if (item) {
        item.visible = !this.inventory.has(name);
        if (item.userData.home) item.position.copy(item.userData.home);
        delete item.userData.stunCharges;
      }
    }
    this.flashlight.setOwned(this.inventory.has('Flashlight'));
    this.setFuseInstalled(data.fuseInstalled);
    this.lives = data.lives;
    this.stunCharges = data.stunCharges;
    this.stunCooldown = 0;
    this.puzzle.setDifficulty(data.puzzle.difficulty);
    this.puzzle.restoreProgress({
      solved: data.puzzle.solved,
      examinedClues: data.puzzle.examinedClues,
      attemptsUsed: data.puzzle.attemptsUsed,
    });
    for (const door of this.roomDoors) {
      this.setRoomOpen(door, !!data.openedRooms?.includes(door.name));
    }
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
      this.enemies.forEach(enemy => enemy.restartPatrol());
    } else {
      this.enemies.forEach((enemy) => enemy.deactivate());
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
    const maxZ = this.prisonStart ? 35 : 5.7;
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
    if (this.puzzle.isSolved) this.enemies.forEach(enemy => enemy.restartPatrol());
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
    const modelDoors = this.scene.mansionModel?.userData.modelDoors as THREE.Object3D[] | undefined;
    // Keep the solved-code path resilient if the active interaction target was
    // cleared (for example after restoring a saved puzzle state).
    const door = this.activeDoor ?? modelDoors?.find((candidate) =>
      candidate.name === 'Bedroom Door' && candidate.userData.isBedroomDoor === true,
    );
    if (!door) return;
    // The GLB does not expose hinge pivots, so hide the unlocked leaf instead
    // of rotating it around an unverified origin.
    door.visible = false;
    door.updateWorldMatrix(true, true);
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
