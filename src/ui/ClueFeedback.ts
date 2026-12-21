import type { PuzzleClue } from '../systems/Puzzle';

export class ClueFeedback {
  private readonly root = document.createElement('p');
  private remainingSeconds = 0;
  private priority = -1;
  private pending: { text: string; priority: number }[] = [];

  constructor(parent: HTMLElement = document.body) {
    this.root.className = 'clue-feedback';
    this.root.setAttribute('role', 'status');
    this.root.hidden = true;
    parent.append(this.root);
  }

  show(clue: PuzzleClue): void {
    this.notify(clue.title, clue.information, 2);
  }

  clear(): void {
    this.pending.length = 0;
    this.root.hidden = true;
    this.remainingSeconds = 0;
    this.priority = -1;
  }

  notify(title: string, information: string, priority = 1): void {
    const text = title + (title.endsWith(':') ? ' ' : ' — ') + information;
    if (priority === 0) this.pending = this.pending.filter(item => item.priority !== 0);
    if (!this.root.hidden) {
      if (this.root.textContent === text || this.pending.some(item => item.text === text)) return;
      if (this.priority > 0 && priority <= this.priority) {
        this.pending.push({text,priority});
        this.pending.sort((a,b) => b.priority - a.priority);
        this.pending.length = Math.min(this.pending.length, 4);
        return;
      }
    }
    this.display(text, priority);
  }

  private display(text: string, priority: number): void {
    this.priority = priority;
    this.root.textContent = text;
    this.root.hidden = false;
    this.remainingSeconds = text.includes('\n') ? Math.max(6, Math.ceil(text.length / 17)) : 6;
  }

  update(deltaSeconds: number): void {
    if (this.root.hidden) return;
    this.remainingSeconds -= deltaSeconds;
    if (this.remainingSeconds <= 0) {
      const next = this.pending.shift();
      if (next) this.display(next.text, next.priority);
      else this.clear();
    }
  }

  dispose(): void {
    this.root.remove();
  }
}
