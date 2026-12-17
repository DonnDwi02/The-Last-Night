import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { menuSession, press, server } from './MechanicsHarness.mjs';

const { objectiveText } = await server.ssrLoadModule('/src/ui/ObjectiveTracker.ts');
const { getVisibleKeySearchAreas, droppedItemArea, compassDirection } = await server.ssrLoadModule('/src/ui/RoomMap.ts');
const { stunStatus } = await server.ssrLoadModule('/src/ui/Hotbar.ts');

test('Urutan tujuan, kunci lebih awal dan penyelesaian di luar urutan', () => {
  const p = {floor:'B1',clues:0};
  const step = (change, expected) => assert.match(objectiveText(Object.assign(p,change)),expected);
  step({},/3 petunjuk/);
  step({clues:3},/kode/);
  step({solved:true},/Kunci Basement/);
  step({basementKey:true},/gerbang tangga/);
  step({gateOpen:true},/halaman/);
  step({floor:'courtyard'},/teras/);
  step({floor:'L1'},/Gading/);
  step({ivory:true},/Tembaga/);
  step({copper:true},/Kunci Utama/);
  step({floor:'L2',master:true},/Buka ruang arsip/);
  step({archiveOpen:true},/peti/);
  step({fuse:true},/Pasang/);
  step({installed:true,fuse:false},/gerbang/);
  step({master:false},/Kunci Utama/);
  step({master:true,escaped:true},/berhasil/);
  assert.match(objectiveText({...p,escaped:false,master:false,ivory:false,copper:true}),/Gading/);
  assert.match(objectiveText({...p,escaped:false,installed:false,fuse:true,ivory:false}),/Pasang/);
});

for (const [index,level] of ['B1','courtyard','L1','L2'].entries()) {
  test('Marker dan tujuan mengikuti kedua barang di '+level, t => {
    const game = menuSession(t);
    const root = game.scene.mansionModel;
    const expected = ['B1','Halaman','Lantai 1','Lantai 2'][index];
    const ids = ['Master Key','Fuse'];
    for (const name of ids) root.add(Object.assign(new THREE.Group(),{name}));
    game.registerModelInteractions();
    game.puzzle.submitCode('8714');
    game.keys.add('Basement Key');
    for (const name of ids) {
      const item = root.getObjectByName(name);
      item.position.set(2,root.userData.floorHeights[index]+0.02,1);
      item.userData.dropped = true;
      const point = droppedItemArea(root,name);
      assert.equal(point.level,level);
      const markers = floor => getVisibleKeySearchAreas(floor,new Set([name]),
        name === 'Master Key' ? point : undefined,name === 'Fuse' ? point : undefined);
      assert.deepEqual(markers(level).map(m=>m.id),[name]);
      assert.equal(markers(index===0?'L1':'B1').length,0);
      assert.ok(game.prisonObjective().includes(expected));
      game.interaction.interactables.get(item).onInteract();
      assert.equal(droppedItemArea(root,name),undefined);
    }
    assert.deepEqual(getVisibleKeySearchAreas(level,new Set()),[]);
  });
}

test('Membesarkan peta nonmodal, arah dan cooldown tanpa timer tambahan', t => {
  const game = menuSession(t);
  press('KeyM');
  assert.match(game.roomMap.element.className,/map-large/);
  assert.equal(game.padMenu.open,false);
  press('KeyM');
  assert.equal(game.roomMap.element.className,'room-map');
  assert.deepEqual([0,Math.PI/2,Math.PI,-Math.PI/2].map(compassDirection),['U','B','S','T']);
  assert.match(stunStatus(3,0),/3\/3 daya · Siap/);
  assert.match(stunStatus(1,0.01),/1 dtk/);
  assert.match(stunStatus(0,0),/Habis/);
  game.setStatusEffect({label:'Uji',remainingSeconds:1.5});
  assert.equal(game.effectLabel.textContent,'Uji · 2 dtk');
  game.setStatusEffect();
  assert.equal(game.effectLabel.textContent,'');
});

test('Notifikasi penting bertahan saat jeda, duplikat disaring dan antrean dibersihkan saat Muat', t => {
  const game = menuSession(t);
  const feed = game.clueFeedback;
  game.saveGame();
  game.showMessage('Barang Diambil','Senter');
  game.showMessage('Barang Diambil','Senter');
  assert.equal(feed.pending.length,1);
  assert.match(feed.root.textContent,/Disimpan/);
  press('KeyJ');
  game.renderFrame(100);
  game.renderFrame(5000);
  assert.equal(feed.remainingSeconds,6);
  press('Escape');
  feed.update(6);
  assert.match(feed.root.textContent,/Senter/);
  game.loadGame(true);
  assert.match(feed.root.textContent,/Dimuat/);
  assert.equal(feed.pending.length,0);
  window.localStorage.setItem = () => { throw Error('Penuh'); };
  feed.clear();
  game.saveGame();
  assert.match(feed.root.textContent,/Gagal/);
});

test('Kedua label barang dekat tepi tetap terpisah di dalam bidang peta', t => {
  const game = menuSession(t);
  const map = game.roomMap;
  // Capture drawing coordinates only. This does not verify browser typography.
  const ctx = new Proxy({measureText: text=>({width: text.length*10})},{
    get: (target, key) => target[key] ?? (()=>{}),
  });
  const markers = getVisibleKeySearchAreas('courtyard',new Set(['Master Key','Fuse']),
    {level:'courtyard',x:50,z:32},{level:'courtyard',x:51,z:33});
  for (const y of [30,160,290]) {
    map.labelBounds.length = 0;
    markers.forEach((area,i)=>map.drawSearchArea(ctx,area,637-i*4,y+i*4,3.85));
    const [a,b] = map.labelBounds;
    assert.ok(Math.abs(a.y-b.y)>=24);
    for (const label of map.labelBounds) {
      assert.ok(label.x+label.width/2<=640 && label.x-label.width/2>=0);
      assert.ok(label.y>=32 && label.y+24<=320);
    }
  }
});

test('Stik dan tombol kembali harus dilepas sebelum menggerakkan pemain', async t => {
  const { GamepadInput } = await server.ssrLoadModule('/src/game/GamepadInput.ts');
  menuSession(t);
  document.hasFocus = () => true;
  const state = {index:0,connected:true,mapping:'standard',axes:[0,1,1,0],buttons:[{pressed:false},{pressed:true}]};
  const original = Object.getOwnPropertyDescriptor(navigator,'getGamepads');
  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[state]});
  t.after(()=>{ if (original) Object.defineProperty(navigator,'getGamepads',original); else delete navigator.getGamepads; });
  const pad = new GamepadInput();
  pad.poll();
  assert.ok(pad.pressed(1));
  pad.requireNeutral();
  pad.poll();
  assert.equal(pad.y,0);
  assert.equal(pad.lookX,0);
  assert.equal(pad.down(1),false);
  state.axes = [0,0,0,0];
  state.buttons[1].pressed = false;
  pad.poll();
  state.axes[1] = 1;
  pad.poll();
  assert.ok(Math.abs(pad.y-1) < 1e-12);
});
