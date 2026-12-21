import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { menuSession, press } from './MechanicsHarness.mjs';

const ids = ['Flashlight','Stun Device','Master Key','Fuse'];
function setup(t) {
  const game = menuSession(t);
  const model = game.scene.mansionModel;
  for (const name of [...ids,'Fuse Panel','Ivory Key','Caretaker ledger','Panel note','Archive note']) {
    model.add(Object.assign(new THREE.Group(), {name}));
  }
  game.camera.position.copy(game.checkpoint);
  game.controls.pointerLock.lock();
  game.registerModelInteractions();
  const take = name => game.interaction.interactables.get(model.getObjectByName(name)).onInteract();
  const click = label => {
    const button = game.menuButtons().find(b => b.textContent === label);
    assert.ok(button,label);
    button.click();
  };
  return { game,model,take,click };
}
const text = node => [node.textContent,...node.children.map(text)].join(' ');

test('Inventaris kosong, penuh, gantungan terpisah dan slot kosong tidak mengubah pilihan', t => {
  const {game,take,click} = setup(t);
  press('Tab');
  assert.match(text(game.padMenu),/0\/4 slot/);
  assert.doesNotMatch(text(game.padMenu),/Jatuhkan/);
  assert.equal(document.activeElement.textContent,'Jurnal');
  click('Tutup');
  take('Flashlight');
  press('Digit4');
  game.renderFrame(1000);
  assert.equal(game.activeSlot,0);
  for (const id of ids.slice(1)) take(id);
  take('Ivory Key');
  press('KeyI');
  assert.match(text(game.padMenu),/4\/4 slot/);
  assert.match(text(game.padMenu),/Kunci Gading · Dimiliki/);
  assert.deepEqual([...game.keys],['Ivory Key']);
  press('Digit3');
  assert.equal(game.activeSlot,3);
  press('Space');
  assert.equal(game.activeSlot,2);
  assert.ok(game.controls.isLocked);
  assert.equal(game.inventory.size,4);
});

test('Senter dari inventaris, F, Muat dan drop memakai satu sumber cahaya dan satu event', t => {
  const {game,take,click} = setup(t);
  const events = [];
  game.events.subscribe(e => events.push(e.type));
  take('Flashlight');
  take('Flashlight');
  press('KeyI');
  click('Nyalakan');
  assert.equal(game.flashlight.light.visible,true);
  game.saveGame();
  press('KeyF');
  game.renderFrame(1000);
  assert.equal(game.flashlight.light.visible,false);
  game.loadGame(true);
  assert.equal(game.flashlight.light.visible,true);
  press('KeyI');
  click('Jatuhkan');
  assert.equal(game.inventory.size,0);
  assert.equal(game.flashlight.light.visible,false);
  assert.deepEqual(events,['pickup','drop']);
});

test('Drop gagal tidak memilih slot baru, menghabiskan daya atau memicu event', t => {
  const {game,take,click} = setup(t);
  take('Stun Device');
  take('Flashlight');
  const events = [];
  game.events.subscribe(e=>events.push(e));
  game.collision.blocksAim = () => true;
  press('KeyI');
  press('Digit1');
  click('Jatuhkan');
  assert.equal(game.activeSlot,1);
  assert.equal(game.stunCharges,3);
  assert.equal(game.inventory.size,2);
  assert.deepEqual(events,[]);
  assert.match(game.clueFeedback.root.textContent,/Tidak Bisa/);
});

test('Pasang sekring sekaligus menormalkan save v1 lama, menjaga pilihan dan model setelah respawn', t => {
  const {game,take,model} = setup(t);
  take('Fuse');
  take('Master Key');
  const legacy = {...game.createSaveData(), fuseInstalled:true};
  take('Fuse Panel');
  take('Fuse Panel');
  assert.equal(game.fuseInstalled,true);
  assert.equal(game.activeSlot,0);
  assert.deepEqual([...game.inventory],['Master Key']);
  assert.ok(game.saveStore.save(legacy));
  game.loadGame(true);
  assert.equal(game.activeSlot,0);
  assert.ok(game.returnToCheckpoint('manual'));
  game.safeRespawnTime = 0;
  game.handlePlayerCaught();
  take('Fuse');
  assert.equal(model.getObjectByName('Fuse').visible,false);
  assert.deepEqual(game.createSaveData().inventory,['Master Key']);
  assert.equal(game.fuseInstalled,true);
  assert.ok(game.restoreSaveData({...legacy,activeSlot:0}));
  assert.equal(game.activeSlot,0);
  assert.equal(game.createSaveData().version,1);
});

test('Drop diteruskan sekali ke tiap penjaga, tanpa suara tambahan saat tempat penuh atau Muat', t => {
  const {game,take,click,model} = setup(t);
  const heard = [[],[]];
  const guards = heard.map(log => ({
    root: { visible: true }, currentState: "PATROL",
    hearSound: point => log.push(point.clone()),
    deactivate() {}, setDifficulty() {},
  }));
  game.enemies.push(...guards);
  take('Flashlight');
  take('Stun Device');
  game.stunCharges = 1;
  game.stunCooldown = 4;
  press('KeyI');
  press('Digit1');
  assert.deepEqual(heard,[[],[]]);
  click('Jatuhkan');
  const position = model.getObjectByName('Flashlight').getWorldPosition(new THREE.Vector3());
  assert.deepEqual(heard,[[position],[position]]);
  assert.equal([...game.inventory][game.activeSlot],'Stun Device');
  game.saveGame();
  game.loadGame(true);
  // A narrow ledge with just enough room for the existing item.
  game.collision.isModelPositionClear = point => Math.abs(point.x) < 0.2 && Math.abs(point.z) < 1;
  game.collision.blocksAim = (_ray, distance) => distance < 0.6;
  press('KeyI');
  click('Jatuhkan');
  assert.ok(game.inventory.has('Stun Device'));
  assert.equal(game.stunCharges,1);
  assert.equal(game.stunCooldown,4);
  assert.deepEqual(heard,[[position],[position]]);
});

test('Setrum gagal, berhasil, jeda, Muat dan daya habis mengikuti timer gameplay', t => {
  const {game,take,click} = setup(t);
  take('Stun Device');
  game.stunCharges = 1;
  press('KeyI');
  click('Setrum');
  assert.equal(game.stunCharges,1);
  game.enemies.push({ root: { visible: true }, currentState: "PATROL",
    stunTarget: ray => ray.at(1,new THREE.Vector3()), stun: () => true });
  press('KeyI');
  click('Setrum');
  game.enemies.length = 0;
  assert.equal(game.stunCharges,0);
  assert.equal(game.stunCooldown,8);
  assert.match(text(game.hotbar.element),/Habis.*8 dtk/);
  game.saveGame();
  press('KeyJ');
  game.renderFrame(3000);
  assert.equal(game.stunCooldown,8);
  press('Escape');
  game.renderFrame(3100);
  game.renderFrame(3200);
  assert.ok(game.stunCooldown<8);
  game.loadGame(true);
  assert.equal(game.stunCooldown,8);
  press('KeyI');
  click('Jatuhkan');
  take('Stun Device');
  assert.equal(game.stunCharges,0);
  assert.equal(game.stunCooldown,8);
});

test('Catatan Mira hanya muncul sekali dari peti, termasuk setelah Muat dalam sesi yang sama', t => {
  const {game, take, model} = setup(t);
  const before = game.createSaveData();
  const feedback = game.clueFeedback;
  model.getObjectByName('Fuse').userData.dropped = true;
  take('Fuse');
  assert.match(feedback.root.textContent, /Barang Diambil/);
  assert.ok(game.restoreSaveData(before));
  take('Fuse');
  assert.ok(game.inventory.has('Fuse'));
  assert.match(feedback.root.textContent, /14 Oktober 1987: .*Mira dikunci di Sel B1.*\nNara: Di baris terakhir/);
  assert.equal(game.foundDocuments.has('archive'), false);
  assert.ok(game.restoreSaveData(before));
  take('Fuse');
  assert.match(feedback.root.textContent, /Barang Diambil/);
});

test('Jurnal disembunyikan hingga ditemukan, dapat dibaca ulang dan dipulihkan dari save lama', t => {
  const {game,take,click} = setup(t);
  press('KeyJ');
  assert.doesNotMatch(text(game.padMenu),/1987|Oktober|kalender|arsip/i);
  press('Escape');
  assert.equal(game.padMenu.open,false);
  game.puzzle.examineClue('photograph');
  const legacy = game.createSaveData();
  for (const id of ['Caretaker ledger','Panel note','Archive note']) take(id);
  game.saveGame();
  assert.deepEqual(game.saveStore.load().data.documents,['ledger','panel','archive']);
  game.foundDocuments.clear();
  game.loadGame(true);
  game.returnToCheckpoint('manual');
  press('KeyI');
  click('Jurnal');
  assert.equal(game.controls.isLocked,false);
  assert.match(text(game.padMenu),/1987/);
  assert.match(text(game.padMenu),/panggil Ayah/);
  press('ArrowDown');
  press('ArrowDown');
  assert.match(text(game.padMenu),/14 Oktober/);
  assert.match(text(game.padMenu),/gading di ruang makan.*\sTuan minta kamar Nyonya/);
  press('Enter');
  press('Enter');
  assert.equal(game.puzzle.getState().cluesExamined,1);
  press('Escape');
  assert.equal(game.menuPage,'inventory');
  assert.equal(game.padMenu.open,true);
  press('Escape');
  assert.equal(game.controls.isLocked,true);
  game.restoreSaveData(legacy);
  press('KeyJ');
  assert.match(text(game.padMenu),/1987/);
  assert.doesNotMatch(text(game.padMenu),/Penjaga Rumah/);
});

test('Dokumen rusak dan status senter tanpa pemilik tidak menimpa save valid', t => {
  const {game} = setup(t);
  const save = game.createSaveData();
  assert.ok(game.saveStore.save(save));
  for (const extra of [{documents:['ledger','ledger']},{documents:[4]},{documents:'note'},{flashlightOn:true}]) {
    assert.equal(game.saveStore.save({...save,...extra}),false);
  }
  assert.equal(game.saveStore.load().data.savedAt,save.savedAt);
});

test('Controller View, RB, A, Y dan B berpindah panel tanpa mengaktifkan barang', t => {
  const {game,take} = setup(t);
  take('Stun Device');
  take('Flashlight');
  let time = 0;
  const step = id => {
    game.pad.poll = () => { game.pad.active = true; };
    game.pad.pressed = i => i === id;
    game.renderFrame(time+=100);
  };
  step(8);
  step(3);
  assert.equal(game.menuPage,'journal');
  step(1);
  assert.equal(game.menuPage,'inventory');
  step(5);
  assert.equal(game.inspected,0);
  assert.match(game.menuHint.textContent,/LB/);
  assert.equal(game.activeSlot,1);
  step(0);
  assert.equal(game.activeSlot,0);
  step(3);
  assert.equal(game.menuPage,'journal');
  step(1);
  assert.equal(game.padMenu.open,false);
  assert.equal(game.stunCharges,3);
  assert.equal(game.flashlight.light.visible,false);
});

test('Efek hanya mengikuti pengambilan kunci, perubahan senter dan tembakan berhasil', t => {
  const { game, take } = setup(t);
  const sounds = () => [...game.ambience.effects.keys()];
  take('Ivory Key');
  take('Ivory Key');
  take('Master Key');
  assert.equal(sounds().length, 2);
  for (const sound of sounds()) assert.match(sound.src, /KunciJatuh/);
  take('Flashlight');
  game.useItem('Flashlight');
  game.useItem('Flashlight');
  const [on, off] = sounds().slice(2);
  assert.match(on.src, /SakelarListrik/);
  assert.notEqual(on.playbackRate, off.playbackRate);
  take('Stun Device');
  game.useItem('Stun Device');
  assert.equal(sounds().length, 4);
  game.enemies.push({ stunTarget: ray => ray.at(1,new THREE.Vector3()), stun: () => true });
  game.useItem('Stun Device');
  game.useItem('Stun Device');
  assert.equal(sounds().length, 5);
  assert.match(sounds().at(-1).src, /TembakanStun/);
  game.enemies.pop();
  game.ambience.setVolume(0);
  assert.ok(sounds().every(sound => sound.volume === 0));
});
