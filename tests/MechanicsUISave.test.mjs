import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { menuSession, server } from './MechanicsHarness.mjs';

async function mansion(t) {
  const game = menuSession(t);
  globalThis.self = globalThis;
  globalThis.createImageBitmap = async () => ({ width: 1, height: 1 });
  t.mock.method(GLTFLoader.prototype, 'load', function (url, done, progress, fail) {
    readFile('public/' + decodeURIComponent(url)).then(file => this.parseAsync(
      file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '')).then(done, fail);
  });
  const { MansionModelLoader } = await server.ssrLoadModule('/src/world/MansionModelLoader.ts');
  const { root, walkableSurfaces, doors } = await new MansionModelLoader().load();
  Object.assign(root.userData, { walkableSurfaces, modelDoors: doors });
  game.scene.mansionModel = root;
  game.scene.disturbLight = () => {};
  game.renderer.instance.domElement.style = {};
  game.collision.setModelRoot(root);
  game.player.setWalkableSurfaces(walkableSurfaces);
  const { camera } = game;
  const p = camera.position;
  p.copy(root.userData.playerSpawnPosition);
  game.checkpoint.copy(p);
  game.registerModelInteractions();

  return { game, root, p };
}

test('GLB · validasi posisi save v1, normalisasi sekring dan marker setelah Muat', async t => {
  const { game, root, p } = await mansion(t);
  const { droppedItemArea } = await server.ssrLoadModule('/src/ui/RoomMap.ts');
  const save = game.createSaveData();
  save.puzzle.solved = save.doors.bedroomOpen = true;
  save.keys = ['Basement Key'];
  const restore = data => {
    assert.ok(game.saveStore.save(data));
    game.loadGame(true);
  };
  for (const [x,y,z] of [[53,1.65,15],[0,1.65,34.9],[-14,6.39,-4.02],
    [-10,6.39,-4],[7,6.39,-4],[14.26,6.39,2.03]]) {
    save.player.position = {x,y,z};
    restore(save);
    assert.ok(p.equals(game.checkpoint),'posisi tidak sah '+[x,y,z]);
  }
  save.droppedItems = {'Master Key':{x:53,y:0.018,z:15}, Fuse:{x:-53,y:0.059,z:10}};
  restore(save);
  for (const name of ['Master Key','Fuse']) {
    const prop = root.getObjectByName(name);
    assert.ok(prop.position.equals(prop.userData.home));
    assert.equal(prop.visible, name === 'Fuse', 'Kunci Utama kembali tersembunyi di dalam nakas');
    assert.equal(droppedItemArea(root,name),undefined);
  }
  const drawer = root.getObjectByName('Laci Nakas');
  assert.equal(drawer.open,false);
  drawer.open = true;
  drawer.updateMotion(.5,false);
  assert.equal(drawer.key.visible,true);
  assert.equal(droppedItemArea(root,'Master Key'),undefined);
  save.keys.push('Ivory Key','Copper Key');
  save.player.position = {x:-14,y:6.39,z:-4.02};
  save.droppedItems = {'Master Key':{x:0,y:1.287,z:4.85},Fuse:{x:0,y:1.328,z:4}};
  restore(save);
  assert.equal(p.x,-14);
  for (const name of ['Master Key','Fuse']) assert.equal(droppedItemArea(root,name)?.level,'L1');
  save.openedRooms = ['L2 Archive'];
  save.player.position = {x:14.26,y:6.39,z:2.03};
  restore(save);
  assert.equal(p.x,14.26);
  restore({...save,droppedItems:{},inventory:['Fuse','Master Key'],masterKeyOwned:true,fuseInstalled:true,activeSlot:1});
  assert.equal(root.getObjectByName('Fuse').visible,false);
  assert.deepEqual([...game.inventory],['Master Key']);
  assert.equal(game.activeSlot,0);
  assert.match(game.prisonObjective(),/gerbang/);
});

test('GLB · Muat mempertahankan ayunan gerbang dua arah dan tetap memeriksa kunci', async t => {
  const {game,root,p} = await mansion(t);
  const gate = root.getObjectByName('B1 Stair gate');
  const angle = () => gate.children[0].rotation.y;
  game.puzzle.submitCode('8714');
  game.keys.add('Basement Key');
  p.set(-18,-2.85,3.8);
  game.controls.pointerLock.lock();
  let time = 1000;
  const frames = count => { for (let i=0;i<count;i++) game.renderFrame(time+=100); };
  frames(1);
  for (const open of [true,false]) {
    game.interaction.interactables.get(gate).onInteract();
    frames(4);
    const mid = angle();
    assert.ok(mid > 0 && mid < gate.userData.swing);
    game.openPadMenu();
    frames(3);
    assert.equal(angle(),mid);
    game.saveGame();
    const saved = game.saveStore.load().data;
    assert.equal(saved.doorMotions[0].open,open);
    game.closePadMenu();
    frames(9);
    assert.equal(gate.userData.isOpen,open);
    game.loadGame(true);
    assert.equal(angle(),mid);
    assert.equal(game.opening.get(gate).open,open);
    assert.equal(game.collision.isModelPositionClear(p),true);
    frames(9);
    assert.equal(angle(),open ? gate.userData.swing : 0);
    assert.equal(game.opening.size,0);
    assert.equal(game.createSaveData().doorMotions,undefined);
    assert.ok(game.restoreSaveData({...saved,keys:[]}));
    assert.equal(angle(),0);
    assert.equal(game.opening.size,0);
    game.keys.add('Basement Key');
    game.setRoomOpen(gate,open);
  }
});

test('GLB · empat drop tanpa bergerak tetap dapat dibidik satu per satu setelah Muat', async t => {
  const {game,root,p} = await mansion(t);
  const items = ['Flashlight','Stun Device','Master Key','Fuse'];
  const save = game.createSaveData();
  save.puzzle.solved = save.doors.bedroomOpen = true;
  save.keys = ['Basement Key','Ivory Key','Copper Key','Cobalt Key'];
  save.inventory = items;
  save.masterKeyOwned = true;
  save.player.position = {x:0,y:2.919,z:4};
  save.stunCharges = 1;
  save.stunCooldown = 6;
  assert.ok(game.restoreSaveData(save));
  game.camera.lookAt(0,p.y,6);
  const events = [];
  game.events.subscribe(event => events.push(event.type));
  for (const id of items) {
    game.activeSlot = [...game.inventory].indexOf(id);
    game.dropSelectedItem();
    assert.ok(!game.inventory.has(id),id);
  }
  assert.deepEqual(events,items.map(()=>'drop'));
  const positions = game.createSaveData().droppedItems;
  const checkAim = () => {
    for (const id of items) {
      const prop = root.getObjectByName(id);
      game.camera.lookAt(prop.getWorldPosition(new THREE.Vector3()));
      assert.equal(game.interaction.update()?.interactable.object.name,id);
    }
  };
  game.saveGame();
  game.loadGame(true);
  assert.deepEqual(game.createSaveData().droppedItems,positions);
  checkAim();
  const stacked = game.saveStore.load().data;
  for (const point of Object.values(stacked.droppedItems)) Object.assign(point,{x:0,z:4.85});
  assert.ok(game.saveStore.save(stacked));
  game.loadGame(true);
  checkAim();
  assert.deepEqual(events,items.map(()=>'drop'));
  for (const id of items) {
    game.camera.lookAt(root.getObjectByName(id).getWorldPosition(new THREE.Vector3()));
    game.interaction.update();
    assert.ok(game.interaction.interactCurrent());
  }
  assert.deepEqual([...game.inventory],items);
  assert.equal(game.stunCharges,1);
  assert.equal(game.stunCooldown,6);
});

test('Gerakan pintu rusak tidak menimpa save lama', t => {
  const game = menuSession(t);
  const data = game.createSaveData();
  assert.ok(game.saveStore.save(data));
  const valid = {name:'B1 Stair gate',open:true,time:0.5};
  for (const doorMotions of [false,[null],[valid,valid],[{...valid,open:1}],
    ...[-0.1,1.1,NaN,'0.4'].map(time=>[{...valid,time}])]) {
    assert.equal(game.saveStore.save({...data,doorMotions}),false);
  }
  assert.equal(game.saveStore.load().data.doorMotions,undefined);
});
