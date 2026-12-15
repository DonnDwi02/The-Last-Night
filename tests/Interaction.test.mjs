import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(
  new URL('../src/systems/Interaction.ts', import.meta.url),
  'utf8',
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
    verbatimModuleSyntax: true,
  },
});
const threeUrl = import.meta.resolve('three');
const builderSource = await readFile(
  new URL('../src/world/MansionInteriorBuilder.ts', import.meta.url),
  'utf8',
);
const builderOutput = ts.transpileModule(builderSource, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
    verbatimModuleSyntax: true,
  },
}).outputText.replaceAll("'three'", JSON.stringify(threeUrl));
const builderUrl = `data:text/javascript;base64,${Buffer.from(builderOutput).toString('base64')}`;
const interactionUrl = `data:text/javascript;base64,${Buffer.from(
  outputText.replaceAll("'three'", JSON.stringify(threeUrl)),
).toString('base64')}`;
const [{ InteractionSystem }, { buildMansionInterior }, THREE] = await Promise.all([
  import(interactionUrl),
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

test('raycast can target a keypad mesh and trigger its registered interaction', () => {
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 10);
  camera.position.set(0, 0, 0);
  camera.lookAt(0, 0, -1);
  camera.updateMatrixWorld(true);

  const keypad = new THREE.Group();
  keypad.name = 'Keypad';
  const face = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.7, 0.12),
    new THREE.MeshBasicMaterial(),
  );
  face.position.z = -2;
  keypad.add(face);
  keypad.updateMatrixWorld(true);

  let activated = false;
  const interaction = new InteractionSystem(camera, 2.5);
  interaction.register({
    object: keypad,
    prompt: 'Press E to Use Keypad',
    onInteract: () => { activated = true; },
  });

  const target = interaction.update();
  assert.equal(target?.interactable.object, keypad);
  assert.equal(target?.interactable.prompt, 'Press E to Use Keypad');
  assert.equal(interaction.interactCurrent(), true);
  assert.equal(activated, true);
});

test('keypad interaction remains limited by the configured interaction range', () => {
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 10);
  camera.lookAt(0, 0, -1);
  camera.updateMatrixWorld(true);

  const keypad = new THREE.Group();
  const face = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.7, 0.12),
    new THREE.MeshBasicMaterial(),
  );
  face.position.z = -3;
  keypad.add(face);
  keypad.updateMatrixWorld(true);

  const interaction = new InteractionSystem(camera, 2.5);
  interaction.register({ object: keypad, prompt: 'Use Keypad', onInteract() {} });

  assert.equal(interaction.update(), undefined);
});

test('runtime Bedroom A keypad can be raycast from the player side of the doorway', () => {
  installCanvasStub();
  const mansion = new THREE.Group();
  const { root, doors } = buildMansionInterior(mansion, new THREE.Vector3(1, 1, 1));
  mansion.updateMatrixWorld(true);

  const keypad = root.getObjectByName('Keypad');
  const bedroomDoor = doors.find((door) => door.name === 'Bedroom Door');
  assert.ok(keypad);
  assert.ok(bedroomDoor);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 10);
  // Approximate a capsule position held at the closed door by its collider.
  camera.position.set(-1.8, 4.45, -3.35);
  camera.lookAt(-1.38, 4.45, -3.35);
  camera.updateMatrixWorld(true);

  const interaction = new InteractionSystem(camera, 2.5);
  interaction.register({
    object: bedroomDoor,
    prompt: 'Press E to Use Keypad',
    onInteract() {},
  });
  interaction.register({
    object: keypad,
    prompt: 'Press E to Use Keypad',
    onInteract() {},
  });

  assert.equal(interaction.update()?.interactable.object, keypad);
});
