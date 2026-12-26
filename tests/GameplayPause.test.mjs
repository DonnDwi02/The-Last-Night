import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { startWithSkippedIntro, start, menuSession, press, server, droppedMasterKeyArea } from './MechanicsHarness.mjs';

const choose = (editor, text) => editor.actions.find(a => a.element.textContent === text).element.click();
const { defaults: base } = await server.ssrLoadModule('/src/ui/Settings.ts');

test('Volume umum mengikuti level PR 34 pada musik, pintu aktif dan pintu berikutnya', t => {
  const game = menuSession(t);
  const audio = game.ambience;
  game.openMainMenu();
  assert.equal(audio.music.paused, true);
  assert.equal(audio.music.volume, 0.28);
  assert.equal(audio.music.loop, true);
  game.mainMenu.buttons[1].click();
  choose(game.mainMenu.editor, 'Audio');
  for (let i = 0; i < 50; i++) press('ArrowLeft');
  choose(game.mainMenu.editor, 'Terapkan');
  press('Escape');
  startWithSkippedIntro(game);
  assert.equal(audio.music.paused, false);
  assert.equal(audio.music.volume, 0.14);
  audio.playDoor(true);
  const [open] = audio.effects.keys();
  assert.match(open.src, /MembukaPintu/);
  assert.equal(open.volume, 0.275);
  audio.setVolume(0);
  assert.equal(open.volume, 0);
  assert.equal(audio.music.volume, 0);
  audio.playDoor(false);
  const close = [...audio.effects.keys()].at(-1);
  assert.match(close.src, /MenutupPintu/);
  assert.equal(close.volume, 0);
  audio.enemyCaught('child');
  const childCaught = [...audio.effects.keys()].at(-1);
  assert.match(childCaught.src, /ChildSlendrina_Catch_SoundEffect/);
  audio.enemyCaught('husband');
  const husbandCaught = [...audio.effects.keys()].at(-1);
  assert.match(husbandCaught.src, /SlendrinasHusband_Catch_SoundEffect/);
  childCaught.dispatchEvent(new Event('ended'));
  husbandCaught.dispatchEvent(new Event('ended'));
  open.dispatchEvent(new Event('ended'));
  audio.setVolume(100);
  assert.equal(audio.effects.size, 1);
  assert.equal(close.volume, 0.55);
  assert.equal(audio.music.volume, 0.28);
  game.stop();
  assert.ok(close.paused && audio.music.paused);
});

test("Musik menu, B1, eksplorasi dan pemulihan setelah autoplay ditolak", async t => {
  const game = menuSession(t);
  game.openMainMenu();
  const audio = game.ambience;
  const music = audio.music;
  assert.match(music.src, /Menu%20Utama/);
  const play = music.play;
  music.play = async () => { throw new DOMException("blocked", "NotAllowedError"); };
  window.dispatchEvent(new Event("click"));
  await Promise.resolve();
  assert.equal(music.paused, true);
  music.play = play;
  window.dispatchEvent(new Event("keydown"));
  assert.equal(music.paused, false);
  music.currentTime = 12;
  const released = [];
  music.load = () => released.push([music.paused, audio.track]);
  game.camera.position.y = -2.85;
  startWithSkippedIntro(game);
  assert.deepEqual(released, [[true, '']]);
  assert.equal(music.currentTime, 0);
  assert.ok(!audio.positions.has(audio.menu));
  music.pause();
  window.dispatchEvent(new Event('click'));
  assert.equal(music.paused, false);
  assert.match(music.src, /Penjara%20B1/);
  audio.update('L1', false);
  assert.match(music.src, /The%20Last%20Night.mp3/);
  const data = readFileSync(new URL(`../public/${music.src}`, import.meta.url));
  assert.notEqual(data.toString("ascii", 4, 8), "ftyp", "Jangan menyajikan MP4 sebagai MP3");
  assert.equal(music.paused, false);
  game.stop();
});

test('Preferensi tersimpan dapat dibaca ulang, nilai rusak atau penyimpanan diblokir memakai nilai awal', async t => {
  const { readSettings, storeSettings } = await server.ssrLoadModule('/src/ui/Settings.ts');
  menuSession(t);
  const expected = { ...base, controllerSensitivity: 175, difficulty: 'easy', sensitivity: 175, volume: 0 };
  storeSettings(expected);
  assert.deepEqual(readSettings(), expected);
  const defaults = { ...base, difficulty: 'normal', sensitivity: 100, volume: 100 };
  window.localStorage.getItem = () => '{"difficulty":"invalid","sensitivity":-1,"volume":110}';
  assert.deepEqual(readSettings(), defaults);
  Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });
  assert.deepEqual(readSettings(), defaults);
  assert.doesNotThrow(() => storeSettings(expected));
});

test('Kesulitan Easy memulai dengan lima nyawa dan klik volume mengatur keluaran umum', t => {
  const game = menuSession(t);
  game.openMainMenu();
  game.mainMenu.buttons[1].click();
  press('ArrowLeft');
  game.ambience.output = { gain: { value: 1 } };
  choose(game.mainMenu.editor, 'Audio');
  const volume = document.activeElement;
  volume.value = '0';
  volume.dispatchEvent(new Event('input'));
  assert.equal(game.ambience.output.gain.value, 0);
  volume.value = '10';
  volume.dispatchEvent(new Event('input'));
  assert.equal(game.ambience.output.gain.value, 0.1);
  choose(game.mainMenu.editor, 'Terapkan');
  choose(game.mainMenu.editor, 'Kembali');
  startWithSkippedIntro(game);
  assert.equal(game.lives, 5);
  assert.equal(game.puzzle.getState().attemptsRemaining, null);
});

test('Easy tidak membatalkan penguncian keypad melalui Pengaturan', t => {
  const game = menuSession(t);
  for (let i = 0; i < 5; i++) game.puzzle.submitCode('0000');
  press('Escape');
  game.menuButtons().find(b => b.textContent === 'Pengaturan').click();
  press('ArrowLeft');
  choose(game.editor, 'Terapkan');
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
  assert.equal(game.story, undefined);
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
  assert.deepEqual(events.map(e => e.saved), [false, true]);
  assert.equal(game.saveStore.load().data.checkpoint, 'storage');
});

test('Pengaturan tidak menghabiskan waktu penguncian keypad selama jeda', t => {
  let now = 1000;
  t.mock.method(Date, 'now', () => now);
  const game = menuSession(t);
  for (let i = 0; i < 5; i++) game.puzzle.submitCode('0000');
  now += 3000;
  press('Escape');
  game.menuButtons().find(b => b.textContent === 'Pengaturan').click();
  now += 50000;
  for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'Escape', 'Escape']) press(key);
  const data = game.createSaveData();
  assert.equal(data.puzzle.difficulty, 'normal');
  assert.equal(data.puzzle.attemptsUsed, 5);
  assert.equal(data.puzzle.lockoutMilliseconds, 7000);
  assert.ok(game.saveStore.save(data));
});

test('Pengaturan menu utama dan jeda berbagi nilai, Muat memulihkan kesulitan dan nyawa', t => {
  const game = menuSession(t);
  game.openMainMenu();
  for (const code of ['ArrowDown', 'Enter', 'ArrowRight']) press(code);
  choose(game.mainMenu.editor, 'Kontrol');
  for (let i = 0; i < 25; i++) press('ArrowRight');
  choose(game.mainMenu.editor, 'Audio');
  for (let i = 0; i < 10; i++) press('ArrowLeft');
  choose(game.mainMenu.editor, 'Terapkan');
  assert.equal(game.mainMenu.page, 'settings');
  assert.equal(game.controls.pointerLock.pointerSpeed, 1.25);
  assert.equal(game.ambience.level, 0.9);
  assert.deepEqual(JSON.parse(window.localStorage.getItem('the-last-night.settings')),
    { ...base, difficulty: 'hard', volume: 90, sensitivity: 125 });
  for (const key of ['Escape', 'ArrowUp', 'Enter', 'Enter', 'Enter', 'Enter']) press(key);
  assert.equal(game.lives, 2);
  assert.equal(game.puzzle.getState().attemptsRemaining, 3);
  assert.ok(game.saveStore.save(game.createSaveData()));
  press('Escape');
  game.menuButtons().find(b => b.textContent === 'Pengaturan').click();
  choose(game.editor, 'Kontrol');
  for (let i = 0; i < 25; i++) press('ArrowRight');
  choose(game.editor, 'Terapkan');
  assert.equal(game.puzzle.getState().difficulty, 'hard');
  assert.equal(game.puzzle.getState().attemptsRemaining, 3);
  game.lives = 1;
  assert.equal(game.controls.pointerLock.pointerSpeed, 1.5);
  assert.equal(game.lives, 1);
  press('Escape');
  assert.equal(game.menuPage, 'pause');
  assert.ok(game.padMenu.open);
  game.padMenu.children.find(el => el.textContent === 'Muat').click();
  assert.equal(game.menuPage, 'load');
  assert.equal(game.settings.difficulty, 'hard');
  game.padMenu.children.find(el => el.textContent === 'Muat simpanan').click();
  assert.equal(game.settings.difficulty, 'hard');
  assert.equal(game.puzzle.getState().attemptsRemaining, 3);
  assert.equal(game.lives, 2);
  assert.equal(game.controls.pointerLock.pointerSpeed, 1.5);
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
  assert.equal(game.menuPage, 'restart');
  game.padMenu.children.find(el => el.textContent === 'Mulai Ulang').click();
  assert.ok(game.camera.position.equals(game.checkpoint));
  assert.equal(game.hiddenSpot, undefined);
  assert.equal(game.lives, 1);
  assert.ok(game.inventory.has('Master Key'));
  assert.equal(game.padMenu.open, false);
});

test('Kontroler mengatur sensitivitas tanpa mengubah kesulitan, kembali ke jeda dan membuka inventaris', t => {
  const game = menuSession(t);
  const step = (button, dx = 0, dy = 0) => {
    game.pad.poll = () => Object.assign(game.pad, { active: true, dx, dy });
    game.pad.pressed = i => i === button;
    game.renderFrame(1000);
  };
  step(9);
  for (let i = 0; i < 4; i++) step(null, 0, 1);
  step(0);
  assert.equal(game.menuPage, 'settings');
  step(4);
  step(4);
  for (let i = 0; i < 25; i++) step(null, -1);
  for (let i = 0; i < game.editor.actions.length && document.activeElement.textContent !== 'Terapkan'; i++) {
    step(null, 0, 1);
  }
  assert.equal(document.activeElement.textContent, 'Terapkan');
  step(0);
  assert.equal(game.settings.difficulty, 'normal');
  assert.equal(game.settings.sensitivity, 75);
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
  assert.deepEqual(game.mainMenu.buttons.map(b => b.textContent), ['Mulai Baru', 'Pengaturan', 'Cara Bermain']);
  const player = t.mock.method(game.player, 'update', () => {});
  press('KeyE');
  game.renderFrame(1000);
  assert.equal(player.mock.callCount(), 0);
  press('ArrowUp');
  press('Enter');
  assert.equal(game.mainMenu.page, 'help');
  press('Escape');
  assert.equal(game.mainMenu.page, 'home');
  assert.equal(document.activeElement.textContent, 'Cara Bermain');
  press('ArrowDown');
  press('Enter');
  assert.equal(game.mainMenu.page, 'confirm');
  press('Enter');
  assert.equal(document.activeElement.textContent, 'Lewati');
  press('Enter');
  assert.equal(document.activeElement.textContent, 'Mulai');
  assert.equal(game.controls.isLocked, false);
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
  game.puzzle.submitCode('8714');
  const save = { ...game.createSaveData(), checkpoint: 'storage', lives: 2, keys: ['Basement Key'],
    inventory: ['Stun Device'], stunCharges: 1, stunCooldown: 3.5 };
  assert.ok(game.saveStore.save(save));
  const stored = window.localStorage.getItem('the-last-night.save');
  game.openMainMenu();
  assert.equal(document.activeElement.textContent, 'Lanjutkan');
  press('Enter');
  assert.equal(game.mainMenu, undefined);
  assert.equal(game.story, undefined);
  assert.equal(game.camera.position.y, 6.39);
  assert.match(game.ambience.music.src, /Ketegangan/);
  assert.ok(!game.ambience.positions.has(game.ambience.menu));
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
  step(12);
  step(0);
  assert.equal(game.mainMenu.page, 'help');
  step(1);
  step(null, 1);
  step(0);
  assert.equal(game.mainMenu.page, 'confirm');
  step(null); step(0);
  assert.equal(document.activeElement.textContent, 'Lewati');
  step(null); step(0);
  assert.equal(document.activeElement.textContent, 'Mulai');
  step(null); step(0);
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
  assert.ok(game.controls.isLocked, 'kontrol langsung kembali setelah Esc dari keypad');
  game.keypad.open();
  game.keypad.closeButton.click();
  assert.ok(game.controls.pointerLock.isLocked, 'tombol tutup memulihkan mouse');
  document.exitPointerLock();
  assert.equal(game.padMenu.open, true);
  game.padMenu.oncancel(new Event('cancel', { cancelable: true }));
  assert.equal(game.padMenu.open, false);
  press('Escape');
  assert.equal(game.padMenu.open, true);
});

test('Beralih dari mouse ke kontroler dan menutup keypad dengan B', t => {
  const game = menuSession(t);
  game.controls.pointerLock.lock();
  game.keypad.open();
  game.pad.poll = () => { game.pad.active = true; };
  game.pad.pressed = button => button === 1;
  game.updateController();
  assert.equal(game.keypad.isOpen,false);
  assert.equal(game.controls.pointerLock.isLocked,false);
  game.pad.pressed = () => false;
  game.updateController();
  assert.ok(game.controls.isLocked);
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
  game.returnToCheckpoint('fall');
  assert.equal(game.story, undefined);
  game.advanceHideMotion(0.3);
  assert.ok(game.camera.position.equals(game.checkpoint));
  assert.equal(game.renderer.instance.domElement.style.filter, '');
});

test('Langkah bervariasi sesuai permukaan dan kecepatan; pengejaran mengalahkan musik lokasi', t => {
  const game = menuSession(t);
  const audio = game.ambience;
  audio.start('B1');
  audio.music.currentTime = 17;
  for (const [surface, material] of Object.entries({ concrete: 'Beton', stairs: 'Tangga', soil: 'Tanah', wood: 'Kayu' })) {
    audio.step(1.6, false, true, surface);
    audio.step(1.6, true, false, surface);
    const [run, creep] = [...audio.effects.keys()].slice(-2);
    assert.ok(run.src.includes(material) && creep.src.includes(material));
    assert.notEqual(run.src, creep.src);
    assert.ok(run.volume > creep.volume);
    assert.ok(readFileSync(new URL('../public/' + run.src, import.meta.url)).length > 0);
  }
  audio.update('courtyard', false);
  assert.match(audio.music.src, /AnginMalam/);
  audio.update('L2', false);
  assert.match(audio.music.src, /Ketegangan/);
  audio.update('L1', false, 0.5, 'search');
  assert.match(audio.music.src, /Ketegangan/);
  audio.update('B1', false, 1, 'chase');
  assert.match(audio.music.src, /Pengejaran/);
  audio.update('B1', false);
  assert.equal(audio.music.currentTime, 17);
  game.stop();
});

test('Mulai Baru setelah pemuatan mansion membuka adegan sel sebelum kontrol aktif', t => {
  const game = menuSession(t);
  game.bootLaunch = { usingPad: false };
  game.waitingForBootLaunch = true;
  assert.ok(game.startFromBoot());
  assert.equal(game.story.kind, 'intro');
  game.story.button.click();
  assert.match(game.story.caption.textContent, /nomor sel di sebelah nama Mira/);
  assert.equal(game.story.button.textContent, 'Mulai');
  assert.equal(game.controls.isLocked, false);
  game.story.button.click();
  assert.equal(game.story, undefined);
  assert.ok(game.controls.isLocked);
});

test('Lewati saat pintu bergeser mengembalikan panel, penjaga dan kamera tanpa mengubah misi', t => {
  const game = menuSession(t);
  const house = game.scene.mansionModel;
  const [cell, gate] = house.userData.modelDoors;
  const keypad = new THREE.Group();
  keypad.name = 'Keypad';
  house.add(cell, keypad, gate);
  game.camera.position.copy(game.checkpoint);
  game.player.setView(Math.PI);
  const pov = game.camera.quaternion.clone();
  const guard = new THREE.Group();
  guard.add(new THREE.Group());
  guard.visible = false;
  guard.position.set(7, 1, 3);
  game.enemies.push({ root: guard, modelKind: 'husband' });
  game.beginStory('intro');
  const intro = game.story;
  assert.match(intro.caption.textContent, /daftar tahanan/);
  intro.update(5);
  assert.match(intro.caption.textContent, /memotret/);
  const actor = game.scene.instance.children.at(-1);
  assert.notEqual(actor, guard);
  intro.update(1.4);
  intro.update(.05);
  assert.ok(cell.position.x < 0 && keypad.position.x === cell.position.x);
  assert.equal(actor.position.x, 0);
  press('Space');
  assert.equal(actor.parent, null);
  assert.equal(cell.position.x, 0);
  assert.equal(keypad.position.x, 0);
  assert.equal(guard.visible, false);
  assert.ok(game.camera.position.equals(game.checkpoint) && game.camera.quaternion.equals(pov));
  press('Enter');
  assert.ok(game.controls.isLocked && !game.puzzle.isSolved);
  assert.equal(game.saveStore.load().status, 'missing');

  guard.visible = true;
  gate.visible = false;
  gate.position.z = 34;
  const bars = new THREE.Mesh(new THREE.BoxGeometry(7, 3, .12).toNonIndexed(), new THREE.MeshStandardMaterial());
  bars.material.name = 'iron';
  gate.add(bars);
  game.camera.position.set(1, .95, 32.8);
  const zoom = game.camera.zoom;
  const exit = game.camera.position.clone();
  game.beginStory('escape');
  assert.equal(game.story, undefined);
  game.clueFeedback.notify('Pengaman', 'Terbuka');
  game.interactionPrompt.update({ interactable: { prompt: 'Tekan E' } });
  game.roomMap.element.hidden = false;
  game.roomMap.toggleSize();
  game.inventory.add('Master Key');
  game.puzzle.submitCode('8714');
  game.fuseInstalled = true;
  game.showVictory();
  assert.equal(game.gameplayUI.hidden, true);
  for (const element of [game.hud, game.hotbar.element, game.roomMap.element, game.warningEdge,
    game.clueFeedback.root, game.interactionPrompt.element, game.interactionPrompt.crosshair]) {
    assert.ok(game.gameplayUI.children.includes(element));
  }
  assert.ok(game.clueFeedback.root.hidden && game.interactionPrompt.element.hidden);
  for (const key of ['KeyI','KeyM','KeyE','KeyW','KeyF','Escape']) press(key);
  assert.ok(!game.padMenu.open && !game.controls.isLocked);
  assert.equal(game.controls.forwardAxis, 0);
  assert.equal(game.controls.consumeInteractPressed(), false);
  assert.match(game.roomMap.element.className, /map-large/);
  const saved = window.localStorage.getItem('the-last-night.save');
  game.story.update(7);
  game.story.update(.1);
  assert.ok(!guard.visible && gate.visible && !bars.visible);
  assert.ok(gate.children[1].rotation.y > 0 && gate.children[2].rotation.y < 0);
  const pursuer = game.story.guard.actor;
  assert.ok(pursuer.position.z < gate.position.z - 4);
  assert.ok(game.camera.position.z > gate.position.z && game.camera.position.y === 1.65);
  game.story.button.click();
  assert.equal(pursuer.parent, null);
  assert.equal(game.camera.zoom, zoom);
  assert.ok(bars.visible && gate.children.length === 1);
  assert.ok(game.ended && game.terminalOverlay && !game.story);
  assert.ok(game.camera.position.equals(exit) && game.camera.quaternion.equals(pov));
  assert.ok(!gate.visible && gate.position.x === 0 && guard.visible);
  assert.deepEqual(guard.position.toArray(), [7, 1, 3]);
  assert.equal(window.localStorage.getItem('the-last-night.save'), saved);
});

test('Pembuka penuh menunggu Mulai, menjaga spawn dan membekukan input', t => {
  const game = menuSession(t);
  game.camera.position.copy(game.checkpoint);
  game.player.setView(Math.PI);
  const spawn = game.camera.position.clone();
  const view = game.camera.quaternion.clone();
  const player = t.mock.method(game.player, 'update', () => {});
  const latch = t.mock.method(game.ambience, 'latch');
  const steps = t.mock.method(game.ambience, 'departingStep');
  game.openMainMenu();
  game.mainMenu.buttons[0].click();
  assert.equal(game.story, undefined);
  game.mainMenu.buttons[1].click();
  assert.ok(game.camera.position.y < spawn.y);
  assert.equal(game.gameplayUI.hidden, true);
  press('KeyE'); press('KeyW'); press('Escape');
  for (let i = 0; i <= 150; i++) game.renderFrame(1000 + i * 100);
  assert.equal(latch.mock.calls[0].arguments[0], false);
  assert.equal(steps.mock.callCount(), 6);
  assert.equal(game.story.caption.textContent, 'Nomor di pintu ini sama dengan nomor sel di sebelah nama Mira.');
  assert.equal(document.activeElement.textContent, 'Mulai');
  assert.equal(game.controls.isLocked, false);
  assert.equal(game.padMenu.open, false);
  assert.equal(player.mock.callCount(), 0);
  document.activeElement.click();
  assert.equal(game.story, undefined);
  assert.equal(game.controls.isLocked, true);
  assert.equal(game.gameplayUI.hidden, false);
  assert.equal(game.controls.consumeInteractPressed(), false);
  assert.equal(game.controls.forwardAxis, 0);
  assert.ok(game.camera.position.equals(spawn) && game.camera.quaternion.equals(view));
});

test('Pengurangan gerak, lewati saat telepon berdering dan Muat tamat tanpa mengulang', t => {
  const game = menuSession(t);
  game.settings.reducedMotion = true;
  game.camera.position.copy(game.checkpoint);
  game.openMainMenu();
  game.mainMenu.buttons[0].click();
  game.mainMenu.buttons[1].click();
  game.story.update(5);
  assert.ok(game.camera.position.equals(game.checkpoint));
  press('Enter'); press('Enter');
  game.puzzle.submitCode('8714');
  game.inventory.add('Master Key').add('Fuse');
  game.fuseInstalled = true;
  game.showVictory();
  assert.equal(game.story.kind, 'escape');
  const outside = game.camera.position.clone();
  game.story.update(4);
  assert.ok(game.camera.position.equals(outside));
  assert.equal(game.saveStore.load().data.ending, 'escape');
  game.loadGame(true);
  assert.equal(game.story.kind, 'escape');
  assert.ok(!game.terminalOverlay && game.gameplayUI.hidden);
  game.story.update(15);
  const calls = () => [...game.ambience.effects.keys()].filter(s => s.src.endsWith('PanggilanTerakhir.wav'));
  assert.equal(calls().length, 1);
  const [call] = calls();
  assert.ok(!call.paused);
  assert.ok(readFileSync(new URL('../public/' + call.src, import.meta.url)).length > 44);
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  assert.ok(call.paused);
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  assert.ok(!call.paused);
  // A slow audio start must not put the voice subtitle over the ringtone.
  call.currentTime = 1;
  game.story.update(1.8);
  assert.match(game.story.caption.textContent, /berdering/);
  call.currentTime = 3;
  game.story.update(2);
  assert.match(game.story.caption.textContent, /Kamu belum benar-benar pergi/);
  assert.deepEqual(calls(), [call]);
  press('Enter');
  assert.ok(call.paused && !calls().length);
  assert.ok(game.terminalOverlay);
  assert.equal(game.story, undefined);
  game.loadGame(true);
  assert.equal(game.story, undefined);
  assert.equal(calls().length, 0);
  assert.ok(game.ended && game.terminalOverlay);
});

test('Muat hasil dari menu langsung menampilkan hasil tanpa mengubah save', t => {
  const game = menuSession(t);
  game.puzzle.submitCode('8714');
  game.inventory.add('Master Key').add('Fuse');
  game.fuseInstalled = true;
  game.endings.restore('escape');
  assert.ok(game.saveStore.save(game.createSaveData()));
  const stored = window.localStorage.getItem('the-last-night.save');
  game.openMainMenu();
  game.mainMenu.buttons.find(button => button.textContent === 'Muat hasil').click();
  assert.ok(game.ended && game.terminalOverlay);
  assert.equal(game.story, undefined);
  assert.equal(game.controls.isLocked, false);
  assert.equal(window.localStorage.getItem('the-last-night.save'), stored);
});
