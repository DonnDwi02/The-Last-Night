import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(
  new URL('../src/systems/GameSave.ts', import.meta.url),
  'utf8',
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
    verbatimModuleSyntax: true,
  },
});
const saveModule = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
);
const { GameSaveStore, GAME_SAVE_KEY, validateGameSave } = saveModule;

test('key ring survives reload separately from the hotbar and rejects duplicate or unknown keys', () => {
  const storage = createMemoryStorage();
  const keys = ['Basement Key','Ivory Key','Cobalt Key','Copper Key'];
  const data = validSave({layout:'prison',keys,openedRooms:['B1 Stair gate','L2 Primary bedroom']});
  assert.ok(new GameSaveStore(() => storage).save(data));
  assert.deepEqual(new GameSaveStore(() => storage).load().data.keys,keys);
  assert.equal(validateGameSave({...data,keys:['Ivory Key','Ivory Key']}),undefined);
  assert.equal(validateGameSave({...data,keys:['Master Key']}),undefined);
});

const createMemoryStorage = () => {
  const values = new Map();
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
};

const validSave = (overrides = {}) => ({
  version: 1,
  savedAt: 1_765_000_000_000,
  player: {
    position: { x: -3.2, y: 4.75, z: -3.1 },
    pitch: 0.05,
    yaw: 1.2,
  },
  inventory: ['Flashlight', 'Fuse', 'Master Key'],
  fuseInstalled: true,
  masterKeyOwned: true,
  puzzle: {
    difficulty: 'normal',
    solved: true,
    examinedClues: ['note', 'photograph'],
    attemptsUsed: 2,
  },
  checkpoint: 'storage',
  lives: 2,
  stunCharges: 1,
  doors: { bedroomOpen: true, mainExitOpen: false },
  ending: 'none',
  ...overrides,
});

test('save can be read by a fresh store instance with inventory and progression intact', () => {
  const storage = createMemoryStorage();
  const firstSession = new GameSaveStore(() => storage);
  assert.equal(firstSession.save(validSave()), true);

  const nextSession = new GameSaveStore(() => storage);
  const result = nextSession.load();
  assert.equal(result.status, 'ok');
  assert.deepEqual(result.data.inventory, ['Flashlight', 'Fuse', 'Master Key']);
  assert.equal(result.data.masterKeyOwned, true);
  assert.equal(result.data.fuseInstalled, true);
  assert.deepEqual(result.data.puzzle.examinedClues, ['note', 'photograph']);
  assert.equal(result.data.puzzle.solved, true);
  assert.equal(result.data.puzzle.attemptsUsed, 2);
  assert.equal(result.data.checkpoint, 'storage');
  assert.equal(result.data.doors.bedroomOpen, true);
});

test('escape ending is saved only with exit requirements and restores as terminal progress', () => {
  const storage = createMemoryStorage();
  const store = new GameSaveStore(() => storage);
  const completed = validSave({
    doors: { bedroomOpen: true, mainExitOpen: true },
    ending: 'escape',
  });

  assert.equal(store.save(completed), true);
  assert.equal(store.load().data.ending, 'escape');
  assert.equal(store.save(validSave({
    fuseInstalled: false,
    doors: { bedroomOpen: true, mainExitOpen: true },
    ending: 'escape',
  })), false);
});

test('corrupt, old-version, and inconsistent saves fail safely without throwing', () => {
  const storage = createMemoryStorage();
  const store = new GameSaveStore(() => storage);
  storage.setItem(GAME_SAVE_KEY, '{broken json');
  assert.equal(store.load().status, 'invalid');

  storage.setItem(GAME_SAVE_KEY, JSON.stringify({ ...validSave(), version: 0 }));
  assert.equal(store.load().status, 'invalid');
  assert.equal(validateGameSave(validSave({ masterKeyOwned: false })), undefined);
  assert.equal(
    validateGameSave(validSave({
      player: { position: { x: 999, y: 4, z: 0 }, pitch: 0, yaw: 0 },
    })),
    undefined,
  );
});

test('New Game clearing removes the old save; unavailable storage is handled', () => {
  const storage = createMemoryStorage();
  const store = new GameSaveStore(() => storage);
  assert.equal(store.save(validSave()), true);
  assert.equal(store.clear(), true);
  assert.equal(store.load().status, 'missing');

  const unavailable = new GameSaveStore(() => { throw new Error('storage blocked'); });
  assert.equal(unavailable.load().status, 'unavailable');
  assert.equal(unavailable.save(validSave()), false);
  assert.equal(unavailable.clear(), false);
});

test('prison save keeps the layout and underground eye position', () => {
  const save = validSave({
    layout: 'prison',
    player: { position: { x: -17.6, y: -2.85, z: -3.55 }, pitch: 0, yaw: Math.PI },
    checkpoint: 'bedroom',
  });
  assert.deepEqual(validateGameSave(save), save);
});

test('opened rooms survive a prison save and malformed lists fail safely', () => {
  const save = validSave({layout:'prison', openedRooms:['L2 Primary bedroom','L1 Kitchen'],
    player:{position:{x:0,y:1.7,z:32.6},yaw:0,pitch:0}});
  assert.deepEqual(validateGameSave(save), save);
  assert.equal(validateGameSave({...save, openedRooms:[1]}), undefined);
});

test('four-slot inventory preserves selection and accepts older saves without selection', () => {
  const inventory = ['Flashlight', 'Stun Device', 'Master Key', 'Fuse'];
  assert.equal(validateGameSave(validSave({ inventory, activeSlot: 3 })).activeSlot, 3);
  assert.equal(validateGameSave(validSave()).activeSlot, undefined);
  for (const activeSlot of [-1, 4, 0.5, '2']) {
    assert.equal(validateGameSave(validSave({ activeSlot })), undefined);
  }
  assert.equal(validateGameSave(validSave({ inventory: [...inventory, 'Fuse'] })), undefined);
});
