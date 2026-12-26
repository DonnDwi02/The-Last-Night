import assert from 'node:assert/strict';
import test from 'node:test';
import { startWithSkippedIntro, menuSession, press, server } from './MechanicsHarness.mjs';

const { defaults, readSettings } = await server.ssrLoadModule('/src/ui/Settings.ts');
const { guide } = await server.ssrLoadModule('/src/ui/ControlGuide.ts');
const { arrangeTouch, normalizePosition, overlaps, touchIds } = await server.ssrLoadModule('/src/game/TouchLayout.ts');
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

test('Editor tata letak hanya tersedia untuk kontrol sentuh, reset dan preferensi lama tetap aman', t => {
  const game = menuSession(t);
  const ui = show(game);
  select(ui, 'Kontrol');
  const hasEditor = () => ui.actions.some(a => a.element.textContent === 'Atur posisi tombol');
  assert.equal(hasEditor(), false);
  window.matchMedia = query => ({matches: query === '(pointer: coarse)'});
  select(ui, 'Kontrol');
  assert.equal(hasEditor(), true);
  const landscape = { KeyE: { x: .55, y: .35 } };
  const touchLayout = { landscape: { ...landscape, Stick: {x: -1, y: 1}, KeyF: null, KeyQ: {x: '0', y: 1} },
    portrait: { fake: {x: 0, y: 0} } };
  window.localStorage.setItem(key, JSON.stringify({ volume: 73, touchLayout }));
  const loaded = readSettings();
  assert.deepEqual(loaded.touchLayout, {landscape});
  assert.equal(loaded.volume, 73);
  ui.draft.touchLayout = loaded.touchLayout;
  select(ui, 'Reset kontrol');
  select(ui, 'Reset');
  select(ui, 'Terapkan');
  assert.deepEqual(readSettings().touchLayout, {});
});

test('Tombol, joystick dan zona HUD tetap terpisah saat layar berubah dan posisi tersimpan bertabrakan', () => {
  const stacked = Object.fromEntries(touchIds.map(id => [id, {x: .5, y: .5}]));
  for (const [width,height] of [[296,620], [336,780], [366,824], [456,300], [544,300],
      [536,490], [616,340], [776,340], [820,370], [1000,748], [744,1004]]) {
    for (const layout of [{}, {landscape: stacked, portrait: stacked}]) {
      const {boxes,reserved} = arrangeTouch(width, height, layout);
      for (const [id, box] of Object.entries(boxes)) {
        assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.w <= width + .001 && box.y + box.h <= height + .001);
        for (const [other, area] of Object.entries({...boxes,...reserved})) {
          if (id !== other) assert.ok(!overlaps(box,area), [width,height,id,other].join(' '));
        }
      }
    }
  }
});

test('Posisi Aksi mengikuti orientasi dan jarak yang tersedia untuk tombol', () => {
  const start = arrangeTouch(776,340,{});
  const target = {...start.boxes.KeyE, x: 475, y: 100};
  const layout = {landscape: {KeyE: normalizePosition(target,776,340)}};
  assert.deepEqual(arrangeTouch(776,340,layout).boxes.KeyE, target);
  assert.deepEqual(arrangeTouch(336,780,layout).boxes, arrangeTouch(336,780,{}).boxes);
  const resized = arrangeTouch(825,375,layout);
  const result = normalizePosition(resized.boxes.KeyE,825,375);
  assert.ok(Math.abs(result.x - layout.landscape.KeyE.x) < .0001);
  assert.ok(Math.abs(result.y - layout.landscape.KeyE.y) < .0001);
});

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
  startWithSkippedIntro(game);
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
  startWithSkippedIntro(game);
  game.player.setView(0,0);
  document.dispatchEvent(Object.assign(new Event('mousemove'),{movementX:10,movementY:20}));
  assert.ok(Math.abs(game.camera.rotation.x-.06)<1e-6);
  assert.equal(game.pad.deadzone,.3);
  game.pad.poll = () => Object.assign(game.pad,{active:true,lookX:0,lookY:1});
  game.currentDeltaTime = .1;
  game.updateController();
  assert.ok(Math.abs(game.camera.rotation.x-.165)<1e-6);
});

test('Pemetaan keyboard, mouse dan peta diterapkan, dimuat ulang dan bisa direset saat jeda', t => {
  const game = menuSession(t);
  const ui = show(game);
  assert.equal(ui.draft.keyMarkers, false);
  select(ui, 'Penanda kunci di peta · Nonaktif');
  select(ui, 'Kontrol');
  select(ui, 'Atur keyboard dan mouse');
  select(ui, 'Interaksi / sembunyi · E');
  press('KeyF');
  assert.equal(ui.draft.keyboard.KeyF, 'KeyE');
  assert.equal(game.settings.keyboard.KeyE, 'KeyE');
  select(ui, 'Maju · W');
  press('ArrowUp');
  select(ui, 'Alat kejut · Q');
  const area = ui.root.children.find(el => el.className === 'binding-mouse');
  area.dispatchEvent(Object.assign(new Event('mousedown'), {button:2}));
  select(ui, 'Ukuran peta · M');
  press('KeyP');
  select(ui, 'Jurnal · J');
  press('KeyK');
  select(ui, 'Inventaris · I');
  press('KeyV');
  select(ui, 'Slot 3 · 3');
  press('Digit8');
  select(ui, 'Jeda · Esc');
  press('Escape');
  select(ui, 'Kembali ke Kontrol');
  select(ui, 'Terapkan');
  assert.ok(readSettings().keyMarkers);
  assert.deepEqual(readSettings().keyboard, game.settings.keyboard);
  press('Escape');
  startWithSkippedIntro(game);
  press('KeyE');
  assert.equal(game.controls.consumeInteractPressed(), false);
  assert.equal(game.controls.consumeFlashlightPressed(), true);
  press('KeyF');
  assert.equal(game.controls.consumeInteractPressed(), true);
  press('KeyW');
  assert.equal(game.controls.forwardAxis, 0);
  press('ArrowUp');
  assert.equal(game.controls.forwardAxis, 1);
  window.dispatchEvent(Object.assign(new Event('keyup'), {code:'ArrowUp'}));
  assert.equal(game.controls.forwardAxis, 0);
  game.renderer.instance.domElement.dispatchEvent(Object.assign(new Event('mousedown'), {button:2}));
  assert.equal(game.controls.consumeStunPressed(), true);
  press('Digit8');
  assert.equal(game.controls.consumeSlot(), 2);
  press('KeyM');
  assert.equal(game.roomMap.element.className, 'room-map');
  press('KeyP');
  assert.match(game.roomMap.element.className, /map-large/);
  press('KeyV');
  assert.equal(game.menuPage, 'inventory');
  press('KeyK');
  assert.equal(game.menuPage, 'journal');
  press('KeyK');
  press('KeyV');
  assert.equal(game.padMenu.open, false);
  press('Escape');
  game.menuButtons().find(b=>b.textContent==='Pengaturan').click();
  select(game.editor, 'Kontrol');
  select(game.editor, 'Reset kontrol');
  select(game.editor, 'Reset');
  select(game.editor, 'Terapkan');
  assert.deepEqual(readSettings().keyboard, defaults.keyboard);
  assert.equal(readSettings().keyMarkers, true);
});

test('Jongkok bawaan ditahan, tekan sekali tersimpan dan reset berlaku untuk keyboard serta mouse', t => {
  const game = menuSession(t);
  window.localStorage.setItem(key, JSON.stringify({ volume: 37, toggleCrouch: 'false' }));
  assert.equal(readSettings().toggleCrouch, false);
  const release = code => window.dispatchEvent(Object.assign(new Event('keyup'), {code}));
  const mouseDown = () => game.renderer.instance.domElement.dispatchEvent(Object.assign(new Event('mousedown'), {button: 2}));
  const mouseUp = () => window.dispatchEvent(Object.assign(new Event('mouseup'), {button: 2}));
  const ui = show(game);
  select(ui, 'Kontrol');
  select(ui, 'Mode jongkok · Tahan');
  assert.equal(game.settings.toggleCrouch, false);
  select(ui, 'Terapkan');
  assert.equal(readSettings().toggleCrouch, true);
  assert.match(guide(readSettings()), /Tekan sekali untuk jongkok/);
  press('Escape');
  startWithSkippedIntro(game);
  press('KeyC');
  window.dispatchEvent(Object.assign(new Event('keydown'), {code: 'KeyC', repeat: true}));
  release('KeyC');
  game.player.update(0);
  assert.ok(game.player.crouching);
  press('KeyC');
  release('KeyC');
  game.player.update(0);
  assert.equal(game.player.crouching, false);
  press('KeyC');
  release('KeyC');
  press('ShiftLeft');
  assert.ok(game.controls.sprinting && !game.controls.crouching);
  release('ShiftLeft');
  press('KeyC');
  release('KeyC');
  press('Escape');
  assert.equal(game.controls.crouching, false);
  game.menuButtons().find(b => b.textContent === 'Pengaturan').click();
  select(game.editor, 'Kontrol');
  select(game.editor, 'Atur keyboard dan mouse');
  select(game.editor, 'Merunduk · C');
  const area = game.editor.root.children.find(el => el.className === 'binding-mouse');
  area.dispatchEvent(Object.assign(new Event('mousedown'), {button: 2}));
  select(game.editor, 'Kembali ke Kontrol');
  select(game.editor, 'Terapkan');
  press('Escape');
  press('Escape');
  press('KeyC');
  assert.equal(game.controls.crouching, false);
  mouseDown();
  mouseUp();
  assert.ok(game.controls.crouching);
  mouseDown();
  mouseUp();
  assert.equal(game.controls.crouching, false);
  game.preferences.apply({...game.settings, toggleCrouch: false});
  mouseDown();
  assert.ok(game.controls.crouching);
  mouseUp();
  assert.equal(game.controls.crouching, false);
  press('Escape');
  game.menuButtons().find(b => b.textContent === 'Pengaturan').click();
  select(game.editor, 'Kontrol');
  select(game.editor, 'Mode jongkok · Tahan');
  select(game.editor, 'Reset kontrol');
  select(game.editor, 'Reset');
  select(game.editor, 'Terapkan');
  assert.equal(readSettings().toggleCrouch, false);
  assert.match(guide(readSettings()), /Tahan untuk jongkok/);
  press('Escape');
  press('Escape');
  press('KeyC');
  assert.ok(game.controls.crouching);
  release('KeyC');
  assert.equal(game.controls.crouching, false);
});

function connectPad(t) {
  document.hasFocus = () => true;
  const state = {index:0,connected:true,mapping:'standard',axes:[0,0,0,0],
    buttons:Array.from({length:16},()=>({pressed:false}))};
  const original = Object.getOwnPropertyDescriptor(navigator,'getGamepads');
  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[state]});
  t.after(()=>{ if (original) Object.defineProperty(navigator,'getGamepads',original); else delete navigator.getGamepads; });
  return state;
}

test('Jongkok di kontroler mengikuti pemetaan, menunggu pelepasan setelah Kembali dan hanya berganti sekali tiap tekan', t => {
  const game = menuSession(t);
  const state = connectPad(t);
  const button = (id, pressed) => {
    state.buttons[id].pressed = pressed;
    game.updateController();
  };
  show(game);
  press('Escape');
  startWithSkippedIntro(game);
  button(1, true);
  assert.equal(game.controls.crouching, true);
  button(1, false);
  assert.equal(game.controls.crouching, false);
  game.keypad.open();
  button(1, true);
  assert.equal(game.keypad.isOpen, false);
  game.updateController();
  assert.equal(game.controls.crouching, false);
  button(1, false);
  const buttons = [...defaults.buttons];
  [buttons[1], buttons[2]] = [buttons[2], buttons[1]];
  game.preferences.apply({...game.settings, buttons, toggleCrouch: true});
  button(1, true);
  button(1, false);
  assert.equal(game.controls.crouching, false);
  button(2, true);
  assert.ok(game.controls.crouching);
  game.updateController();
  assert.ok(game.controls.crouching);
  button(2, false);
  assert.ok(game.controls.crouching);
  button(2, true);
  button(2, false);
  assert.equal(game.controls.crouching, false);
  button(2, true);
  button(2, false);
  button(6, true);
  assert.ok(game.controls.sprinting && !game.controls.crouching);
  button(6, false);
  button(8, true);
  button(8, false);
  button(2, true);
  button(2, false);
  assert.ok(!game.padMenu.open && !game.controls.crouching);
});

test('Kontroler standar memakai tombol fisik yang dipilih di permainan, menu dan keypad', t => {
  const game = menuSession(t);
  const ui = show(game);
  const state = connectPad(t);
  const tap = (id, update = () => game.updateController()) => {
    state.buttons[id].pressed = true;
    update();
    state.buttons[id].pressed = false;
    update();
  };
  select(ui,'Kontrol');
  select(ui,'Tukar stik gerak dan kamera · Nonaktif');
  select(ui,'Atur tombol kontroler');
  for (const [label, id] of [['Interaksi / pilih · A',2], ['Jeda / kembali · Menu',8], ['Ukuran peta / menu atas · D-pad ↑',7]]) {
    select(ui,label);
    tap(id, () => { game.pad.poll(); ui.navigate(game.pad); });
  }
  assert.deepEqual(game.settings.buttons,defaults.buttons);
  select(ui,'Kembali ke Kontrol');
  select(ui,'Terapkan');
  assert.deepEqual(readSettings().buttons, [2,1,0,3,4,5,6,12,9,8,10,11,7,13,14,15]);
  press('Escape');
  tap(7, () => game.renderFrame(1000)); // mapped menu up, from Pengaturan to Mulai Baru
  for (let i = 0; i < 4; i++) tap(2, () => game.renderFrame(1000)); // Baru, konfirmasi, Lewati, Mulai
  assert.ok(!game.mainMenu);
  tap(2);
  assert.equal(game.controls.consumeInteractPressed(),true);
  tap(0);
  assert.equal(game.controls.consumeFlashlightPressed(),true);
  tap(7);
  assert.match(game.roomMap.element.className,/map-large/);
  tap(12);
  assert.equal(game.controls.consumeStunPressed(),true);
  state.axes=[.8,0,0,-1];
  game.updateController();
  assert.equal(game.controls.forwardAxis,1);
  assert.ok(game.pad.lookX>.5);
  state.axes=[0,0,0,0];
  tap(8);
  assert.equal(game.menuPage,'pause');
  tap(2);
  assert.equal(game.padMenu.open,false);
  tap(9);
  assert.equal(game.menuPage,'inventory');
  tap(1);
  game.keypad.open();
  for (const button of [...game.keypad.digitButtons, game.keypad.clearButton, game.keypad.enterButton]) {
    button.blur = () => {};
    button.scrollIntoView = () => {};
    button.classList = { toggle() {} };
  }
  tap(2);
  assert.equal(game.keypad.entry.value,'1');
  tap(0);
  assert.equal(game.keypad.entry.value,'');
  tap(1);
  assert.equal(game.keypad.isOpen,false);
});

test('Kontrol rusak atau duplikat kembali ke bawaan tanpa membuang pengaturan lain', t => {
  menuSession(t);
  for (const code of ['KeyW','Escape','<img>','Mouse9',null]) {
    window.localStorage.setItem(key,JSON.stringify({volume:45,keyboard:{...defaults.keyboard,KeyE:code},buttons:Array(16).fill(1)}));
    assert.deepEqual(readSettings(),{...defaults,volume:45});
  }
});

test('Pilihan tombol di layar bisa dibatalkan tanpa mengubah kontrol aktif atau save', t => {
  const game = menuSession(t);
  assert.ok(game.saveStore.save(game.createSaveData()));
  const save = window.localStorage.getItem('the-last-night.save');
  const ui = show(game);
  select(ui, 'Kontrol');
  select(ui, 'Atur tombol kontroler');
  select(ui, 'Jeda / kembali · Menu');
  select(ui, 'R3');
  assert.equal(ui.draft.buttons[9],11);
  assert.equal(ui.draft.buttons[11],9);
  select(ui, 'Kembali ke Kontrol');
  press('Escape');
  select(ui, 'Buang perubahan');
  assert.deepEqual(game.pad.buttons, defaults.buttons);
  assert.deepEqual(readSettings().buttons, defaults.buttons);
  assert.equal(window.localStorage.getItem('the-last-night.save'), save);
});
