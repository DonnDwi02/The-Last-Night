import { prepareExploration, relayOrder, showRelay } from '../world/Exploration';
import { SearchFurniture } from '../world/SearchFurniture';
import { droppedItemArea, RoomMap } from '../ui/RoomMap';
import { documents, journalEntries, showJournal } from '../ui/Journal';
import { showInventory } from '../ui/Inventory';
import { objectiveText, type StatusEffect } from '../ui/ObjectiveTracker';
import { bindGuardSounds } from '../systems/GuardSounds';
import { GameplayEvents } from './GameplayEvents';
import { Hotbar, SLOT_COUNT } from '../ui/Hotbar';
import { Ambience, type SoundArea, type Alert } from '../systems/Ambience';
import * as THREE from 'three';
import { GAME_CONFIG } from '../config/GameConfig';
import { Controls } from '../game/Controls';
import { StoryScene } from '../game/StoryScene';
import { GamepadInput } from '../game/GamepadInput';
import { StunPulse } from '../game/StunPulse';
import { Player } from '../game/Player';
import { FlashlightRig } from '../game/FlashlightRig';
import { CollisionSystem } from '../systems/Collision';
import { InteractionSystem } from '../systems/Interaction';
import { PuzzleSystem } from '../systems/Puzzle';
import { EndingSystem } from '../systems/Ending';
import { GhostAI, GHOST_DIFFICULTY } from '../systems/GhostAI';
import { Renderer } from './Renderer';
import { Scene } from '../world/Scene';
import { KeypadUI } from '../ui/KeypadUI';
import { readSettings, previewPreferences, storeSettings, difficulties, type Settings } from '../ui/Settings';
import { SettingsMenu, type SettingsHost } from '../ui/SettingsMenu';
import { guide, slotLabels } from '../ui/ControlGuide';
import { keyLabel, padLabel } from '../game/Bindings';
import { MainMenu } from '../ui/MainMenu';
import { InteractionPrompt } from '../ui/InteractionPrompt';
import { ClueFeedback } from '../ui/ClueFeedback';
import { checkpointName as checkpointLabel, itemName, keyName, roomName } from '../ui/PlayerText';
import type { PuzzleClueId } from '../systems/Puzzle';
import {
  GameSaveStore, KEY_IDS, INVENTORY_ITEMS, validateGameSave, type RingKey,
  startingLives, RESTART_SECONDS,
  type CheckpointId,
  type GameSaveData,
  type Vector3Save,
} from '../systems/GameSave';

type MenuPage = 'help' | 'journal' | 'pause' | 'settings' | 'inventory' | 'return' | 'reset' | 'load' | 'restart';

interface BootLaunch {
  readonly save: GameSaveData | undefined;
  readonly usingPad: boolean;
  readonly settings: Settings;
  readonly onReady: () => void;
  readonly onLoadError: () => void;
}

function doorAngle(door: THREE.Object3D, motion: {time: number; open: boolean}): number {
  const progress = THREE.MathUtils.smootherstep(motion.time, 0, 1);
  return door.userData.swing * (motion.open ? progress : 1 - progress);
}

function overlapsDrop(point: THREE.Vector3, occupied: readonly THREE.Vector3[]): boolean {
  return occupied.some(other => Math.abs(other.y - point.y) < 0.45 &&
    Math.hypot(other.x - point.x, other.z - point.z) < 0.48);
}

function dropHeight(name: string): number {
  return name === 'Master Key' ? 0.018 : name === 'Fuse' ? 0.059 : 0.082;
}

function showStartupRetry(preview: HTMLDivElement, heading: string, explanation: string): void {
  preview.classList.add('mansion-preview-error');
  preview.setAttribute('role', 'alert');
  const panel = document.createElement('section');
  panel.className = 'startup-error-panel';
  const title = document.createElement('h1');
  title.textContent = heading;
  const detail = document.createElement('p');
  detail.textContent = explanation;
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.textContent = 'Coba Lagi';
  retry.addEventListener('click', () => window.location.reload());
  panel.append(title, detail, retry);
  preview.replaceChildren(panel);
  retry.focus();
}

// Both archive entrances require this key from outside.
function locksKeyInsideArchive(name: string, point: Vector3Save): boolean {
  return name === 'Master Key' && point.x > 13 && point.y > 4.5 && point.z > -1;
}

export class Game {
  readonly events = new GameplayEvents();
  private menuPage: MenuPage = 'pause';
  private readonly settings = readSettings();
  private newGameDifficulty = this.settings.difficulty;
  private editor?: SettingsMenu;
  private readonly preferences: SettingsHost = {
    values: this.settings,
    preview: values => {
      this.controls.pointerLock.pointerSpeed = values.sensitivity / 100;
      previewPreferences(values, this.ambience);
    },
    apply: values => {
      // The button confirming Apply may become a menu direction in the new layout.
      if (this.settings.buttons !== values.buttons) this.pad.requireNeutral();
      Object.assign(this.settings, values);
      if (this.mainMenu) this.newGameDifficulty = values.difficulty;
      this.applyPreferences();
      this.updateHud();
      return storeSettings({ ...values, difficulty: this.newGameDifficulty });
    },
  };
  private readonly ambience = new Ambience();
  private readonly effectLabel = document.createElement('small');

  setStatusEffect(effect?: StatusEffect): void {
    this.effectLabel.textContent = effect ? effect.label + (effect.remainingSeconds === undefined
      ? '' : ' · ' + Math.ceil(effect.remainingSeconds) + ' dtk') : '';
  }

  private readonly gameplayUI = document.createElement('div');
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
    if (this.story || this.capture || this.ended || this.mainMenu || this.padMenu.open || this.keypad.isOpen || index >= this.inventory.size) return;
    this.activeSlot = index;
    this.updateHud();
    if (!this.controls.isLocked) this.controls.pointerLock.lock();
  });
  private activeSlot = 0;
  private threat = 0;
  private readonly warningEdge = document.createElement('div');
  private roomSoundDelay = 22;
  private readonly keys = new Set<RingKey>();
  private readonly foundDocuments = new Set<string>();
  private journalParent: 'inventory' | 'game' = 'game';
  private inspected = 0;
  private lastObjective = '';
  private readonly mapTargets = new Set<string>();
  private readonly inventory = new Set<string>();
  private readonly saveStore = new GameSaveStore();
  private checkpoint = new THREE.Vector3(-3.55, 2.2, 2.05);
  private checkpointName = 'Bedroom';
  private currentFloorLabel = '';
  private currentLevel: SoundArea | '' = '';
  private readonly menuHint = document.createElement('small');
  private fuseInstalled = false;
  private relay: THREE.Mesh[] = [];
  private relayStep = 0;
  private ended = false;
  private readonly endings = new EndingSystem();
  private readonly furniture: SearchFurniture[] = [];
  private capture?: {
    elapsed: number; enemy: GhostAI; start: THREE.Quaternion; eye: THREE.Vector3;
    yaw: number; turn: number; zoom: number; filter: string; eyeHeight: number; pauseAfter?: boolean;
  };
  private knockout?: { elapsed: number; filter: string; pauseAfter: boolean; respawned: boolean };
  private readonly enemies: GhostAI[] = [];
  private lives = 3;
  private stunCharges = 0;
  private stunCooldown = 0;
  private stunPulse?: StunPulse;
  private restartCooldown = 0;
  private lastGrounded?: THREE.Vector3;
  private hiddenSpot: THREE.Object3D | undefined;
  private hideMotion?: {
    readonly from: THREE.Vector3;
    readonly to: THREE.Vector3;
    readonly fromYaw: number;
    readonly toYaw: number;
    readonly fromPitch: number;
    readonly toPitch: number;
    readonly entering: boolean;
    elapsed: number;
  };
  private hideReturnView?: { yaw: number; pitch: number };
  private safeRespawnTime = 0;
  private readonly scene: Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: Renderer;
  private readonly controls: Controls;
  private readonly pad = new GamepadInput();
  private mainMenu?: MainMenu;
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
  private story?: StoryScene;
  private archiveRecordShown = false;
  private running = false;
  private currentDeltaTime = 0;
  private waitingForBootLaunch = false;
  private readonly bootLaunch?: BootLaunch;

  constructor(container: HTMLElement, bootLaunch?: BootLaunch) {
    this.bootLaunch = bootLaunch;
    if (bootLaunch) Object.assign(this.settings, bootLaunch.settings);
    this.newGameDifficulty = this.settings.difficulty;
    const preview = document.createElement('div');
    preview.className = 'mansion-preview';
    preview.setAttribute('role', 'status');
    preview.textContent = 'Memuat mansion…';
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
    // The same array is populated after the model loads. stop() clears the bus.
    bindGuardSounds(this.events, this.enemies);
    this.renderer = new Renderer(container, this.camera);
    document.addEventListener('visibilitychange', this.updateAmbience);
    this.hud.className = 'game-hud';
    this.warningEdge.className = 'ghost-warning';
    this.warningEdge.hidden = true;
    this.warningEdge.setAttribute('aria-hidden', 'true');
    this.gameplayUI.className = 'gameplay-ui';
    this.gameplayUI.append(this.hud, this.hotbar.element, this.roomMap.element, this.warningEdge);
    container.append(this.gameplayUI);
    this.controls = new Controls(this.camera, this.renderer.instance.domElement, () => {
      if (this.running && this.scene.mansionModel && !this.ended && !this.keypad.isOpen &&
          !this.padMenu.open && !this.pad.active) this.openPadMenu();
    }, code => {
      if (!this.running || !this.scene.mansionModel || this.ended || this.capture || this.mainMenu ||
          this.padMenu.open || this.keypad.isOpen) return;
      if (code === 'KeyM') this.roomMap.toggleSize();
      else this.openPadMenu(code === 'KeyJ' ? 'journal' : 'inventory');
    });
    window.addEventListener('keydown', this.onMenuKey);
    this.collision = new CollisionSystem(false);
    this.player = new Player(this.camera, this.controls, this.collision);
    this.interaction = new InteractionSystem(this.camera, 2.5,
      (ray, distance) => this.prisonStart && this.blocksInteraction(ray, distance));
    this.puzzle = new PuzzleSystem();
    this.applySettings();
    this.interactionPrompt = new InteractionPrompt(this.gameplayUI);
    this.clueFeedback = new ClueFeedback(this.gameplayUI);
    let restorePointerAfterKeypad = false;
    this.keypad = new KeypadUI(
      this.puzzle,
      (code) => {
        const result = this.puzzle.submitCode(code);
        this.events.emit({ type: 'keypad', result });
        if (result === 'correct') {
          this.unlockActiveDoor();
          this.enemies.forEach((enemy) => enemy.activate());
          this.showMessage(this.prisonStart ? 'Pintu Sel Terbuka' : 'Pintu Kamar Terbuka', this.prisonStart ? this.keyHint('Basement Key') : 'Ada suara bergerak di lorong.');
          this.updateHud();
        }
        return result;
      },
      (locked) => {
        if (locked) restorePointerAfterKeypad = this.controls.pointerLock.isLocked;
        else this.pad.requireNeutral();
        this.controls.setGameplayInputLocked(locked);
        if (!locked && restorePointerAfterKeypad && this.running && !this.ended &&
            !this.mainMenu && !this.padMenu.open && !this.pad.active && !this.controls.isLocked) {
          this.controls.pointerLock.lock();
        }
      },
    );
    void this.scene.modelReady.then(async (loaded) => {
      if (!this.running) return;
      if (!loaded || !this.scene.mansionModel) {
        showStartupRetry(preview, 'File mansion gagal dimuat', 'Periksa koneksi atau file permainan, lalu coba muat ulang. Data simpanan tidak dihapus.');
        this.bootLaunch?.onLoadError();
        return;
      }
      preview.textContent = 'Menyiapkan permainan…';
      // Let the browser paint this real phase before synchronous gameplay setup.
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      if (!this.running) return;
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
      this.relay = prepareExploration(this.scene.mansionModel);
      this.collision.setModelRoot(this.scene.mansionModel);
      const initial = this.safeCheckpoint(this.checkpoint);
      if (!initial) {
        this.showMessage('Sel tidak dapat diakses', 'Titik awal terhalang. Muat ulang permainan.');
        if (this.bootLaunch) {
          showStartupRetry(preview, 'Titik awal terhalang', 'Posisi awal tidak dapat dipakai. Coba muat ulang permainan.');
          this.bootLaunch.onLoadError();
        }
        return;
      }
      this.camera.position.copy(initial);
      this.checkpoint.copy(initial);
      // A resumed chase needs both guards immediately. Otherwise use the intro
      // to fetch their models instead of competing with the menu for bandwidth.
      const saved = this.saveStore.load();
      const deferModels = !(saved.status === 'ok' && saved.data.ending === 'none' &&
        saved.data.lives > 0 && saved.data.puzzle.solved);
      const child = new GhostAI(this.scene.mansionModel, (state) => {
        this.events.emit({ type: 'enemy', enemy: 'child', state });
        if (state === 'CHASE') this.showMessage('Child Slendrina', 'Dia melihatmu. Lari atau bersembunyi.');
      }, 'child', this.collision, deferModels);
      const husband = new GhostAI(this.scene.mansionModel, (state) => {
        this.events.emit({ type: 'enemy', enemy: 'husband', state });
        if (state === 'CHASE') this.showMessage('Slendrinas Husband', 'Dia melihatmu. Lari atau bersembunyi.');
      }, 'husband', this.collision, deferModels);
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
        if (name === 'Stun Device') this.stunPulse = new StunPulse(prop, this.scene.instance);
      }
      this.updateFloorIndicator();
      this.updateHud();
      preview.remove();
      if (this.bootLaunch) {
        this.waitingForBootLaunch = true;
        this.bootLaunch.onReady();
      } else {
        this.openMainMenu();
        this.frameId = requestAnimationFrame(this.renderFrame);
      }
    });
  }

  private applyPreferences(): void {
    this.preferences.preview(this.settings);
    this.controls.invertMouse = this.settings.invertMouse;
    this.controls.setBindings(this.settings.keyboard, this.settings.toggleCrouch);
    this.controls.touch?.setLayout(this.settings.touchLayout);
    this.pad.buttons = this.settings.buttons;
    this.pad.swapSticks = this.settings.swapSticks;
    this.pad.deadzone = this.settings.deadzone / 100;
    this.renderer.configure?.(this.settings, this.scene.instance);
  }

  private applySettings(): void {
    this.applyPreferences();
    const { difficulty } = this.settings;
    const previous = this.puzzle.getState().difficulty;
    this.puzzle.changeDifficulty(difficulty);
    const active = this.puzzle.getState().difficulty;
    this.settings.difficulty = active;
    this.enemies.forEach(enemy => enemy.setDifficulty(active));
    if (active !== previous) this.events.emit({ type: 'difficulty', difficulty: active });
  }

  private openMainMenu(): void {
    this.controls.setGameplayInputLocked(true);
    this.pad.poll();
    this.mainMenu = new MainMenu(this.saveStore, (save, usingPad) => this.launch(save, usingPad), this.preferences);
    // Let the menu handle Start/Continue before retrying blocked playback.
    window.addEventListener('click', this.ambience.unlock);
    window.addEventListener('keydown', this.ambience.unlock, true);
  }

  private launch(save: GameSaveData | undefined, usingPad: boolean): boolean {
    if (!save || save.ending === 'none') this.enemies.forEach(enemy => enemy.loadModel());
    if (save && !this.restoreSaveData(save)) return false;
    if (!save) {
      this.lives = startingLives[this.settings.difficulty];
      this.applySettings();
      this.updateHud();
    }
    this.mainMenu?.dispose();
    this.mainMenu = undefined;
    this.previousFrameTime = 0;
    if (!this.ended) this.ambience.start(this.soundArea);
    this.pad.requireNeutral();
    this.pad.active = usingPad;
    if (!save) this.beginStory('intro');
    else if (!this.ended) this.enterPlay(usingPad);
    else this.terminalOverlay?.querySelector('button')?.focus();
    return true;
  }

  private enterPlay(usingPad: boolean): void {
    this.previousFrameTime = 0;
    this.gameplayUI.hidden = false;
    this.pad.requireNeutral();
    this.pad.active = usingPad;
    this.puzzle.setPaused(false);
    this.controls.setGameplayInputLocked(false);
    if (!usingPad && !this.controls.touch) this.renderer.instance.domElement.click();
  }

  private beginStory(kind: 'intro' | 'escape'): void {
    if (this.story || (kind === 'escape' && (!this.ended || this.endings.current !== 'escape'))) return;
    this.gameplayUI.hidden = true;
    this.controls.setGameplayInputLocked(true);
    this.pad.requireNeutral();
    this.puzzle.setPaused(true);
    this.interactionPrompt.setAiming(false, false);
    this.interactionPrompt.update(undefined);
    this.clueFeedback.clear();
    this.warningEdge.hidden = true;
    if (kind === 'escape') {
      this.flashlight.model.visible = this.flashlight.light.visible = false;
      for (const prop of this.handItems.values()) prop.visible = false;
      this.stunPulse?.cancel();
    }
    // Select the local lights at the gameplay position, before the opening insert.
    this.scene.updateEffects(0, this.camera.position, true);
    this.story = new StoryScene(kind, this.camera, this.scene.instance, this.scene.mansionModel!,
      this.ambience, this.settings.reducedMotion, usingPad => {
        this.story?.dispose();
        this.story = undefined;
        this.pad.requireNeutral();
        if (kind === 'intro') this.enterPlay(usingPad);
        else this.showResults();
      }, this.renderer.instance, this.enemies.find(enemy => enemy.modelKind === 'husband')?.root);
  }

  get deltaTime(): number {
    return this.currentDeltaTime;
  }

  startFromBoot(): boolean {
    const launch = this.bootLaunch;
    if (!launch || !this.waitingForBootLaunch) return false;
    // Boot uses a separate menu pad. Consume its held confirmation before Lewati.
    this.pad.poll();
    if (!this.launch(launch.save, launch.usingPad)) return false;
    this.waitingForBootLaunch = false;
    this.frameId = requestAnimationFrame(this.renderFrame);
    return true;
  }

  start(): void {
    if (this.running) {
      return;
    }

    this.running = true;
    if (!this.scene.mansionModel) this.controls.setGameplayInputLocked(true);
    this.previousFrameTime = 0;
    if (this.scene.mansionModel) this.frameId = requestAnimationFrame(this.renderFrame);
  }

  stop(): void {
    if (!this.running) {
      return;
    }

    this.running = false;
    this.story?.dispose();
    this.story = undefined;
    this.editor?.dispose();
    this.mainMenu?.dispose();
    this.mainMenu = undefined;
    if (this.frameId !== undefined) {
      cancelAnimationFrame(this.frameId);
      this.frameId = undefined;
    }
    this.interaction.clear();
    for (const unregister of this.unregisterDoors) unregister();
    this.keypad.dispose();
    this.interactionPrompt.dispose();
    this.clueFeedback.dispose();
    this.gameplayUI.remove();
    window.removeEventListener('keydown', this.onMenuKey);
    this.padMenu.remove();
    this.controls.dispose();
    document.removeEventListener('visibilitychange', this.updateAmbience);
    window.removeEventListener('click', this.ambience.unlock);
    window.removeEventListener('keydown', this.ambience.unlock, true);
    this.ambience.dispose();
    this.stunPulse?.dispose();
    this.events.clear();
    this.renderer.dispose();
  }

  private get soundArea(): SoundArea {
    return this.currentLevel || (this.camera.position.y < 0 ? 'B1' : 'L1');
  }

  private soundPan(source: THREE.Vector3): number {
    const dx = source.x - this.camera.position.x, dz = source.z - this.camera.position.z;
    const yaw = this.camera.rotation.y;
    return (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / (Math.hypot(dx,dz) || 1);
  }

  private updateRoomSound(dt: number): void {
    if (this.threat > 0 || this.scene.warningActive || this.enemies.some(enemy =>
      enemy.root.visible && ['CHASE','SEARCH','INVESTIGATE'].includes(enemy.currentState))) {
      this.roomSoundDelay = Math.max(12, this.roomSoundDelay);
      return;
    }
    if (document.hidden || this.hiddenSpot || this.keypad.isOpen || !this.controls.isLocked ||
        this.soundArea === 'courtyard') return;
    this.roomSoundDelay -= dt;
    if (this.roomSoundDelay > 0) return;
    this.roomSoundDelay = 28 + Math.random() * 24;
    // Cell plumbing, the entrance clock and the papers in the east archive.
    const source = this.soundArea === 'B1' ? new THREE.Vector3(-3,-3,3.5) :
      this.soundArea === 'L1' ? new THREE.Vector3(-2.3,2.8,6.4) : new THREE.Vector3(15,6,2);
    const distance = source.distanceTo(this.camera.position);
    if (distance < 22) this.ambience.distantSound(this.soundArea, this.soundPan(source), distance);
  }

  private readonly updateAmbience = (): void => {
    if (this.story) this.previousFrameTime = 0;
    let alert: Alert = 'calm';
    for (const enemy of this.enemies) {
      if (!enemy.root.visible || this.safeRespawnTime > 0) continue;
      if (enemy.currentState === 'CHASE') {
        alert = 'chase';
        break;
      }
      if ((enemy.currentState === 'INVESTIGATE' || enemy.currentState === 'SEARCH') &&
          enemy.proximity(this.camera.position) > 0) alert = 'search';
    }
    this.ambience.update(this.soundArea, this.ended || this.padMenu.open || document.hidden, this.threat, alert);
  };

  private readonly renderFrame = (time: number): void => {
    if (!this.running) {
      return;
    }

    if (this.waitingForBootLaunch) {
      this.frameId = undefined;
      return;
    }

    if (!this.scene.mansionModel || this.mainMenu) {
      this.interactionPrompt.setAiming(false, false);
      if (this.mainMenu) {
        this.pad.poll();
        this.mainMenu.navigate(this.pad);
      }
      this.frameId = requestAnimationFrame(this.renderFrame);
      return;
    }

    const elapsed = this.previousFrameTime === 0 ? 0 : (time - this.previousFrameTime) / 1000;
    this.currentDeltaTime = Math.min(elapsed, 0.1);
    this.previousFrameTime = time;

    if (this.story) {
      const story = this.story;
      this.pad.poll();
      if (this.pad.pressed(0)) story.confirm(true);
      else if (!document.hidden) story.update(elapsed);
      if (this.story) this.renderer.render(this.scene.instance, this.camera, time);
      this.frameId = requestAnimationFrame(this.renderFrame);
      return;
    }

    if (this.capture) {
      this.pad.poll();
      if (this.pad.pressed(9)) this.capture.pauseAfter = true;
      this.animateCapture(this.currentDeltaTime);
      this.renderer.render(this.scene.instance, this.camera, time);
      this.frameId = requestAnimationFrame(this.renderFrame);
      return;
    }
    if (this.knockout) {
      const knockout = this.knockout;
      if (!document.hidden) knockout.elapsed += this.currentDeltaTime;
      if (!knockout.respawned && knockout.elapsed >= 0.72) {
        knockout.respawned = true;
        this.returnToCheckpoint('caught');
      }
      if (knockout.respawned) {
        const progress = THREE.MathUtils.smoothstep(knockout.elapsed - 0.72, 0, 0.55);
        this.renderer.instance.domElement.style.filter =
          'brightness(' + THREE.MathUtils.clamp(progress, 0, 1) + ')';
        if (knockout.elapsed >= 1.27) {
          this.renderer.instance.domElement.style.filter = knockout.filter;
          this.knockout = undefined;
          this.controls.setGameplayInputLocked(this.padMenu.open);
          this.pad.requireNeutral();
          this.showMessage('Tertangkap', `Kamu kehilangan satu nyawa. Sisa ${this.lives}.`);
          if (knockout.pauseAfter && !this.ended && !this.padMenu.open) this.openPadMenu();
        }
      }
      this.renderer.render(this.scene.instance, this.camera, time);
      this.frameId = requestAnimationFrame(this.renderFrame);
      return;
    }
    const wasPaused = this.padMenu.open;
    this.updateController();
    if (wasPaused || this.padMenu.open || this.ended) {
      this.interactionPrompt.setAiming(false, false);
      this.currentDeltaTime = 0;
      if (this.padMenu.open && !this.ended) this.renderer.render(this.scene.instance, this.camera, time, true);
      this.frameId = requestAnimationFrame(this.renderFrame);
      return;
    }

    for (const unit of this.furniture) {
      const owned = this.keys.has(unit.key.name as RingKey) || this.inventory.has(unit.key.name);
      const x = unit.key.position.x, z = unit.key.position.z;
      unit.updateMotion(this.currentDeltaTime, owned);
      if (this.settings.keyMarkers && unit.key.name === 'Basement Key' &&
          (x !== unit.key.position.x || z !== unit.key.position.z)) this.roomMap.invalidate();
    }
    this.clueFeedback.update(this.currentDeltaTime);
    for (const [door, motion] of this.opening) {
      const previousTime = motion.time;
      motion.time = Math.min(1, motion.time + this.currentDeltaTime / 0.58);
      const angle = doorAngle(door, motion);
      if (!this.collision.rotateDoor(door, angle, this.camera.position, this.enemies.filter(e=>e.root.visible).map(e=>e.root.position))) {
        // Reverse along the travelled arc instead of pushing the player.
        motion.open = !motion.open;
        motion.time = 1 - previousTime;
        this.showMessage('Pintu Terhalang', 'Menjauhlah dari ambang pintu.');
      } else if (motion.time === 1) {
        door.userData.isOpen = motion.open;
        this.opening.delete(door);
        this.ambience.playLatch();
        this.updateHud();
      }
    }
    this.threat = 0;
    let closest: THREE.Vector3 | undefined;
    if (!this.hiddenSpot && this.safeRespawnTime <= 0 && !this.ended) {
      for (const enemy of this.enemies) {
        const proximity = enemy.proximity(this.camera.position);
        if (proximity <= this.threat) continue;
        this.threat = proximity;
        closest = enemy.root.position;
      }
    }
    if (this.scene.warn(this.currentDeltaTime, this.threat)) {
      this.ambience.knock(closest ? this.soundPan(closest) : 0, this.threat);
    }
    this.updateAmbience();
    if (this.controls.isLocked && !this.keypad.isOpen && !document.hidden) {
      this.restartCooldown = Math.max(0, this.restartCooldown - this.currentDeltaTime);
    }

    const before = this.camera.position.clone();
    if (Number.isFinite(before.x + before.y + before.z)) {
      if (!this.hiddenSpot) this.player.update(this.currentDeltaTime);
      const surface = this.player.onStairs ? 'stairs' : this.soundArea === 'B1' ? 'concrete'
        : this.soundArea === 'courtyard' ? 'soil' : 'wood';
      this.ambience.step(Math.hypot(before.x - this.camera.position.x, before.z - this.camera.position.z),
        this.player.crouching, this.controls.sprinting && !this.player.crouching, surface);
    }
    this.advanceHideMotion(this.currentDeltaTime);
    const floors = this.scene.mansionModel?.userData.floorHeights as number[] | undefined;
    const eye = this.camera.position;
    if (floors?.length && (!Number.isFinite(eye.x + eye.y + eye.z) ||
        eye.y < floors[0] - 2 || eye.y > floors[floors.length - 1] + 3 ||
        (this.prisonStart && (Math.abs(eye.x) > 55 || Math.abs(eye.z) > 35)))) {
      this.returnToCheckpoint('fall');
      this.frameId = requestAnimationFrame(this.renderFrame);
      return;
    }
    if (this.prisonStart && !this.hiddenSpot) this.checkGround();
    this.updateFloorIndicator();
    this.scene.updateEffects(this.currentDeltaTime, this.camera.position, this.settings.reducedMotion);
    this.warningEdge.hidden = !this.scene.warningActive;
    this.updateRoomSound(this.currentDeltaTime);
    this.updateStorageCheckpoint();
    this.safeRespawnTime = Math.max(0, this.safeRespawnTime - this.currentDeltaTime);
    if (this.controls.isLocked && this.safeRespawnTime === 0) {
      for (const enemy of this.enemies) {
        const result = enemy.update(
          this.currentDeltaTime,
          this.camera.position,
          this.controls.sprinting && !this.player.crouching,
          this.player.crouching,
          this.hiddenSpot !== undefined,
        );
        if (result.alerted && enemy.currentState === 'CHASE' && !result.caught) {
          const offset = this.camera.worldToLocal(enemy.root.getWorldPosition(new THREE.Vector3()));
          this.ambience.enemySpotted(enemy.modelKind, offset.x / (Math.hypot(offset.x, offset.z) || 1));
        }
        if (result.alerted && enemy.currentState === 'INVESTIGATE') {
          this.showMessage('Suara Terdengar', `${enemy.modelKind === 'child' ? 'Child Slendrina' : 'Slendrinas Husband'} menyelidiki langkah kakimu.`);
        }
        if (result.caught) {
          this.beginCapture(enemy);
          this.frameId = requestAnimationFrame(this.renderFrame);
          return;
        }
      }
    }
    this.stunCooldown = Math.max(0, this.stunCooldown - this.currentDeltaTime);
    this.stunPulse?.update(this.currentDeltaTime);
    this.hotbar.updateStun(this.stunCharges, this.stunCooldown);
    const interactionTarget = this.hiddenSpot || this.keypad.isOpen ? undefined : this.interaction.update();
    this.interactionPrompt.setAiming(!this.hiddenSpot && !this.keypad.isOpen, !!interactionTarget);
    this.interactionPrompt.update(interactionTarget, !!this.hiddenSpot, this.interactLabel);
    if (this.controls.consumeInteractPressed() && !this.keypad.isOpen) {
      if (this.hiddenSpot) {
        if (!this.hideMotion) {
          const exit = this.safeHideExit(this.hiddenSpot);
          if (exit) {
            const view = this.hideReturnView ?? { yaw: this.camera.rotation.y, pitch: this.camera.rotation.x };
            this.beginHideMotion(exit, view.yaw, view.pitch, false);
          } else {
            this.returnToCheckpoint('blocked');
          }
        }
      } else {
        this.interaction.interactCurrent();
      }
    }
    if (this.story) {
      this.frameId = requestAnimationFrame(this.renderFrame);
      return;
    }
    const selected = this.controls.consumeSlot();
    if (selected !== undefined && selected < this.inventory.size) {
      this.activeSlot = selected;
      this.updateHud();
    }
    if (this.controls.consumeFlashlightPressed()) this.useItem('Flashlight');
    if (this.controls.consumeStunPressed()) this.useItem('Stun Device');
    if (this.controls.consumeDropPressed() && !this.hiddenSpot) this.dropSelectedItem();
    this.renderer.render(this.scene.instance, this.camera, time);
    this.frameId = requestAnimationFrame(this.renderFrame);
  };

  private useItem(id: string): void {
    if (id === 'Flashlight' && this.inventory.has('Flashlight')) {
      this.activeSlot = [...this.inventory].indexOf('Flashlight');
      this.ambience.flashlight(this.flashlight.toggle());
      this.updateHud();
    }
    if (id === 'Stun Device') {
      if (this.capture || this.ended || this.mainMenu || this.padMenu.open || this.keypad.isOpen ||
          this.hiddenSpot || this.hideMotion || this.stunPulse?.active) return;
      if (!this.inventory.has('Stun Device')) {
        const dropped = this.scene.mansionModel?.getObjectByName('Stun Device')?.userData.dropped;
        this.showMessage('Alat Kejut', dropped ? 'Ambil kembali alat kejut yang kamu jatuhkan.' :
          'Di tengah lorong B1, buka laci meja di gudang sisi selatan. Lemari di sana bisa dipakai untuk bersembunyi.');
      } else if (this.stunCooldown > 0) {
        this.showMessage('Alat Kejut Mendingin', `${Math.ceil(this.stunCooldown)} detik lagi hingga siap.`);
      } else if (this.stunCharges > 0) {
        const ray = new THREE.Ray(this.camera.getWorldPosition(new THREE.Vector3()),
          this.camera.getWorldDirection(new THREE.Vector3()));
        const crouching = this.player.crouching;
        let hit: { enemy: GhostAI; point: THREE.Vector3; distance: number } | undefined;
        for (const enemy of this.enemies) {
          const point = enemy.stunTarget(ray, crouching);
          if (!point) continue;
          const distance = ray.origin.distanceTo(point);
          if (!hit || distance < hit.distance) hit = { enemy, point, distance };
        }
        if (hit && !this.blocksInteraction(ray, hit.distance) && hit.enemy.stun(ray.origin, crouching)) {
          this.activeSlot = [...this.inventory].indexOf('Stun Device');
          this.stunCharges -= 1;
          this.stunCooldown = 8;
          this.updateHud();
          this.stunPulse?.fire(hit.point, this.settings.reducedMotion);
          this.ambience.stun();
          this.showMessage('Hantu Tersengat', `Sisa daya ${this.stunCharges}/3. Segera menjauh!`);
        } else {
          this.showMessage('Alat Kejut', 'Bidik tubuh hantu dari jarak maksimal 2,2 m tanpa penghalang.');
        }
      } else {
        this.showMessage('Alat Kejut Habis', 'Tidak ada daya tersisa.');
      }
    }
  }

  private setFuseInstalled(installed: boolean): void {
    if (installed) {
      const slot = [...this.inventory].indexOf('Fuse');
      if (this.inventory.delete('Fuse')) {
        if (slot < this.activeSlot) this.activeSlot--;
        this.activeSlot = Math.min(this.activeSlot, Math.max(0, this.inventory.size - 1));
      }
      const fuse = this.scene.mansionModel?.getObjectByName('Fuse');
      if (fuse) {
        fuse.visible = false;
        delete fuse.userData.dropped;
      }
    }
    this.fuseInstalled = installed;
    const indicator = this.scene.mansionModel?.getObjectByName('Panel indicator');
    if (indicator instanceof THREE.Mesh) indicator.material.color.setHex(installed ? 0x94d9aa : 0xe95b36);
  }

  private alertHusbandToDoor(door: THREE.Object3D): void {
    door.updateWorldMatrix(true, false);
    const soundPosition = door.getWorldPosition(new THREE.Vector3());
    this.enemies.find(enemy => enemy.modelKind === 'husband')?.hearDoor(soundPosition);
  }

  private checkGround(): void {
    const eye = this.camera.position;
    const previous = this.lastGrounded;
    if (this.opening.size) {
      this.lastGrounded = undefined;
      return;
    }
    if (this.player.falling) {
      if (!previous || previous.y - (eye.y + 1.65 - this.eyeHeight) < 1) return;
      this.lastGrounded = undefined;
      if (Math.hypot(previous.x - eye.x, previous.z - eye.z) <= 2.5 &&
          this.isSafeSavePosition(previous, 0.04) && this.collision.isModelPositionClear(previous)) {
        eye.copy(previous);
        this.player.resetMotion();
      } else this.returnToCheckpoint('fall');
      return;
    }
    const standing = eye.clone();
    if (this.player.crouching) standing.y += 0.6;
    if (previous && previous.distanceToSquared(standing) < 0.04) return;
    if (this.isSafeSavePosition(standing, 0.04) && this.collision.isModelPositionClear(standing)) {
      this.lastGrounded = standing;
    }
  }

  private blocksInteraction(ray: THREE.Ray, distance: number): boolean {
    if (this.collision.blocksAim(ray, distance)) return true;
    // Some walkable faces are absent from the static octree. Cast from above
    // so one-sided floors also block reaching up through a ceiling.
    const surfaces = this.scene.mansionModel?.userData.walkableSurfaces;
    if (!surfaces?.length || Math.abs(ray.direction.y) < 0.001) return false;
    const down = ray.direction.y < 0;
    const probe = new THREE.Raycaster(
      down ? ray.origin : ray.at(distance, new THREE.Vector3()),
      down ? ray.direction : ray.direction.clone().negate(), 0.025, distance - 0.025);
    probe.layers.enable(1);
    return probe.intersectObjects(surfaces, false).length > 0;
  }

  private get eyeHeight(): number {
    return this.player.crouching || this.controls.crouching ? 1.05 : 1.65;
  }

  private inDoorSwing(point: THREE.Vector3): boolean {
    return this.roomDoors.some(door => {
      const hinge = door.children[0];
      const { width, swing } = door.userData;
      if (!hinge || !width || !swing) return false;
      const local = door.worldToLocal(point.clone()).sub(hinge.position);
      const hand = -Math.sign(hinge.position.x);
      // All active leaves sweep a quarter circle. Allow for the item footprint.
      return Math.abs(local.y) < 0.5 && Math.hypot(local.x, local.z) < width + 0.22 &&
        local.x * hand > -0.22 && local.z * hand * Math.sign(swing) < 0.22;
    });
  }

  private droppedPositions(): THREE.Vector3[] {
    const positions: THREE.Vector3[] = [];
    for (const id of INVENTORY_ITEMS) {
      const prop = this.scene.mansionModel?.getObjectByName(id);
      if (prop?.visible && prop.userData.dropped) positions.push(prop.getWorldPosition(new THREE.Vector3()));
    }
    return positions;
  }

  private findDropPoint(name: string, target: THREE.Vector3, start: THREE.Vector3, surfaces: THREE.Mesh[],
    occupied: THREE.Vector3[], origin = this.camera.position): THREE.Vector3 | undefined {
    // Only try a nearby point if another item occupies the intended spot.
    // Never route a blocked drop around a wall, door or missing floor.
    const offsets = [[0,0],[0.5,0],[-0.5,0],[0,0.5],[0,-0.5],[0.5,0.5],[-0.5,0.5],[0.5,-0.5],[-0.5,-0.5]];
    for (const [dx,dz] of offsets) {
      const x = target.x + dx, z = target.z + dz;
      const point = this.checkDropPoint(name, x, z, start, origin, surfaces);
      if (!point) {
        if (!dx && !dz) return;
        continue;
      }
      if (!overlapsDrop(point, occupied)) return point;
    }
  }

  private checkDropPoint(name: string, x: number, z: number, start: THREE.Vector3, origin: THREE.Vector3,
    surfaces: THREE.Mesh[]): THREE.Vector3 | undefined {
    this.dropGroundRay.layers.enable(1);
    this.dropGroundRay.far = 5;
    this.dropGroundRay.set(new THREE.Vector3(x, origin.y, z), this.dropDirection);
    const floor = this.dropGroundRay.intersectObjects(surfaces, false).find(hit =>
      hit.face && hit.face.normal.clone().transformDirection(hit.object.matrixWorld).y > 0.65);
    if (!floor || Math.abs(floor.point.y + 1.65 - start.y) > 0.4 ||
        this.inDoorSwing(floor.point) || locksKeyInsideArchive(name, floor.point)) return;
    const forward = new THREE.Vector3(x - origin.x, 0, z - origin.z);
    const reach = forward.length();
    if (reach > 0 && this.collision.blocksAim(new THREE.Ray(origin, forward.normalize()), reach + 0.05)) return;
    const standing = new THREE.Vector3(x, floor.point.y + 1.65, z);
    const samples = Math.max(1, Math.ceil(reach / 0.22));
    for (let i = 1; i <= samples; i++) {
      const point = start.clone().lerp(standing, i / samples);
      if (!this.isSafeSavePosition(point, 0.15) || !this.collision.isModelPositionClear(point)) return;
    }
    const drop = new THREE.Vector3(x, floor.point.y + dropHeight(name), z);
    const direction = drop.clone().sub(origin);
    const distance = direction.length();
    if (!this.blocksInteraction(new THREE.Ray(origin, direction.normalize()), distance)) return drop;
  }

  private dropSelectedItem(): void {
    const items = [...this.inventory];
    const name = items[this.activeSlot];
    if (!name) {
      this.showMessage('Slot Kosong', 'Pilih barang sebelum menjatuhkannya.');
      return;
    }
    if (name === 'Master Key' && this.camera.position.x > 12 && this.camera.position.y > 5 && this.camera.position.z > -2) {
      this.showMessage('Simpan Kuncinya', 'Keluar dari ruang arsip sebelum menjatuhkan kunci.');
      return;
    }
    if (name === 'Fuse' && this.fuseInstalled) {
      this.showMessage('Sekring Terpasang', 'Sekring yang sudah dipasang tidak dapat dilepas.');
      return;
    }

    const item = this.scene.mansionModel?.getObjectByName(name);
    const parent = item?.parent;
    const surfaces = this.scene.mansionModel?.userData.walkableSurfaces as THREE.Mesh[] | undefined;
    if (!item || !parent || !surfaces?.length) {
      this.showMessage('Tidak Bisa Menjatuhkan Barang', 'Tidak ada tempat aman untuk menjatuhkan barang ini.');
      return;
    }

    this.camera.getWorldDirection(this.dropForward);
    this.dropForward.y = 0;
    if (this.dropForward.lengthSq() < 0.001) {
      this.showMessage('Tidak Bisa Menjatuhkan Barang', 'Tidak ada tempat aman untuk menjatuhkan barang ini.');
      return;
    }
    this.dropForward.normalize();
    const target = this.camera.position.clone().addScaledVector(this.dropForward, 0.85);
    const occupied = this.droppedPositions();
    const start = this.camera.position.clone();
    start.y += 1.65 - this.eyeHeight;
    const dropPosition = this.findDropPoint(name, target, start, surfaces, occupied);
    if (!dropPosition) {
      this.showMessage('Tidak Bisa Menjatuhkan Barang', 'Tidak ada ruang aman di depanmu. Coba bergeser.');
      return;
    }

    item.updateWorldMatrix(true, false);
    parent.updateWorldMatrix(true, false);
    item.position.copy(parent.worldToLocal(dropPosition));
    item.updateWorldMatrix(false, true);
    item.userData.dropped = true;
    item.visible = true;
    if (name === 'Stun Device') item.userData.stunCharges = this.stunCharges;
    this.inventory.delete(name);
    this.events.emit({ type: 'drop', item: name, position: item.getWorldPosition(new THREE.Vector3()) });
    if (name === 'Flashlight') this.flashlight.setOwned(false);
    this.activeSlot = Math.min(this.activeSlot, Math.max(0, this.inventory.size - 1));
    this.showMessage('Barang Dijatuhkan', `${itemName(name)} jatuh di dekatmu. Tekan ${this.interactLabel} untuk mengambilnya kembali.`);
    this.updateHud();
  }

  private setRoomOpen(door: THREE.Object3D, open: boolean): void {
    this.opening.delete(door);
    door.userData.isOpen = open;
    this.collision.rotateDoor(door, open ? door.userData.swing : 0);
  }

  private registerModelInteractions(): void {
    this.relay?.forEach((object, index) => {
      this.interaction.register({
        object, prompt: 'E • Tekan kontak ' + (index + 1),
        canInteract: () => this.relayStep < relayOrder.length,
        onInteract: () => {
          if (!this.foundDocuments.has('archive')) {
            this.showMessage('Pengaman gerbang', 'Urutan kontak tercatat di Kamar 3 lantai 2. Cari Kunci Kobalt di laci ruang kerja lantai 1.');
            return;
          }
          this.relayStep = relayOrder[this.relayStep] === index + 1 ? this.relayStep + 1 : 0;
          showRelay(this.relay, this.relayStep);
          this.showMessage('Pengaman gerbang', this.relayStep === relayOrder.length ? 'Pengaman mekanis terbuka.' :
            this.relayStep ? 'Kontak tersambung · ' + this.relayStep + '/3' : 'Urutan salah. Mulai lagi. Periksa Catatan Arsip di jurnal.');
          this.updateHud();
        },
      });
    });
    for (const unit of this.scene.mansionModel?.children ?? []) {
      if (!(unit instanceof SearchFurniture)) continue;
      this.furniture.push(unit);
      unit.onPanelMoved = panel => this.collision.syncFurniturePanel(panel);
      unit.updateMotion(0, false);
      this.interaction.register({
        object: unit,
        canInteract: () => unit.facesPlayer(this.camera.position),
        get prompt() { return 'E • ' + (unit.open ? 'Tutup ' : 'Buka ') + unit.label; },
        onInteract: () => {
          unit.open = !unit.open;
          this.ambience.playLatch();
        },
      });
    }
    const modelDoors = this.scene.mansionModel?.userData.modelDoors as THREE.Object3D[] | undefined;
    const bedroomDoor = modelDoors?.find((door) => door.name === 'Bedroom Door');
    const openBedroomKeypad = (): void => {
      if (!bedroomDoor) return;
      this.activeDoor = bedroomDoor;
      if (this.puzzle.isSolved) {
        this.unlockActiveDoor();
      } else {
        this.keypad.setDoorName(this.prisonStart ? 'Pintu Sel' : 'Pintu Kamar');
        this.keypad.open();
      }
    };

    for (const door of modelDoors ?? []) {
      if (door.userData.roomDoor) {
        this.roomDoors.push(door);
        const motion = this.opening;

        this.unregisterDoors.push(this.interaction.register({
          object: door,
          get prompt() { return motion.has(door) ? roomName(door.name) : 'E • ' + (door.userData.isOpen ? 'Tutup ' : 'Buka ') + roomName(door.name); },
          onInteract: () => {
            if (this.opening.has(door)) return;
            if (door.userData.isOpen) {
              this.opening.set(door, { time: 0, open: false });
              this.ambience.playDoor(false);
              this.alertHusbandToDoor(door);
              return;
            }
            const key = door.userData.key;
            const insideArchive = key === 'Master Key' && this.camera.position.x > 13 && this.camera.position.z > -1;
            if (key && !insideArchive && !this.inventory.has(key) && !this.keys.has(key)) {
              this.showMessage('Pintu Terkunci • ' + keyName(key), this.keyHint(key));
              this.ambience.knock();
              return;
            }
            this.opening.set(door, { time: 0, open: true });
            this.ambience.playDoor(true);
            this.alertHusbandToDoor(door);
            if (door.userData.key === 'Master Key') {
              this.showMessage('Buku Catatan Terbuka', 'Semua nama telah dicoret. Baris terakhir tintanya masih basah.');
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
          ? 'Tekan E untuk memakai panel kode'
          : 'Tekan E untuk membuka gerbang utama',
        onInteract: () => {
          if (door.name === 'Bedroom Door') {
            openBedroomKeypad();
            return;
          }
          if (door.name === 'Main Exit Door') {
            if (this.ended || this.story) return;
            const hasKey = this.inventory.has('Master Key');
            const secured = this.isGateSecured();
            if (!this.fuseInstalled || !hasKey || secured) {
              const missing = [
                !this.fuseInstalled ? 'memasang sekring di panel' : '',
                !hasKey ? 'menemukan Kunci Utama' : '',
                secured ? 'membuka pengaman di ruang santai lantai 1' : '',
              ].filter(Boolean).join(' dan ');
              this.showMessage('Gerbang Keluar Terkunci', `Kamu harus ${missing} terlebih dahulu.`);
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
        prompt: 'Tekan E untuk memakai panel kode',
        onInteract: openBedroomKeypad,
      });
    }

    for (const doc of documents) {
      const object = this.scene.mansionModel?.getObjectByName(doc.node);
      if (object) this.interaction.register({
        object, prompt: 'E • Baca ' + doc.title,
        onInteract: () => {
          this.foundDocuments.add(doc.id);
          this.updateHud();
          this.showMessage(doc.title, doc.body);
        },
      });
    }

    const pickupAllowed = (item: THREE.Object3D) => {
      const unit = this.furniture.find(candidate => candidate.key === item);
      return () => !unit || !!item.userData.dropped || unit.canTake(this.camera.position);
    };
    for (const key of KEY_IDS) {
      const object = this.scene.mansionModel?.getObjectByName(key);
      if (!object) continue;
      this.interaction.register({object, canInteract: pickupAllowed(object), prompt: 'E • Ambil ' + keyName(key), onInteract: () => {
        if (this.keys.has(key)) return;
        this.keys.add(key);
        this.ambience.pickupKey();
        object.visible = false;
        this.events.emit({ type: 'pickup', item: key, position: object.getWorldPosition(new THREE.Vector3()) });
        this.showMessage(keyName(key), 'Kunci ditambahkan ke gantungan. Gunakan pada pintu yang sesuai.');
        this.updateHud();
      }});
    }


    const clues: [RegExp, PuzzleClueId][] = [
      [/^Note$/i, 'note'],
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
        canInteract: pickupAllowed(item),
        prompt: 'E • Ambil ' + itemName(name),
        onInteract: () => {
          if (this.inventory.has(name) || (name === 'Fuse' && this.fuseInstalled)) return;
          if (this.inventory.size >= SLOT_COUNT) {
            this.showMessage('Inventaris Penuh', 'Jatuhkan satu barang untuk menyediakan tempat.');
            return;
          }
          item.visible = false;
          this.inventory.add(name);
          // The archive crate is static. Taking its fuse is the only crate interaction.
          if (name === 'Fuse' && this.prisonStart && !item.userData.dropped && !this.archiveRecordShown) {
            this.archiveRecordShown = true;
            this.showMessage('Catatan penjaga, 14 Oktober 1987:',
              'Atas perintah suaminya, Mira dikunci di Sel B1 sebelum ia sempat membawa daftar tahanan keluar.\n' +
              'Nara: Di baris terakhir, tinta namaku masih basah. Dia tahu aku memotret halaman ini. Dia ingin tahu siapa yang punya salinannya.');
          }
          if (name === 'Master Key') this.ambience.pickupKey();
          delete item.userData.dropped;
          this.events.emit({ type: 'pickup', item: name, position: item.getWorldPosition(new THREE.Vector3()) });
          this.activeSlot = this.inventory.size - 1;
          if (name === 'Flashlight') this.flashlight.setOwned(true);
          if (name === 'Stun Device') {
            this.stunCharges = typeof item.userData.stunCharges === 'number' ? item.userData.stunCharges : 3;
            delete item.userData.stunCharges;
          }
          this.showMessage('Barang Diambil', `${itemName(name)} ditambahkan ke inventaris.`);
          this.updateHud();
        },
      });
    }

    const panel = this.findModelNode(/^Fuse Panel$/i);
    if (panel) {
      this.interaction.register({
        object: panel,
        canInteract: () => !this.fuseInstalled,
        prompt: 'Tekan E untuk memasang sekring',
        onInteract: () => {
          if (this.fuseInstalled) return;
          if (!this.inventory.has('Fuse')) {
            this.showMessage('Panel Sekring', this.droppedItemHint('Fuse') ??
              (this.prisonStart ? 'Sekring berada di arsip lantai atas, sayap timur.' : 'Temukan sekring di ruang keluarga terlebih dahulu.'));
            return;
          }
          this.setFuseInstalled(true);
          this.showMessage('Tujuan Diperbarui', this.prisonStart ? 'Sekring terpasang.' : 'Sekring terpasang. Temukan Kunci Utama di ruang penyimpanan.');
          this.updateHud();
        },
      });
    }

    for (const name of ['Bedroom Wardrobe', 'Hallway Cabinet', 'Storage Cover', 'Supply Locker']) {
      const spot = this.findModelNode(new RegExp(`^${name}$`, 'i'));
      if (!spot) continue;
      this.interaction.register({
        object: spot,
        prompt: 'Tekan E untuk bersembunyi',
        canInteract: () => !this.prisonStart ||
          (spot.worldToLocal(this.camera.position.clone()).z > 0 && !!this.safeHideExit(spot)),
        onInteract: () => {
          const position = spot.userData.hidePosition as THREE.Vector3 | undefined;
          if (position && !this.hideMotion) {
            this.hideReturnView = { yaw: this.camera.rotation.y, pitch: this.camera.rotation.x };
            this.hiddenSpot = spot;
            this.beginHideMotion(position, spot.userData.hideYaw ?? Math.PI, 0, true);
            this.showMessage('Bersembunyi', 'Jangan bergerak. Tekan ' + this.interactLabel + ' untuk keluar.');
          }
        },
      });
    }
  }

  private updateStorageCheckpoint(): void {
    if (this.checkpointName !== 'Bedroom' || this.ended || this.lives <= 0 || this.hiddenSpot ||
        !this.puzzle.isSolved || (this.prisonStart && !this.keys.has('Basement Key'))) return;
    const bounds = this.scene.mansionModel?.userData.roomBounds as
      | Record<string, { minX: number; maxX: number; minZ: number; maxZ: number; minY?: number; maxY?: number }>
      | undefined;
    const storage = bounds?.['Storage Room'];
    const feet = this.camera.position.y - this.eyeHeight;
    if (!storage || (storage.minY !== undefined && feet < storage.minY - 0.12) ||
      (storage.maxY !== undefined && feet > storage.maxY) ||
      this.camera.position.x < storage.minX || this.camera.position.x > storage.maxX ||
      this.camera.position.z < storage.minZ || this.camera.position.z > storage.maxZ) return;
    const checkpoints = this.scene.mansionModel?.userData.checkpoints as
      | { storage?: THREE.Vector3 }
      | undefined;
    if (!checkpoints?.storage || Math.abs(feet + 1.65 - checkpoints.storage.y) > 0.45) return;
    const landing = this.safeCheckpoint(checkpoints.storage);
    if (!landing) return;
    this.checkpoint.copy(landing);
    this.checkpointName = 'Storage Room';
    if (this.prisonStart) {
      this.ambience.knock();
      this.scene.disturbLight();
    }
    const data = this.createSaveData();
    const saved = data.ending === 'none' && this.saveStore.save(data);
    this.events.emit({ type: 'checkpoint', checkpoint: data.checkpoint, saved });
    this.showMessage('Titik Simpan Dicapai', `${checkpointLabel(this.checkpointName, this.prisonStart)} aktif. ${saved ? 'Progres tersimpan otomatis.' : 'Simpan otomatis gagal. Coba simpan manual.'}`);
    this.updateHud();
  }

  private safeHideExit(spot: THREE.Object3D): THREE.Vector3 | undefined {
    const exit = spot.userData.hideExitPosition as THREE.Vector3 | undefined;
    if (!exit) return;
    spot.updateWorldMatrix(true, false);
    const side = new THREE.Vector3(1, 0, 0).transformDirection(spot.matrixWorld);
    for (const offset of [0, 0.35, -0.35, 0.65, -0.65]) {
      const point = exit.clone().addScaledVector(side, offset);
      if (!this.isSafeSavePosition(point, 0.1) || !this.collision.isModelPositionClear(point)) continue;
      if (!offset || !this.collision.blocksAim(new THREE.Ray(point, side.clone().multiplyScalar(-Math.sign(offset))), Math.abs(offset))) return point;
    }
  }

  private beginHideMotion(target: THREE.Vector3, yaw: number, pitch: number, entering: boolean): void {
    this.lastGrounded = undefined;
    this.hideMotion = {
      from: this.camera.position.clone(), to: target.clone(),
      fromYaw: this.camera.rotation.y, toYaw: yaw,
      fromPitch: this.camera.rotation.x, toPitch: pitch,
      entering, elapsed: 0,
    };
  }

  private advanceHideMotion(deltaTime: number): void {
    const motion = this.hideMotion;
    if (!motion) return;
    // Only the last visible instant can identify which hiding place was used.
    if (motion.entering && motion.elapsed < 0.16 && motion.elapsed + deltaTime >= 0.16 &&
        this.hiddenSpot && this.safeRespawnTime <= 0) {
      const exit = this.safeHideExit(this.hiddenSpot);
      if (exit) {
        const center = this.hiddenSpot.getWorldPosition(new THREE.Vector3());
        for (const enemy of this.enemies) enemy.witnessHide(motion.from, this.player.crouching, exit, center);
      }
    }
    motion.elapsed = Math.min(0.32, motion.elapsed + deltaTime);
    const linear = motion.elapsed / 0.32;
    const t = linear * linear * (3 - 2 * linear);
    const yawDelta = THREE.MathUtils.euclideanModulo(motion.toYaw - motion.fromYaw + Math.PI, Math.PI * 2) - Math.PI;
    // Blink at the threshold: neither half of the animation travels through wood.
    const shade = Math.min(1, (1 - Math.abs(2 * linear - 1)) * 1.4);
    this.renderer.instance.domElement.style.filter = 'brightness(' + (1 - shade) + ')';
    this.camera.position.copy(linear < 0.5 ? motion.from : motion.to);
    this.camera.position.y -= 0.035 * shade;
    this.camera.rotation.set(
      THREE.MathUtils.lerp(motion.fromPitch, motion.toPitch, t),
      motion.fromYaw + yawDelta * t,
      0,
      'YXZ',
    );
    if (linear < 1) return;
    this.renderer.instance.domElement.style.filter = '';
    this.hideMotion = undefined;
    this.player.resetMotion();
    if (!motion.entering) {
      if (this.hiddenSpot?.userData.hideExitPosition) {
        const exit = this.safeHideExit(this.hiddenSpot);
        if (!exit) {
          this.returnToCheckpoint('blocked');
          return;
        }
        this.camera.position.copy(exit);
      }
      this.hiddenSpot = undefined;
      this.hideReturnView = undefined;
      this.showMessage('Tempat Persembunyian', 'Kamu keluar dari tempat persembunyian.');
    }
  }

  private updateFloorIndicator(): void {
    const levels = this.scene.mansionModel?.userData.floorHeights as number[] | undefined;
    if (!levels?.length) return;
    const feetY = this.camera.position.y - this.eyeHeight;
    let floor = 1;
    for (let index = 0; index < levels.length; index += 1) {
      if (feetY >= levels[index] - 0.1) floor = index + 1;
    }
    const level = (['B1', 'courtyard', 'L1', 'L2'] as const)[floor - 1] ?? 'L2';
    const label = this.prisonStart
      ? ['B1 • Bawah Tanah', 'Halaman', 'Lantai 1', 'Lantai 2'][floor - 1]
      : `Lantai ${floor}`;
    if (this.prisonStart) {
      this.roomMap.update(this.scene.mansionModel!, this.camera, level, this.mapTargets, this.settings.keyMarkers,
        this.pad.active ? this.padLabel(12) : this.controls.touch ? 'Peta' : keyLabel(this.settings.keyboard.KeyM));
    }
    if (label === this.currentFloorLabel) return;
    this.currentLevel = level;
    this.currentFloorLabel = label;
    this.updateHud();
  }

  private get prisonStart(): boolean {
    return this.scene.mansionModel?.userData.authoredMansion === true;
  }

  private droppedItemHint(name: 'Master Key' | 'Fuse'): string | undefined {
    const model = this.scene.mansionModel;
    const area = model && droppedItemArea(model, name);
    if (!area) return;
    const location = { B1: 'Bawah Tanah B1', courtyard: 'Halaman', L1: 'Lantai 1', L2: 'Lantai 2' };
    if (name === 'Fuse') return `${location[area.level]} • Ambil kembali sekring di X ${area.x.toFixed(1)}, Z ${area.z.toFixed(1)}.`;
    return this.settings.minimap && this.settings.keyMarkers
      ? `${location[area.level]} • Ambil kembali Kunci Utama di area yang ditandai pada peta.`
      : `${location[area.level]} • Ambil kembali Kunci Utama di tempat kamu menjatuhkannya.`;
  }

  private keyHint(key: string): string {
    switch (key) {
      case 'Basement Key': return 'Ikuti lorong ke timur. Cari meja penjaga dengan buku tugas di sisi utara.';
      case 'Ivory Key': return 'Kunci kamar lantai 2: cari di ruang makan lantai bawah.';
      case 'Cobalt Key': return 'Kunci kamar lantai 2: cari di ruang kerja lantai bawah.';
      case 'Copper Key': return 'Kunci kamar lantai 2: cari di dapur lantai bawah.';
      default: return this.droppedItemHint('Master Key') ?? 'Periksa laci nakas di kamar utama, sayap barat lantai 2.';
    }
  }

  private prisonObjective(): string {
    const model = this.scene.mansionModel;
    const floor = this.currentLevel;
    return objectiveText({
      solved: this.puzzle.isSolved, clues: this.puzzle.getState().cluesExamined,
      basementKey: this.keys.has('Basement Key'), floor,
      stunFound: this.inventory.has('Stun Device') || !!model?.getObjectByName('Stun Device')?.userData.dropped,
      gateOpen: !!model?.getObjectByName('B1 Stair gate')?.userData.isOpen,
      relay: this.relay?.length ? this.relayStep : undefined,
      cobalt: this.keys.has('Cobalt Key'), sequenceKnown: this.foundDocuments?.has('archive'),
      ivory: this.keys.has('Ivory Key'), copper: this.keys.has('Copper Key'),
      master: this.inventory.has('Master Key'), fuse: this.inventory.has('Fuse'),
      installed: this.fuseInstalled, escaped: this.endings.current === 'escape',
      droppedKey: this.droppedItemHint('Master Key'), droppedFuse: this.droppedItemHint('Fuse'),
      archiveOpen: this.roomDoors.some(d => d.userData.key === 'Master Key' && d.userData.isOpen),
    });
  }

  private padLabel(button: number): string { return padLabel(this.settings.buttons, button); }

  private get interactLabel(): string {
    return this.pad.active ? this.padLabel(0) : this.controls?.touch ? 'Aksi' : keyLabel(this.settings.keyboard.KeyE);
  }

  private updateController(): void {
    const pad = this.pad;
    pad.poll();
    if (pad.active !== this.padHints) {
      this.padHints = pad.active;
      if (this.padMenu.open) this.updateMenuHint();
      if (pad.active) {
        if (this.controls.pointerLock.isLocked) this.controls.pointerLock.unlock();
        this.ambience.unlock();
      }
      this.updateHud();
    }
    if (!pad.active) return;
    if (this.padMenu.open) {
      if (this.editor) return this.editor.navigate(pad);
      if (this.menuPage === 'help' && pad.dy) {
        this.padMenu.scrollTop += pad.dy * 90;
        return;
      }
      const buttons = this.menuButtons();
      if (this.menuPage === 'inventory' && pad.pressed(3)) this.openPadMenu('journal');
      else if (this.menuPage === 'inventory' && (pad.pressed(4) || pad.pressed(5))) {
        const n = this.inventory.size;
        if (n) buttons[(this.inspected + (pad.pressed(4) ? n - 1 : 1)) % n]?.focus();
      } else if (this.menuPage === 'journal' && pad.pressed(3)) this.backFromMenu();
      else if (pad.pressed(9)) this.backFromMenu();
      else if (this.menuPage === 'inventory' && pad.pressed(8)) this.closePadMenu();
      else if (pad.pressed(1)) this.backFromMenu();
      else if (pad.pressed(0)) buttons[this.menuIndex]?.click();
      else if (pad.dx || pad.dy) this.moveMenu(pad.dx, pad.dy);
      return;
    }
    if (this.ended) {
      if (pad.pressed(0)) this.openPadMenu('reset');
      else if (pad.pressed(1)) window.location.reload();
      return;
    }
    if (this.keypad.isOpen) {
      this.keypad.navigate(pad, i => this.padLabel(i));
      return;
    }
    if (pad.pressed(9)) return this.openPadMenu();
    if (pad.pressed(12)) this.roomMap.toggleSize();
    if (pad.pressed(8)) return this.openPadMenu('inventory');
    if (pad.pressed(3)) return this.openPadMenu('journal');
    this.controls.useGamepad(pad, this.activeSlot, this.inventory.size);
    if (pad.lookX || pad.lookY) {
      const dt = this.currentDeltaTime * this.settings.controllerSensitivity / 100;
      this.player.setView(this.camera.rotation.y - pad.lookX * 2.7 * dt,
        this.camera.rotation.x - pad.lookY * (this.settings.invertController ? -2.1 : 2.1) * dt);
    }
  }

  private readonly onMenuKey = (event: KeyboardEvent): void => {
    if (this.story) {
      if (!event.defaultPrevented && ['Enter', 'Space', 'NumpadEnter'].includes(event.code)) {
        event.preventDefault();
        if (!event.repeat) this.story.confirm(false);
      }
      return;
    }
    if (this.capture || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
        !this.running || this.mainMenu || this.keypad.isOpen || !this.scene.mansionModel) return;
    if (this.padMenu.open && (this.pad.active || this.padHints)) {
      this.pad.active = false;
      this.updateMenuHint();
    }
    if (this.editor) return this.editor.key(event);
    if (this.padMenu.open && this.menuPage === 'help' && ['ArrowDown','ArrowUp'].includes(event.code)) {
      event.preventDefault();
      this.padMenu.scrollTop += event.code === 'ArrowDown' ? 90 : -90;
      return;
    }
    // Keep menu navigation usable even if gameplay uses the arrow or confirm keys.
    const action = /^(Arrow|Enter$|Space$)/.test(event.code) ? '' : this.controls.logicalKey(event.code);
    const toggle = action === 'KeyI' || action === 'Tab';
    if (this.padMenu.open && event.code === 'Tab' && !(this.menuPage === 'inventory' && toggle)) {
      event.preventDefault();
      this.moveMenu(0, event.shiftKey ? -1 : 1);
      return;
    }
    if (!this.padMenu.open) return;
    if (this.menuPage === 'inventory' && /^Digit[1-4]$/.test(action)) {
      event.preventDefault();
      const index = Number(action.slice(-1)) - 1;
      if (!event.repeat && index < this.inventory.size) this.menuButtons()[index]?.focus();
      return;
    }
    if (action === 'KeyJ' && this.menuPage === 'inventory') {
      event.preventDefault();
      if (!event.repeat) this.openPadMenu('journal');
      return;
    }
    if (action === 'Escape' || (action === 'KeyJ' && this.menuPage === 'journal') ||
        (toggle && this.menuPage === 'inventory')) {
      event.preventDefault();
      if (!event.repeat) this.backFromMenu();
    } else if (event.code.startsWith('Arrow')) {
      event.preventDefault();
      this.moveMenu(Number(event.code === 'ArrowRight') - Number(event.code === 'ArrowLeft'),
        Number(event.code === 'ArrowDown') - Number(event.code === 'ArrowUp'));
    } else if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      if (!event.repeat) this.menuButtons()[this.menuIndex]?.click();
    }
  };

  private menuButtons(): HTMLButtonElement[] {
    return Array.from(this.padMenu.querySelectorAll('button')).filter(button => !button.hidden);
  }

  private moveMenu(dx: number, dy: number): void {
    const buttons = this.menuButtons();
    if (!buttons.length) return;
    this.menuIndex = (this.menuIndex + (dy || dx) + buttons.length) % buttons.length;
    buttons[this.menuIndex].focus();
  }

  private backFromMenu(): void {
    if (this.editor) return this.editor.back();
    if (this.menuPage === 'journal' && this.journalParent === 'inventory') return this.openPadMenu('inventory');
    if (!this.ended && ['help', 'settings', 'return', 'reset', 'load', 'restart'].includes(this.menuPage)) this.openPadMenu();
    else this.closePadMenu();
  }

  private closePadMenu(): void {
    this.padMenu.close();
    this.updateAmbience();
    this.pad.requireNeutral();
    this.puzzle.setPaused(this.ended);
    this.previousFrameTime = 0;
    this.controls.setGameplayInputLocked(this.ended);
    if (!this.ended && !this.pad.active && !this.controls.isLocked) this.controls.pointerLock.lock();
  }

  private showInventory(menu: HTMLDialogElement): void {
    const items = [...this.inventory];
    const equip = () => {
      this.activeSlot = this.inspected;
      this.updateHud();
      this.closePadMenu();
    };
    showInventory(menu, {
      items, keys: this.keys, selected: this.inspected, active: this.activeSlot,
      charges: this.stunCharges, cooldown: this.stunCooldown, lit: this.flashlight.light.visible,
      installed: this.fuseInstalled, hidden: !!this.hiddenSpot,
      select: index => { this.inspected = index; },
      equip, close: () => this.closePadMenu(), journal: () => this.openPadMenu('journal'),
      use: () => {
        const id = items[this.inspected];
        this.closePadMenu();
        this.useItem(id);
      },
      drop: () => {
        const previous = this.activeSlot;
        this.activeSlot = this.inspected;
        this.closePadMenu();
        this.dropSelectedItem();
        const held = [...this.inventory].indexOf(items[previous]);
        if (held >= 0 && this.activeSlot !== held) {
          this.activeSlot = held;
          this.updateHud();
        }
      },
    });
  }

  private openPadMenu(page: MenuPage = 'pause'): void {
    if (this.capture) {
      if (page === 'pause') this.capture.pauseAfter = true;
      return;
    }
    if (page === 'journal') this.journalParent = this.padMenu.open && this.menuPage === 'inventory' ? 'inventory' : 'game';
    if (page === 'inventory' && (!this.padMenu.open || this.menuPage !== 'journal')) this.inspected = this.activeSlot;
    this.editor?.dispose();
    this.editor = undefined;
    this.menuPage = page;
    const menu = this.padMenu;
    if (!menu.isConnected) {
      document.body.append(menu);

      menu.oncancel = event => {
        event.preventDefault();
        this.backFromMenu();
      };
    }
    menu.className = 'pad-menu panel-' + page;
    menu.onpointerdown = () => {
      this.pad.active = false;
      this.updateMenuHint();
    };
    this.puzzle.setPaused(true);
    this.controls.setGameplayInputLocked(true);
    this.menuIndex = 0;
    const title = document.createElement('h2');
    title.textContent = {
      return: 'Kembali ke menu utama? Progres yang belum disimpan akan hilang.',
      load: 'Muat simpanan? Progres yang belum disimpan akan hilang.',
      restart: 'Kembali ke ' + checkpointLabel(this.checkpointName, this.prisonStart) + ' tanpa kehilangan nyawa?',
      reset: 'Hapus simpanan dan mulai dari awal?',
      help: 'Cara Bermain', pause: 'Jeda', settings: 'Pengaturan', inventory: 'Inventaris', journal: 'Jurnal Petunjuk',
    }[page];
    menu.setAttribute('aria-label', title.textContent);
    const action = (label: string, run?: () => void) => this.createHudButton(label, () => {
      this.closePadMenu();
      run?.();
    });
    menu.replaceChildren(title);
    if (page === 'inventory') {
      this.showInventory(menu);
      this.menuIndex = this.inspected;
    } else if (page === 'journal') {
      this.menuIndex = showJournal(menu, journalEntries(this.puzzle.getClues(), this.foundDocuments), () => this.backFromMenu());
    } else if (page === 'settings') {
      if (!menu.open) menu.showModal();
      this.editor = new SettingsMenu(menu, this.preferences, true, () => this.openPadMenu());
      return;
    } else if (page === 'help') {
      const content = document.createElement('div');
      content.innerHTML = guide(this.settings);
      menu.append(content, this.createHudButton('Kembali', () => this.backFromMenu()));
    } else if (page === 'restart') {
      menu.append(this.createHudButton('Batal', () => this.backFromMenu()),
        this.createHudButton('Mulai Ulang', () => {
          if (this.returnToCheckpoint('manual')) this.closePadMenu();
          else this.openPadMenu();
        }));
    } else if (page === 'load') {
      menu.append(this.createHudButton('Batal', () => this.backFromMenu()),
        action('Muat simpanan', () => this.loadGame(true)));
    } else if (page === 'return') {
      menu.append(this.createHudButton('Batal', () => this.openPadMenu()),
        this.createHudButton('Kembali ke Menu Utama', () => window.location.reload()));
    } else if (page === 'reset') {
      menu.append(this.createHudButton('Batal', () => this.backFromMenu()), action('Mulai ulang', () => this.resetGame()));
    } else {
      const info = document.createElement('small');
      info.textContent = 'Kesulitan · ' + difficulties[this.settings.difficulty];
      menu.append(info, action('Lanjutkan'),
        action('Simpan', () => this.saveGame()), this.createHudButton('Muat', () => this.loadGame()),
        this.createHudButton('Mulai Ulang dari Checkpoint', () => {
          if (!this.restartBlocker()) this.openPadMenu('restart');
        }),
        this.createHudButton('Pengaturan', () => this.openPadMenu('settings')),
        this.createHudButton('Cara Bermain', () => this.openPadMenu('help')),
        this.createHudButton('Permainan Baru', () => this.openPadMenu('reset')),
        this.createHudButton('Kembali ke Menu Utama', () => this.openPadMenu('return')));
    }
    menu.querySelectorAll('button').forEach(button => {
      button.addEventListener('focus', () => { this.menuIndex = this.menuButtons().indexOf(button); });
    });
    this.updateMenuHint();
    if (page === 'pause') {
      const reason = this.restartBlocker();
      if (reason) {
        const message = document.createElement('p');
        message.textContent = reason;
        menu.append(message);
      }
    }
    menu.append(this.menuHint);
    const focus = this.menuButtons()[this.menuIndex];
    if (!menu.open) menu.showModal();
    focus?.focus();
    if (page === 'help') menu.scrollTop = 0;
    this.updateAmbience();
  }

  private updateMenuHint(): void {
    if (this.controls.touch && !this.pad.active) {
      this.menuHint.textContent = this.menuPage === 'inventory' ? 'Ketuk barang untuk melihat detail.' : '';
      return;
    }
    const select = this.padLabel(0), back = this.padLabel(1);
    this.menuHint.textContent = this.menuPage === 'inventory' ? (this.pad.active
      ? this.padLabel(4) + '/' + this.padLabel(5) + ' Detail · ' + select + ' Pilih / Pegang · ' + back + ' Kembali'
      : slotLabels(this.settings).join(' / ') + ' Detail · Panah Navigasi · Enter Pilih / Pegang · Esc Tutup') :
      this.menuPage === 'help' ? '↑ ↓ Gulir · Esc / ' + back + ' Kembali' :
      this.pad.active ? 'Stik bergerak · ' + select + ' Pilih · ' + back + ' Kembali' : '↑ ↓ Pilih · Enter Buka · Esc Kembali';
  }

  private updateHud(): void {
    const clues = this.puzzle.getState().cluesExamined;
    const items = [...this.inventory];
    const held = items[this.activeSlot];
    this.flashlight.model.visible = held === 'Flashlight';
    for (const [name, prop] of this.handItems) {
      prop.visible = name === held && !(name === 'Fuse' && this.fuseInstalled);
      if (name === 'Stun Device') {
        if (!prop.visible) this.stunPulse?.cancel();
        for (const part of prop.children) {
          if (part.userData.charge) part.visible = part.userData.charge <= this.stunCharges;
        }
      }
    }
    this.hotbar.render(items, this.activeSlot, this.stunCharges, this.flashlight.light.visible, this.stunCooldown,
      this.pad.active ? undefined : slotLabels(this.settings));
    this.mapTargets.clear();
    for (const key of KEY_IDS) {
      if (key === 'Basement Key' && !this.puzzle.isSolved) continue;
      if (!this.keys.has(key)) this.mapTargets.add(key);
    }
    if (!this.inventory.has('Master Key')) this.mapTargets.add('Master Key');
    if (!this.inventory.has('Fuse') && !this.fuseInstalled) this.mapTargets.add('Fuse');
    this.roomMap.invalidate();
    const next = this.prisonStart ? this.prisonObjective() : 'Temukan Kunci Utama dan pulihkan listrik.';
    if (this.lastObjective && this.lastObjective !== next && !this.ended && !this.mainMenu) {
      this.clueFeedback.notify('Tujuan diperbarui', next, 0);
    }
    this.lastObjective = next;
    const title = document.createElement('strong');
    title.textContent = 'Nyawa   ' + this.lives + ' / ' + startingLives[this.settings.difficulty];
    const objective = document.createElement('span');
    objective.className = 'current-objective';
    objective.textContent = next;
    const progress = document.createElement('small');
    progress.textContent = (this.puzzle.isSolved ? '' : 'Petunjuk ' + clues + '/3   ·   ') +
      checkpointLabel(this.checkpointName, this.prisonStart);
    this.hud.replaceChildren(title, objective, progress, this.effectLabel);
  }

  private createHudButton(label: string, action: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', action);
    return button;
  }

  private saveGame(): void {
    if (this.ended || this.lives <= 0) return;
    if (!this.scene.mansionModel) {
      this.showMessage('Belum Bisa Menyimpan', 'Tunggu hingga rumah selesai dimuat.');
      return;
    }
    if (!this.saveStore.save(this.createSaveData())) {
      this.showMessage('Gagal Menyimpan', 'Penyimpanan browser tidak tersedia atau kondisi permainan tidak valid.');
      return;
    }
    this.showMessage('Permainan Disimpan', 'Progres tersimpan di browser ini.');
  }

  private loadGame(confirmed = false): void {
    if (this.story) return;
    const result = this.saveStore.load();
    if (!confirmed && result.status === 'ok' && !this.ended) {
      const current = validateGameSave({ ...this.createSaveData(), savedAt: result.data.savedAt });
      if (JSON.stringify(current) !== JSON.stringify(result.data) || this.hiddenSpot || this.opening.size) {
        this.openPadMenu('load');
        return;
      }
    }
    if (this.padMenu.open) this.closePadMenu();
    if (result.status === 'missing') {
      this.showMessage('Simpanan Tidak Ditemukan', 'Simpan permainan terlebih dahulu sebelum memuat.');
      return;
    }
    if (result.status === 'invalid') {
      this.showMessage('Simpanan Tidak Dapat Dimuat', 'Data simpanan rusak atau menggunakan versi yang tidak didukung.');
      return;
    }
    if (result.status === 'unavailable') {
      this.showMessage('Belum Bisa Memuat', 'Data penyimpanan browser tidak dapat diakses.');
      return;
    }
    if (!this.restoreSaveData(result.data)) {
      this.showMessage('Gagal Memuat', 'Data simpanan tidak cocok dengan kondisi rumah yang dimuat.');
      return;
    }
    this.showMessage('Permainan Dimuat', 'Progres tersimpan berhasil dipulihkan.');
  }

  private startNewGame(): void {
    if (!window.confirm('Mulai permainan baru dan hapus progres tersimpan?')) return;
    this.resetGame();
  }

  private resetGame(): void {
    if (!this.saveStore.clear()) {
      this.showMessage('Gagal Memulai Permainan Baru', 'Data simpanan lama tidak dapat dihapus dari browser.');
      return;
    }
    window.location.reload();
  }

  private createSaveData(): GameSaveData {
    const eye = this.camera.position.clone();
    if (this.player.crouching) eye.y += 0.6;
    const position = !this.hiddenSpot && !this.player.falling && this.isSafeSavePosition(eye) &&
      this.collision.isModelPositionClear(eye)
      ? { x: eye.x, y: eye.y, z: eye.z }
      : null;
    const doorMotions = Array.from(this.opening ?? [], ([door, motion]) => ({
      name: door.name, time: motion.time, open: motion.open,
    }));
    const openFurniture = this.furniture?.filter(unit => unit.open).map(unit => unit.key.name);
    const savedAt = Date.now();
    const progress = this.puzzle.exportProgress(savedAt);
    const stunDevice = this.scene.mansionModel?.getObjectByName('Stun Device');
    const droppedItems: GameSaveData['droppedItems'] = {};
    for (const id of INVENTORY_ITEMS) {
      const item = this.scene.mansionModel?.getObjectByName(id);
      if (item?.visible && item.userData.dropped) droppedItems[id] = item.getWorldPosition(new THREE.Vector3());
    }
    const checkpoint: CheckpointId = this.checkpointName === 'Storage Room' ? 'storage' : 'bedroom';
    return {
      version: 1,
      ...(openFurniture?.length ? { openFurniture } : {}),
      ...(this.relay?.length ? { relayStep: this.relayStep } : {}),
      ...(this.foundDocuments?.size ? { documents: [...this.foundDocuments] } : {}),
      ...(this.flashlight.light?.visible ? { flashlightOn: true } : {}),
      ...(Object.keys(droppedItems).length ? { droppedItems } : {}),
      activeSlot: this.activeSlot,
      ...(this.prisonStart ? {
        layout: 'prison' as const,
        keys: [...this.keys],
        ...(doorMotions.length ? { doorMotions } : {}),
        openedRooms: this.roomDoors.filter(d => d.userData.isOpen).map(d => d.name),
      } : {}),
      savedAt,
      player: {
        position,
        pitch: this.camera.rotation.x,
        yaw: this.camera.rotation.y,
      },
      inventory: [...this.inventory] as GameSaveData['inventory'],
      fuseInstalled: this.fuseInstalled,
      masterKeyOwned: this.inventory.has('Master Key'),
      puzzle: progress,
      checkpoint,
      lives: this.lives,
      stunCharges: this.stunCharges,
      stunDropped: stunDevice?.userData.stunCharges !== undefined,
      stunCooldown: this.stunCooldown,
      restartCooldown: this.restartCooldown,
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
    const safe = this.safeCheckpoint(checkpointPosition);
    if (!safe) return false;

    this.keypad.close();
    this.controls.setGameplayInputLocked(false);
    this.cancelHideMotion();
    this.activeDoor = undefined;
    if (this.terminalOverlay) {
      this.terminalOverlay.remove();
      this.terminalOverlay = undefined;
      this.gameplayUI.hidden = false;
    }
    this.ended = false;
    this.puzzle.setPaused(false);
    this.hud.inert = false;
    this.inventory.clear();
    this.keys.clear();
    // Previous saves had no stair gate or room locks. Allow the return trip.
    for (const key of data.keys ?? (data.puzzle.solved ? KEY_IDS : [])) this.keys.add(key);
    for (const key of KEY_IDS) {
      const object = model.getObjectByName(key);
      if (object) object.visible = !this.keys.has(key);
    }
    // Old saves with power already restored keep their existing exit route.
    this.relayStep = data.relayStep ?? (data.fuseInstalled ? relayOrder.length : 0);
    if (this.relay?.length) showRelay(this.relay, this.relayStep);
    this.clueFeedback?.clear();
    if (this.effectLabel) this.setStatusEffect();
    this.lastObjective = '';
    this.foundDocuments?.clear();
    for (const id of data.documents ?? []) this.foundDocuments.add(id);
    this.activeSlot = Math.min(data.activeSlot ?? 0, Math.max(0, data.inventory.length - 1));
    data.inventory.forEach((item) => this.inventory.add(item));
    for (const name of ['Fuse', 'Master Key', 'Flashlight', 'Stun Device']) {
      const item = model.getObjectByName(name);
      if (item) {
        item.visible = !this.inventory.has(name);
        if (item.userData.home) item.position.copy(item.userData.home);
        delete item.userData.dropped;
        if (name === 'Stun Device') {
          // Legacy v1 also used zero for a device that was never picked up.
          const dropped = data.stunDropped ?? (data.stunCharges > 0);
          if (item.visible && dropped) item.userData.stunCharges = data.stunCharges;
          else delete item.userData.stunCharges;
        }
      }
    }
    this.flashlight.setOwned(this.inventory.has('Flashlight'));
    if (data.flashlightOn && this.inventory.has('Flashlight')) this.flashlight.toggle();
    this.setFuseInstalled(data.fuseInstalled);
    this.lives = data.lives;
    this.stunPulse?.cancel();
    this.stunCharges = data.stunCharges;
    this.stunCooldown = data.stunCooldown ?? 0;
    this.restartCooldown = Math.max(this.restartCooldown, data.restartCooldown ?? 0);
    const previous = this.settings.difficulty;
    this.settings.difficulty = data.puzzle.difficulty;
    this.enemies.forEach(enemy => enemy.setDifficulty(data.puzzle.difficulty));
    this.puzzle.setDifficulty(data.puzzle.difficulty);
    this.puzzle.restoreProgress(data.puzzle);
    for (const door of this.roomDoors) {
      const key = door.userData.key;
      // Ring keys cannot be dropped. Master Key can be dropped after opening.
      const unlocked = !key || key === 'Master Key' || this.keys.has(key);
      const wasOpen = unlocked && !!data.openedRooms?.includes(door.name);
      const motion = data.doorMotions?.find(entry => entry.name === door.name);
      const canResume = unlocked && (key !== 'Master Key' || wasOpen ||
        this.inventory.has('Master Key') || data.droppedItems?.['Master Key']);
      if (motion && canResume) {
        // Restore the hinge and its collision before validating the player's saved position.
        door.userData.isOpen = wasOpen;
        this.opening.set(door, { time: motion.time, open: motion.open });
        this.collision.rotateDoor(door, doorAngle(door, motion));
      } else {
        this.setRoomOpen(door, wasOpen);
      }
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
    // Check the two progression barriers on the authored layout, after
    // restoring keys (including the v1 fallback for saves without keys).
    const stairs = model.getObjectByName('B1 Stair gate');
    const accessible = (point: Vector3Save) => {
      if (!this.prisonStart || !stairs) return true;
      // Walkable ground extends beyond the estate. Validate restored data
      // against the playable side of the wall, before checking floor support.
      if (Math.abs(point.x) >= 52 || Math.abs(point.z) >= 34) return false;
      if (point.y > 5.9) {
        // L2 partitions in MansionAccess. Both doors into each of these
        // rooms require the same key. Preserve legitimate dropped keys.
        if (point.x < -13 && point.z < 0 && !this.keys.has('Ivory Key')) return false;
        if (point.x > -13 && point.x < -5.2 && point.z < -2.5 && !this.keys.has('Copper Key')) return false;
        if (point.x > 5.2 && point.x < 13 && point.z < -1 && !this.keys.has('Cobalt Key')) return false;
        if (point.x > 13 && point.z > -1 && !this.inventory.has('Master Key') &&
            !data.droppedItems?.['Master Key'] && !this.roomDoors.some(door =>
              door.userData.key === 'Master Key' && door.userData.isOpen)) return false;
      }
      if (!data.puzzle.solved) {
        const spawn = checkpoints?.bedroom;
        return !!spawn && Math.abs(point.x - spawn.x) < 1.95 && point.z < bedroomDoor.position.z &&
          Math.abs(point.y - spawn.y) < 0.35;
      }
      return this.keys.has('Basement Key') ||
        (point.z < stairs.position.z && Math.abs(point.y - stairs.position.y - 1.65) < 0.35);
    };
    if ((data.layout === 'prison') === this.prisonStart) {
      for (const id of INVENTORY_ITEMS) {
        const point = data.droppedItems?.[id];
        const item = model.getObjectByName(id);
        if (!point || !item?.visible || !item.parent || locksKeyInsideArchive(id, point)) continue;
        const eye = new THREE.Vector3(point.x, point.y - dropHeight(id) + 1.65, point.z);
        if (!accessible(eye) || !this.isSafeSavePosition(eye, 0.025) || !this.collision.isModelPositionClear(eye)) continue;
        const restored = new THREE.Vector3().copy(point);
        const occupied = this.droppedPositions();
        if (overlapsDrop(restored, occupied)) {
          // A legacy stack must not cost an item if all nearby positions are blocked.
          const alternative = this.findDropPoint(id, restored, eye, model.userData.walkableSurfaces, occupied, eye);
          if (alternative && accessible(alternative.clone().setY(alternative.y - dropHeight(id) + 1.65))) {
            restored.copy(alternative);
          }
        }
        item.position.copy(item.parent.worldToLocal(restored));
        item.updateWorldMatrix(false, true);
        item.userData.dropped = true;
      }
    }
    for (const unit of this.furniture) {
      unit.reset();
      if (data.openFurniture?.includes(unit.key.name)) {
        unit.open = true;
        unit.updateMotion(.4, this.keys.has(unit.key.name as RingKey) || this.inventory.has(unit.key.name));
      }
    }
    this.checkpoint.copy(safe);
    this.checkpointName = data.checkpoint === 'storage' ? 'Storage Room' : 'Bedroom';
    this.camera.position.copy(
      data.player.position && (data.layout === 'prison') === this.prisonStart &&
        accessible(data.player.position) && this.isSafeSavePosition(data.player.position) &&
        this.collision.isModelPositionClear(new THREE.Vector3().copy(data.player.position))
        ? data.player.position
        : safe,
    );
    this.player.setView(data.player.yaw, data.player.pitch);
    this.player.resetMotion();
    this.updateFloorIndicator();
    this.endings.restore(data.ending);

    this.safeRespawnTime = GHOST_DIFFICULTY[this.settings.difficulty].attack;
    if (previous !== this.settings.difficulty) this.events.emit({ type: 'difficulty', difficulty: this.settings.difficulty });
    if (this.puzzle.isSolved) {
      this.enemies.forEach(enemy => enemy.restartPatrol(this.camera.position));
    } else {
      this.enemies.forEach((enemy) => enemy.deactivate());
    }

    this.updateHud();
    if (this.endings.current === 'escape') this.showVictory();
    else if (this.lives === 0) this.showGameOver();
    return true;
  }

  private isSafeSavePosition(position: THREE.Vector3 | Vector3Save, tolerance = 0.35): boolean {
    const model = this.scene.mansionModel;
    const floors = model?.userData.floorHeights as number[] | undefined;
    const walkable = model?.userData.walkableSurfaces as THREE.Mesh[] | undefined;
    const maxX = this.prisonStart ? 55 : 4.7;
    const maxZ = this.prisonStart ? 35 : 5.7;
    if (!floors?.length || !walkable?.length ||
        this.collision.insidePlayerObstacle?.(new THREE.Vector3().copy(position)) ||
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
      Math.abs(hit.point.y - (position.y - 1.65)) <= tolerance,
    );
  }

  private beginCapture(enemy: GhostAI): void {
    if (this.capture || this.ended || this.lives <= 0 || this.safeRespawnTime > 0) return;
    this.stunPulse?.cancel();
    this.ambience.enemyCaught(enemy.modelKind);
    const eye = this.camera.position.clone();
    const toward = eye.clone().sub(enemy.root.getWorldPosition(new THREE.Vector3()));
    const yaw = enemy.root.rotation.y;
    const turn = Math.atan2(toward.x, toward.z) - yaw;
    this.capture = {
      elapsed: 0, enemy, eye, yaw, eyeHeight: this.eyeHeight, turn: Math.atan2(Math.sin(turn), Math.cos(turn)),
      start: this.camera.quaternion.clone(), zoom: this.camera.zoom,
      filter: this.renderer.instance.domElement.style.filter || '',
    };
    enemy.motion?.beginAttack();
    this.controls.touch?.reset(true);
    this.controls.pointerLock.enabled = false;
    this.interactionPrompt.setAiming(false, false);
    this.interactionPrompt.update(undefined);
  }

  private animateCapture(dt: number): void {
    const shot = this.capture;
    if (!shot) return;
    const { enemy, eye } = shot;
    const child = enemy.modelKind === 'child';
    const reduced = this.settings.reducedMotion;
    const t = shot.elapsed += Math.max(0, dt);
    const { smoothstep } = THREE.MathUtils;
    enemy.root.rotation.y = shot.yaw + shot.turn * smoothstep(t,0,.21);
    const face = enemy.motion?.attack(t,eye) ??
      enemy.root.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,child ? .62 : 1.72,0));
    this.camera.position.copy(eye);
    if (child && enemy.motion) {
      // Keep yaw stable when a crawling head passes directly under the camera.
      const toward = enemy.root.position.clone().sub(eye).setY(0).normalize();
      const depth = face.clone().sub(eye).dot(toward);
      if (depth < .11) face.addScaledVector(toward, .11 - depth);
    }
    this.camera.lookAt(face);
    this.camera.quaternion.slerp(shot.start, 1 - smoothstep(t,0,.32));
    const impact = smoothstep(t,.41,.49);
    if (!reduced && !child && t > .41) {
      // A short sideways blow followed by a heavier fall, always above the player's floor.
      const time = t - .41;
      const shock = Math.sin(time*67) * Math.exp(-time*11);
      const fall = Math.min(1, time/.45) ** 2;
      this.camera.position.y -= Math.max(0, shot.eyeHeight - .26) * fall;
      this.camera.rotateY(-.32*impact + .075*shock);
      this.camera.rotateX(.11*impact - .45*fall + .06*shock);
      this.camera.rotateZ(.19*impact + .72*fall + .09*shock);
    }
    this.camera.zoom = shot.zoom * (1 + (reduced ? .04 : child ? .46 : .13) * smoothstep(t,.26,.55));
    const canvas = this.renderer.instance.domElement;
    canvas.style.filter = 'brightness(' + (1 - smoothstep(t,.68,.94)) + ')';
    if (t >= .95) {
      this.capture = undefined;
      this.camera.zoom = shot.zoom;
      enemy.motion?.reset();
      if (this.lives <= 1) canvas.style.filter = shot.filter;
      this.knockout = { elapsed: 0, filter: shot.filter, pauseAfter: !!shot.pauseAfter, respawned: false };
      this.controls.setGameplayInputLocked(true);
      this.pad.requireNeutral();
      this.handlePlayerCaught(true);
    }
    this.camera.updateProjectionMatrix();
  }

  private handlePlayerCaught(deferRespawn = false): void {
    if (this.ended || this.safeRespawnTime > 0 || this.lives <= 0) return;
    this.safeRespawnTime = GHOST_DIFFICULTY[this.settings.difficulty].attack;
    this.lives = Math.max(0, this.lives - 1);
    this.events.emit({ type: 'caught', lives: this.lives });
    this.cancelHideMotion();
    if (this.lives <= 0) {
      this.knockout = undefined;
      this.showGameOver();
      return;
    }
    if (!deferRespawn && this.returnToCheckpoint('caught')) {
      this.showMessage('Tertangkap', `Kamu kehilangan satu nyawa. Sisa ${this.lives}.`);
    }
  }

  private cancelHideMotion(): void {
    this.lastGrounded = undefined;
    if (this.hideMotion) this.renderer.instance.domElement.style.filter = '';
    this.hideMotion = undefined;
    this.hideReturnView = undefined;
    this.hiddenSpot = undefined;
  }

  private safeCheckpoint(origin: THREE.Vector3): THREE.Vector3 | undefined {
    // Keep alternatives close to the authored spawn and on the same floor.
    for (const radius of [0, 0.35, 0.7]) {
      for (let i = 0; i < (radius ? 8 : 1); i++) {
        const angle = i * Math.PI / 4;
        const point = origin.clone();
        point.x += radius * Math.cos(angle);
        point.z += radius * Math.sin(angle);
        if (this.isSafeSavePosition(point, 0.12) && this.collision.isModelPositionClear(point)) return point;
      }
    }
  }

  private restartBlocker(): string | undefined {
    if (this.enemies.some(enemy => enemy.currentState === 'CHASE')) {
      return 'Tidak bisa mulai ulang saat dikejar. Lepaskan diri terlebih dahulu.';
    }
    if (this.restartCooldown > 0) return `Mulai ulang tersedia setelah ${Math.ceil(this.restartCooldown)} detik bermain.`;
    if (!this.safeCheckpoint(this.checkpoint)) return 'Titik simpan terhalang. Mulai ulang belum tersedia.';
  }

  private returnToCheckpoint(reason: 'manual' | 'fall' | 'caught' | 'blocked'): boolean {
    if (this.ended || (reason === 'manual' && this.restartBlocker())) return false;
    const point = this.safeCheckpoint(this.checkpoint);
    const initial = this.scene.mansionModel?.userData.checkpoints?.bedroom;
    const target = point ?? (initial ? this.safeCheckpoint(initial) : undefined);
    if (!target) {
      this.openPadMenu();
      return false;
    }
    this.cancelHideMotion();
    this.controls.setGameplayInputLocked(this.padMenu.open || !!this.knockout);
    this.stunPulse?.cancel();
    this.camera.position.copy(target);
    this.player.setView(this.prisonStart && (!point || this.checkpointName === 'Bedroom') ? Math.PI : 0);
    this.player.resetMotion();
    this.safeRespawnTime = GHOST_DIFFICULTY[this.settings.difficulty].attack;
    if (reason === 'manual') this.restartCooldown = RESTART_SECONDS;
    if (reason === 'blocked') this.showMessage('Kembali ke Titik Simpan', 'Jalan keluar terhalang.');
    if (reason === 'fall') this.showMessage('Kembali ke Titik Simpan', 'Kamu terjatuh dari area permainan.');
    if (reason === 'caught' && this.puzzle.isSolved) {
      this.enemies.forEach(enemy => enemy.restartPatrol(this.camera.position));
    }
    this.updateFloorIndicator();
    this.updateHud();
    return true;
  }

  private showGameOver(): void {
    if (this.ended) return;
    this.ended = true;
    this.puzzle.setPaused(true);
    this.currentDeltaTime = 0;
    this.controls.setGameplayInputLocked(true);
    this.interactionPrompt.setAiming(false, false);
    this.interactionPrompt.update(undefined);
    this.hud.inert = true;
    this.updateHud();
    this.updateAmbience();
    this.events.emit({ type: 'ending', ending: 'gameOver' });
    const overlay = document.createElement('div');
    overlay.className = 'victory-overlay';
    const section = document.createElement('section');
    section.innerHTML = '<h1>PERMAINAN BERAKHIR</h1><p>Rumah itu telah merenggut kesempatan terakhirmu.</p>';
    const retry = this.createHudButton('COBA LAGI', () => this.openPadMenu('reset'));
    section.append(retry, this.createHudButton('MENU UTAMA', () => window.location.reload()));
    const hint = document.createElement('p');
    hint.textContent = this.padLabel(0) + ' Coba lagi · ' + this.padLabel(1) + ' Menu utama';
    section.append(hint);
    overlay.append(section);
    this.terminalOverlay = overlay;
    document.body.append(overlay);
    retry.focus();
  }

  private showMessage(title: string, information: string): void {
    const important = /Gagal|Terhalang|Tertangkap|Titik Simpan|Tidak Bisa|Slendrina|Gerbang|Terkunci|Dimuat|Disimpan|Catatan penjaga/.test(title);
    this.clueFeedback.notify(title, information, important ? 2 : 1);
  }

  private addEndingActions(overlay: HTMLDivElement): void {
    overlay.querySelector('button')?.addEventListener('click', () => this.startNewGame());
    const section = overlay.querySelector('section');
    section?.append(this.createHudButton('MENU UTAMA', () => window.location.reload()));
    const hint = document.createElement('p');
    hint.textContent = 'Kontroler • ' + this.padLabel(0) + ' Main lagi · ' + this.padLabel(1) + ' Menu utama';
    section?.append(hint);
  }

  private isGateSecured(): boolean {
    return !!this.relay?.length && this.relayStep < relayOrder.length;
  }

  private showVictory(): void {
    if (this.ended) return;
    const firstEscape = this.endings.current === 'none';
    if (firstEscape && (this.isGateSecured() ||
        !this.endings.completeEscape(this.fuseInstalled, this.inventory.has('Master Key')))) return;
    if (this.endings.current !== 'escape') return;
    this.ended = true;
    this.controls.setGameplayInputLocked(true);
    this.puzzle.setPaused(true);
    this.updateAmbience();
    if (firstEscape) {
      this.events.emit({ type: 'ending', ending: 'escape' });
      this.saveStore.save(this.createSaveData());
      this.beginStory('escape');
    } else this.showResults();
  }

  private showResults(): void {
    this.gameplayUI.hidden = true;
    const overlay = document.createElement('div');
    overlay.className = 'victory-overlay';
    overlay.innerHTML = `<section><h1>KAMU BERHASIL KELUAR</h1>
      <p>Pada 14 Oktober 1987, Mira tidak pergi. Suaminya mengunci dia di bawah rumah. Aku keluar membawa bukti yang dia ingin semua orang lupakan.</p>
      <p>Gerbang itu menahannya. Tapi saat layar ponselku gelap, wajahnya masih terpantul di sana.</p>
      <button type="button">MAIN LAGI</button></section>`;
    this.addEndingActions(overlay);
    this.terminalOverlay = overlay;
    document.body.append(overlay);
    overlay.querySelector('button')?.focus();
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
