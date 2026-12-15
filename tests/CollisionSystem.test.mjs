import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const compile = async (relativePath, replacements = []) => {
  const source = await readFile(new URL(relativePath, import.meta.url), 'utf8');
  let { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      verbatimModuleSyntax: true,
    },
  });
  for (const [specifier, url] of replacements) {
    outputText = outputText.replaceAll(`'${specifier}'`, JSON.stringify(url));
  }
  return `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`;
};

const layoutUrl = await compile('../src/world/HouseLayout.ts');
const mathUrl = await compile('../src/systems/CollisionMath.ts');
const puzzleUrl = await compile('../src/systems/Puzzle.ts');
const threeUrl = import.meta.resolve('three');
const collisionUrl = await compile('../src/systems/Collision.ts', [
  ['../world/HouseLayout', layoutUrl],
  ['./CollisionMath', mathUrl],
  ['three', threeUrl],
  ['three/addons/math/Capsule.js', import.meta.resolve('three/addons/math/Capsule.js')],
  ['three/addons/math/Octree.js', import.meta.resolve('three/addons/math/Octree.js')],
]);
const interiorUrl = await compile('../src/world/MansionInteriorBuilder.ts', [
  ['three', threeUrl],
]);
const { CollisionSystem } = await import(collisionUrl);
const { PuzzleSystem } = await import(puzzleUrl);
const THREE = await import(threeUrl);

test('Bedroom doorway collider blocks movement until the puzzle opens the door', () => {
  const collision = new CollisionSystem();
  const bedroomSide = collision.movePlayer({ x: 0, z: 5 }, 0, -2);

  assert.ok(bedroomSide.z >= 4.35);

  collision.setBedroomDoorOpen(true);
  const hallwaySide = collision.movePlayer(bedroomSide, 0, -1);
  assert.ok(hallwaySide.z < 4);
});

test('Main Exit remains blocked after opening the Bedroom door', () => {
  const collision = new CollisionSystem();
  collision.setBedroomDoorOpen(true);
  const exitSide = collision.movePlayer({ x: 0, z: -7 }, 0, -2);

  assert.ok(exitSide.z >= -7.65);
});

test('successful keypad submission opens the Bedroom doorway collider', () => {
  const puzzle = new PuzzleSystem();
  const collision = new CollisionSystem();
  const position = { x: 0, z: 5 };
  const blocked = collision.movePlayer(position, 0, -2);

  assert.ok(blocked.z >= 4.35);
  assert.equal(puzzle.submitCode('8714'), 'correct');
  collision.setBedroomDoorOpen(puzzle.isSolved);
  assert.ok(collision.movePlayer(blocked, 0, -1).z < 4);
});

test('Bedroom A desk leaves a capsule-clear route through the opened doorway', async () => {
  globalThis.document = {
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () => ({
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 0,
        textAlign: '',
        font: '',
        fillRect() {}, arc() {}, fill() {},
        beginPath() {},
        moveTo() {},
        lineTo() {},
        stroke() {},
        fillText() {},
      }),
    }),
  };
  const { buildMansionInterior } = await import(interiorUrl);
  const root = new THREE.Group();
  root.userData.exteriorOnly = true;
  const { doors } = buildMansionInterior(root, new THREE.Vector3(1, 1, 1));
  root.updateMatrixWorld(true);

  const desk = root.getObjectByName('Bedroom A writing desk');
  const deskBounds = new THREE.Box3().setFromObject(desk);
  assert.equal(desk.userData.collisionEligible, true);
  assert.ok(deskBounds.max.x < -1.25 - 0.24);

  for (const name of ['Keypad', 'Note', 'Photograph', 'Calendar', 'Fuse', 'Master Key', 'Fuse Panel']) {
    assert.ok(root.getObjectByName(name), `missing progression object: ${name}`);
  }
  const door = doors.find((candidate) => candidate.name === 'Bedroom Door');
  assert.ok(door);
  assert.equal(door.userData.locked, true);

  const collision = new CollisionSystem(false);
  let octreeBuildCount = 0;
  const buildOctree = collision.rebuildModelOctree.bind(collision);
  collision.rebuildModelOctree = () => {
    octreeBuildCount += 1;
    buildOctree();
  };
  collision.setModelRoot(root);
  const initialOctreeBuildCount = octreeBuildCount;

  let player = new THREE.Vector3(-3.55, 4.75, -2.65);
  for (let step = 0; step < 18; step += 1) {
    player = collision.movePlayerInModel(player, new THREE.Vector3(0, 0, -0.04), 1.65);
  }
  for (let step = 0; step < 80; step += 1) {
    player = collision.movePlayerInModel(player, new THREE.Vector3(0.04, 0, 0), 1.65);
  }

  assert.ok(player.x < -1.4, `closed door did not block the player: ${player.toArray()}`);

  const doorToggleStart = performance.now();
  collision.removeDoorFromModelCollision(door);
  const doorToggleElapsed = performance.now() - doorToggleStart;
  assert.equal(octreeBuildCount, initialOctreeBuildCount,
    'opening an authored door must toggle its cached collision tree without rebuilding the mansion Octree');
  assert.ok(doorToggleElapsed < 25, `door collision toggle took ${doorToggleElapsed.toFixed(2)} ms`);
  for (let step = 0; step < 80; step += 1) {
    player = collision.movePlayerInModel(player, new THREE.Vector3(0.04, 0, 0), 1.65);
  }

  assert.ok(player.x > -1.0, `player did not clear the doorway: ${player.toArray()}`);
  assert.ok(player.z > -3.7 && player.z < -3.0, `player left the doorway path: ${player.toArray()}`);

  collision.setModelDoorBlocking(door, true);
  assert.equal(octreeBuildCount, initialOctreeBuildCount,
    'closing an authored door must also reuse its cached collision tree');
  for (let step = 0; step < 80; step += 1) {
    player = collision.movePlayerInModel(player, new THREE.Vector3(-0.04, 0, 0), 1.65);
  }
  assert.ok(player.x > -1.7, `restored closed door did not block the player: ${player.toArray()}`);
});
