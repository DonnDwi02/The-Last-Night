import type { Game } from './core/Game';
import { GamepadInput } from './game/GamepadInput';
import { GameSaveStore, type GameSaveData } from './systems/GameSave';
import { Ambience } from './systems/Ambience';
import { MainMenu } from './ui/MainMenu';
import { previewPreferences, readSettings, storeSettings } from './ui/Settings';
import type { SettingsHost } from './ui/SettingsMenu';
import './style.css';
import './ui/MainMenu.css';
import './ui/Touch.css';

const gameContainer = document.querySelector<HTMLElement>('#game');

if (!gameContainer) {
  throw new Error('Game container #game was not found.');
}

let game: Game | undefined;
let menu: MainMenu | undefined;
let menuFrame: number | undefined;
const settings = readSettings();
const menuAudio = new Ambience();
const menuPad = new GamepadInput();
const unlockMenuAudio = menuAudio.unlock;

const removeMenuAudio = (): void => {
  window.removeEventListener('click', unlockMenuAudio);
  window.removeEventListener('keydown', unlockMenuAudio, true);
  menuAudio.dispose();
};

const host: SettingsHost = {
  values: settings,
  preview: values => previewPreferences(values, menuAudio),
  apply: values => {
    Object.assign(settings, values);
    return storeSettings({ ...values });
  },
};

const showStartupError = (webgl = false): void => {
  menu?.dispose();
  menu = undefined;
  if (menuFrame !== undefined) cancelAnimationFrame(menuFrame);
  removeMenuAudio();
  const panel = document.createElement('section');
  panel.className = 'startup-error-panel';
  panel.setAttribute('role', 'alert');
  const title = document.createElement('h1');
  const explanation = document.createElement('p');
  if (webgl) {
    title.textContent = 'WebGL tidak dapat dimulai';
    explanation.textContent = 'Pastikan browser dan perangkat mendukung WebGL, lalu coba muat ulang. Data simpanan tidak dihapus.';
  } else {
    title.textContent = 'Permainan gagal disiapkan';
    explanation.textContent = 'Terjadi masalah saat menyiapkan permainan. Coba muat ulang; data simpanan tidak dihapus.';
  }
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.textContent = 'Coba Lagi';
  retry.addEventListener('click', () => window.location.reload());
  panel.append(title, explanation, retry);
  gameContainer.replaceChildren(panel);
  retry.focus();
};

const play = (save: GameSaveData | undefined, usingPad: boolean): boolean => {
  const owner = menu;
  if (!owner || game) return false;
  owner.showLoading('Menyiapkan komponen permainan…');
  void import('./core/Game').then(({ Game: RuntimeGame }) => {
    if (menu !== owner) return;
    try {
      const instance = new RuntimeGame(gameContainer, {
        save,
        usingPad,
        settings: { ...settings },
        onReady: () => owner.showReady(() => {
          if (!instance.startFromBoot()) {
            instance.stop();
            if (game === instance) game = undefined;
            owner.showHome('Simpanan berubah saat mansion dimuat. Periksa kembali lalu coba lagi.');
            return;
          }
          owner.dispose();
          if (menu === owner) menu = undefined;
          removeMenuAudio();
          if (menuFrame !== undefined) cancelAnimationFrame(menuFrame);
        }, () => {
          instance.stop();
          if (game === instance) game = undefined;
          owner.showHome();
        }),
        onLoadError: () => {
          if (menu !== owner) return;
          owner.dispose();
          menu = undefined;
          removeMenuAudio();
          if (menuFrame !== undefined) cancelAnimationFrame(menuFrame);
        },
      });
      game = instance;
      instance.start();
      owner.showLoading('Mengunduh dan menyiapkan mansion…');
    } catch (error) {
      console.error('Game startup failed.', error);
      showStartupError(error instanceof Error && error.name === 'WebGLInitializationError');
    }
  }).catch(error => {
    console.error('Game module failed to load.', error);
    showStartupError();
  });
  return true;
};

menu = new MainMenu(new GameSaveStore(), play, host);
window.addEventListener('click', unlockMenuAudio);
window.addEventListener('keydown', unlockMenuAudio, true);

const navigateMenu = (): void => {
  if (!menu) return;
  menuPad.poll();
  menu.navigate(menuPad);
  menuFrame = requestAnimationFrame(navigateMenu);
};
menuFrame = requestAnimationFrame(navigateMenu);

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    game?.stop();
    menu?.dispose();
    removeMenuAudio();
    if (menuFrame !== undefined) cancelAnimationFrame(menuFrame);
  });
}
