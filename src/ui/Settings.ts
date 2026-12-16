import type { Difficulty } from '../systems/Puzzle';

const storageKey = 'the-last-night.settings';
const levels: Difficulty[] = ['easy', 'normal', 'hard'];
const names = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };
export const startingLives = { easy: 5, normal: 3, hard: 2 };

export interface Settings {
  difficulty: Difficulty;
  sensitivity: number;
  volume: number;
}

export function readSettings(): Settings {
  const settings: Settings = { difficulty: 'normal', sensitivity: 100, volume: 100 };
  try {
    const data = JSON.parse(window.localStorage.getItem(storageKey) ?? '{}');
    if (levels.includes(data.difficulty)) settings.difficulty = data.difficulty;
    for (const key of ['sensitivity', 'volume'] as const) {
      const [min, max] = key === 'volume' ? [0, 100] : [25, 200];
      if (Number.isInteger(data[key]) && data[key] % (key === 'volume' ? 10 : 25) === 0 && data[key] >= min && data[key] <= max) settings[key] = data[key];
    }
  } catch { /* Storage may be disabled or corrupt. */ }
  return settings;
}

export function storeSettings(settings: Settings): void {
  try { window.localStorage.setItem(storageKey, JSON.stringify(settings)); }
  catch { /* Keep the in-memory settings for this session. */ }
}

// Share the same controls and step sizes between both dialogs.
export function settingRows(settings: Settings, apply: () => void) {
  return [
    {
      label: () => 'Kesulitan · ' + names[settings.difficulty],
      change: (step: number) => {
        settings.difficulty = levels[(levels.indexOf(settings.difficulty) + step + levels.length) % levels.length];
      },
    },
    {
      label: () => 'Sensitivitas kamera · ' + settings.sensitivity + '%',
      change: (step: number) => {
        settings.sensitivity = 25 + (settings.sensitivity - 25 + step * 25 + 200) % 200;
      },
    },
    {
      label: () => 'Volume umum · ' + settings.volume + '%',
      change: (step: number) => {
        settings.volume = (settings.volume + step * 10 + 110) % 110;
      },
    },
  ].map(row => ({
    label: row.label,
    adjust(button: HTMLButtonElement, step: number) {
      row.change(step);
      button.textContent = row.label();
      storeSettings(settings);
      apply();
    },
  }));
}

export type SettingRows = ReturnType<typeof settingRows>;
