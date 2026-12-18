import { Game } from './core/Game';
import { WebGLInitializationError } from './core/Renderer';
import './style.css';
import './ui/MainMenu.css';

const gameContainer = document.querySelector<HTMLElement>('#game');

if (!gameContainer) {
  throw new Error('Game container #game was not found.');
}

let game: Game | undefined;
try {
  game = new Game(gameContainer);
  game.start();
} catch (error) {
  console.error('Game startup failed.', error);
  const panel = document.createElement('section');
  panel.className = 'startup-error-panel';
  panel.setAttribute('role', 'alert');
  const title = document.createElement('h1');
  const explanation = document.createElement('p');
  if (error instanceof WebGLInitializationError) {
    title.textContent = 'WebGL tidak dapat dimulai';
    explanation.textContent = 'Pastikan browser dan perangkat mendukung WebGL, lalu coba lagi. Data simpanan tidak dihapus.';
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
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => game?.stop());
}
