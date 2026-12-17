import type { CheckpointId, Vector3Save } from '../systems/GameSave';
import type { Difficulty, KeypadResult } from '../systems/Puzzle';
import type { GhostState } from '../systems/GhostAI';

export type GameplayEvent =
  | { type: 'pickup' | 'drop'; item: string; position: Vector3Save }
  | { type: 'keypad'; result: KeypadResult }
  | { type: 'caught'; lives: number }
  | { type: 'checkpoint'; checkpoint: CheckpointId; saved: boolean }
  | { type: 'difficulty'; difficulty: Difficulty }
  | { type: 'enemy'; enemy: 'child' | 'husband'; state: GhostState }
  | { type: 'ending'; ending: 'escape' | 'gameOver' };

type Listener = (event: GameplayEvent) => void;

export class GameplayEvents {
  private readonly listeners = new Set<Listener>();

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(event: GameplayEvent): void {
    for (const listener of this.listeners) {
      try { listener(event); }
      catch (error) { console.error('Gameplay event', event.type, error); }
    }
  }

  clear(): void { this.listeners.clear(); }
}
