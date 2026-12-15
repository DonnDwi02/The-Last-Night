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

const threeUrl = import.meta.resolve('three');
const houseLayoutUrl = await compile('../src/world/HouseLayout.ts');
const collisionMathUrl = await compile('../src/systems/CollisionMath.ts');
const collisionUrl = await compile('../src/systems/Collision.ts', [
  ['../world/HouseLayout', houseLayoutUrl],
  ['./CollisionMath', collisionMathUrl],
  ['three', threeUrl],
  ['three/addons/math/Capsule.js', import.meta.resolve('three/addons/math/Capsule.js')],
  ['three/addons/math/Octree.js', import.meta.resolve('three/addons/math/Octree.js')],
]);
const controlsUrl = `data:text/javascript;base64,${Buffer.from('export class Controls {}').toString('base64')}`;
const playerUrl = await compile('../src/game/Player.ts', [
  ['../config/GameConfig', await compile('../src/config/GameConfig.ts')],
  ['../systems/Collision', collisionUrl],
  ['./Controls', controlsUrl],
  ['three', threeUrl],
]);
const builderUrl = await compile('../src/world/MansionInteriorBuilder.ts', [['three', threeUrl]]);
const [{ CollisionSystem }, { Player }, { buildMansionInterior }, THREE] = await Promise.all([
  import(collisionUrl),
  import(playerUrl),
  import(builderUrl),
  import(threeUrl),
]);

const installCanvasStub = () => {
  globalThis.document = {
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () => ({
        fillStyle: '', strokeStyle: '', lineWidth: 0, textAlign: '', font: '',
        fillRect() {}, arc() {}, fill() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, fillText() {},
      }),
    }),
  };
};

const runFlight = (flight, direction) => {
  installCanvasStub();
  const mansion = new THREE.Group();
  mansion.userData.exteriorOnly = true;
  const interior = buildMansionInterior(mansion, new THREE.Vector3(1, 1, 1));
  mansion.updateMatrixWorld(true);
  const collision = new CollisionSystem(false);
  collision.setModelRoot(mansion);

  const floors = [0.65, 3.1, 5.55, 8.0];
  const startingFloor = direction === 'up' ? floors[flight] : floors[flight + 1];
  const startX = flight === 1 ? 2.65 : flight === 2 ? 2.8 : 3.35;
  const entersFromHall = direction === 'up' && flight > 0;
  const initialX = entersFromHall ? 2.0 : startX;
  const initialZ = entersFromHall ? 3.5 : direction === 'up' ? 4.2 : -1.4;
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(initialX, startingFloor + 1.65, initialZ);
  camera.lookAt(
    initialX + (entersFromHall ? 1 : 0),
    camera.position.y,
    camera.position.z + (entersFromHall ? 0 : direction === 'up' ? -1 : 1),
  );
  const controls = {
    isLocked: true,
    forwardAxis: 1,
    rightAxis: 0,
    sprinting: false,
    crouching: false,
  };
  const player = new Player(camera, controls, collision);
  camera.position.set(initialX, startingFloor + 1.65, initialZ);
  player.setWalkableSurfaces(interior.walkableSurfaces);

  if (entersFromHall) {
    controls.forwardAxis = 1;
    for (let frame = 0; frame < 90 && camera.position.x < startX; frame += 1) {
      player.update(1 / 60);
    }
    assert.ok(camera.position.x >= startX - 0.1,
      `could not cross the stair hall opening on floor ${flight + 1}: ${camera.position.toArray()}`);
    controls.forwardAxis = 0;
    camera.lookAt(camera.position.x, camera.position.y, camera.position.z + 1);
    controls.forwardAxis = 1;
    for (let frame = 0; frame < 120 && camera.position.z < 4.1; frame += 1) {
      player.update(1 / 60);
    }
    assert.ok(camera.position.z >= 4.0,
      `bedroom furniture blocked access to the stair landing on floor ${flight + 1}: ${camera.position.toArray()}`);
    camera.lookAt(camera.position.x, camera.position.y, camera.position.z - 1);
  }

  let furthestZ = camera.position.z;
  for (let frame = 0; frame < 600; frame += 1) {
    player.update(1 / 60);
    furthestZ = direction === 'up'
      ? Math.min(furthestZ, camera.position.z)
      : Math.max(furthestZ, camera.position.z);
    const targetFloor = direction === 'up' ? floors[flight + 1] : floors[flight];
    if (Math.abs(camera.position.y - (targetFloor + 1.65)) < 0.04 &&
        (direction === 'up' ? camera.position.z < -1.1 : camera.position.z > 3.45)) {
      break;
    }
  }

  return { position: camera.position.clone(), furthestZ };
};

test('runtime capsule can traverse each stair flight up and down', () => {
  for (let flight = 0; flight < 3; flight += 1) {
    const up = runFlight(flight, 'up');
    assert.ok(up.position.z < -1.1, `flight ${flight + 1} upward route stalled at ${up.position.toArray()}`);
    assert.ok(Math.abs(up.position.y - ([3.1, 5.55, 8.0][flight] + 1.65)) < 0.04,
      `flight ${flight + 1} upward route did not reach its landing: ${up.position.toArray()}`);

    const down = runFlight(flight, 'down');
    assert.ok(down.position.z > 3.45, `flight ${flight + 1} downward route stalled at ${down.position.toArray()}`);
    assert.ok(Math.abs(down.position.y - ([0.65, 3.1, 5.55][flight] + 1.65)) < 0.04,
      `flight ${flight + 1} downward route did not reach its landing: ${down.position.toArray()}`);
  }
});

test('Bedroom A routes through the mansion stair connections from Floor 1 to Floor 4', () => {
  installCanvasStub();
  const mansion = new THREE.Group();
  mansion.userData.exteriorOnly = true;
  const interior = buildMansionInterior(mansion, new THREE.Vector3(1, 1, 1));
  mansion.updateMatrixWorld(true);
  const collision = new CollisionSystem(false);
  collision.setModelRoot(mansion);
  const bedroomDoor = interior.doors.find((door) => door.name === 'Bedroom Door');
  assert.ok(bedroomDoor);
  bedroomDoor.visible = false;
  collision.removeDoorFromModelCollision(bedroomDoor);

  const camera = new THREE.PerspectiveCamera();
  camera.position.copy(mansion.userData.playerSpawnPosition);
  const controls = {
    isLocked: true,
    forwardAxis: 0,
    rightAxis: 0,
    sprinting: false,
    crouching: false,
  };
  const player = new Player(camera, controls, collision);
  camera.position.copy(mansion.userData.playerSpawnPosition);
  player.setWalkableSurfaces(interior.walkableSurfaces);

  const moveTo = (x, z, label) => {
    camera.lookAt(x, camera.position.y, z);
    controls.forwardAxis = 1;
    let previousDistance = Infinity;
    let stalledFrames = 0;
    for (let frame = 0; frame < 300; frame += 1) {
      player.update(1 / 60);
      const distance = Math.hypot(camera.position.x - x, camera.position.z - z);
      if (distance < 0.12) break;
      stalledFrames = distance >= previousDistance - 0.002 ? stalledFrames + 1 : 0;
      if (stalledFrames > 30) break;
      previousDistance = distance;
    }
    controls.forwardAxis = 0;
    assert.ok(Math.hypot(camera.position.x - x, camera.position.z - z) < 0.2,
      `${label} blocked at ${camera.position.toArray()}`);
  };

  moveTo(-3.55, -3.35, 'Bedroom A door approach');
  moveTo(-0.75, -3.35, 'Bedroom A doorway');
  const visibleTreads = mansion.children
    .flatMap((child) => child.children)
    .filter((object) => /^Floor \d to \d stair \d+$/.test(object.name) &&
      object.isMesh && object.visible && object.material.visible !== false);
  assert.equal(visibleTreads.length, 42, 'all three visible stair flights must be present in the runtime interior');

  // Bedroom A -> east hall -> south landing -> Floor 3, then route around the
  // core to the next south landing and continue to the rooftop floor.
  moveTo(1.0, -3.35, 'Floor 2 east corridor doorway');
  moveTo(1.0, 3.25, 'Floor 2 hall route around Bedroom C wall');
  moveTo(2.8, 3.25, 'Floor 2 south stair screen opening');
  const climbToFloor = (floorY, label) => {
    camera.lookAt(camera.position.x, camera.position.y, camera.position.z - 1);
    controls.forwardAxis = 1;
    for (let frame = 0; frame < 360; frame += 1) {
      player.update(1 / 60);
      if (Math.abs(camera.position.y - (floorY + 1.65)) < 0.04 && camera.position.z < -1.1) break;
    }
    controls.forwardAxis = 0;
    assert.ok(Math.abs(camera.position.y - (floorY + 1.65)) < 0.04 && camera.position.z < -1.1,
      `${label} did not reach its north landing: ${camera.position.toArray()}`);
  };
  climbToFloor(5.55, 'Floor 2 to Floor 3 stair');
  moveTo(2.0, -1.9, 'Floor 3 north stair screen opening');
  moveTo(1.92, -0.9, 'around the end of the Master Bedroom partition');
  moveTo(1.0, -0.9, 'Floor 3 hall');
  moveTo(1.0, 3.25, 'Floor 3 hall route around Bedroom E wall');
  moveTo(3.0, 3.25, 'Floor 3 south stair screen opening');
  climbToFloor(8.0, 'Floor 3 to Floor 4 stair');

  // The reverse north landing access returns from Floor 2 to Floor 1.
  camera.position.copy(mansion.userData.playerSpawnPosition);
  camera.rotation.set(0, 0, 0);
  player.resetMotion();
  moveTo(-3.55, -3.35, 'Bedroom A door approach');
  moveTo(-0.75, -3.35, 'Bedroom A doorway');
  moveTo(0.8, -0.9, 'central hallway');
  moveTo(1.94, -0.9, 'around the end of the Bedroom B partition');
  moveTo(1.94, -1.9, 'north landing approach');
  moveTo(2.8, -1.9, 'north stair screen opening');
  moveTo(3.35, -1.4, 'upper stair landing');
  camera.lookAt(camera.position.x, camera.position.y, camera.position.z + 1);
  controls.forwardAxis = 1;
  for (let frame = 0; frame < 360 && camera.position.z < 3.75; frame += 1) {
    player.update(1 / 60);
  }
  controls.forwardAxis = 0;
  assert.ok(camera.position.z > 3.65, `descent stalled at ${camera.position.toArray()}`);
  assert.ok(Math.abs(camera.position.y - 2.3) < 0.04,
    `did not arrive on Floor 1: ${camera.position.toArray()}`);
});

test('first-person view clears pre-spawn roll, preserves yaw and moves horizontally at steep pitch', () => {
  const camera = new THREE.PerspectiveCamera();
  const controls = { isLocked: true, forwardAxis: 1, rightAxis: 0 };
  const player = new Player(camera, controls, new CollisionSystem(false));
  camera.rotation.set(0.69, 1.1, -0.605, 'XYZ');
  player.setView(Math.PI);
  assert.equal(camera.rotation.order, 'YXZ');
  assert.equal(camera.rotation.x, 0);
  assert.equal(camera.rotation.z, 0);
  assert.ok(camera.getWorldDirection(new THREE.Vector3()).z > 0.999);
  for (const yaw of [Math.PI, -2.7, -0.64, 0, 1.5, 2.8]) {
    for (const pitch of [-Math.PI / 2, -0.35, 0.7, Math.PI / 2]) {
      player.setView(yaw, pitch);
      const orientation = camera.quaternion.clone();
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(orientation);
      assert.ok(Math.abs(right.y) < 1e-8);
      assert.ok(new THREE.Vector3(0, 1, 0).applyQuaternion(orientation).y > 0);
      const saved = camera.rotation.clone();
      player.setView(0);
      player.setView(saved.y, saved.x);
      assert.ok(orientation.angleTo(camera.quaternion) < 1e-6);
      const start = camera.position.clone();
      player.update(0.1);
      const delta = camera.position.clone().sub(start);
      assert.ok(delta.distanceTo(new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)).multiplyScalar(0.3)) < 1e-6);
    }
  }
});
