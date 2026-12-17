import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { menuSession, press } from './MechanicsHarness.mjs';

function setup(t, ...objects) {
  const game = menuSession(t);
  const root = new THREE.Group();
  for (const object of objects) root.add(object);
  game.collision.setModelRoot(root);
  game.player.setWalkableSurfaces(game.scene.mansionModel.userData.walkableSurfaces);
  game.camera.position.copy(game.checkpoint);
  game.player.setView(0);
  game.controls.pointerLock.lock();
  game.renderer.instance.domElement.style = {};
  return game;
}

function box(x,y,z,w,h,d) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d));
  mesh.position.set(x,y,z);
  mesh.updateMatrixWorld();
  return mesh;
}

test('Kapsul tetap merunduk di bawah meja dan berdiri setelah mundur', t => {
  const game = setup(t,box(0,-3.2,-1.5,2,0.12,1.4));
  const { player, camera, controls } = game;
  const pad = { active:true, x:0, y:-1, pressed:()=>false, down:i=>i===1 };
  controls.useGamepad(pad,0,0);
  player.update(1);
  assert.ok(camera.position.z < -1.4);
  pad.down = () => false;
  pad.y = 0;
  player.update(0.1);
  assert.ok(player.crouching);
  assert.ok(Math.abs(camera.position.y+3.45)<0.001);
  assert.equal(game.createSaveData().player.position,null);
  pad.y = 1;
  player.update(1);
  player.update(0);
  assert.equal(player.crouching,false);
  assert.ok(camera.position.distanceTo(game.checkpoint)<0.001);
});

test('Sprint diagonal di sudut dua collider tipis stabil pada FPS rendah', t => {
  const game = setup(t,box(0,-3,-1,6,3,0.03),box(1,-3,0,0.03,3,6));
  for (const key of ['KeyW','KeyD','ShiftLeft']) press(key);
  game.player.update(0.5);
  const point = game.camera.position.clone();
  assert.ok(point.x > 0.65 && point.x < 0.76 && point.z < -0.65 && point.z > -0.76);
  for (let i=0;i<10;i++) game.player.update(0.1);
  assert.ok(point.distanceTo(game.camera.position)<0.001);
});

test('Tembok dan lantai satu sisi memblokir interaksi dari kedua arah', t => {
  const game = setup(t,box(0,-3,-1,4,3,0.08));
  const target = box(0,-2.85,-2,0.25,0.25,0.25);
  game.interaction.register({object:target,onInteract:()=>assert.fail()});
  assert.equal(game.interaction.update(),undefined);
  const floor = game.scene.mansionModel.userData.walkableSurfaces[0];
  for (const sign of [-1,1]) {
    const origin = new THREE.Vector3(0,floor.position.y+sign,0);
    assert.ok(game.blocksInteraction(new THREE.Ray(origin,new THREE.Vector3(0,-sign,0)),2));
  }
});

test('Crosshair memilih target terdekat yang terlihat dan satu input hanya sekali', t => {
  const { interaction, camera, controls } = setup(t);
  const parent = new THREE.Group();
  const child = box(0,-2.85,-1,0.2,0.2,0.2);
  parent.add(child);
  const far = box(0,-2.85,-2,0.2,0.2,0.2);
  let count = 0;
  for (const object of [far,parent]) interaction.register({object,onInteract:()=>count++});
  assert.equal(interaction.update().interactable.object,parent);
  child.visible = false;
  assert.equal(interaction.interactCurrent(),false);
  assert.equal(interaction.update().interactable.object,far);
  camera.position.z = 1;
  assert.equal(interaction.interactCurrent(),false);
  assert.equal(interaction.update(),undefined);
  camera.position.z = 0;
  interaction.update();
  controls.useGamepad({active:true,pressed:i=>i===0},0,0);
  assert.ok(controls.consumeInteractPressed());
  assert.ok(interaction.interactCurrent());
  assert.equal(interaction.interactCurrent(),false);
  assert.equal(count,1);
});

test('Drop tertolak di balik furnitur rendah dan di jalur ayun pintu', t => {
  const game = setup(t,box(0,-4.2,-0.42,2,0.55,0.05));
  const item = new THREE.Group();
  item.name = 'Fuse';
  item.visible = false;
  game.scene.mansionModel.add(item);
  game.inventory.add(item.name);
  game.dropSelectedItem();
  assert.ok(game.inventory.has(item.name));
  const door = new THREE.Group();
  door.position.set(0,-4.5,-0.3);
  door.userData = {width:1.2,swing:Math.PI/2};
  door.add(new THREE.Group());
  door.children[0].position.x = -0.56;
  game.roomDoors.push(door);
  game.collision.setModelRoot(new THREE.Group());
  game.dropSelectedItem();
  assert.ok(game.inventory.has(item.name));
  assert.equal(item.visible,false);
});

test('Keluar lemari divalidasi ulang jika terhalang saat transisi', t => {
  const game = setup(t);
  const spot = new THREE.Group();
  const exit = new THREE.Vector3(2,-2.85,0);
  spot.userData = {hideExitPosition:exit,hidePosition:exit.clone().setZ(-1)};
  game.hiddenSpot = spot;
  game.beginHideMotion(exit,0,0,false);
  game.collision.setModelRoot(box(2,-3,0.2,0.15,3,0.15));
  assert.ok(game.safeHideExit(spot).distanceTo(exit)>0.3);
  game.collision.setModelRoot(box(2,-3,0,2,3,1));
  game.advanceHideMotion(0.32);
  assert.ok(game.camera.position.equals(game.checkpoint));
  assert.equal(game.hiddenSpot,undefined);
  assert.equal(game.lives,3);
});

test('Muat, tertangkap dan restart membatalkan transisi lemari tanpa menyisakan posisi tersembunyi', t => {
  const game = setup(t);
  const saved = game.createSaveData();
  for (const action of ['load','caught','manual']) {
    game.hiddenSpot = new THREE.Group();
    game.beginHideMotion(new THREE.Vector3(2,-2.85,1),1,0,true);
    game.advanceHideMotion(0.2);
    assert.equal(game.createSaveData().player.position,null);
    if (action === 'load') assert.ok(game.restoreSaveData(saved));
    if (action === 'caught') {
      game.safeRespawnTime = 0;
      game.handlePlayerCaught();
      assert.equal(game.lives,2);
    }
    if (action === 'manual') {
      assert.ok(game.returnToCheckpoint('manual'));
      assert.equal(game.restartCooldown,30);
      assert.equal(game.lives,2);
    }
    assert.equal(game.hiddenSpot,undefined);
    assert.equal(game.hideMotion,undefined);
    assert.equal(game.renderer.instance.domElement.style.filter,'');
    assert.ok(game.camera.position.equals(game.checkpoint));
  }
});

test('Celah lantai dipulihkan ke posisi aman dan keluar batas kembali ke checkpoint', t => {
  const game = setup(t);
  const p = game.camera.position;
  p.x = 9.9;
  game.stunCharges = 1;
  game.stunCooldown = 2;
  game.checkGround();
  p.x = 10.2;
  game.player.update(0.52);
  assert.ok(game.player.falling);
  game.checkGround();
  assert.equal(p.x,9.9);
  assert.equal(game.player.falling,false);
  p.x = 80;
  game.renderFrame(1000);
  assert.ok(p.equals(game.checkpoint));
  assert.equal(game.stunCharges,1);
  assert.equal(game.stunCooldown,2);
  assert.equal(game.lives,3);
  p.z = NaN;
  game.renderFrame(1100);
  assert.ok(p.equals(game.checkpoint));
});
