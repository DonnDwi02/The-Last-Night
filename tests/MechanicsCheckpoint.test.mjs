import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { startWithSkippedIntro, menuSession, press, server } from './MechanicsHarness.mjs';

const { GHOST_DIFFICULTY } = await server.ssrLoadModule('/src/systems/GhostAI.ts');
const click = (game, label) => game.padMenu.children.find(el => el.textContent === label).click();
const restart = 'Mulai Ulang dari Checkpoint';

test('Sel B1 dan bordes L2 memiliki lantai dan ruang berdiri pada GLB aktual', async t => {
  const game = menuSession(t);
  globalThis.self = globalThis;
  globalThis.createImageBitmap = async () => ({ width: 1, height: 1 });
  const { MansionModelLoader } = await server.ssrLoadModule('/src/world/MansionModelLoader.ts');
  t.mock.method(GLTFLoader.prototype, 'load', function (url, done, progress, fail) {
    readFile('public/' + decodeURIComponent(url)).then(file => this.parseAsync(
      file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '')).then(done, fail);
  });
  const { root, walkableSurfaces } = await new MansionModelLoader().load();
  root.userData.walkableSurfaces = walkableSurfaces;
  game.scene.mansionModel = root;
  game.collision.setModelRoot(root);
  const { bedroom, storage } = root.userData.checkpoints;
  assert.ok(bedroom.equals(root.userData.playerSpawnPosition));
  for (const point of [bedroom, storage]) assert.deepEqual(game.safeCheckpoint(point), point);
  assert.equal(game.safeCheckpoint(new THREE.Vector3(100, 6, 100)), undefined);
  game.puzzle.submitCode('8714');
  game.keys.add('Basement Key');
  game.scene.disturbLight = () => {};
  game.camera.position.copy(storage).setY(2.92);
  game.updateStorageCheckpoint();
  assert.equal(game.checkpointName, 'Bedroom');
  game.controls.pointerLock.lock();
  press('KeyC');
  game.camera.position.copy(storage).y -= 0.6;
  game.updateStorageCheckpoint();
  assert.equal(game.saveStore.load().data.checkpoint, 'storage');
  assert.ok(game.checkpoint.equals(storage));
});

for (const [level, lives, limit] of [['easy', 5, null], ['normal', 3, 5], ['hard', 2, 3]]) {
  test(level + ' • mulai baru, keypad, perlindungan, Muat dan progres respawn', t => {
    const game = menuSession(t);
    game.openMainMenu();
    game.mainMenu.buttons[1].click();
    if (level !== 'normal') press(level === 'easy' ? 'ArrowLeft' : 'ArrowRight');
    game.mainMenu.editor.actions.find(a => a.element.textContent === 'Terapkan').element.click();
    press('Escape');
    startWithSkippedIntro(game);
    assert.equal(game.lives, lives);
    assert.equal(game.puzzle.getState().attemptsRemaining, limit);
    for (let i = 0; i < (limit ?? 12); i++) game.puzzle.submitCode('0000', 100);
    assert.equal(game.puzzle.getState(100).lockoutMilliseconds, limit ? 10000 : 0);
    game.puzzle.submitCode('8714', 10100);
    game.inventory.add('Stun Device').add('Fuse').add('Master Key');
    game.keys.add('Basement Key');
    game.fuseInstalled = true;
    game.stunCharges = 1;
    game.stunCooldown = 6;
    game.camera.rotation.set(1, 1, 1);
    game.player.verticalVelocity = -9;
    const door = new THREE.Group();
    door.userData.isOpen = true;
    game.roomDoors.push(door);
    const before = game.createSaveData();
    game.handlePlayerCaught();
    game.handlePlayerCaught();
    assert.equal(game.lives, lives - 1);
    assert.equal(game.safeRespawnTime, GHOST_DIFFICULTY[level].attack);
    assert.equal(game.player.verticalVelocity, 0);
    assert.equal(game.camera.rotation.x, 0);
    assert.equal(game.camera.rotation.z, 0);
    const after = game.createSaveData();
    for (const key of ['inventory','keys','openedRooms','fuseInstalled','puzzle','stunCooldown','stunCharges']) {
      assert.deepEqual(after[key], before[key]);
    }
    game.roomDoors.length = 0;
    assert.ok(game.saveStore.save(after));
    game.settings.difficulty = level === 'hard' ? 'easy' : 'hard';
    game.loadGame(true);
    assert.equal(game.settings.difficulty, level);
    assert.equal(game.lives, lives - 1);
  });
}

test('Restart manual diblokir saat dikejar dan konfirmasi dapat dibatalkan', t => {
  const game = menuSession(t);
  const enemy = { currentState: 'CHASE', root: { visible: true } };
  game.enemies.push(enemy);
  press('Escape');
  click(game, restart);
  assert.equal(game.menuPage, 'pause');
  assert.ok(game.padMenu.children.some(el => /dikejar/.test(el.textContent)));
  enemy.currentState = 'PATROL';
  click(game, restart);
  assert.equal(game.menuPage, 'restart');
  press('Enter');
  assert.equal(game.menuPage, 'pause');
  assert.equal(game.restartCooldown, 0);
  click(game, restart);
  enemy.currentState = 'CHASE';
  click(game, 'Mulai Ulang');
  assert.equal(game.restartCooldown, 0);
});

test('Kontroler • jeda, restart 30 detik aktif, Save/Load dan jatuh', t => {
  const game = menuSession(t);
  game.player.setWalkableSurfaces(game.scene.mansionModel.userData.walkableSurfaces);
  let time = 1000;
  const step = (button, dy = 0) => {
    game.pad.poll = () => Object.assign(game.pad, { active: true, dx: 0, dy });
    game.pad.pressed = i => i === button;
    game.renderFrame(time += 100);
  };
  game.stunCharges = 1;
  game.stunCooldown = 7;
  game.inventory.add('Stun Device');
  step(9);
  step(null, 1);
  step(null, 1);
  step(null, 1);
  step(0);
  step(null, 1);
  step(0);
  assert.equal(game.restartCooldown, 30);
  assert.equal(game.lives, 3);
  assert.equal(game.stunCharges, 1);
  assert.equal(game.stunCooldown, 7);
  game.saveGame();
  step(9);
  time += 40000;
  step(null);
  assert.equal(game.restartCooldown, 30);
  click(game, restart);
  assert.equal(game.menuPage, 'pause');
  step(9);
  for (let i = 0; i < 11; i++) step(null);
  assert.ok(Math.abs(game.restartCooldown - 29) < 0.01);
  game.loadGame(true);
  assert.equal(game.restartCooldown, 30);
  game.camera.position.y = -20;
  step(null);
  assert.ok(game.camera.position.equals(game.checkpoint));
  assert.equal(game.lives, 3);
  assert.ok(game.restartCooldown > 29);
  for (let i = 0; i < 301; i++) step(null);
  assert.equal(game.restartBlocker(), undefined);
});

test('Restart tetap terkunci setelah Muat save lama dan tidak menghitung waktu saat keypad terbuka', t => {
  const game = menuSession(t);
  game.controls.pointerLock.lock();
  game.saveGame();
  game.returnToCheckpoint('manual');
  game.loadGame(true);
  assert.equal(game.restartCooldown, 30);
  game.keypad.open();
  game.renderFrame(1000);
  game.renderFrame(1100);
  assert.equal(game.restartCooldown, 30);
  game.keypad.close();
});

test('Collision • alternatif dekat titik awal dan penolakan saat seluruh titik terhalang', t => {
  const game = menuSession(t);
  const origin = game.checkpoint.clone();
  game.collision.isModelPositionClear = point => point.x > 0.2;
  assert.ok(game.returnToCheckpoint('fall'));
  assert.ok(game.camera.position.x > 0.2);
  assert.ok(game.camera.position.distanceTo(origin) <= 0.71);
  game.collision.isModelPositionClear = () => false;
  assert.equal(game.returnToCheckpoint('manual'), false);
  assert.equal(game.restartCooldown, 0);
  assert.equal(game.restoreSaveData(game.createSaveData()), false);
});

test('Game Over hanya sekali, simulasi berhenti dan Batal menjaga save', t => {
  const game = menuSession(t);
  let reloads = 0;
  window.location = { reload() { reloads++; } };
  game.saveGame();
  const stored = window.localStorage.getItem('the-last-night.save');
  const events = [];
  game.events.subscribe(e => events.push(e.type));
  game.lives = 1;
  game.controls.pointerLock.lock();
  const enemy = { root: new THREE.Group(), proximity: () => 0, update: t.mock.fn(() => ({ caught: true })) };
  game.enemies.push(enemy, enemy);
  game.stunCooldown = 5;
  game.renderer.instance.domElement.style = {};
  game.renderFrame(1000);
  document.exitPointerLock();
  for (let i=1; i<=10; i++) game.renderFrame(1000+i*100);
  assert.equal(game.padMenu.open, false, 'Game Over lebih utama daripada jeda tertunda');
  game.handlePlayerCaught();
  game.showGameOver();
  const motion = { time: 0.1 };
  game.opening.set({}, motion);
  press('KeyE');
  game.renderFrame(2000);
  assert.equal(game.lives, 0);
  assert.deepEqual(events, ['caught', 'ending']);
  assert.equal(enemy.update.mock.callCount(), 1);
  assert.equal(game.stunCooldown, 5);
  assert.equal(motion.time, 0.1);
  assert.equal(game.controls.consumeInteractPressed(), false);
  const buttons = game.terminalOverlay.querySelector('section').querySelectorAll('button');
  buttons[0].click();
  click(game, 'Batal');
  game.saveGame();
  buttons[1].click();
  assert.equal(reloads, 1);
  assert.equal(window.localStorage.getItem('the-last-night.save'), stored);
  buttons[0].click();
  click(game, 'Mulai ulang');
  assert.equal(reloads, 2);
  assert.equal(game.saveStore.load().status, 'missing');
});

test('Save v1 lama tetap terbaca, kombinasi rusak ditolak sebelum menimpa slot', t => {
  const game = menuSession(t);
  const data = game.createSaveData();
  const legacy = { ...data, puzzle: { ...data.puzzle, difficulty: 'hard' }, lives: 5 };
  delete legacy.restartCooldown;
  const raw = JSON.stringify(legacy);
  window.localStorage.setItem('the-last-night.save', raw);
  assert.equal(game.saveStore.load().data.lives, 2);
  for (const invalid of [{ lives: -1 }, { lives: 4 }, { checkpoint: 'storage' },
    { restartCooldown: 31 }, { restartCooldown: -1 }, { puzzle: { ...data.puzzle, difficulty: 'invalid' } }]) {
    assert.equal(game.saveStore.save({ ...data, ...invalid }), false);
  }
  assert.equal(window.localStorage.getItem('the-last-night.save'), raw);
});

test('Capture turns the POV before charging exactly one life and restores zoom', t => {
  const game = menuSession(t);
  const lives = game.lives;
  const root = new THREE.Group();
  root.position.copy(game.camera.position);
  root.position.z += 1;
  root.position.y -= 1.65;
  game.camera.rotation.set(0,0,0);
  game.renderer.instance.domElement.style = {};
  game.beginCapture({root, modelKind:'child'});
  game.animateCapture(.55);
  const direction = new THREE.Vector3(0,-1.03,1).normalize();
  assert.ok(game.camera.getWorldDirection(new THREE.Vector3()).dot(direction) > .999);
  assert.ok(game.camera.zoom > 1);
  assert.equal(game.lives, lives);
  game.animateCapture(.45);
  assert.equal(game.lives, lives - 1);
  assert.equal(game.camera.zoom, 1);
  assert.equal(game.capture, undefined);
});
