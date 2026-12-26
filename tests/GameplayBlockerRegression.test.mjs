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
const builderUrl = await compile('../src/world/MansionInteriorBuilder.ts', [['three', threeUrl]]);
const collisionUrl = await compile('../src/systems/Collision.ts', [
  ['../world/HouseLayout', await compile('../src/world/HouseLayout.ts')],
  ['./CollisionMath', await compile('../src/systems/CollisionMath.ts')],
  ['three', threeUrl],
  ['three/addons/math/Capsule.js', import.meta.resolve('three/addons/math/Capsule.js')],
  ['three/addons/math/Octree.js', import.meta.resolve('three/addons/math/Octree.js')],
]);
const puzzleUrl = await compile('../src/systems/Puzzle.ts');
const keypadUrl = await compile('../src/ui/KeypadUI.ts', [['../systems/Puzzle', puzzleUrl]]);
const flashlightUrl = await compile('../src/game/FlashlightRig.ts', [['three', threeUrl]]);
const layoutUrl = await compile('../src/game/TouchLayout.ts');
const panelUrl = await compile('../src/game/TouchPanel.ts', [['./TouchLayout', layoutUrl]]);
const controlsUrl = await compile('../src/game/Controls.ts', [
  ['./TouchControls', await compile('../src/game/TouchControls.ts', [['./TouchPanel', panelUrl]])],
  ['three', threeUrl],
  ['three/addons/controls/PointerLockControls.js', import.meta.resolve('three/addons/controls/PointerLockControls.js')],
]);
const [{ buildMansionInterior }, { CollisionSystem }, { PuzzleSystem }, { KeypadUI }, { FlashlightRig }, { Controls }, THREE] =
  await Promise.all([
    import(builderUrl), import(collisionUrl), import(puzzleUrl), import(keypadUrl), import(flashlightUrl), import(controlsUrl), import(threeUrl),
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

test('flashlight pickup reveals a held model and F-toggle controls a scene-reachable SpotLight', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  scene.add(camera);
  const rig = new FlashlightRig(camera);
  assert.equal(rig.model.visible, false);
  assert.equal(rig.light.visible, false);
  assert.equal(rig.toggle(), false, 'beam must stay off until flashlight is owned');

  rig.setOwned(true);
  assert.equal(rig.model.visible, true);
  const bounds = new THREE.Box3().setFromObject(rig.model);
  assert.ok(bounds.max.z < -.055 && Math.hypot(bounds.max.x,bounds.min.z) < .24);
  assert.ok(rig.light.position.z < bounds.min.z && rig.light.position.length() < .24);
  camera.rotation.set(.28, 1.1, 0, 'YXZ');
  scene.updateMatrixWorld(true);
  const focus = rig.light.target.getWorldPosition(new THREE.Vector3());
  assert.ok(focus.distanceTo(camera.localToWorld(new THREE.Vector3(0,0,-4))) < 1e-6);
  assert.ok(rig.model.position.x > 0 && rig.model.position.y < 0);
  assert.equal(rig.light.castShadow, false, 'avoid a costly moving spotlight shadow map');
  assert.equal(rig.toggle(), true);
  assert.equal(rig.light.visible, true);
  assert.equal(rig.toggle(), false);
  assert.equal(rig.light.visible, false);
  const sceneNodes = [];
  scene.traverse((node) => sceneNodes.push(node));
  assert.ok(sceneNodes.includes(rig.light), 'beam must be in the rendered scene graph');
  assert.ok(sceneNodes.includes(rig.model), 'held flashlight mesh must be in the rendered scene graph');
});

test('Controls delivers a single F press and clears it while gameplay input is locked', () => {
  const windowHandlers = new Map();
  globalThis.window = {
    addEventListener: (type, callback) => windowHandlers.set(type, callback),
    removeEventListener: (type) => windowHandlers.delete(type),
  };
  globalThis.document = new EventTarget();
  const canvas = Object.assign(new EventTarget(), { ownerDocument: document });
  const controls = new Controls(new THREE.PerspectiveCamera(), canvas);
  const dispatch = (repeat = false) => windowHandlers.get('keydown')({
    code: 'KeyF', repeat, preventDefault() {},
  });

  dispatch();
  assert.equal(controls.consumeFlashlightPressed(), true);
  dispatch(true);
  assert.equal(controls.consumeFlashlightPressed(), false);
  dispatch();
  windowHandlers.get('keydown')({code:'Digit4', preventDefault() {}});
  assert.equal(controls.consumeSlot(), 3);
  assert.equal(controls.consumeSlot(), undefined);
  controls.setGameplayInputLocked(true);
  windowHandlers.get('keydown')({code:'Digit1'});
  assert.equal(controls.consumeSlot(), undefined);
  assert.equal(controls.consumeFlashlightPressed(), false);
  controls.dispose();
});

test('touch movement and look work together, then release on capture loss or pause', () => {
  globalThis.window = Object.assign(new EventTarget(), { matchMedia: () => ({ matches: true }) });
  const elements = [];
  function createElement() {
    const el = Object.assign(new EventTarget(), {
      style: {}, dataset: {}, append() {}, setAttribute(key, value) { this[key] = value; }, remove() {}, setPointerCapture() {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 100 }),
    });
    elements.push(el);
    return el;
  }
  globalThis.document = Object.assign(new EventTarget(), { createElement });
  const canvas = Object.assign(createElement(), {
    ownerDocument: document, parentElement: createElement(), clientWidth: 800, clientHeight: 360,
  });
  const camera = new THREE.PerspectiveCamera();
  const controls = new Controls(camera, canvas);
  const stick = elements.find(el => el.className === 'touch-stick');
  const crouch = elements.find(el => el.dataset.action === 'KeyC');
  const down = (code, pointerId = 4) => elements.find(el => el.dataset.action === code)
    .onpointerdown({ pointerId, clientX: 640, clientY: 190, preventDefault() {} });
  assert.equal(controls.isLocked, true);
  assert.equal(controls.pointerLock.isLocked, false);
  stick.onpointerdown({pointerId: 1, clientX: 50, clientY: 5});
  canvas.onpointerdown({pointerId: 2, clientX: 300, clientY: 100});
  canvas.onpointermove({pointerId: 2, clientX: 340, clientY: 120});
  assert.ok(camera.rotation.y < 0 && camera.rotation.x < 0);
  assert.equal(controls.forwardAxis, 1);
  stick.onlostpointercapture({pointerId: 1});
  assert.equal(controls.forwardAxis, 0);
  canvas.onlostpointercapture({pointerId: 2});
  down('ShiftLeft');
  assert.ok(controls.sprinting);
  down('KeyC');
  assert.ok(controls.crouching && !controls.sprinting);
  assert.equal(crouch['aria-pressed'], 'true');
  down('KeyE');
  assert.ok(controls.consumeInteractPressed());
  stick.onpointerdown({pointerId: 3, clientX: 95, clientY: 50});
  const yaw = camera.rotation.y;
  crouch.onpointermove({pointerId: 4, clientX: 600, clientY: 180});
  assert.ok(camera.rotation.y > yaw);
  assert.equal(controls.rightAxis, 1);
  crouch.onpointerup({pointerId: 3});
  assert.ok(controls.crouching);
  crouch.onpointerup({pointerId: 4});
  assert.equal(crouch['aria-pressed'], 'false');
  assert.equal(controls.crouching, false);
  for (const end of ['onpointercancel', 'onlostpointercapture']) {
    down('KeyC');
    crouch[end]({pointerId: 4});
    assert.equal(controls.crouching, false);
  }
  controls.setBindings({KeyC: 'KeyZ'}, true);
  down('KeyC');
  down('KeyC', 5); // A second finger must not flip the same press.
  crouch.onpointerup({pointerId: 4});
  assert.ok(controls.crouching);
  assert.equal(crouch['aria-pressed'], 'true');
  down('KeyC');
  crouch.onpointerup({pointerId: 4});
  assert.equal(controls.crouching, false);
  down('KeyC');
  crouch.onpointerup({pointerId: 4});
  down('ShiftLeft');
  assert.ok(controls.sprinting && !controls.crouching);
  down('KeyC');
  stick.onpointerdown({pointerId: 6, clientX: 95, clientY: 50});
  controls.setGameplayInputLocked(true);
  assert.equal(controls.isLocked, false);
  controls.setGameplayInputLocked(false);
  assert.equal(controls.rightAxis, 0);
  assert.equal(controls.crouching, false);
  controls.dispose();
});

test('all runtime hiding exits are clear for the actual standing player capsule', () => {
  installCanvasStub();
  const mansion = new THREE.Group();
  mansion.userData.exteriorOnly = true;
  buildMansionInterior(mansion, new THREE.Vector3(1, 1, 1));
  mansion.updateMatrixWorld(true);
  const collision = new CollisionSystem(false);
  collision.setModelRoot(mansion);

  const formerBedroomExit = new THREE.Vector3(-3.35, 4.75, -4.35);
  assert.equal(collision.isModelPositionClear(formerBedroomExit), false,
    'previous Bedroom Wardrobe exit should reproduce its collision with the bed');

  for (const name of ['Bedroom Wardrobe', 'Hallway Cabinet', 'Storage Cover']) {
    const spot = mansion.getObjectByName(name);
    assert.ok(spot, `${name} should exist`);
    const exit = spot.userData.hideExitPosition;
    assert.ok(exit, `${name} should define an exit position`);
    assert.equal(collision.isModelPositionClear(exit), true,
      `${name} exit intersects at ${exit.toArray()}`);
    const moved = collision.movePlayerInModel(exit, new THREE.Vector3(0.12, 0, 0), 1.65);
    assert.ok(moved.x > exit.x + 0.05,
      `${name} exit did not restore clear player movement: ${moved.toArray()}`);
  }
});

class FakeElement {
  blur() {}
  querySelector() { return null; }
  children = [];
  handlers = new Map();
  hidden = false;
  disabled = false;
  value = '';
  textContent = '';
  append(...children) { this.children.push(...children); }
  setAttribute() {}
  addEventListener(type, callback) { this.handlers.set(type, callback); }
  focus() {}
  remove() {}
}

test('correct keypad code opens the door and releases gameplay input synchronously', () => {
  const documentHandlers = new Map();
  const body = new FakeElement();
  globalThis.document = {
    body,
    createElement: () => new FakeElement(),
    addEventListener: (type, callback) => documentHandlers.set(type, callback),
    removeEventListener: (type) => documentHandlers.delete(type),
  };
  globalThis.window = { setInterval: () => 1, clearInterval() {} };

  const puzzle = new PuzzleSystem();
  let doorOpen = false;
  let inputLocked = false;
  const keypad = new KeypadUI(puzzle, (code) => {
    const result = puzzle.submitCode(code);
    if (result === 'correct') doorOpen = true;
    return result;
  }, (locked) => { inputLocked = locked; });
  keypad.open();
  assert.equal(inputLocked, true);

  const sendKey = (key, code) => documentHandlers.get('keydown')({
    key,
    code,
    preventDefault() {},
  });
  for (const digit of '8714') sendKey(digit, `Digit${digit}`);
  const submitTime = performance.now();
  sendKey('Enter', 'Enter');
  const responseTime = performance.now() - submitTime;

  assert.equal(doorOpen, true);
  assert.equal(inputLocked, false);
  assert.equal(body.children[0].hidden, true);
  assert.ok(responseTime < 25, `synchronous keypad response took ${responseTime.toFixed(2)} ms`);
  keypad.dispose();
});

test('pointer capture ignores a synthetic origin jump and clears motion on unlock', () => {
  globalThis.window = new EventTarget();
  globalThis.document = new EventTarget();
  const canvas = Object.assign(new EventTarget(), {
    ownerDocument: document,
    requestPointerLock() {
      document.pointerLockElement = canvas;
      document.dispatchEvent(new Event('pointerlockchange'));
    },
  });
  document.exitPointerLock = () => {
    document.pointerLockElement = null;
    document.dispatchEvent(new Event('pointerlockchange'));
  };
  const camera = new THREE.PerspectiveCamera();
  camera.rotation.set(0, Math.PI, 0, 'YXZ');
  const controls = new Controls(camera, canvas);
  canvas.dispatchEvent(Object.assign(new Event('click'), { clientX: 450, clientY: 265 }));
  const move = (movementX, movementY) =>
    document.dispatchEvent(Object.assign(new Event('mousemove'), { movementX, movementY }));
  const initial = camera.quaternion.clone();
  move(-450, -265);
  assert.ok(camera.quaternion.angleTo(initial) < 1e-7);
  move(55, 35);
  assert.ok(camera.quaternion.angleTo(initial) > 0.1);
  assert.ok(Math.abs(camera.rotation.z) < 1e-8);
  window.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyW' }));
  assert.equal(controls.forwardAxis, 1);
  document.exitPointerLock();
  assert.equal(controls.forwardAxis, 0);
  controls.dispose();
});
