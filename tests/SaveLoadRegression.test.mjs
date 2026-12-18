import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import * as THREE from 'three';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
});
after(() => server.close());
const { Game } = await server.ssrLoadModule('/src/core/Game.ts');
const { defaults } = await server.ssrLoadModule('/src/ui/Settings.ts');
const { GameplayEvents } = await server.ssrLoadModule('/src/core/GameplayEvents.ts');
const { PuzzleSystem } = await server.ssrLoadModule('/src/systems/Puzzle.ts');
const { GameSaveStore, validateGameSave } = await server.ssrLoadModule('/src/systems/GameSave.ts');

// Exercise the real pickup, drop and save/load methods without a renderer or browser storage.
function session() {
  const model = new THREE.Group();
  const actions = new Map();
  const noop = () => {};
  const camera = new THREE.PerspectiveCamera();
  camera.position.y = 1.65;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6));
  floor.rotation.x = -Math.PI / 2;
  floor.updateMatrixWorld();
  for (const name of ['Bedroom Door', 'Main Exit Door', 'Stun Device', 'Flashlight', 'Master Key', 'Fuse']) {
    const object = new THREE.Group();
    object.name = name;
    model.add(object);
  }
  model.userData = {
    authoredMansion: true, checkpoints: { bedroom: camera.position.clone() },
    modelDoors: model.children.slice(0, 2), walkableSurfaces: [floor], floorHeights: [-4.5, 0, 1.27, 4.74],
  };
  const game = Object.assign(Object.create(Game.prototype), {
    events: new GameplayEvents(),
    ambience: { pickupKey: noop },
    padMenu: { open: false },
    hud: {},
    settings: { ...defaults }, pad: { active: false },
    camera, scene: { mansionModel: model }, puzzle: new PuzzleSystem(),
    checkpoint: camera.position.clone(), checkpointName: 'Bedroom', lives: 3,
    inventory: new Set(), keys: new Set(), activeSlot: 0, fuseInstalled: false,
    stunCharges: 0, stunCooldown: 0, restartCooldown: 0, roomDoors: [], furniture: [], enemies: [], unregisterDoors: [],
    dropGroundRay: new THREE.Raycaster(), dropDirection: new THREE.Vector3(0, -1, 0),
    dropForward: new THREE.Vector3(), saveGroundRay: new THREE.Raycaster(),
    saveGroundDirection: new THREE.Vector3(0, -1, 0),
    interaction: { register: a => actions.set(a.object.name, a.onInteract) },
    collision: { setModelDoorBlocking: noop, blocksAim: () => false, isModelPositionClear: () => true },
    controls: { setGameplayInputLocked: noop }, player: { setView: noop, resetMotion: noop },
    keypad: { close: noop }, flashlight: { setOwned: noop }, endings: { current: 'none', restore: noop },
    updateFloorIndicator: noop, updateHud: noop, showMessage: noop,
  });
  game.registerModelInteractions();
  return { game, actions, pickUp: actions.get('Stun Device') };
}

function reload(data) {
  const storage = new Map();
  const store = new GameSaveStore(() => ({
    setItem: (k, v) => storage.set(k, v), getItem: k => storage.get(k),
  }));
  assert.equal(store.save(data), true);
  const result = store.load();
  assert.equal(result.status, 'ok');
  const next = session();
  assert.equal(next.game.restoreSaveData(result.data), true);
  return next;
}

for (const id of ['Fuse', 'Master Key', 'Flashlight', 'Stun Device']) {
  test('Posisi dunia dan pengambilan setelah dua kali Muat • ' + id, () => {
    const { game, actions } = session();
    const events = [];
    const off = game.events.subscribe(e => events.push(e));
    actions.get(id)();
    game.camera.position.x = 1;
    game.dropSelectedItem();
    off();
    assert.deepEqual(events.map(e => e.type), ['pickup', 'drop']);
    const saved = game.createSaveData();
    const first = reload(saved);
    const second = reload(first.game.createSaveData());
    const item = second.game.scene.mansionModel.getObjectByName(id);
    assert.equal(item.position.x, 1);
    assert.equal(item.position.z, -0.85);
    assert.ok(item.position.equals(events[1].position));
    second.actions.get(id)();
    assert.ok(second.game.inventory.has(id));
    assert.equal(second.game.createSaveData().droppedItems, undefined);
  });
}

test('Sekring di L1 mengubah objektif, posisi tidak aman kembali ke tempat asal', () => {
  const { game } = session();
  game.puzzle.submitCode('8714');
  game.keys.add('Basement Key');
  game.inventory.add('Master Key');
  const fuse = game.scene.mansionModel.getObjectByName('Fuse');
  fuse.position.set(1, 1.329, 2);
  assert.match(game.prisonObjective(), /Lantai 1.*sekring.*1\.0.*2\.0/);
  const data = game.createSaveData();
  const restore = point => game.restoreSaveData({ ...data, droppedItems: { Fuse: point } });
  restore({ x: 20, y: 0.059, z: 0 }); // No floor here
  assert.ok(fuse.position.equals(fuse.userData.home));
  game.collision.isModelPositionClear = () => false;
  restore({ x: 1, y: 0.059, z: 0 });
  assert.ok(fuse.position.equals(fuse.userData.home));
  for (const droppedItems of [{ Fuse: { x: 100, y: 0, z: 0 } }, { Fuse: null },
    { 'Master Key': { x: 1, y: 0, z: 0 } }, { fake: { x: 1, y: 0, z: 0 } }]) {
    assert.equal(validateGameSave({ ...data, droppedItems }), undefined);
  }
});

for (const difficulty of ['easy', 'normal', 'hard']) {
  test('Perlindungan Muat sama dengan respawn • ' + difficulty, () => {
    const { game } = session();
    game.puzzle.setDifficulty(difficulty);
    if (difficulty === 'hard') game.lives = 2;
    game.puzzle.submitCode('8714');
    const next = reload(game.createSaveData()).game;
    const protection = next.safeRespawnTime;
    next.returnToCheckpoint('caught');
    assert.equal(protection, next.safeRespawnTime);
  });
}

for (const [difficulty, limit] of [['normal', 5], ['hard', 3]]) {
  test(`Simpan/Muat mempertahankan sisa waktu kunci keypad (${difficulty})`, t => {
    let now = 1000;
    t.mock.method(Date, 'now', () => now);
    const { game } = session();
    game.puzzle.setDifficulty(difficulty);
    if (difficulty === 'hard') game.lives = 2;
    for (let i = 0; i < limit; i++) game.puzzle.submitCode('0000');
    now += 3250;
    const saved = game.createSaveData();
    now += 60000;
    const next = reload(saved).game;
    assert.equal(next.puzzle.getState().lockoutMilliseconds, 6750);
    assert.equal(next.puzzle.submitCode('8714'), 'locked');
    now += 6749;
    const last = reload(next.createSaveData()).game;
    assert.equal(last.puzzle.submitCode('0000'), 'locked');
    now++;
    assert.equal(last.puzzle.submitCode('0000'), 'incorrect');
    assert.equal(reload(last.createSaveData()).game.puzzle.getState().attemptsRemaining, limit - 1);
    assert.equal(reload(game.createSaveData()).game.puzzle.getState().attemptsRemaining, limit);
  });
}

test('Save v1 lama dengan batas percobaan tercapai tetap bisa disimpan setelah salah kode', t => {
  let now = 1000;
  t.mock.method(Date, 'now', () => now);
  const legacy = session().game.createSaveData();
  delete legacy.puzzle.lockoutMilliseconds;
  legacy.puzzle.attemptsUsed = 5;
  const { game } = reload(legacy);
  assert.equal(game.puzzle.submitCode('0000'), 'locked');
  reload(game.createSaveData());
  now += 10000;
  assert.equal(game.puzzle.submitCode('0000'), 'incorrect');
  assert.equal(reload(game.createSaveData()).game.puzzle.getState().attemptsRemaining, 4);
});

for (const charges of [0, 1]) {
  test(`Alat kejut yang dijatuhkan tetap memiliki ${charges} daya setelah dua kali Muat`, () => {
    const { game, pickUp } = session();
    pickUp();
    game.stunCharges = charges;
    game.stunCooldown = 6.25;
    game.dropSelectedItem();
    assert.equal(game.inventory.has('Stun Device'), false);
    const first = reload(game.createSaveData());
    const next = reload(first.game.createSaveData());
    next.pickUp();
    assert.equal(next.game.stunCharges, charges);
    assert.equal(next.game.stunCooldown, 6.25);
  });
}

test('Muat mempertahankan waktu tunggu alat kejut di inventaris', () => {
  const { game, pickUp } = session();
  pickUp();
  game.stunCharges = 2;
  game.stunCooldown = 7.875;
  const next = reload(game.createSaveData()).game;
  assert.equal(next.stunCharges, 2);
  assert.equal(next.stunCooldown, 7.875);
});

test('Save lama tanpa data waktu atau penanda jatuh tetap dapat dimuat', () => {
  const legacy = session().game.createSaveData();
  delete legacy.stunCooldown;
  delete legacy.stunDropped;
  delete legacy.puzzle.lockoutMilliseconds;
  for (const [saved, expected] of [[0, 3], [1, 1]]) {
    const { game, pickUp } = reload({ ...legacy, stunCharges: saved });
    pickUp();
    assert.equal(game.stunCharges, expected);
    assert.equal(game.stunCooldown, 0);
  }
  const held = reload({ ...legacy, inventory: ['Stun Device'], stunCharges: 0 });
  assert.equal(held.game.stunCharges, 0);
});

test('Memuat simpanan sebelum pengambilan pertama menghapus status jatuh dari sesi berjalan', () => {
  const { game, pickUp } = session();
  const before = game.createSaveData();
  pickUp();
  game.stunCharges = 0;
  game.stunCooldown = 8;
  game.dropSelectedItem();
  assert.equal(game.restoreSaveData(before), true);
  pickUp();
  assert.equal(game.stunCharges, 3);
  assert.equal(game.stunCooldown, 0);
});

test('Validator menolak waktu dan status alat kejut yang tidak valid', () => {
  const data = session().game.createSaveData();
  for (const stunCooldown of [-1, 8.1, NaN, '2', null]) {
    assert.equal(validateGameSave({ ...data, stunCooldown }), undefined);
  }
  for (const lockoutMilliseconds of [-1, 10001, Infinity, '500', null]) {
    const puzzle = { ...data.puzzle, attemptsUsed: 5, lockoutMilliseconds };
    assert.equal(validateGameSave({ ...data, puzzle }), undefined);
  }
  assert.equal(validateGameSave({ ...data, stunDropped: 1 }), undefined);
  assert.equal(validateGameSave({ ...data, inventory: ['Stun Device'], stunDropped: true }), undefined);
  assert.equal(validateGameSave({ ...data, puzzle: { ...data.puzzle, lockoutMilliseconds: 1 } }), undefined);
});
