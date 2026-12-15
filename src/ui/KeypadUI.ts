import {
  KeypadEntry,
  PuzzleSystem,
  type KeypadResult,
} from '../systems/Puzzle';

export class KeypadUI {
  private readonly root = document.createElement('div');
  private readonly title = document.createElement('h2');
  private readonly display = document.createElement('output');
  private readonly feedback = document.createElement('p');
  private readonly attempts = document.createElement('p');
  private readonly digitButtons: HTMLButtonElement[] = [];
  private readonly clearButton = this.createButton('Clear', 'keypad-clear');
  private readonly enterButton = this.createButton('Enter', 'keypad-enter');
  private readonly closeButton = this.createButton('×', 'keypad-close');
  private readonly onSubmit: (code: string) => KeypadResult;
  private readonly onLockChange: (locked: boolean) => void;
  private readonly entry = new KeypadEntry();
  private feedbackMessage = '';
  private refreshInterval: number | undefined;

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (this.root.hidden) return;

    if (event.code === 'Escape') {
      event.preventDefault();
      this.close();
      return;
    }

    if (/^\d$/.test(event.key)) {
      event.preventDefault();
      if (
        this.entry.value.length < 4 &&
        this.puzzle.getState().lockoutMilliseconds === 0
      ) {
        this.entry.appendDigit(event.key);
        this.feedbackMessage = '';
        this.render();
      }
      return;
    }

    if (event.code === 'Enter') {
      event.preventDefault();
      this.submitEntry();
    } else if (event.code === 'Backspace') {
      event.preventDefault();
      this.entry.removeLast();
      this.feedbackMessage = '';
      this.render();
    } else if (event.code === 'Delete') {
      event.preventDefault();
      this.clearEntry();
    }
  };

  constructor(
    private readonly puzzle: PuzzleSystem,
    onSubmit: (code: string) => KeypadResult,
    onLockChange: (locked: boolean) => void,
  ) {
    this.onSubmit = onSubmit;
    this.onLockChange = onLockChange;
    this.root.className = 'keypad-overlay';
    this.root.hidden = true;
    this.root.innerHTML = '';

    const dialog = document.createElement('section');
    dialog.className = 'keypad-dialog';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'keypad-title');

    const header = document.createElement('header');
    this.title.id = 'keypad-title';
    this.title.textContent = 'Door Keypad';
    header.append(this.title, this.closeButton);

    this.display.className = 'keypad-display';
    this.display.setAttribute('aria-label', 'Four digit code');
    this.display.setAttribute('aria-live', 'polite');
    this.feedback.className = 'keypad-feedback';
    this.feedback.setAttribute('role', 'status');
    this.attempts.className = 'keypad-attempts';

    const grid = document.createElement('div');
    grid.className = 'keypad-grid';
    for (let digit = 1; digit <= 9; digit += 1) {
      this.addDigitButton(grid, String(digit));
    }
    grid.append(this.clearButton);
    this.addDigitButton(grid, '0');
    grid.append(this.enterButton);

    dialog.append(header, this.display, this.feedback, this.attempts, grid);
    this.root.append(dialog);
    document.body.append(this.root);

    this.clearButton.addEventListener('click', this.clearEntry);
    this.enterButton.addEventListener('click', this.submitEntry);
    this.closeButton.addEventListener('click', this.close);
    document.addEventListener('keydown', this.handleKeyDown);
    this.render();
  }

  open(): void {
    if (!this.root.hidden || this.puzzle.isSolved) {
      return;
    }

    this.entry.clear();
    this.feedbackMessage = '';
    this.root.hidden = false;
    this.onLockChange(true);
    this.refreshInterval = window.setInterval(() => this.render(), 200);
    this.render();
    this.digitButtons[0]?.focus();
  }

  setDoorName(name: string): void {
    const readableName = name
      .replace(/\s*\.\d+$/, '')
      .replace(/\bdoor\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    this.title.textContent = `${readableName || 'Door'} Keypad`;
  }

  close = (): void => {
    const wasOpen = !this.root.hidden;
    this.root.hidden = true;
    if (this.refreshInterval !== undefined) {
      window.clearInterval(this.refreshInterval);
      this.refreshInterval = undefined;
    }
    // Always release the gameplay lock. This also repairs stale lock state if
    // another UI path hid the overlay before close() was called.
    this.onLockChange(false);
    if (wasOpen) this.closeButton.blur();
  };

  dispose(): void {
    this.close();
    document.removeEventListener('keydown', this.handleKeyDown);
    this.root.remove();
  }

  private addDigitButton(parent: HTMLElement, digit: string): void {
    const button = this.createButton(digit, 'keypad-digit');
    button.addEventListener('click', () => {
      if (this.entry.value.length < 4 && this.puzzle.getState().lockoutMilliseconds === 0) {
        this.entry.appendDigit(digit);
        this.feedbackMessage = '';
        this.render();
      }
    });
    this.digitButtons.push(button);
    parent.append(button);
  }

  private createButton(label: string, className: string): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = label;
    return button;
  }

  private clearEntry = (): void => {
    if (this.puzzle.getState().lockoutMilliseconds > 0) {
      return;
    }
    this.entry.clear();
    this.feedbackMessage = '';
    this.render();
  };

  private submitEntry = (): void => {
    if (this.puzzle.isSolved || this.puzzle.getState().lockoutMilliseconds > 0) {
      return;
    }

    const result = this.entry.submit(this.onSubmit);
    this.feedbackMessage = this.getFeedback(result);
    this.render();

    if (result === 'correct' || result === 'solved') {
      // Door unlock and its gameplay callback already ran synchronously above.
      // Close now so the keypad does not keep movement/pointer input locked.
      this.close();
    }
  };

  private getFeedback(result: KeypadResult): string {
    switch (result) {
      case 'correct':
      case 'solved':
        return 'Correct Code — Bedroom unlocked.';
      case 'incorrect':
        return 'Incorrect Code.';
      case 'invalid':
        return 'Enter exactly four digits.';
      case 'locked':
        return 'Keypad is temporarily locked.';
    }
  }

  private render(): void {
    const state = this.puzzle.getState();
    const locked = state.lockoutMilliseconds > 0 || state.solved;
    this.display.value = `${this.entry.value.padEnd(4, '·')}`;
    this.feedback.textContent = state.lockoutMilliseconds > 0
      ? `Keypad locked. Try again in ${Math.ceil(state.lockoutMilliseconds / 1000)}s.`
      : this.feedbackMessage;
    this.attempts.textContent = state.attemptsRemaining === null
      ? 'Attempts: unlimited'
      : `Attempts remaining: ${state.attemptsRemaining}`;

    for (const button of this.digitButtons) {
      button.disabled = locked || this.entry.value.length >= 4;
    }
    this.clearButton.disabled = locked;
    this.enterButton.disabled = locked || this.entry.value.length !== 4;
  }
}
