import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

test('authored prison spawn, gate, hall and mansion route', async (t) => {
  const server = await createServer({ server: { middlewareMode: true, ws: false, hmr: false, watch: null }, configFile: false });
  t.after(() => server.close());
  globalThis.self = globalThis;
  globalThis.createImageBitmap = async () => ({width:1,height:1});
  globalThis.document = { createElement: () => ({getContext: () => null}) };
  const { MansionModelLoader, MANSION_MODEL_URL } = await server.ssrLoadModule('/src/world/MansionModelLoader.ts');
  const { CollisionSystem } = await server.ssrLoadModule('/src/systems/Collision.ts');
  const { Player } = await server.ssrLoadModule('/src/game/Player.ts');
  const file = await readFile('public' + decodeURIComponent(MANSION_MODEL_URL));
  t.mock.method(GLTFLoader.prototype, 'load', function (_, done, progress, fail) {
    this.parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '', done, fail);
  });
  const {root, walkableSurfaces, doors} = await new MansionModelLoader().load();
  const collision = new CollisionSystem(false);
  assert.equal(doors.length, 2);
  collision.setModelRoot(root);
  const camera = new THREE.PerspectiveCamera();
  const player = new Player(camera, {isLocked:true, forwardAxis:1, rightAxis:0}, collision);
  player.setWalkableSurfaces(walkableSurfaces);
  camera.position.copy(root.userData.playerSpawnPosition);
  assert.ok(collision.isModelPositionClear(camera.position));
  const { MansionAtmosphere } = await server.ssrLoadModule('/src/world/MansionAtmosphere.ts');
  const atmosphere = new MansionAtmosphere(root);
  const lamps = [];
  root.traverse(o => { if (o.isPointLight) lamps.push(o); });
  atmosphere.update(0, camera.position);
  const baseline = lamps.map(l => l.intensity);
  atmosphere.update(0.8, camera.position);
  assert.equal(lamps.filter(l => l.visible).length, 8);
  assert.equal(lamps.filter((l,i) => l.intensity < baseline[i]).length, 1);
  atmosphere.update(1, camera.position);
  atmosphere.update(0.8, camera.position);
  assert.deepEqual(lamps.map(l => l.intensity), baseline);
  for (const name of ['Bedroom Wardrobe', 'Hallway Cabinet', 'Storage Cover']) {
    assert.ok(collision.isModelPositionClear(root.getObjectByName(name).userData.hideExitPosition), name);
  }
  assert.ok(collision.isModelPositionClear(root.userData.checkpoints.storage), 'L2 checkpoint');
  const { GhostAI } = await server.ssrLoadModule('/src/systems/GhostAI.ts');
  const ghost = new GhostAI(root);
  ghost.activate();
  assert.ok(ghost.root.position.y < 0);
  ghost.resetNear(root.userData.checkpoints.storage);
  assert.equal(ghost.root.position.y, 4.74);
  ghost.state = 'CHASE';
  const concealed = ghost.root.position.clone();
  concealed.y += 1.65;
  assert.equal(ghost.update(1 / 60, concealed, false, false, true).caught, false);
  assert.equal(ghost.root.position.y, 4.74, 'Ghost stays at floor level during chase');
  concealed.y -= 0.6;
  assert.equal(ghost.update(1 / 60, concealed, false, true, false).caught, true);
  assert.equal(ghost.root.position.y, 4.74);
  assert.equal(ghost.stun(4), true);
  const { InteractionSystem } = await server.ssrLoadModule('/src/systems/Interaction.ts');
  const interaction = new InteractionSystem(camera);
  const targets = ['Flashlight', 'Stun Device', 'Note', 'Calendar', 'Photograph', 'Keypad', 'Fuse', 'Master Key', 'Fuse Panel', 'Main Exit Door'];
  for (const name of targets) {
    const object = root.getObjectByName(name);
    assert.ok(object, name);
    interaction.register({ object, prompt: name, onInteract() {} });
  }
  function aim(name) {
    const target = root.getObjectByName(name);
    camera.lookAt(new THREE.Box3().setFromObject(target).getCenter(new THREE.Vector3()));
    assert.equal(interaction.update()?.interactable.object, target, name);
  }
  for (const name of targets.slice(0, 6)) aim(name);
  const closed = collision.movePlayerInModel(camera.position, new THREE.Vector3(0, 0, 3), 1.65);
  assert.ok(closed.z < -1.5);
  function walk(x,z,y) {
    for(let i=0;i<650 && Math.hypot(x-camera.position.x,z-camera.position.z)>0.04;i++){
      camera.lookAt(x,camera.position.y,z);
      player.update(1/60);
      if (camera.position.y < -10) break;
    }

    assert.ok(camera.position.distanceTo(new THREE.Vector3(x,y+1.65,z))<0.12, `Target ${x},${z} blocked at ${camera.position.toArray()}`);
  }
  collision.removeDoorFromModelCollision(doors[0]);
  walk(-17.61,0,-4.48);
  walk(-18.6,0,-4.48);
  atmosphere.update(0, camera.position);
  const crossing = lamps.map(l => l.intensity);
  atmosphere.update(0.8, camera.position);
  assert.equal(lamps.filter((l, i) => l.visible && l.intensity < crossing[i]).length, 1);
  atmosphere.update(1, camera.position);
  assert.deepEqual(lamps.map(l => l.intensity), crossing);
  walk(-18.6,2.8,-4.5);
  walk(-18,3.8,-4.5);
  walk(-18,14,0);
  walk(0,14,0);
  walk(0,4,1.27);
  walk(-1.3,4,1.27);
  aim('Fuse');
  walk(-2.45,1,1.27);
  walk(-2.45,-2.8,1.27);
  walk(2.45,-2.8,4.74);
  walk(2.45,3.5,4.74);
  aim('Master Key');
  walk(2.45,-2.8,4.74);
  walk(-2.45,-2.8,1.27);
  walk(-2.45,1,1.27);
  walk(0,4,1.27);
  walk(0.7,4.7,1.27);
  aim('Fuse Panel');
  walk(0,6,1.27);
  walk(0,23,0.05);
  aim('Main Exit Door');
});
