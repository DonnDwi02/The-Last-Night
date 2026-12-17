import assert from 'node:assert/strict';
import test, { after } from 'node:test';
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
  const data = game.scene.mansionModel.userData;
  data.checkpoints = { bedroom: new THREE.Vector3(0, -2.85, 0), storage: new THREE.Vector3(0, 6.39, 4.1) };
  data.modelDoors = ['Bedroom Door', 'Main Exit Door'].map(name => Object.assign(new THREE.Group(), { name }));
  const values = new Map();
  window.localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
  return game;
}

test('Volume umum mengikuti level PR 34 pada musik, pintu aktif dan pintu berikutnya', t => {
  const game = menuSession(t);
  const audio = game.ambience;
  game.openMainMenu();
  assert.equal(audio.music.paused, true);
  assert.equal(audio.music.volume, 0.28);
  assert.equal(audio.music.loop, true);
  game.mainMenu.buttons.at(-1).click();
  press('ArrowDown');
  press('ArrowDown');
  for (let i = 0; i < 5; i++) press('ArrowLeft');
  press('Escape');
  game.mainMenu.buttons[0].click();
  assert.equal(audio.music.paused, false);
  assert.equal(audio.music.volume, 0.14);
  audio.playDoor(true);
  const [open] = audio.playingDoors;
  assert.match(open.src, /MembukaPintu/);
  assert.equal(open.volume, 0.275);
  audio.setVolume(0);
  assert.equal(open.volume, 0);
  assert.equal(audio.music.volume, 0);
  audio.playDoor(false);
  const close = [...audio.playingDoors].at(-1);
  assert.match(close.src, /MenutupPintu/);
  assert.equal(close.volume, 0);
  open.dispatchEvent(new Event('ended'));
  audio.setVolume(100);
  assert.equal(audio.playingDoors.size, 1);
  assert.equal(close.volume, 0.55);
  assert.equal(audio.music.volume, 0.28);
  game.stop();
  assert.ok(close.paused && audio.music.paused);
});

test('Preferensi tersimpan dapat dibaca ulang, nilai rusak atau penyimpanan diblokir memakai nilai awal', async t => {
  const { readSettings, storeSettings } = await server.ssrLoadModule('/src/ui/Settings.ts');
  menuSession(t);
  const expected = { difficulty: 'easy', sensitivity: 175, volume: 0 };
  storeSettings(expected);
  assert.deepEqual(readSettings(), expected);
  const defaults = { difficulty: 'normal', sensitivity: 100, volume: 100 };
  window.localStorage.getItem = () => '{"difficulty":"invalid","sensitivity":-1,"volume":110}';
  assert.deepEqual(readSettings(), defaults);
  Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });
  assert.deepEqual(readSettings(), defaults);
  assert.doesNotThrow(() => storeSettings(expected));
});

test('Kesulitan Easy memulai dengan lima nyawa dan klik volume mengatur keluaran umum', t => {
  const game = menuSession(t);
  game.openMainMenu();
  game.mainMenu.buttons.at(-1).click();
  press('ArrowLeft');
  game.ambience.output = { gain: { value: 1 } };
  game.mainMenu.buttons[2].click();
  assert.equal(game.ambience.output.gain.value, 0);
  game.mainMenu.buttons[2].click();
  assert.equal(game.ambience.output.gain.value, 0.1);
  game.mainMenu.buttons.at(-1).click();
  game.mainMenu.buttons[0].click();
  assert.equal(game.lives, 5);
  assert.equal(game.puzzle.getState().attemptsRemaining, null);
});

test('Easy tidak membatalkan penguncian keypad melalui Pengaturan', t => {
  const game = menuSession(t);
  for (let i = 0; i < 5; i++) game.puzzle.submitCode('0000');
  for (const code of ['Escape', 'ArrowDown', 'Enter', 'ArrowLeft']) press(code);
  assert.equal(game.settings.difficulty, 'normal');
  assert.equal(JSON.parse(window.localStorage.getItem('the-last-night.settings')).difficulty, 'normal');
  assert.ok(game.puzzle.getState().lockoutMilliseconds > 0);
});

test('Membatalkan Muat mempertahankan progres dan jeda, konfirmasi memulihkan save', t => {
  const game = menuSession(t);
  game.saveGame();
  game.lives = 1;
  game.loadGame();
  assert.equal(game.menuPage, 'load');
  press('Enter');
  assert.equal(game.menuPage, 'pause');
  assert.equal(game.lives, 1);
  assert.ok(game.padMenu.open);
  game.loadGame();
  press('ArrowDown');
  press('Enter');
  assert.equal(game.lives, 3);
  assert.equal(game.padMenu.open, false);
});

test('Checkpoint L2 hanya menyimpan sekali dan tidak menimpa save dengan progres tidak valid', t => {
  const game = menuSession(t);
  const model = game.scene.mansionModel;
  game.scene.disturbLight = () => {};
  game.camera.position.copy(model.userData.checkpoints.storage);
  model.userData.roomBounds = { 'Storage Room': { minX: -2, maxX: 2, minZ: 3, maxZ: 6 } };
  game.saveGame();
  const original = window.localStorage.getItem('the-last-night.save');
  const events = [];
  game.events.subscribe(e => events.push(e));
  game.updateStorageCheckpoint();
  assert.equal(window.localStorage.getItem('the-last-night.save'), original);
  game.checkpointName = 'Bedroom';
  game.puzzle.submitCode('8714');
  game.keys.add('Basement Key');
  game.stunCharges = 4;
  game.updateStorageCheckpoint();
  assert.equal(window.localStorage.getItem('the-last-night.save'), original);
  game.stunCharges = 0;
  game.checkpointName = 'Bedroom';
  game.updateStorageCheckpoint();
  game.updateStorageCheckpoint();
  assert.deepEqual(events.map(e => e.saved), [false, false, true]);
  assert.equal(game.saveStore.load().data.checkpoint, 'storage');
});

test('Pengaturan tidak menghabiskan waktu penguncian keypad selama jeda', t => {
  let now = 1000;
  t.mock.method(Date, 'now', () => now);
  const game = menuSession(t);
  for (let i = 0; i < 5; i++) game.puzzle.submitCode('0000');
  now += 3000;
  for (const key of ['Escape', 'ArrowDown', 'Enter']) press(key);
  now += 50000;
  for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'Escape', 'Escape']) press(key);
  const data = game.createSaveData();
  assert.equal(data.puzzle.difficulty, 'hard');
  assert.equal(data.puzzle.attemptsUsed, 3);
  assert.equal(data.puzzle.lockoutMilliseconds, 7000);
  assert.ok(game.saveStore.save(data));
});

test('Pengaturan menu utama dan jeda berbagi nilai, Muat memulihkan kesulitan dan nyawa', t => {
  const game = menuSession(t);
  game.openMainMenu();
  for (const code of ['ArrowUp', 'Enter', 'ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowLeft']) press(code);
  assert.equal(game.mainMenu.page, 'settings');
  assert.equal(game.controls.pointerLock.pointerSpeed, 1.25);
  assert.equal(game.ambience.level, 0.9);
  assert.deepEqual(JSON.parse(window.localStorage.getItem('the-last-night.settings')),
    { difficulty: 'hard', volume: 90, sensitivity: 125 });
  for (const key of ['Escape', 'ArrowDown', 'Enter']) press(key);
  assert.equal(game.lives, 2);
  assert.equal(game.puzzle.getState().attemptsRemaining, 3);
  assert.ok(game.saveStore.save(game.createSaveData()));
  for (const key of ['Escape', 'ArrowDown', 'Enter', 'ArrowRight']) press(key);
  assert.equal(game.puzzle.getState().difficulty, 'easy');
  assert.equal(game.puzzle.getState().attemptsRemaining, null);
  assert.equal(game.lives, 2);
  press('Escape');
  assert.equal(game.menuPage, 'pause');
  assert.ok(game.padMenu.open);
  game.padMenu.children.find(el => el.textContent === 'Muat').click();
  assert.equal(game.menuPage, 'load');
  assert.equal(game.settings.difficulty, 'easy');
  game.padMenu.children.find(el => el.textContent === 'Muat simpanan').click();
  assert.equal(game.settings.difficulty, 'hard');
  assert.equal(game.puzzle.getState().attemptsRemaining, 3);
  assert.equal(game.lives, 2);
  assert.equal(game.controls.pointerLock.pointerSpeed, 1.25);
});

test('I dan Tab membuka inventaris, menghentikan waktu dan memilih slot', t => {
  const game = menuSession(t);
  game.inventory.add('Flashlight').add('Stun Device');
  game.keys.add('Basement Key');
  game.stunCharges = 1;
  game.stunCooldown = 6;
  game.controls.pointerLock.lock();
  press('KeyI');
  game.renderFrame(1000);
  game.renderFrame(3000);
  assert.equal(game.stunCooldown, 6);
  const labels = () => game.padMenu.children.map(el => el.textContent).join(' ');
  assert.match(labels(), /Dipegang · Senter/);
  assert.match(labels(), /Alat Kejut · 1\/3 daya/);
  assert.match(labels(), /Kunci Basement · Dimiliki/);
  assert.match(labels(), /Kunci Utama · Tidak dibawa/);
  press('ArrowDown');
  press('Enter');
  assert.equal(game.activeSlot, 1);
  assert.equal(game.padMenu.open, false);
  press('Tab');
  assert.match(labels(), /Dipegang · Alat Kejut/);
  press('Tab');
  assert.equal(game.padMenu.open, false);
  press('Escape');
  assert.ok(game.padMenu.open);
  press('Escape');
  assert.equal(game.padMenu.open, false);
});

test('Mulai ulang dari checkpoint mengeluarkan pemain dari persembunyian dan mempertahankan progres', t => {
  const game = menuSession(t);
  game.checkpoint.set(1, 6.39, 2);
  game.hiddenSpot = new THREE.Group();
  game.lives = 1;
  game.inventory.add('Master Key');
  press('Escape');
  game.padMenu.children.find(el => el.textContent === 'Mulai Ulang dari Checkpoint').click();
  assert.ok(game.camera.position.equals(game.checkpoint));
  assert.equal(game.hiddenSpot, undefined);
  assert.equal(game.lives, 1);
  assert.ok(game.inventory.has('Master Key'));
  assert.equal(game.padMenu.open, false);
});

test('Kontroler mengatur kesulitan, kembali ke jeda dan membuka inventaris', t => {
  const game = menuSession(t);
  const step = (button, dx = 0, dy = 0) => {
    game.pad.poll = () => Object.assign(game.pad, { active: true, dx, dy });
    game.pad.pressed = i => i === button;
    game.renderFrame(1000);
  };
  step(9);
  step(null, 0, 1);
  step(0);
  assert.equal(game.menuPage, 'settings');
  step(null, -1);
  assert.equal(game.settings.difficulty, 'easy');
  step(1);
  assert.equal(game.menuPage, 'pause');
  step(9);
  step(8);
  assert.equal(game.menuPage, 'inventory');
  step(1);
  assert.equal(game.padMenu.open, false);
});

test('Menu tanpa simpanan menahan gameplay, membuka panduan dan memulai game dengan keyboard', t => {
  const game = menuSession(t);
  game.openMainMenu();
  assert.deepEqual(game.mainMenu.buttons.map(b => b.textContent), ['Mulai Baru', 'Cara Bermain', 'Pengaturan']);
  const player = t.mock.method(game.player, 'update', () => {});
  press('KeyE');
  game.renderFrame(1000);
  assert.equal(player.mock.callCount(), 0);
  press('ArrowDown');
  press('Enter');
  assert.equal(game.mainMenu.page, 'help');
  press('Escape');
  assert.equal(game.mainMenu.page, 'home');
  assert.equal(document.activeElement.textContent, 'Cara Bermain');
  press('ArrowUp');
  press('Enter');
  assert.equal(game.mainMenu, undefined);
  assert.equal(game.controls.isLocked, true);
  assert.equal(game.controls.consumeInteractPressed(), false);
  game.renderFrame(2000);
  assert.equal(player.mock.callCount(), 1);
  assert.equal(game.deltaTime, 0);
});

test('Lanjutkan memulihkan checkpoint, kunci dan waktu tunggu tanpa menimpa simpanan', t => {
  const game = menuSession(t);
  const save = { ...game.createSaveData(), checkpoint: 'storage', lives: 2, keys: ['Basement Key'],
    inventory: ['Stun Device'], stunCharges: 1, stunCooldown: 3.5 };
  assert.ok(game.saveStore.save(save));
  const stored = window.localStorage.getItem('the-last-night.save');
  game.openMainMenu();
  assert.equal(document.activeElement.textContent, 'Lanjutkan');
  press('Enter');
  assert.equal(game.mainMenu, undefined);
  assert.equal(game.camera.position.y, 6.39);
  assert.ok(game.keys.has('Basement Key'));
  assert.equal(game.stunCooldown, 3.5);
  assert.equal(game.lives, 2);
  assert.equal(window.localStorage.getItem('the-last-night.save'), stored);
});

test('Mulai Baru meminta persetujuan, membatalkan dengan aman dan menangani gagal hapus', t => {
  const game = menuSession(t);
  assert.ok(game.saveStore.save(game.createSaveData()));
  game.openMainMenu();
  press('ArrowDown');
  press('Enter');
  assert.equal(document.activeElement.textContent, 'Batal');
  press('Enter');
  assert.equal(game.saveStore.load().status, 'ok');
  const remove = window.localStorage.removeItem;
  window.localStorage.removeItem = () => { throw new Error('blocked'); };
  for (const key of ['Enter', 'ArrowDown', 'Enter']) press(key);
  assert.match(game.mainMenu.status.textContent, /tidak dapat dihapus/);
  assert.equal(game.saveStore.load().status, 'ok');
  window.localStorage.removeItem = remove;
  for (const key of ['ArrowDown', 'Enter', 'ArrowDown', 'Enter']) press(key);
  assert.equal(game.saveStore.load().status, 'missing');
  assert.equal(game.mainMenu, undefined);
});

test('Menu memeriksa ulang simpanan yang berubah, rusak, habis nyawa atau tidak bisa diakses', t => {
  const game = menuSession(t);
  const save = game.createSaveData();
  game.saveStore.save(save);
  game.openMainMenu();
  window.localStorage.setItem('the-last-night.save', '{');
  press('Enter');
  assert.equal(document.activeElement.textContent, 'Mulai Baru');
  assert.equal(game.saveStore.load().status, 'invalid');
  const refresh = () => window.dispatchEvent(Object.assign(new Event('storage'), { key: 'the-last-night.save' }));
  game.saveStore.save({ ...save, lives: 0 });
  refresh();
  assert.equal(document.activeElement.textContent, 'Mulai Baru');
  assert.ok(game.saveStore.save({
    ...save, ending: 'escape', inventory: ['Master Key', 'Fuse'], masterKeyOwned: true, fuseInstalled: true,
    puzzle: { ...save.puzzle, solved: true }, doors: { bedroomOpen: true, mainExitOpen: true },
  }));
  refresh();
  assert.equal(document.activeElement.textContent, 'Mulai Baru');
  game.saveStore.save(save);
  refresh();
  assert.equal(document.activeElement.textContent, 'Lanjutkan');
  window.localStorage.getItem = () => { throw new Error('blocked'); };
  refresh();
  assert.match(game.mainMenu.status.textContent, /tidak tersedia/);
  press('Enter');
  assert.equal(game.mainMenu, undefined);
});

test('Kembali ke Menu Utama dari Jeda memerlukan konfirmasi dan tidak menghapus simpanan', t => {
  const game = menuSession(t);
  assert.ok(game.saveStore.save(game.createSaveData()));
  window.location = { reload: t.mock.fn() };
  press('Escape');
  const choose = text => game.padMenu.children.find(el => el.textContent === text).click();
  choose('Kembali ke Menu Utama');
  choose('Batal');
  assert.equal(game.padMenu.open, true);
  assert.equal(window.location.reload.mock.callCount(), 0);
  choose('Kembali ke Menu Utama');
  choose('Kembali ke Menu Utama');
  assert.equal(window.location.reload.mock.callCount(), 1);
  assert.equal(game.saveStore.load().status, 'ok');
});

test('D-pad, stik, A dan B menavigasi menu tanpa membawa aksi A ke gameplay', t => {
  const game = menuSession(t);
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const pad = { mapping: 'standard', connected: true, index: 0, axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 16 }, () => ({ pressed: false })) };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [pad] } });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'navigator', original);
    else delete globalThis.navigator;
  });
  document.hasFocus = () => true;
  const step = (button, y = 0) => {
    pad.buttons.forEach((b, i) => { b.pressed = i === button; });
    pad.axes[1] = y;
    game.renderFrame(1000);
  };
  game.openMainMenu();
  step(13);
  step(0);
  assert.equal(game.mainMenu.page, 'help');
  step(1);
  step(null, -1);
  step(0);
  assert.equal(game.mainMenu, undefined);
  const interact = t.mock.method(game.interaction, 'interactCurrent', () => true);
  step(0);
  assert.equal(game.controls.isLocked, true);
  assert.equal(interact.mock.callCount(), 0);
  step(null);
  step(0);
  assert.equal(interact.mock.callCount(), 1);
});

test('Esc menghentikan simulasi, menahan waktu panel dan membersihkan input sebelum lanjut', t => {
  let now = 1000;
  t.mock.method(Date, 'now', () => now);
  const game = start(t);
  const motion = { time: 0.2, open: true };
  game.opening.set({ userData: { swing: 1 } }, motion);
  game.collision.rotateDoor = () => true;
  const player = t.mock.method(game.player, 'update', () => {});
  const enemy = { root: { visible: true }, proximity: () => 0, update: t.mock.fn(() => ({})) };
  game.enemies.push(enemy);
  game.stunCooldown = 6;
  game.showMessage('Catatan', 'Petunjuk');
  for (let i = 0; i < 5; i++) game.puzzle.submitCode('0000');
  game.controls.pointerLock.lock();
  press('KeyE');
  press('KeyW');
  now += 3000;
  press('Escape');
  assert.ok(game.padMenu.open);
  for (const code of ['KeyE', 'KeyF', 'KeyQ', 'KeyG', 'Digit3', 'KeyW']) press(code);
  game.renderFrame(now);
  now += 30000;
  game.renderFrame(now);
  assert.equal(game.puzzle.exportProgress().lockoutMilliseconds, 7000);
  assert.equal(game.stunCooldown, 6);
  assert.equal(game.clueFeedback.remainingSeconds, 6);
  assert.equal(motion.time, 0.2);
  assert.equal(player.mock.callCount(), 0);
  assert.equal(enemy.update.mock.callCount(), 0);
  game.padMenu.querySelector('button').click();
  assert.equal(game.padMenu.open, false);
  assert.equal(game.controls.isLocked, true);
  assert.equal(game.controls.forwardAxis, 0);
  assert.equal(game.controls.consumeSlot(), undefined);
  for (const input of ['Interact', 'Flashlight', 'Stun', 'Drop']) {
    assert.equal(game.controls['consume' + input + 'Pressed'](), false);
  }
  game.renderFrame(now);
  assert.equal(game.deltaTime, 0);
  now += 50;
  game.renderFrame(now);
  assert.equal(game.puzzle.getState().lockoutMilliseconds, 6950);
  assert.equal(game.stunCooldown, 5.95);
  assert.equal(game.clueFeedback.remainingSeconds, 5.95);
  assert.ok(motion.time > 0.2);
  assert.ok(player.mock.callCount() && enemy.update.mock.callCount());
});

test('Lepas kursor menjeda permainan, sedangkan Esc pada panel hanya menutup panel', t => {
  const game = start(t);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 0.1));
  door.name = 'Bedroom Door';
  door.position.copy(game.camera.position).add(game.camera.getWorldDirection(new THREE.Vector3()));
  game.scene.mansionModel.add(door);
  game.scene.mansionModel.userData.modelDoors = [door];
  door.updateMatrixWorld();
  game.registerModelInteractions();
  game.controls.pointerLock.lock();
  press('Escape');
  game.padMenu.querySelector('button').click();
  press('KeyE');
  game.renderFrame(1000);
  assert.equal(game.keypad.isOpen, true);
  assert.equal(game.padMenu.open, false);
  press('Escape');
  assert.equal(game.keypad.isOpen, false);
  assert.equal(game.padMenu.open, false);
  game.controls.pointerLock.lock();
  document.exitPointerLock();
  assert.equal(game.padMenu.open, true);
  game.padMenu.oncancel(new Event('cancel', { cancelable: true }));
  assert.equal(game.padMenu.open, false);
  press('Escape');
  assert.equal(game.padMenu.open, true);
});

test('Crosshair mengikuti target dan tersembunyi selama inventaris, konfirmasi Muat dan keypad', t => {
  const game = menuSession(t);
  const aim = game.interactionPrompt.crosshair;
  game.controls.pointerLock.lock();
  game.renderFrame(1000);
  assert.equal(aim.hidden, false);
  assert.equal(aim.className, 'crosshair');
  const door = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 0.1));
  door.name = 'Bedroom Door';
  door.position.copy(game.camera.position).add(game.camera.getWorldDirection(new THREE.Vector3()));
  game.scene.mansionModel.add(door);
  game.scene.mansionModel.userData.modelDoors[0] = door;
  door.updateMatrixWorld();
  game.registerModelInteractions();
  game.renderFrame(1016);
  assert.equal(aim.className, 'crosshair on-target');
  press('KeyI');
  game.renderFrame(1032);
  assert.ok(aim.hidden);
  press('KeyI');
  game.saveGame();
  game.lives = 1;
  game.loadGame();
  game.renderFrame(1048);
  assert.equal(game.menuPage, 'load');
  assert.ok(aim.hidden);
  press('Escape');
  press('Escape');
  game.renderFrame(1064);
  assert.equal(aim.hidden, false);
  press('KeyE');
  game.renderFrame(1080);
  game.renderFrame(1096);
  assert.ok(game.keypad.isOpen);
  assert.ok(aim.hidden);
});

test('Beralih ke kontroler tidak menjeda permainan dan tombol Menu tetap berfungsi', t => {
  const game = start(t);
  game.controls.pointerLock.lock();
  game.pad.poll = () => { game.pad.active = true; };
  game.pad.pressed = () => false;
  game.renderFrame(1000);
  assert.equal(game.padMenu.open, false);
  assert.equal(game.controls.pointerLock.isLocked, false);
  game.pad.pressed = button => button === 9;
  game.renderFrame(1100);
  assert.equal(game.padMenu.open, true);
  game.renderFrame(1200);
  assert.equal(game.padMenu.open, false);
  assert.equal(game.controls.isLocked, true);
});

test('Petunjuk, titik simpan dan gerbang mengikuti progres sel B1', t => {
  const game = start(t);
  const model = game.scene.mansionModel;
  const gate = new THREE.Group();
  gate.name = 'Main Exit Door';
  model.add(gate);
  model.userData.modelDoors = [gate];
  game.registerModelInteractions();
  for (const id of ['note', 'photograph']) game.puzzle.examineClue(id);
  assert.match(game.prisonObjective(), /Temukan 3 petunjuk/);
  game.puzzle.examineClue('calendar');
  game.updateHud();
  assert.match(game.hud.children[1].textContent, /Masukkan kode/);
  assert.match(game.hud.children[2].textContent, /3\/3.*Sel B1/);
  game.puzzle.submitCode('8714');
  assert.match(game.prisonObjective(), /Kunci Basement/);
  game.checkpointName = 'Storage Room';
  game.updateHud();
  assert.match(game.hud.children[2].textContent, /Bordes Lantai 2/);
  game.interaction.interactables.get(gate).onInteract();
  assert.match(game.clueFeedback.root.textContent, /memasang sekring di panel dan menemukan Kunci Utama/);
});

test('Objektif dan peta mengikuti Kunci Utama yang jatuh hingga diambil atau kembali ke tempat awal', t => {
  const game = start(t);
  const root = game.scene.mansionModel;
  root.userData.floorHeights = [-4.5, 0, 1.27, 4.74];
  const key = new THREE.Group();
  key.name = 'Master Key';
  key.position.set(-15, 5.6, -3.4);
  root.add(key);
  game.registerModelInteractions();
  game.camera.position.y = 6;
  game.puzzle.submitCode('8714');
  game.keys.add('Basement Key').add('Ivory Key');
  const initial = game.prisonObjective();
  assert.match(initial, /kamar pribadi/);
  for (const [height, floor, label] of [[1.29, 'L1', 'Lantai 1'], [0.02, 'courtyard', 'Halaman'],
    [-4.48, 'B1', 'B1'], [4.76, 'L2', 'Lantai 2']]) {
    key.position.set(1, height, 1);
    assert.equal(droppedMasterKeyArea(root).level, floor);
    assert.ok(game.prisonObjective().includes(label));
    assert.equal(game.keyHint('Master Key'), game.prisonObjective());
    assert.doesNotMatch(game.prisonObjective(), /kamar pribadi/);
  }
  key.position.copy(key.userData.home);
  assert.equal(game.prisonObjective(), initial);
  game.interaction.interactables.get(key).onInteract();
  assert.match(game.prisonObjective(), /arsip/);
});

test('Transisi lemari tidak melewati panel dan batal saat kembali ke checkpoint', t => {
  const game = menuSession(t);
  const outside = new THREE.Vector3(-3.52, 2.919, 4.36);
  const inside = new THREE.Vector3(-4.65, 2.929, 4.36);
  game.camera.position.copy(outside);
  game.hiddenSpot = new THREE.Group();
  game.renderer.instance.domElement.style = {};
  for (const entering of [true, false]) {
    const target = entering ? inside : outside;
    game.beginHideMotion(target, entering ? -Math.PI/2 : 0, 0, entering);
    for (let step = 0; step < 10; step++) {
      game.advanceHideMotion(0.035);
      assert.ok([inside.x, outside.x].includes(game.camera.position.x));
    }
    assert.ok(game.camera.position.equals(target));
    assert.equal(game.renderer.instance.domElement.style.filter, '');
    assert.equal(Boolean(game.hiddenSpot), entering);
  }
  game.hiddenSpot = new THREE.Group();
  game.beginHideMotion(inside, 0, 0, true);
  game.advanceHideMotion(0.1);
  game.returnToCheckpoint();
  game.advanceHideMotion(0.3);
  assert.ok(game.camera.position.equals(game.checkpoint));
  assert.equal(game.renderer.instance.domElement.style.filter, '');
});
