import { touchDevice } from '../game/TouchControls';
import { readTouchLayout, type TouchLayout } from '../game/TouchLayout';
import type { Difficulty } from '../systems/Puzzle';
import { defaultKeys, defaultButtons, readKeys, readButtons } from '../game/Bindings';

const storageKey = 'the-last-night.settings';
export const difficulties = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };
export const qualities = { low: 'Rendah', medium: 'Sedang', high: 'Tinggi' };
export const controlsDefault = {
  touchLayout: {} as TouchLayout,
  keyboard: defaultKeys, buttons: defaultButtons, swapSticks: false, toggleCrouch: false,
  sensitivity: 100, controllerSensitivity: 100, invertMouse: false, invertController: false, deadzone: 18,
};
export const defaults = {
  difficulty: 'normal' as Difficulty, ...controlsDefault, volume: 100,
  quality: 'medium' as keyof typeof qualities, brightness: 100, renderScale: 90, fps: 60,
  minimap: true, keyMarkers: false, objective: true, crosshair: true, hints: true, hud: true,
  textSize: 100, hudSize: 100, crosshairSize: 100, reducedMotion: false, contrast: false,
};
export type Settings = typeof defaults;
export const ranges = {
  sensitivity: [25, 200], controllerSensitivity: [25, 200], volume: [0, 100], deadzone: [5, 35],
  brightness: [80, 120], renderScale: [70, 100], textSize: [90, 120], hudSize: [85, 115], crosshairSize: [75, 200],
} as const;
export type RangeKey = keyof typeof ranges;

export function readSettings(): Settings {
  const settings = { ...defaults };
  if (touchDevice()) {
    settings.quality = 'low';
    settings.fps = 30;
  }
  try {
    const data = JSON.parse(window.localStorage.getItem(storageKey) ?? '{}');
    if (!data || typeof data !== 'object' || Array.isArray(data)) return settings;
    settings.keyboard = readKeys(data.keyboard);
    settings.buttons = readButtons(data.buttons);
    settings.touchLayout = readTouchLayout(data.touchLayout);
    if (typeof data.difficulty === 'string' && Object.hasOwn(difficulties, data.difficulty)) settings.difficulty = data.difficulty;
    if (typeof data.quality === 'string' && Object.hasOwn(qualities, data.quality)) settings.quality = data.quality;
    if ([0, 30, 60].includes(data.fps)) settings.fps = data.fps;
    for (const key of Object.keys(ranges) as RangeKey[]) {
      const [min, max] = ranges[key];
      if (Number.isInteger(data[key]) && data[key] >= min && data[key] <= max) settings[key] = data[key];
    }
    if (!Object.hasOwn(data, 'controllerSensitivity')) settings.controllerSensitivity = settings.sensitivity;
    for (const key of Object.keys(settings) as (keyof Settings)[]) {
      if (typeof settings[key] === 'boolean' && typeof data[key] === 'boolean') Object.assign(settings, { [key]: data[key] });
    }
  } catch { /* Data rusak atau penyimpanan tidak diizinkan. */ }
  return settings;
}

export function storeSettings(settings: Settings): boolean {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(settings));
    return true;
  } catch { return false; }
}

// Only expose channels with a working setter. Ambience currently supplies master alone.
export type AudioChannel = 'music' | 'sfx' | 'ambience' | 'ui' | 'dialog';
export interface AudioSettings {
  setVolume(percent: number): void;
  channels?: Partial<Record<AudioChannel, { level: number; setVolume(percent: number): void }>>;
}

export function previewPreferences(settings: Settings, audio: AudioSettings): void {
  audio.setVolume(settings.volume);
  const root = document.documentElement;
  if (!root) return;
  for (const key of ['minimap', 'objective', 'crosshair', 'hints', 'hud', 'reducedMotion', 'contrast'] as const) {
    root.dataset[key] = String(settings[key]);
  }
  for (const key of ['textSize', 'hudSize', 'crosshairSize'] as const) {
    root.style.setProperty('--' + key, String(settings[key] / 100));
  }
}
