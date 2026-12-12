import type { PuzzleClue } from '../systems/Puzzle';

export class ClueFeedback {
  private readonly root = document.createElement('p');
  private timeout: number | undefined;

  constructor() {
    this.root.className = 'clue-feedback';
    this.root.setAttribute('role', 'status');
    this.root.hidden = true;
    document.body.append(this.root);
  }

  show(clue: PuzzleClue): void {
    this.root.textContent = `${clue.title}: ${clue.information}`;
    this.root.hidden = false;
    if (this.timeout !== undefined) window.clearTimeout(this.timeout);
    this.timeout = window.setTimeout(() => {
      this.root.hidden = true;
      this.timeout = undefined;
    }, 6000);
  }

  dispose(): void {
    if (this.timeout !== undefined) window.clearTimeout(this.timeout);
    this.root.remove();
  }
}
