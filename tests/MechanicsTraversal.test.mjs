import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { menuSession, press, server } from './MechanicsHarness.mjs';

test('GLB • perjalanan pemain dari sel hingga gerbang tanpa teleport', async t => {
  const game = menuSession(t);
  globalThis.self = globalThis;
  globalThis.createImageBitmap = async () => ({ width: 1, height: 1 });
  const loads = [];
  t.mock.method(GLTFLoader.prototype, 'load', function (url, done, progress, fail) {
    loads.push(readFile('public/' + decodeURIComponent(url)).then(file => this.parseAsync(
      file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '')).then(done, fail));
  });
  const { MansionModelLoader } = await server.ssrLoadModule('/src/world/MansionModelLoader.ts');
  const { root, walkableSurfaces, doors } = await new MansionModelLoader().load();
  Object.assign(root.userData, { walkableSurfaces, modelDoors: doors });
  game.scene.mansionModel = root;
  game.scene.disturbLight = () => {};
  game.renderer.instance.domElement.style = {};
  const { prepareExploration } = await server.ssrLoadModule('/src/world/Exploration.ts');
  game.relay = prepareExploration(root);
  game.collision.setModelRoot(root);
  game.player.setWalkableSurfaces(walkableSurfaces);
  const { camera, player, interaction } = game;
  const p = camera.position;
  p.copy(root.userData.playerSpawnPosition);
  game.checkpoint.copy(p);
  game.registerModelInteractions();
  game.controls.pointerLock.lock();
  const release = code => window.dispatchEvent(Object.assign(new Event('keyup'), { code }));
  const walk = (x, z, mode = 'walk') => {
    const sprint = mode === 'sprint';
    const low = mode === 'low';
    press('KeyW');
    if (sprint) press('ShiftLeft');
    if (low) press('KeyC');
    player.update(0);
    for (let i = 0; i < 800; i++) {
      const distance = Math.hypot(x-p.x,z-p.z);
      if (distance < 0.05) break;
      camera.lookAt(x,p.y,z);
      const old = p.clone();
      player.update(Math.min(sprint ? 0.1 : 1/30, distance / (low ? 1.5 : sprint ? 5 : 3)));
      game.checkGround();
      assert.ok(Math.abs(old.y-p.y) < 0.65, 'loncatan vertikal ' + p.toArray());
      if (p.distanceTo(old) < 0.00001) break;
    }
    for (const key of ['KeyW','ShiftLeft','KeyC']) release(key);
    player.update(0);
    assert.ok(Math.hypot(x-p.x,z-p.z) < 0.09, 'tujuan '+[x,z]+' terhalang di '+p.toArray());
    game.updateFloorIndicator();
    game.updateStorageCheckpoint();
  };
  const route = (...points) => points.forEach(args => walk(...args));
  // Find same-storey waypoints only. Every segment is travelled by Player.update.
  const approach = (x,z) => {
    const queue = [{ x: Math.round(p.x*4), z: Math.round(p.z*4) }];
    const seen = new Set();
    const height = p.y;
    for (const node of queue) {
      const id = node.x*100 + node.z;
      if (seen.has(id) || Math.abs(node.x)>94 || Math.abs(node.z)>26) continue;
      seen.add(id);
      const eye = new THREE.Vector3(node.x/4,height,node.z/4);
      if (!game.collision.isModelPositionClear(eye) || !game.isSafeSavePosition(eye,0.04)) continue;
      if (Math.hypot(eye.x-x,eye.z-z)<0.25) {
        const path = [];
        for(let n=node;n.parent;n=n.parent) path.push([n.x/4,n.z/4]);
        route(...path.reverse());
        assert.ok(Math.abs(p.y-height)<0.1);
        return;
      }
      for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) queue.push({x:node.x+dx,z:node.z+dz,parent:node});
    }
    assert.fail('Tidak ada jalur ke '+[x,z]+' dari '+p.toArray());
  };
  let time = 1000;
  const use = name => {
    const target = root.getObjectByName(name);
    const center = new THREE.Box3().setFromObject(target).getCenter(new THREE.Vector3());
    // Aim at the shaft, not empty air in the rotated key's bounding box.
    camera.lookAt(name.endsWith('Key') ? target.getWorldPosition(new THREE.Vector3()) : center);
    assert.equal(interaction.update()?.interactable.object.name, name, name+' dari '+p.toArray());
    assert.ok(interaction.interactCurrent());
    if (target.updateMotion) {
      for (let i=0;i<6;i++) game.renderFrame(time+=100);
      root.updateMatrixWorld(true);
    }
    if (target.userData.roomDoor) {
      const motion = game.opening.get(target);
      assert.ok(motion);
      assert.ok(interaction.update());
      assert.ok(interaction.interactCurrent());
      assert.equal(game.opening.get(target),motion);
      for (let i=0;i<9;i++) game.renderFrame(time+=100);
      assert.ok(target.userData.isOpen, name+' tidak terbuka');
    }
  };
  const hide = name => {
    use(name);
    game.advanceHideMotion(0.32);
    assert.equal(game.hiddenSpot.name,name);
    const exit = game.hiddenSpot.userData.hideExitPosition;
    press('KeyE');
    game.renderFrame(time+=100);
    release('KeyE');
    game.advanceHideMotion(0.32);
    assert.equal(game.hiddenSpot,undefined);
    assert.ok(p.distanceTo(exit)<0.01);
    assert.ok(game.collision.isModelPositionClear(p));
  };
  const search = (unitName,keyName) => {
    const unit = root.getObjectByName(unitName);
    const reload = () => {
      const visible = unit.key.visible;
      const before = p.clone();
      assert.ok(game.saveStore.save(game.createSaveData()));
      game.loadGame(true);
      assert.ok(p.distanceTo(before)<.05,unitName+' posisi setelah Muat');
      assert.ok(unit.open && unit.key.visible === visible,unitName+' status setelah Muat');
    };
    use(unitName);
    assert.ok(unit.key.visible);
    reload();
    use(keyName);
    reload();
    assert.ok(game.keys.has(keyName) || game.inventory.has(keyName),keyName);
    use(unitName);
    assert.ok(!unit.key.visible,keyName+' tidak muncul ganda');
  };
  const initial = game.createSaveData();
  initial.player.position = {x:0,y:6.39,z:4.1};
  initial.openedRooms = ['B1 Stair gate','L2 Bathroom'];
  assert.ok(game.restoreSaveData(initial));
  assert.ok(p.equals(game.checkpoint));
  for (const name of initial.openedRooms) assert.equal(root.getObjectByName(name).userData.isOpen,false);
  hide('Bedroom Wardrobe');
  walk(-17.6,-3.55);
  for (const id of ['Note','Photograph','Calendar','Flashlight','Keypad']) use(id);
  assert.equal(game.puzzle.getState().cluesExamined,3);
  assert.ok(!game.mapTargets.has('Basement Key'));
  for (const digit of '8714') press(digit);
  press('Enter');
  assert.ok(game.puzzle.isSolved);
  assert.ok(game.mapTargets.has('Basement Key'));
  assert.ok(game.controls.isLocked, 'kontrol langsung kembali setelah kode benar');
  route([-17.61,0],[-18.6,0],[-18.6,2.8],[-18,3.8]);
  const gate = root.getObjectByName('B1 Stair gate');
  camera.lookAt(-18,-3.3,5.55);
  assert.equal(interaction.update()?.interactable.object,gate);
  assert.ok(interaction.interactCurrent());
  assert.equal(game.opening.has(gate),false);
  // Sample connected cell entrances, using a swept capsule between nodes.
  const queue = [new THREE.Vector3(-18,-2.85,0)];
  const seen = new Set();
  const reached = new Set();
  for (const point of queue) {
    const id = point.x * 100 + point.z;
    if (seen.has(id)) continue;
    seen.add(id);
    if (!game.isSafeSavePosition(point,0.05) || !game.collision.isModelPositionClear(point)) continue;
    reached.add(id);
    for (const [dx,dz] of [[0.5,0],[-0.5,0],[0,0.5],[0,-0.5]]) {
      const delta = new THREE.Vector3(dx,0,dz);
      const next = point.clone().add(delta);
      if (seen.has(next.x*100+next.z)) continue;
      const end = game.collision.movePlayerInModel(point,delta,1.65);
      if (end.distanceTo(next)<0.001) queue.push(next);
    }
  }
  for (const x of [-21,-17.5,-14,-10,-4,4,12,18]) {
    assert.ok(reached.has(x*100-2.5),'akses utara B1 '+x);
  }
  for (const x of [-18.5,-10.5,-3,2,11.5,18]) {
    assert.ok(reached.has(x*100+2),'akses selatan B1 '+x);
  }
  assert.ok(!reached.has(-18*100+6));
  route([-18.6,2.8],[-18.6,0],[1,0],[1,2.25],[2,2.25]);
  route([2,3.58]);
  search('Laci Meja Gudang','Stun Device');
  assert.equal(game.stunCharges,3);
  const { GhostAI } = await server.ssrLoadModule('/src/systems/GhostAI.ts');
  const child = new GhostAI(root, undefined, 'child', game.collision);
  await Promise.all(loads);
  game.enemies.push(child);
  for (const level of ['easy', 'normal', 'hard']) {
    child.setDifficulty(level);
    child.restartPatrol(p);
    assert.ok(child.distanceToPlayer(p, false) > 6);
    game.useItem('Stun Device');
    assert.equal(game.stunCharges,3);
  }
  // Stage one close encounter in the supply room, then resume the traversal in isolation.
  child.root.position.set(1,-4.48,2.25);
  game.camera.lookAt(1,-4.08,2.85);
  game.useItem('Stun Device');
  assert.equal(child.currentState,'STUN');
  game.useItem('Stun Device');
  assert.equal(game.stunCharges,2);
  assert.equal(game.stunCooldown,8);
  game.enemies.pop();
  route([2,2.25],[3.6,2.25],[3.6,3.1]);
  hide('Supply Locker');
  route([3.6,2.25],[1,2.25],[1,0],[18,0],[18,-3.35]);
  search('Laci Meja Penjaga','Basement Key');
  assert.ok(!game.mapTargets.has('Basement Key'));
  route([18,0],[-18.6,0],[-18.6,2.8],[-18,3.8]);
  use('B1 Stair gate');
  walk(-18,14,'sprint');
  assert.equal(game.currentFloorLabel,'Halaman');
  assert.ok(Math.abs(p.y-1.65)<0.1);
  walk(-18,4.4,'low');
  assert.ok(game.currentFloorLabel.includes('B1'));
  assert.ok(Math.abs(p.y+2.85)<0.1);
  route([-18,14,'low'],[-18,4.4,'sprint'],[-18,14],[0,14],[0,4,'low'],[0,14,'sprint'],[0,4,'sprint']);
  assert.equal(game.currentFloorLabel,'Lantai 1');
  approach(3.48,3.65);
  hide('Hallway Cabinet');
  approach(-4,1.42);
  use('L1 Dining');
  approach(-7.42,3.96);
  search('Lemari','Ivory Key');
  approach(-9.07,-0.4);
  use('L1 Kitchen passage');
  approach(-11.85,-3.55);
  search('Kulkas','Copper Key');
  approach(4.1,1.47);
  use('L1 Study');
  approach(7.2,3.22);
  search('Laci Meja','Cobalt Key');
  approach(0,2.5);
  route([0,2],[-2.45,1],[-2.45,-2.8],[2.45,-2.8,'sprint'],[2.45,2.47],[-1,2.47],[-1,4.1]);
  assert.equal(game.checkpointName,'Storage Room');
  assert.ok(game.currentFloorLabel.includes('Lantai 2'));
  assert.equal(game.saveStore.load().data.checkpoint,'storage');
  const before = p.clone();
  game.loadGame(true);
  assert.ok(p.distanceTo(before)<0.1);
  for (const mode of ['sprint','low']) {
    route([0,2.47],[2.45,2.47],[2.45,-2.8,mode],[-2.45,-2.8,mode],[-2.45,1,mode]);
    assert.equal(game.currentFloorLabel,'Lantai 1');
    route([-2.45,-2.8,mode],[2.45,-2.8,mode],[2.45,2.47,mode]);
    assert.equal(game.currentFloorLabel,'Lantai 2');
  }
  route([-1,2.47],[-1,4.1]);
  approach(-3.5,3.45);
  hide('Storage Cover');
  approach(-4,-5.54);
  use('L2 Bathroom');
  approach(-11.8,-4.02);
  use('L2 Primary bedroom');
  approach(-16.7,-2.45);
  search('Laci Nakas','Master Key');
  approach(4.1,1.47);
  use('L2 Upper study');
  approach(8.92,.2);
  use('L2 East passage');
  approach(7.5,-4.2);
  use('Archive note');
  assert.ok(game.foundDocuments.has('archive'));
  approach(6,1.47);
  route([6,1.47],[7,.85],[11.5,.85],[12,2.03]);
  use('L2 Archive');
  walk(14.26,2.03);
  use('Fuse');
  route([12,2.03],[11.5,.85],[7,.85],[6,1.47],[4.1,1.47],[4.1,-.2],[2.45,-.2],[2.45,-2.8],[-2.45,-2.8,'low'],[-2.45,1],[0,2],[0,4]);
  for (const id of ['Flashlight','Stun Device','Master Key','Fuse']) {
    game.activeSlot = [...game.inventory].indexOf(id);
    camera.lookAt(0,p.y,6);
    game.dropSelectedItem();
    assert.ok(!game.inventory.has(id), id);
    assert.ok(game.saveStore.save(game.createSaveData()));
    game.loadGame(true);
    assert.equal(root.getObjectByName(id).userData.dropped,true);
    use(id);
    assert.ok(game.inventory.has(id));
  }
  walk(1.75,4.55);
  use('Fuse Panel');
  assert.ok(game.fuseInstalled);
  assert.match(game.prisonObjective(), /ruang santai/);
  approach(12,2.03);
  use('L1 Lounge');
  approach(14.6,.55);
  use('Relay 1');
  assert.equal(game.relayStep,0);
  use('Relay 2');
  assert.ok(game.saveStore.save(game.createSaveData()));
  use('Relay 1');
  assert.equal(game.relayStep,0);
  game.loadGame(true);
  assert.equal(game.relayStep,1);
  use('Relay 3');
  use('Relay 1');
  assert.equal(game.relayStep,3);
  assert.match(game.prisonObjective(), /gerbang/);
  approach(0,4);
  route([0,4],[0,6],[0,14,'low'],[0,32.6,'sprint']);
  game.relayStep = 2;
  use('Main Exit Door');
  game.showVictory();
  assert.equal(game.story, undefined);
  assert.equal(game.endings.current, 'none');
  assert.ok(root.getObjectByName('Main Exit Door').visible);
  game.relayStep = 3;
  const exitPosition = camera.position.clone();
  const exitView = camera.quaternion.clone();
  const exitZoom = camera.zoom;
  const guard = new GhostAI(root, undefined, 'husband', game.collision);
  await Promise.all(loads);
  guard.root.rotation.y = Math.PI;
  game.enemies.push(guard);
  use('Main Exit Door');
  assert.equal(game.endings.current,'escape');
  assert.equal(game.story.kind, 'escape');
  const story = game.story;
  const escapedSave = window.localStorage.getItem('the-last-night.save');
  const exitGate = root.getObjectByName('Main Exit Door');
  const gatePosition = exitGate.position.clone();
  const bars = exitGate.children.find(node => node.material?.name === 'iron');
  const hinges = exitGate.children.filter(node => node.isGroup);
  const actor = story.guard.actor;
  const foot = side => actor.getObjectByProperty('name', guard.motion.feet[side].leg.end.name);
  const point = node => node.getWorldPosition(new THREE.Vector3());
  const at = seconds => story.update(seconds - story.elapsed);
  const latch = t.mock.method(game.ambience, 'latch');
  const paper = t.mock.method(game.ambience, 'archivePaper');
  assert.ok(story.pane);
  const off = t.mock.method(story.pane, 'off');
  const previous = actor.position.clone();
  const strides = [];
  for (let i = 1; i <= 48; i++) {
    at(4.65 + i / 60);
    const movement = actor.position.clone().sub(previous).normalize();
    assert.ok(movement.dot(actor.getWorldDirection(new THREE.Vector3())) > .999);
    const ankle = foot(0);
    assert.ok(point(ankle.children[0]).sub(point(ankle)).dot(movement) > .1);
    strides.push(point(ankle).z - point(foot(1)).z);
    previous.copy(actor.position);
  }
  assert.ok(Math.min(...strides) < -.2 && Math.max(...strides) > .2);
  at(5.5);
  assert.ok(camera.position.z > gatePosition.z && !bars.visible);
  assert.equal(hinges.length, 2);
  assert.ok(hinges.every(h => Math.abs(h.rotation.y) === Math.PI / 2));
  assert.ok(camera.getWorldDirection(new THREE.Vector3()).z < -.9);
  const outside = camera.position.z;
  const wide = camera.zoom;
  for (const time of [6, 7, 8, 8.49]) {
    const z = actor.position.z;
    const angle = hinges[0].rotation.y;
    at(time);
    assert.ok(hinges[0].rotation.y < angle && hinges[0].rotation.y > 0);
    assert.equal(hinges[0].rotation.y, -hinges[1].rotation.y);
    assert.ok(actor.position.z > z && actor.position.z < gatePosition.z - 4);
    assert.equal(camera.zoom, wide);
    assert.equal(latch.mock.callCount(), 0);
    assert.match(story.caption.textContent, /berderit/);
  }
  at(8.5);
  assert.ok(exitGate.visible && bars.visible && hinges.every(h => !h.visible && h.rotation.y === 0));
  assert.equal(exitGate.userData.isOpen, false);
  assert.equal(exitGate.userData.locked, true);
  story.gate.close(0);
  game.interaction.interactables.get(exitGate).onInteract();
  assert.ok(exitGate.visible && bars.visible && !exitGate.userData.isOpen);
  assert.equal(latch.mock.callCount(), 1);
  assert.equal(latch.mock.calls[0].arguments[0], false);
  assert.match(story.caption.textContent, /terkunci/);
  const atLatch = actor.position.z;
  at(9.5);
  assert.ok(actor.position.z > atLatch && actor.position.z < gatePosition.z - 1);
  assert.equal(off.mock.callCount(), 1);
  at(10.2);
  assert.match(story.caption.textContent, /tertahan/);
  const stopped = actor.position.clone();
  assert.ok(stopped.z < gatePosition.z && camera.zoom > wide);
  at(14);
  assert.ok(actor.position.equals(stopped));
  assert.equal(story.caption.textContent, 'Aku berhasil keluar.');
  assert.equal(story.phone, undefined);
  assert.equal(paper.mock.callCount(), 0);
  at(17);
  assert.ok(camera.position.z > outside + 3);
  assert.ok(story.phone);
  assert.equal(paper.mock.callCount(), 1);
  assert.equal(story.callTrack, undefined);
  assert.match(story.caption.textContent, /Foto daftar tahanan/);
  at(18.5);
  assert.match(story.caption.textContent, /Ponsel berdering/);
  assert.ok(story.callTrack && !story.callTrack.paused);
  at(21);
  assert.equal(story.caption.textContent, '“Kamu belum benar-benar pergi.”');
  at(29);
  assert.ok(actor.position.equals(stopped));
  assert.ok(bars.visible && exitGate.userData.locked && !exitGate.userData.isOpen);
  assert.equal(latch.mock.callCount(), 1);
  assert.equal(story.caption.textContent, '');
  assert.equal(game.terminalOverlay, undefined);
  assert.ok(exitGate.visible && exitGate.position.equals(gatePosition));
  at(31);
  assert.ok(hinges.every(h => !h.parent) && bars.visible);
  assert.equal(camera.zoom, exitZoom);
  assert.ok(!exitGate.visible && exitGate.userData.isOpen);
  assert.ok(!exitGate.userData.locked);
  assert.equal(guard.root.rotation.y, Math.PI);
  assert.ok(camera.position.equals(exitPosition) && camera.quaternion.equals(exitView));
  assert.equal(window.localStorage.getItem('the-last-night.save'), escapedSave);
  assert.ok(game.terminalOverlay);
  assert.equal(game.story, undefined);
  game.showVictory();
  assert.equal(game.story, undefined);
});
