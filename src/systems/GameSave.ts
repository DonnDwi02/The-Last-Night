import type { Difficulty, PuzzleClueId, PuzzleProgress } from './Puzzle';

export const GAME_SAVE_KEY = 'the-last-night.save';
export const GAME_SAVE_VERSION = 1;
export const startingLives = { easy: 5, normal: 3, hard: 2 } as const;
export const RESTART_SECONDS = 30;

export const KEY_IDS = ['Basement Key','Ivory Key','Cobalt Key','Copper Key'] as const;
export type RingKey = typeof KEY_IDS[number];
export type InventoryItemId = 'Fuse' | 'Master Key' | 'Flashlight' | 'Stun Device';
export type CheckpointId = 'bedroom' | 'storage';
export type EndingId = 'none' | 'escape';

export interface Vector3Save {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface DoorMotionSave {
  readonly name: string;
  readonly open: boolean;
  readonly time: number;
}

export interface GameSaveData {
  readonly openFurniture?: readonly string[];
  readonly doorMotions?: readonly DoorMotionSave[];
  readonly droppedItems?: Partial<Record<InventoryItemId, Vector3Save>>;
  readonly keys?: readonly RingKey[];
  readonly activeSlot?: number;
  readonly relayStep?: number;
  readonly documents?: readonly string[];
  readonly flashlightOn?: boolean;
  readonly openedRooms?: readonly string[];
  readonly layout?: 'prison';
  readonly version: typeof GAME_SAVE_VERSION;
  readonly savedAt: number;
  readonly player: {
    readonly position: Vector3Save | null;
    readonly pitch: number;
    readonly yaw: number;
  };
  readonly inventory: readonly InventoryItemId[];
  readonly fuseInstalled: boolean;
  readonly masterKeyOwned: boolean;
  readonly puzzle: PuzzleProgress & { readonly difficulty: Difficulty };
  readonly checkpoint: CheckpointId;
  readonly lives: number;
  readonly stunCharges: number;
  readonly stunDropped?: boolean;
  readonly stunCooldown?: number;
  readonly restartCooldown?: number;
  readonly doors: {
    readonly bedroomOpen: boolean;
    readonly mainExitOpen: boolean;
  };
  readonly ending: EndingId;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type LoadSaveResult =
  | { readonly status: 'ok'; readonly data: GameSaveData }
  | { readonly status: 'missing' }
  | { readonly status: 'invalid' }
  | { readonly status: 'unavailable' };

export const INVENTORY_ITEMS: ReadonlySet<InventoryItemId> = new Set([
  'Fuse',
  'Master Key',
  'Flashlight',
  'Stun Device',
]);
const CLUE_IDS = new Set<PuzzleClueId>(['note', 'photograph', 'calendar']);
const DIFFICULTIES = new Set<Difficulty>(['easy', 'normal', 'hard']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isVector(value: unknown): value is Vector3Save {
  if (!isRecord(value)) return false;
  return isFiniteNumber(value.x) && isFiniteNumber(value.y) && isFiniteNumber(value.z) &&
    Math.abs(value.x) <= 55 && value.y >= -9 && value.y <= 20 && Math.abs(value.z) <= 35;
}

/** Validate and copy plain JSON data before any runtime state is mutated. */
export function validateGameSave(value: unknown): GameSaveData | undefined {
  if (!isRecord(value) || value.version !== GAME_SAVE_VERSION || !isFiniteNumber(value.savedAt)) {
    return undefined;
  }
  if (value.keys !== undefined && (!Array.isArray(value.keys) ||
      value.keys.some(key => !KEY_IDS.includes(key)) || new Set(value.keys).size !== value.keys.length)) return undefined;
  if (value.activeSlot !== undefined && (!Number.isInteger(value.activeSlot) ||
      (value.activeSlot as number) < 0 || (value.activeSlot as number) > 3)) return undefined;
  if (value.openedRooms !== undefined && (!Array.isArray(value.openedRooms) ||
      value.openedRooms.length > 32 || value.openedRooms.some(n => typeof n !== 'string' || n.length > 64))) return undefined;
  if (value.openFurniture !== undefined && (!Array.isArray(value.openFurniture) ||
      value.openFurniture.length > 6 || new Set(value.openFurniture).size !== value.openFurniture.length ||
      value.openFurniture.some(id => ![...KEY_IDS, 'Master Key', 'Stun Device'].includes(id)))) return undefined;
  const doorMotions: DoorMotionSave[] = [];
  if (value.doorMotions !== undefined) {
    if (!Array.isArray(value.doorMotions) || value.doorMotions.length > 32) return undefined;
    for (const motion of value.doorMotions) {
      if (!isRecord(motion) || typeof motion.name !== 'string' || !motion.name || motion.name.length > 64 ||
          typeof motion.open !== 'boolean' || !isFiniteNumber(motion.time) || motion.time < 0 || motion.time > 1 ||
          doorMotions.some(entry => entry.name === motion.name)) return undefined;
      doorMotions.push({ name: motion.name, open: motion.open, time: motion.time });
    }
  }
  if (!isRecord(value.player) ||
      (value.player.position !== null && !isVector(value.player.position)) ||
      !isFiniteNumber(value.player.pitch) || Math.abs(value.player.pitch) > Math.PI / 2 + 0.1 ||
      !isFiniteNumber(value.player.yaw) || Math.abs(value.player.yaw) > 10_000) {
    return undefined;
  }
  if (!Array.isArray(value.inventory) || value.inventory.length > INVENTORY_ITEMS.size ||
      value.inventory.some((item) => typeof item !== 'string' || !INVENTORY_ITEMS.has(item as InventoryItemId)) ||
      new Set(value.inventory).size !== value.inventory.length) {
    return undefined;
  }
  if (!isRecord(value.puzzle) || typeof value.puzzle.solved !== 'boolean' ||
      typeof value.puzzle.difficulty !== 'string' || !DIFFICULTIES.has(value.puzzle.difficulty as Difficulty) ||
      !Array.isArray(value.puzzle.examinedClues) || value.puzzle.examinedClues.length > CLUE_IDS.size ||
      !isFiniteNumber(value.puzzle.attemptsUsed) || !Number.isInteger(value.puzzle.attemptsUsed) ||
      value.puzzle.attemptsUsed < 0 ||
      value.puzzle.examinedClues.some((clue) => typeof clue !== 'string' || !CLUE_IDS.has(clue as PuzzleClueId)) ||
      new Set(value.puzzle.examinedClues).size !== value.puzzle.examinedClues.length) {
    return undefined;
  }
  if (value.relayStep !== undefined && (!Number.isInteger(value.relayStep) ||
      (value.relayStep as number) < 0 || (value.relayStep as number) > 3 ||
      (value.ending === 'escape' && value.relayStep !== 3))) return undefined;
  if (value.documents !== undefined && (!Array.isArray(value.documents) ||
      value.documents.length > 128 || new Set(value.documents).size !== value.documents.length ||
      value.documents.some(id => typeof id !== 'string' || !/^[a-z0-9_-]{1,64}$/.test(id)))) return undefined;
  if (value.flashlightOn !== undefined && (typeof value.flashlightOn !== 'boolean' ||
      (value.flashlightOn && !value.inventory.includes('Flashlight')))) return undefined;
  const droppedItems: GameSaveData['droppedItems'] = {};
  if (value.droppedItems !== undefined) {
    if (!isRecord(value.droppedItems)) return undefined;
    for (const [name, point] of Object.entries(value.droppedItems)) {
      const id = name as InventoryItemId;
      if (!INVENTORY_ITEMS.has(id) || !isVector(point) || value.inventory.includes(id) ||
          (id === 'Fuse' && value.fuseInstalled) ||
          (id === 'Stun Device' && value.stunDropped !== true)) return undefined;
      droppedItems[id] = { x: point.x, y: point.y, z: point.z };
    }
  }
  const { difficulty, attemptsUsed, lockoutMilliseconds } = value.puzzle;
  const { restartCooldown } = value;
  if (restartCooldown !== undefined && (!isFiniteNumber(restartCooldown) ||
      restartCooldown < 0 || restartCooldown > RESTART_SECONDS)) return undefined;
  const limit = difficulty === 'hard' ? 3 : difficulty === 'normal' ? 5 : null;
  if (attemptsUsed > (limit ?? 10_000)) return undefined;
  const { stunCooldown, stunDropped } = value;
  if (lockoutMilliseconds !== undefined &&
      (!isFiniteNumber(lockoutMilliseconds) || lockoutMilliseconds < 0 || lockoutMilliseconds > 10_000 ||
       (lockoutMilliseconds > 0 && (value.puzzle.solved || attemptsUsed !== limit)))) {
    return undefined;
  }
  if (stunCooldown !== undefined &&
      (!isFiniteNumber(stunCooldown) || stunCooldown < 0 || stunCooldown > 8)) return undefined;
  if (stunDropped !== undefined &&
      (typeof stunDropped !== 'boolean' || (stunDropped && value.inventory.includes('Stun Device')))) {
    return undefined;
  }
  if (typeof value.fuseInstalled !== 'boolean' || typeof value.masterKeyOwned !== 'boolean' ||
      (value.checkpoint !== 'bedroom' && value.checkpoint !== 'storage') ||
      !Number.isInteger(value.lives) || (value.lives as number) < 0 || (value.lives as number) > 5 ||
      !Number.isInteger(value.stunCharges) || (value.stunCharges as number) < 0 || (value.stunCharges as number) > 3 ||
      !isRecord(value.doors) || typeof value.doors.bedroomOpen !== 'boolean' ||
      typeof value.doors.mainExitOpen !== 'boolean' ||
      (value.ending !== 'none' && value.ending !== 'escape')) {
    return undefined;
  }

  const solved = value.puzzle.solved;
  const ended = value.ending === 'escape';
  if ((value.lives as number) > startingLives[difficulty as Difficulty] ||
      (ended && value.lives === 0) ||
      (value.checkpoint === 'storage' && (!solved ||
        (value.layout === 'prison' && Array.isArray(value.keys) && !value.keys.includes('Basement Key'))))) return undefined;
  if (value.doors.bedroomOpen !== solved || value.doors.mainExitOpen !== ended ||
      value.masterKeyOwned !== value.inventory.includes('Master Key') ||
      (ended && (!value.fuseInstalled || !value.masterKeyOwned))) {
    return undefined;
  }

  return {
    version: GAME_SAVE_VERSION,
    ...(restartCooldown !== undefined ? { restartCooldown } : {}),
    ...(Object.keys(droppedItems).length ? { droppedItems } : {}),
    ...(value.keys ? { keys: [...value.keys] } : {}),
    ...(value.relayStep !== undefined ? { relayStep: value.relayStep as number } : {}),
    ...(value.openFurniture ? { openFurniture: [...value.openFurniture] } : {}),
    ...(value.documents ? { documents: [...value.documents] } : {}),
    ...(typeof value.flashlightOn === 'boolean' ? { flashlightOn: value.flashlightOn } : {}),
    ...(typeof value.activeSlot === "number" ? { activeSlot: value.activeSlot } : {}),
    ...(doorMotions.length ? { doorMotions } : {}),
    ...(value.openedRooms ? { openedRooms: [...value.openedRooms] } : {}),
    ...(value.layout === 'prison' ? { layout: 'prison' as const } : {}),
    savedAt: value.savedAt,
    player: {
      position: value.player.position === null ? null : {
        x: value.player.position.x,
        y: value.player.position.y,
        z: value.player.position.z,
      },
      pitch: value.player.pitch,
      yaw: value.player.yaw,
    },
    inventory: [...value.inventory] as InventoryItemId[],
    fuseInstalled: value.fuseInstalled,
    masterKeyOwned: value.masterKeyOwned,
    puzzle: {
      difficulty: value.puzzle.difficulty as Difficulty,
      solved,
      examinedClues: [...value.puzzle.examinedClues] as PuzzleClueId[],
      attemptsUsed,
      ...(lockoutMilliseconds !== undefined ? { lockoutMilliseconds } : {}),
    },
    checkpoint: value.checkpoint,
    lives: value.lives as number,
    stunCharges: value.stunCharges as number,
    ...(stunDropped !== undefined ? { stunDropped } : {}),
    ...(stunCooldown !== undefined ? { stunCooldown } : {}),
    doors: {
      bedroomOpen: value.doors.bedroomOpen,
      mainExitOpen: value.doors.mainExitOpen,
    },
    ending: value.ending,
  };
}

export class GameSaveStore {
  constructor(
    private readonly getStorage: () => StorageLike = () => window.localStorage,
    private readonly key = GAME_SAVE_KEY,
  ) {}

  save(value: unknown): boolean {
    const data = validateGameSave(value);
    if (!data) return false;
    try {
      this.getStorage().setItem(this.key, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }

  load(): LoadSaveResult {
    let raw: string | null;
    try {
      raw = this.getStorage().getItem(this.key);
    } catch {
      return { status: 'unavailable' };
    }
    if (raw === null) return { status: 'missing' };

    try {
      const parsed: unknown = JSON.parse(raw);
      // Older v1 sessions could switch difficulty without changing remaining lives.
      if (isRecord(parsed) && parsed.restartCooldown === undefined && isRecord(parsed.puzzle) &&
          DIFFICULTIES.has(parsed.puzzle.difficulty as Difficulty) &&
          typeof parsed.lives === 'number' && Number.isInteger(parsed.lives) && parsed.lives <= 5) {
        parsed.lives = Math.min(parsed.lives, startingLives[parsed.puzzle.difficulty as Difficulty]);
      }
      const data = validateGameSave(parsed);
      return data ? { status: 'ok', data } : { status: 'invalid' };
    } catch {
      return { status: 'invalid' };
    }
  }

  clear(): boolean {
    try {
      this.getStorage().removeItem(this.key);
      return true;
    } catch {
      return false;
    }
  }
}
