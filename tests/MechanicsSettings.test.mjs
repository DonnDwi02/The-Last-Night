import assert from 'node:assert/strict';
import test from 'node:test';
import { menuSession, press, server } from './MechanicsHarness.mjs';

const { defaults, readSettings } = await server.ssrLoadModule('/src/ui/Settings.ts');
const key = 'the-last-night.settings';
const select = (ui, text) => ui.actions.find(a => a.element.textContent === text).element.click();
function show(game) {
  game.openMainMenu();
  game.mainMenu.buttons.find(b => b.textContent === 'Pengaturan').click();
  return game.mainMenu.editor;
}
function slide(n) {
  const input = document.activeElement;
  assert.equal(input.type, 'range');
  input.value = String(n);
  input.dispatchEvent(new Event('input'));
}

test('A5 • migrasi preferensi lama, nilai tidak valid dan JSON rusak', t => {
  menuSession(t);
  const load = text => { window.localStorage.setItem(key,text); return readSettings(); };
  for (const data of ['null','{','[]','{"fps":55,"quality":[],"textSize":-1,"contrast":"false"}']) {
    assert.deepEqual(load(data),defaults);
  }
  assert.deepEqual(load('{"difficulty":"easy","sensitivity":175,"volume":0}'),
    {...defaults, difficulty:'easy', sensitivity:175, controllerSensitivity:175, volume:0});
});

test('A5 • preview audio, batal, buang, reset dan penyimpanan diblokir', t => {
  const game = menuSession(t);
  const ui = show(game);
  select(ui,'Audio');
  for (const n of [0,50,100,25]) {
    slide(n);
    assert.equal(game.ambience.level,n/100);
    assert.equal(window.localStorage.getItem(key),null);
  }
  press('Escape');
  assert.equal(document.activeElement.textContent,'Batal');
  press('Enter');
  assert.equal(game.ambience.level,.25);
  press('Escape');
  select(ui,'Buang perubahan');
  assert.equal(game.ambience.level,1);
  game.mainMenu.buttons[1].click();
  const editor = game.mainMenu.editor;
  select(editor,'Kontrol');
  slide(151);
  press('Tab');
  slide(67);
  select(editor,'Reset kontrol');
  assert.equal(document.activeElement.textContent,'Batal');
  select(editor,'Reset');
  assert.deepEqual(editor.draft,defaults);
  slide(132);
  window.localStorage.setItem = () => { throw Error('quota'); };
  select(editor,'Terapkan');
  assert.match(editor.status.textContent,/sesi/);
  press('Escape');
  game.mainMenu.buttons[0].click();
  press('Escape');
  game.menuButtons().find(b=>b.textContent==='Pengaturan').click();
  assert.equal(game.editor.draft.sensitivity,132);
  assert.equal(game.controls.pointerLock.pointerSpeed,1.32);
});

test('A5 • Muat, reset saat jeda dan menu bantuan mempertahankan save dan kesulitan', t => {
  const game = menuSession(t);
  const data = game.createSaveData();
  data.puzzle.difficulty = 'hard';
  data.lives = 2;
  assert.ok(game.saveStore.save(data));
  const old = window.localStorage.getItem('the-last-night.save');
  const ui = show(game);
  press('ArrowLeft');
  select(ui,'Grafis');
  press('ArrowRight');
  select(ui,'Terapkan');
  press('Escape');
  assert.match(game.mainMenu.buttons[0].children[0].textContent,/Hard · 2 nyawa.*Petunjuk/);
  game.mainMenu.buttons[0].click();
  assert.equal(game.settings.difficulty,'hard');
  assert.equal(game.settings.quality,'high');
  assert.equal(readSettings().difficulty,'easy');
  game.stunCooldown = 5;
  game.restartCooldown = 23;
  press('Escape');
  game.menuButtons().find(b=>b.textContent==='Cara Bermain').click();
  game.renderFrame(50000);
  assert.equal(game.menuPage,'help');
  press('Escape');
  game.menuButtons().find(b=>b.textContent==='Pengaturan').click();
  select(game.editor,'Reset Default');
  assert.equal(document.activeElement.textContent,'Batal');
  select(game.editor,'Reset');
  select(game.editor,'Terapkan');
  assert.equal(game.settings.difficulty,'hard');
  assert.equal(game.lives,2);
  assert.equal(readSettings().difficulty,'easy');
  assert.equal(game.settings.quality,'medium');
  assert.equal(window.localStorage.getItem('the-last-night.save'),old);
  assert.equal(game.stunCooldown,5);
  assert.equal(game.restartCooldown,23);
  press('Escape');
  assert.equal(game.menuPage,'pause');
});

test('A5 • aksesibilitas dan visibilitas HUD dipulihkan saat batal', t => {
  const game = menuSession(t);
  const css = new Map();
  document.documentElement = {dataset:{}, style:{setProperty:(name,value)=>css.set(name,value)}};
  const ui = show(game);
  for (const label of ['Peta mini','Tujuan','Titik bidik','Petunjuk kontrol','Nyawa, titik simpan dan slot']) {
    select(ui,label+' · Aktif');
  }
  select(ui,'Aksesibilitas');
  slide(120);
  press('ArrowDown');
  slide(110);
  press('ArrowDown');
  slide(175);
  select(ui,'Kontras tinggi · Nonaktif');
  assert.equal(css.get('--crosshairSize'),'1.75');
  const flags = document.documentElement.dataset;
  for (const id of ['minimap','objective','crosshair','hints','hud']) assert.equal(flags[id],'false');
  assert.equal(flags.contrast,'true');
  press('Escape');
  select(ui,'Buang perubahan');
  assert.equal(flags.contrast,'false');
  assert.equal(flags.crosshair,'true');
  assert.equal(css.get('--textSize'),'1');
  assert.equal(css.get('--hudSize'),'1');
});

test('A5 • sumbu vertikal dan zona mati terpisah', t => {
  const game = menuSession(t);
  const ui = show(game);
  select(ui,'Kontrol');
  slide(150);
  press('ArrowDown');
  slide(50);
  select(ui,'Balik sumbu Y mouse · Nonaktif');
  select(ui,'Balik sumbu Y kontroler · Nonaktif');
  ui.actions.find(a=>a.element.value==='18').element.focus();
  slide(30);
  select(ui,'Terapkan');
  press('Escape');
  game.mainMenu.buttons[0].click();
  game.player.setView(0,0);
  document.dispatchEvent(Object.assign(new Event('mousemove'),{movementX:10,movementY:20}));
  assert.ok(Math.abs(game.camera.rotation.x-.06)<1e-6);
  assert.equal(game.pad.deadzone,.3);
  game.pad.poll = () => Object.assign(game.pad,{active:true,lookX:0,lookY:1});
  game.currentDeltaTime = .1;
  game.updateController();
  assert.ok(Math.abs(game.camera.rotation.x-.165)<1e-6);
});
