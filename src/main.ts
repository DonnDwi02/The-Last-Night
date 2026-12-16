import { Game } from './core/Game';
import './style.css';
import './ui/MainMenu.css';

const gameContainer = document.querySelector<HTMLElement>('#game');

if (!gameContainer) {
  throw new Error('Game container #game was not found.');
}

const game = new Game(gameContainer);
game.start();

if (import.meta.hot) {
  import.meta.hot.dispose(() => game.stop());
}
