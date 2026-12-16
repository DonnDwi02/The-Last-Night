import type { PuzzleClue } from '../systems/Puzzle';

export class ClueFeedback {
  private readonly root = document.createElement('p');
  private remainingSeconds = 0;

  constructor() {
    this.root.className = 'clue-feedback';
    this.root.setAttribute('role', 'status');
    this.root.hidden = true;
    document.body.append(this.root);
  }

  show(clue: PuzzleClue): void {
    this.root.textContent = `${clue.title}: ${clue.information}`;
    this.root.hidden = false;
    this.remainingSeconds = 6;
  }

  update(deltaSeconds: number): void {
    if (this.root.hidden) return;
    this.remainingSeconds -= deltaSeconds;
    if (this.remainingSeconds <= 0) this.root.hidden = true;
  }

  dispose(): void {
    this.root.remove();
  }
}
