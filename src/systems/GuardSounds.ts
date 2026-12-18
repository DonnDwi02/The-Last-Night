import { Vector3 } from 'three';
import type { GameplayEvents } from '../core/GameplayEvents';
import type { GhostAI } from './GhostAI';

/** Drop events carry world coordinates, not the player's current position. */
export function bindGuardSounds(events: GameplayEvents, guards: readonly GhostAI[]): () => void {
  return events.subscribe(event => {
    if (event.type !== 'drop') return;
    const { x, y, z } = event.position;
    const source = new Vector3(x, y, z);
    for (const guard of guards) guard.hearSound(source);
  });
}
