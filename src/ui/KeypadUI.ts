import type { GamepadInput } from '../game/GamepadInput';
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
  private readonly clearButton = this.createButton('Hapus', 'keypad-clear');
  private readonly enterButton = this.createButton('Masukkan', 'keypad-enter');
  private readonly closeButton = this.createButton('×', 'keypad-close');
  private readonly onSubmit: (code: string) => KeypadResult;
  private readonly onLockChange: (locked: boolean) => void;
  private readonly entry = new KeypadEntry();
  private feedbackMessage = '';
  private cursor = 0;
  private readonly padHint = document.createElement('p');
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
    this.title.textContent = 'Panel Kode Pintu';
    this.closeButton.setAttribute('aria-label', 'Tutup panel kode');
    this.closeButton.title = 'Tutup';
    header.append(this.title, this.closeButton);

    this.display.className = 'keypad-display';
    this.display.setAttribute('aria-label', 'Kode empat angka');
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

    this.padHint.hidden = true;
    this.padHint.textContent = 'D-pad Bergerak · A Pilih · X Hapus · Y Masukkan · B Tutup';
    dialog.append(header, this.display, this.feedback, this.attempts, grid, this.padHint);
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

    this.cursor = 0;
    this.entry.clear();
    this.feedbackMessage = '';
    this.root.hidden = false;
    this.onLockChange(true);
    this.refreshInterval = window.setInterval(() => this.render(), 200);
    this.render();
    this.digitButtons[0]?.focus();
  }

  get isOpen(): boolean { return !this.root.hidden; }

  navigate(pad: GamepadInput, label?: (button: number) => string): void {
    if (pad.pressed(1)) return this.close();
    const {dx, dy} = pad;
    const select = pad.pressed(0);
    if (!this.padHint.hidden && !dx && !dy && !select && !pad.pressed(2) && !pad.pressed(3)) return;
    if (this.padHint.hidden) {
      this.digitButtons[0].blur();
      if (label) this.padHint.textContent = 'Stik bergerak · ' + label(0) + ' Pilih · ' +
        label(2) + ' Hapus · ' + label(3) + ' Masukkan · ' + label(1) + ' Tutup';
    }
    this.padHint.hidden = false;
    this.cursor = ((Math.floor(this.cursor / 3) + dy + 4) % 4) * 3 + (this.cursor % 3 + dx + 3) % 3;
    const keys = [...this.digitButtons.slice(0, 9), this.clearButton, this.digitButtons[9], this.enterButton];
    if (pad.pressed(2)) this.clearEntry();
    else if (pad.pressed(3)) this.submitEntry();
    else if (select) keys[this.cursor].click();
    if (this.entry.value.length === 4 && select) this.cursor = 11;
    else if (!this.entry.value && (select || pad.pressed(2) || pad.pressed(3))) this.cursor = 0;
    if (!this.isOpen) return;
    keys.forEach((key, i) => key.classList.toggle('pad-selected', i === this.cursor));
    if (dx || dy || select) keys[this.cursor].scrollIntoView({block: 'nearest'});
  }

  setDoorName(name: string): void {
    const readableName = name
      .replace(/\s*\.\d+$/, '')
      .replace(/\bdoor\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    this.title.textContent = `Panel Kode • ${readableName || 'Pintu'}`;
  }

  close = (): void => {
    if (this.root.hidden) return;
    this.root.hidden = true;
    if (this.refreshInterval !== undefined) {
      window.clearInterval(this.refreshInterval);
      this.refreshInterval = undefined;
    }
    // Always release the gameplay lock. This also repairs stale lock state if
    // another UI path hid the overlay before close() was called.
    this.onLockChange(false);
    this.padHint.hidden = true;
    this.root.querySelector?.('.pad-selected')?.classList.remove('pad-selected');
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
        return 'Kode benar — pintu terbuka.';
      case 'incorrect':
        return 'Kode salah.';
      case 'invalid':
        return 'Masukkan tepat empat angka.';
      case 'locked':
        return 'Panel kode terkunci sementara.';
    }
  }

  private render(): void {
    const state = this.puzzle.getState();
    const locked = state.lockoutMilliseconds > 0 || state.solved;
    this.display.value = `${this.entry.value.padEnd(4, '·')}`;
    this.feedback.textContent = state.lockoutMilliseconds > 0
      ? `Panel kode terkunci. Coba lagi dalam ${Math.ceil(state.lockoutMilliseconds / 1000)} detik.`
      : this.feedbackMessage;
    this.attempts.textContent = state.attemptsRemaining === null
      ? 'Kesempatan: tidak terbatas'
      : `Sisa kesempatan: ${state.attemptsRemaining}`;

    for (const button of this.digitButtons) {
      button.disabled = locked || this.entry.value.length >= 4;
    }
    this.clearButton.disabled = locked;
    this.enterButton.disabled = locked || this.entry.value.length !== 4;
  }
}
1
