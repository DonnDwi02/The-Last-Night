import type * as THREE from 'three';
import type { Interactable } from './Interaction';

export type Difficulty = 'easy' | 'normal' | 'hard';
export type PuzzleClueId = 'note' | 'photograph' | 'calendar';
export type KeypadResult =
  | 'correct'
  | 'incorrect'
  | 'invalid'
  | 'locked'
  | 'solved';

export interface PuzzleClue {
  readonly id: PuzzleClueId;
  readonly title: string;
  readonly information: string;
  readonly examined: boolean;
}

export interface KeypadState {
  readonly difficulty: Difficulty;
  readonly solved: boolean;
  readonly attemptsRemaining: number | null;
  readonly lockoutMilliseconds: number;
  readonly cluesExamined: number;
  readonly totalClues: number;
}

export interface PuzzleProgress {
  readonly solved: boolean;
  readonly examinedClues: readonly PuzzleClueId[];
  readonly attemptsUsed: number;
  readonly lockoutMilliseconds?: number;
}

const CORRECT_CODE = '8714';
const LOCKOUT_DURATION_MS = 10_000;
const ATTEMPT_LIMITS: Readonly<Record<Difficulty, number | null>> = {
  easy: null,
  normal: 5,
  hard: 3,
};

const CLUE_CONTENT: ReadonlyArray<
  Omit<PuzzleClue, 'examined'>
> = [
  {
    id: 'note',
    title: 'Catatan',
    information:
      'Gabungkan dua angka terakhir tahun pada foto dengan tanggal yang ditandai di kalender. Kunci tangga disimpan di laci meja penjaga di sayap timur B1. Cari buku tugas di atas meja.',
  },
  {
    id: 'photograph',
    title: 'Foto',
    information: 'Tahun yang tertera pada foto adalah 1987.\nKalau ada yang naik dari bawah, panggil Ayah. Jangan buka pintunya sendiri.',
  },
  {
    id: 'calendar',
    title: 'Kalender',
    information: 'Tanggal yang dilingkari pada kalender adalah 14.',
  },
];

export class PuzzleSystem {
  private difficulty: Difficulty = 'normal';
  private attemptsUsed = 0;
  private lockoutUntil = 0;
  private pausedAt?: number;
  private solved = false;
  private readonly examinedClues = new Set<PuzzleClueId>();

  get correctCode(): string {
    return CORRECT_CODE;
  }

  get isSolved(): boolean {
    return this.solved;
  }

  exportProgress(now = Date.now()): PuzzleProgress & { difficulty: Difficulty } {
    // Resolve expired locks before copying the attempt count, even with the keypad closed.
    const { difficulty, lockoutMilliseconds } = this.getState(now);
    return {
      difficulty,
      solved: this.solved,
      examinedClues: [...this.examinedClues],
      attemptsUsed: Math.min(this.attemptsUsed, 10_000),
      lockoutMilliseconds,
    };
  }

  restoreProgress(progress: PuzzleProgress, now = Date.now()): void {
    this.solved = progress.solved;
    this.examinedClues.clear();
    for (const clueId of progress.examinedClues) {
      if (CLUE_CONTENT.some((clue) => clue.id === clueId)) {
        this.examinedClues.add(clueId);
      }
    }
    const attemptLimit = ATTEMPT_LIMITS[this.difficulty];
    this.attemptsUsed = Number.isInteger(progress.attemptsUsed)
      ? Math.max(0, Math.min(progress.attemptsUsed, attemptLimit ?? 10_000))
      : 0;
    this.lockoutUntil = 0;
    if (!this.solved && this.attemptsUsed === attemptLimit) {
      // Old v1 saves recorded the limit but not the remaining time.
      const remaining = progress.lockoutMilliseconds ?? LOCKOUT_DURATION_MS;
      if (remaining > 0) this.lockoutUntil = now + Math.min(remaining, LOCKOUT_DURATION_MS);
      else this.attemptsUsed = 0;
    }
  }

  changeDifficulty(difficulty: Difficulty): void {
    if (difficulty === this.difficulty) return;
    const progress = this.exportProgress();
    if (progress.lockoutMilliseconds && difficulty === 'easy') return;
    const limit = ATTEMPT_LIMITS[difficulty];
    this.difficulty = difficulty;
    // Preserve any active lock across timed modes without counting paused time.
    this.restoreProgress({
      ...progress,
      attemptsUsed: limit === null ? 0 : progress.lockoutMilliseconds ? limit :
        Math.min(progress.attemptsUsed, limit - 1),
    }, this.pausedAt ?? Date.now());
  }

  setDifficulty(difficulty: Difficulty): void {
    this.difficulty = difficulty;
    this.attemptsUsed = 0;
    this.lockoutUntil = 0;
  }

  getClues(): readonly PuzzleClue[] {
    return CLUE_CONTENT.map((clue) => ({
      ...clue,
      examined: this.examinedClues.has(clue.id),
    }));
  }

  examineClue(id: PuzzleClueId): PuzzleClue | undefined {
    const clue = CLUE_CONTENT.find((candidate) => candidate.id === id);
    if (!clue) {
      return undefined;
    }

    this.examinedClues.add(id);
    return { ...clue, examined: true };
  }

  createClueInteractable(
    object: THREE.Object3D,
    id: PuzzleClueId,
  ): Interactable {
    return {
      object,
      prompt: 'Tekan E untuk memeriksa',
      onInteract: () => {
        this.examineClue(id);
      },
    };
  }

  setPaused(paused: boolean, now = Date.now()): void {
    if (paused) {
      this.pausedAt ??= now;
    } else if (this.pausedAt !== undefined) {
      if (this.lockoutUntil > this.pausedAt) this.lockoutUntil += now - this.pausedAt;
      this.pausedAt = undefined;
    }
  }

  getState(now = Date.now()): KeypadState {
    now = this.pausedAt ?? now;
    if (this.lockoutUntil > 0 && now >= this.lockoutUntil) {
      this.lockoutUntil = 0;
      this.attemptsUsed = 0;
    }

    const attemptLimit = ATTEMPT_LIMITS[this.difficulty];
    return {
      difficulty: this.difficulty,
      solved: this.solved,
      attemptsRemaining:
        attemptLimit === null
          ? null
          : Math.max(0, attemptLimit - this.attemptsUsed),
      lockoutMilliseconds: Math.max(0, this.lockoutUntil - now),
      cluesExamined: this.examinedClues.size,
      totalClues: CLUE_CONTENT.length,
    };
  }

  submitCode(code: string, now = Date.now()): KeypadResult {
    if (this.solved) {
      return 'solved';
    }

    const state = this.getState(now);
    if (state.lockoutMilliseconds > 0) {
      return 'locked';
    }
    if (!/^\d{4}$/.test(code)) {
      return 'invalid';
    }
    if (code === CORRECT_CODE) {
      this.solved = true;
      return 'correct';
    }

    this.attemptsUsed += 1;
    const attemptLimit = ATTEMPT_LIMITS[this.difficulty];
    if (attemptLimit !== null && this.attemptsUsed >= attemptLimit) {
      this.lockoutUntil = now + LOCKOUT_DURATION_MS;
    }
    return 'incorrect';
  }
}

export class KeypadEntry {
  private digits = '';

  get value(): string {
    return this.digits;
  }

  appendDigit(digit: string): boolean {
    if (!/^\d$/.test(digit) || this.digits.length >= 4) {
      return false;
    }
    this.digits += digit;
    return true;
  }

  removeLast(): void {
    this.digits = this.digits.slice(0, -1);
  }

  clear(): void {
    this.digits = '';
  }

  submit(submitCode: (code: string) => KeypadResult): KeypadResult {
    if (this.digits.length !== 4) {
      return 'invalid';
    }

    const result = submitCode(this.digits);
    if (result !== 'locked') {
      this.clear();
    }
    return result;
  }
}

