import { after } from 'node:test';
import * as THREE from 'three';
import { createServer } from 'vite';

// Run Game's frame loop and event handlers without a GPU or an asynchronous GLB load.
const server = await createServer({
  configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
  plugins: [{
    name: 'headless-game',
    load(id) {
      if (id.endsWith('/src/core/Renderer.ts')) return `
        export class Renderer {
          instance = { domElement: document.createElement('canvas') };
          render() {}
          dispose() {}
        }`;
      if (id.endsWith('/src/world/Scene.ts')) return `
        import { Group } from 'three';
        export class Scene {
          instance = new Group();
          mansionModel = new Group();
          modelReady = new Promise(() => {});
          warn() { return false; }
          updateEffects() {}
        }`;
    },
  }],
});
after(() => server.close());
const { Game } = await server.ssrLoadModule('/src/core/Game.ts');
const { droppedMasterKeyArea } = await server.ssrLoadModule('/src/ui/RoomMap.ts');

class Element extends EventTarget {
  children = [];
  open = false;
  constructor(name) { super(); this.name = name; this.ownerDocument = document; }
  set innerHTML(value) { this.children = []; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  querySelector(name) { return this.children.find(el => el.name === name); }
  querySelectorAll(name) { return this.children.filter(el => el.name === name); }
  setAttribute() {}
  getContext() { return null; }
  remove() {}
  focus() { document.activeElement = this; this.dispatchEvent(new Event('focus')); }
  showModal() { this.open = true; }
  close() { this.open = false; }
  click() { this.dispatchEvent(new Event('click')); }
  requestPointerLock() {
    document.pointerLockElement = this;
    document.dispatchEvent(new Event('pointerlockchange'));
  }
}

class AudioStub extends EventTarget {
  paused = true;
  constructor(src) { super(); this.src = src; }
  async play() { this.paused = false; }
  pause() { this.paused = true; }
  removeAttribute() {}
  load() {}
}

function start(t) {
  globalThis.Audio = AudioStub;
  globalThis.document = new EventTarget();
  document.createElement = name => new Element(name);
  document.body = new Element('body');
  document.exitPointerLock = () => {
    document.pointerLockElement = null;
    document.dispatchEvent(new Event('pointerlockchange'));
  };
  globalThis.window = Object.assign(new EventTarget(), { setInterval, clearInterval });
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};
  const game = new Game(document.body);
  game.scene.mansionModel.userData.authoredMansion = true;
  game.start();
  t.after(() => game.stop());
  return game;
}

function press(code) {
  const event = Object.assign(new Event('keydown', { cancelable: true }), { code, key: code });
  document.dispatchEvent(event);
  window.dispatchEvent(event);
}

function menuSession(t) {
  const game = start(t);
  game.roomMap.update = () => {}; // No canvas in the headless DOM.
  const data = game.scene.mansionModel.userData;
  data.checkpoints = { bedroom: new THREE.Vector3(0, -2.85, 0), storage: new THREE.Vector3(0, 6.39, 4.1) };
  data.floorHeights = [-4.5, 0, 1.27, 4.74];
  data.walkableSurfaces = [-4.5, 4.74].map(y => {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = y;
    floor.updateMatrixWorld();
    return floor;
  });
  game.checkpoint.copy(data.checkpoints.bedroom);
  data.modelDoors = ['Bedroom Door', 'Main Exit Door'].map(name => Object.assign(new THREE.Group(), { name }));
  const values = new Map();
  window.localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
  return game;
}

export { start, menuSession, press, server, droppedMasterKeyArea };

export function startWithSkippedIntro(game) {
  game.mainMenu.buttons.find(button => button.textContent === 'Mulai Baru').click();
  game.mainMenu.buttons[1].click();
  game.story.button.click(); // Lewati
  game.story.button.click(); // Mulai
}
