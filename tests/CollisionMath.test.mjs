import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(
  new URL('../src/systems/CollisionMath.ts', import.meta.url),
  'utf8',
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
});
const collisionMath = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
);

test('solid walls stop the player circle', () => {
  const wall = { minX: -2, maxX: 2, minZ: -0.1, maxZ: 0.1 };
  const result = collisionMath.resolveCircleMovement(
    { x: 0, z: 1 },
    0,
    -2,
    0.28,
    [wall],
  );

  assert.ok(result.z >= 0.38);
});

test('movement slides along a wall instead of stopping completely', () => {
  const wall = { minX: -2, maxX: 2, minZ: -0.1, maxZ: 0.1 };
  const result = collisionMath.resolveCircleMovement(
    { x: -1, z: 0.5 },
    1,
    -1,
    0.28,
    [wall],
  );

  assert.ok(result.x > -0.5);
  assert.ok(result.z >= 0.38);
});

test('corners block diagonal movement through two walls', () => {
  const walls = [
    { minX: 0, maxX: 0.1, minZ: -2, maxZ: 0 },
    { minX: -2, maxX: 0, minZ: 0, maxZ: 0.1 },
  ];
  const result = collisionMath.resolveCircleMovement(
    { x: -0.5, z: -0.5 },
    1,
    1,
    0.28,
    walls,
  );

  assert.ok(result.x <= -0.28);
  assert.ok(result.z <= -0.28);
});

test('open door gaps stay clear and closed door gaps get a collider', () => {
  const doorway = {
    axis: 'x',
    line: 0,
    start: -2,
    end: 2,
    opening: { center: 0, width: 1.2 },
  };
  const openColliders = collisionMath.buildWallColliders(
    [doorway],
    0.15,
    () => false,
  );
  const closedColliders = collisionMath.buildWallColliders(
    [doorway],
    0.15,
    () => true,
  );
  const player = { x: 0, z: 0 };

  assert.equal(
    openColliders.some((box) =>
      collisionMath.circleIntersectsAabb(player, 0.28, box),
    ),
    false,
  );
  assert.equal(
    closedColliders.some((box) =>
      collisionMath.circleIntersectsAabb(player, 0.28, box),
    ),
    true,
  );
});
