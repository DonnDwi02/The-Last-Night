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
const collisionUrl = await compile('../src/systems/Collision.ts', [
  ['../world/HouseLayout', layoutUrl],
  ['./CollisionMath', mathUrl],
]);
const { CollisionSystem } = await import(collisionUrl);
const { PuzzleSystem } = await import(puzzleUrl);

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
