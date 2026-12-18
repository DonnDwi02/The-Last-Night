import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { menuSession, server, droppedMasterKeyArea } from './MechanicsHarness.mjs';

const { MansionModelLoader } = await server.ssrLoadModule('/src/world/MansionModelLoader.ts');
const { prepareExploration } = await server.ssrLoadModule('/src/world/Exploration.ts');
const { KEY_SEARCH_AREAS } = await server.ssrLoadModule('/src/ui/RoomMap.ts');
const { objectiveText } = await server.ssrLoadModule('/src/ui/ObjectiveTracker.ts');
const vec = (...p) => new THREE.Vector3(...p);

async function loadMansion(t) {
  const game = menuSession(t);
  const loads = [];
  globalThis.self = globalThis;
  globalThis.createImageBitmap = async () => ({ width: 1, height: 1 });
  t.mock.method(GLTFLoader.prototype, 'load', function (url, done, progress, fail) {
    loads.push(readFile('public' + decodeURIComponent(url)).then(file => this.parseAsync(
      file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '')).then(done, fail));
  });
  const {root, doors, walkableSurfaces} = await new MansionModelLoader().load();
  const {collision} = game;
  game.scene.mansionModel = root;
  Object.assign(root.userData, { modelDoors: doors, walkableSurfaces });
  game.relay = prepareExploration(root);
  collision.setModelRoot(root);
  game.player.setWalkableSurfaces(walkableSurfaces);
  game.checkpoint.copy(root.userData.playerSpawnPosition);
  game.camera.position.copy(game.checkpoint);
  game.registerModelInteractions();
  return {game,root,collision,loads};
}

test('GLB • alat kejut hanya mengenai sasaran yang dibidik dan pulih setelah Muat', async t => {
  const {game,root,collision,loads} = await loadMansion(t);
  const {GhostAI} = await server.ssrLoadModule('/src/systems/GhostAI.ts');
  const {StunPulse} = await server.ssrLoadModule('/src/game/StunPulse.ts');
  const husband = new GhostAI(root,undefined,'husband',collision);
  const child = new GhostAI(root,undefined,'child',collision);
  await Promise.all(loads);
  husband.activate();
  child.activate();
  game.enemies.push(child,husband);
  const id = 'Stun Device';
  const item = root.getObjectByName(id);
  const prop = item.clone();
  prop.position.set(.079,-.066,-.15);
  prop.rotation.set(-.78,Math.PI+.4,.12,'YXZ');
  prop.scale.setScalar(.26);
  game.camera.add(prop);
  game.handItems.set(id,prop);
  const rest = prop.position.clone(), rotation = prop.quaternion.clone();
  const pulse = game.stunPulse = new StunPulse(prop,game.scene.instance);
  const shots = t.mock.method(game.ambience,'stun');
  game.interaction.interactables.get(item).onInteract();
  assert.equal(game.puzzle.submitCode('8714'),'correct');
  const fire = () => game.useItem(id);
  game.camera.position.set(4.1,6.39,1.47);
  husband.root.position.set(5.9,4.74,1.47);
  game.camera.lookAt(5.9,6.1,1.47);
  assert.ok(husband.stunTarget(new THREE.Ray(game.camera.position,game.camera.getWorldDirection(vec())),false));
  fire(); // closed study door
  husband.root.position.set(4.1,4.74,1.47);
  game.camera.position.set(4.1,6.39,3.7);
  game.camera.lookAt(4.1,6.09,1.47);
  fire(); // outside 2.2 m
  game.camera.position.z = 3.2;
  game.camera.lookAt(4.1,6.09,5);
  fire(); // behind MC
  game.camera.lookAt(4.1,8.5,1.47);
  fire(); // above head
  game.camera.lookAt(4.1,6.09,1.47);
  game.hiddenSpot = root.getObjectByName('Storage Cover');
  fire();
  game.hiddenSpot = undefined;
  assert.equal(game.stunCharges,3);
  assert.equal(shots.mock.callCount(),0);
  assert.ok(!pulse.active);

  // A closer guard behind MC must not steal the shot.
  child.root.position.set(4.1,4.74,4.3);
  const torso = husband.motion.chest.quaternion.clone();
  fire();
  fire();
  assert.equal(child.currentState,'PATROL');
  assert.equal(husband.currentState,'STUN');
  assert.ok(torso.angleTo(husband.motion.chest.quaternion)>.2);
  assert.equal(shots.mock.callCount(),1);
  assert.equal(game.stunCharges,2);
  assert.equal(game.stunCooldown,8);
  assert.match(game.hotbar.caption.textContent,/2\/3 daya/);
  assert.equal(prop.children.filter(o=>o.userData.charge && o.visible).length,2);
  assert.ok(pulse.active && pulse.burst.visible && !prop.position.equals(rest));
  assert.ok(pulse.positions.array.every(Number.isFinite));
  const before = husband.root.position.clone();
  for (let frame=0;frame<39;frame++) {
    assert.equal(husband.update(.1,game.camera.position,false,false,false).caught,false);
    assert.ok(husband.root.position.equals(before));
  }
  husband.update(.11,game.camera.position,false,false,false);
  assert.notEqual(husband.currentState,'STUN');
  for (let frame=0;frame<25;frame++) husband.update(.05,game.camera.position,false,false,true);
  assert.ok(husband.root.position.distanceTo(before)>.1);

  // Load during the visual burst must not replay it or refund a charge.
  game.camera.position.copy(game.checkpoint);
  game.saveGame();
  assert.equal(game.saveStore.load().status,'ok');
  game.loadGame(true);
  assert.ok(!pulse.active && !pulse.burst.visible);
  assert.ok(prop.position.equals(rest) && prop.quaternion.equals(rotation));
  assert.equal(game.stunCharges,2);
  assert.equal(game.stunCooldown,8);
  child.root.position.set(1,-4.48,2.25);
  game.camera.position.set(2,-2.85,2.25);
  game.camera.lookAt(1,-4.08,2.85);
  fire();
  assert.equal(shots.mock.callCount(),1);
  game.enemies.length = 0;
  for (let frame=0;frame<83;frame++) game.renderFrame(1000+100*frame);
  assert.equal(game.stunCooldown,0);
  game.enemies.push(child);
  const head = child.motion.head.quaternion.clone();
  game.settings.reducedMotion = true;
  fire();
  assert.equal(child.currentState,'STUN');
  assert.equal(game.stunCharges,1);
  assert.equal(shots.mock.callCount(),2);
  child.update(.05,game.camera.position,false,false,false);
  assert.ok(head.angleTo(child.motion.head.quaternion)>.05);
  pulse.update(.31);
  assert.ok(pulse.active && !pulse.burst.visible);
  pulse.update(.14);
  assert.ok(!pulse.active && prop.position.equals(rest));
  child.update(4,game.camera.position,false,false,true);
  assert.notEqual(child.currentState,'STUN');
});

test('GLB • Husband menapak tangga dua arah dan membaurkan gerak saat mulai mengejar', async t => {
  const {root,collision,loads} = await loadMansion(t);
  const {GhostAI} = await server.ssrLoadModule('/src/systems/GhostAI.ts');
  const guard = new GhostAI(root,undefined,'husband',collision);
  await Promise.all(loads);
  guard.activate();
  const motion = guard.motion;
  const world = o => o.getWorldPosition(vec());
  assert.equal(motion.feet.length,2);
  const dt = .02;
  for (const sign of [1,-1]) for (const speed of [1.15,2.75]) {
    guard.navigation.reset();
    motion.reset();
    guard.root.position.set(-sign*2.5,sign>0?1.269:4.739,-2.8);
    guard.root.rotation.y = sign*Math.PI/2;
    guard.transition(speed>2?'CHASE':'PATROL');
    const goal = vec(sign*2.5,sign>0?4.739:1.269,-2.8);
    let previous, risers = 0;
    const support = [0,0];
    for (let i=0; i<300 && guard.root.position.distanceTo(goal)>.05; i++) {
      const at = guard.root.position;
      guard.navigation.advance(at,goal,speed*dt,dt);
      const rootPosition = at.clone();
      guard.animate(dt,true);
      assert.ok(at.equals(rootPosition));
      if (i===0 && speed>2) assert.ok(guard.walk.timeScale>1 && guard.walk.timeScale<1.65);
      const body = world(motion.pivot), feet = motion.feet.map(f=>world(f.leg.end));
      if (previous) {
        if (Math.abs(at.y-previous.floor)>.1) risers++;
        assert.ok(Math.abs(body.y-previous.body.y)<.1);
        feet.forEach((foot,j)=>{
          assert.ok(foot.distanceTo(previous.feet[j])<.24);
          const floor = motion.floor(foot);
          const toe = world(motion.feet[j].leg.end.children[0]);
          const tread = motion.floor(toe);
          if (tread !== undefined) assert.ok(toe.y >= tread, 'ujung kaki tidak menembus anak tangga');
          if (floor !== undefined && motion.blend>.9) {
            assert.ok(foot.y >= floor-.02);
            if (foot.y-floor<.18) support[j]++;
          }
        });
      }
      previous = {body,feet,floor:at.y};
    }
    assert.ok(guard.root.position.distanceTo(goal)<.06);
    assert.ok(risers>=18 && support.every(n=>n>2));
    for (let i=0;i<25;i++) guard.animate(dt,false);
    assert.ok(Math.abs(motion.pivot.position.y)<.01 && guard.idle.weight>.99);
  }
});

test('GLB • tatapan Child, tamparan Husband, jatuh, pengurangan gerak dan akhir penangkapan', async t => {
  const {game,root,collision,loads} = await loadMansion(t);
  const {GhostAI} = await server.ssrLoadModule('/src/systems/GhostAI.ts');
  const child = new GhostAI(root,undefined,'child',collision);
  const husband = new GhostAI(root,undefined,'husband',collision);
  await Promise.all(loads);
  game.renderer.instance.domElement.style = {};
  game.lives = 3;
  for (const [enemy, reduced] of [[child,false],[husband,false],[husband,true]]) {
    game.settings.reducedMotion = reduced;
    game.safeRespawnTime = 0;
    enemy.activate();
    enemy.root.position.set(0,0,0);
    enemy.root.rotation.y = -.4;
    const eye = vec(0,1.65,.74);
    game.camera.position.copy(eye);
    const lives = game.lives;
    const rig = enemy.motion;
    const hand = () => rig.arm.end.getWorldPosition(vec());
    const neck = rig.neck.quaternion.clone();
    game.beginCapture(enemy);
    game.animateCapture(.3);
    const before = hand();
    game.beginCapture(enemy);
    game.animateCapture(.12);
    if (enemy === child) {
      const gaze = vec(0,1,0).applyQuaternion(rig.head.getWorldQuaternion(new THREE.Quaternion()));
      const target = eye.clone().sub(rig.head.getWorldPosition(vec())).normalize();
      assert.ok(gaze.dot(target)>.98);
      assert.ok(neck.angleTo(rig.neck.quaternion)>.15);
    } else {
      assert.ok(before.x<-.5 && hand().distanceTo(eye)<.32);
    }
    game.animateCapture(.33);
    if (enemy === husband && !reduced) {
      assert.ok(hand().x>.25);
      assert.ok(game.camera.position.y<1 && game.camera.position.y>.25);
      assert.ok(Math.abs(game.camera.rotation.z)>.2);
    } else assert.ok(game.camera.position.equals(eye));
    assert.equal(game.lives,lives);
    game.animateCapture(.25);
    game.animateCapture(.25);
    assert.ok(!game.capture);
    assert.equal(game.camera.zoom,1);
    assert.equal(game.renderer.instance.domElement.style.filter,'');
    assert.ok(neck.angleTo(rig.neck.quaternion)<.001);
    assert.equal(game.lives,lives-1);
    if (game.lives) assert.ok(game.camera.position.equals(game.checkpoint));
    else assert.ok(game.ended && game.terminalOverlay);
  }
});

test('GLB • penanda kunci opsional mengikuti laci penjaga B1 sampai kunci diambil', async t => {
  const {game, root} = await loadMansion(t);
  const map = game.roomMap;
  delete map.update; // Restore the real canvas renderer disabled by menuSession.
  const ctx = new Proxy({measureText: text=>({width:text.length*8})},{
    get: (target, key) => target[key] ?? (()=>{}),
  });
  map.ctx = ctx;
  map.element.getAttribute = () => '';
  for (const floor of ['B1','L1','L2']) map.plans.set(floor,{});
  const remaining = new Set(KEY_SEARCH_AREAS.map(area=>area.id));
  for (const floor of ['B1','L1','L2']) {
    map.update(root,game.camera,floor,remaining);
    assert.deepEqual(map.hints,[]);
    map.update(root,game.camera,floor,remaining,true);
    assert.ok(map.hints.length > 0);
  }
  const unit = game.furniture.find(f=>f.key.name==='Basement Key');
  game.updateFloorIndicator();
  assert.equal(game.puzzle.submitCode('8714'), 'correct');
  game.settings.keyMarkers = true;
  game.updateHud();
  game.updateFloorIndicator();
  const verify = () => {
    const p = unit.key.getWorldPosition(vec());
    assert.deepEqual(map.hints.map(h=>[h.id,h.x,h.z]),[['Basement Key',p.x,p.z]]);
  };
  verify();
  const closed = unit.key.position.clone();
  unit.open = true;
  for (let i=0;i<6;i++) {
    game.renderFrame(1000+i*100);
    verify();
  }
  assert.ok(unit.key.position.distanceTo(closed)>.4);
  game.keys.add('Basement Key');
  game.updateHud();
  game.updateFloorIndicator();
  assert.deepEqual(map.hints,[]);
});

test('GLB • sekat barat L1 dan L2 memblokir jalan pintas dan memulihkan posisi save lama', async t => {
  const {game,collision} = await loadMansion(t);
  const save = game.createSaveData();
  save.puzzle.solved = save.doors.bedroomOpen = true;
  save.keys = ['Basement Key'];
  for (const floor of [1.269,4.739]) {
    for (const h of [1.05,1.65]) for (const side of [-1,1]) {
      for (const z of [6.4,6.6,6.8,7]) {
        const p = vec(-13+side*.52,floor+h,z);
        assert.ok(collision.isModelPositionClear(p,h), 'titik uji '+p.toArray());
        for (const drift of [-.12,0,.12]) {
          const end = collision.movePlayerInModel(p,vec(-side*1.1,0,drift),h);
          assert.ok((end.x+13)*side>.22, 'sekat '+p.toArray());
        }
      }
    }
    for (const x of [-13,-12.48]) {
      const eye = vec(x,floor+1.65,6.6);
      save.player.position = eye;
      assert.ok(game.saveStore.save(save));
      game.loadGame(true);
      assert.ok(game.camera.position.distanceTo(x === -13 ? game.checkpoint : eye)<.01);
      assert.ok(collision.isModelPositionClear(game.camera.position));
    }
  }
});

test('GLB • bidik dan lewati tiap pintu berengsel dari kedua sisi', async t => {
  const {game,collision} = await loadMansion(t);
  assert.equal(game.roomDoors.length,26);
  for (const door of game.roomDoors) {
    const local = (x,y,z) => door.localToWorld(vec(x,y,z));
    for (const open of [false,true]) {
      game.setRoomOpen(door,open);
      const target = new THREE.Box3().setFromObject(door.children[0].children[0]).getCenter(vec());
      for (const side of [-1,1]) for (const h of [1.05,1.65]) {
        let aimed = false, crossed = false;
        for (const x of [-.29,0,.29]) for (const d of [.58,1,1.48]) {
          const p = local(x,h,side*d);
          if (!collision.isModelPositionClear(p,h)) continue;
          game.camera.position.copy(p);
          game.camera.lookAt(target);
          aimed ||= game.interaction.update()?.interactable.object === door;
          const end = collision.movePlayerInModel(p,local(x,h,-side*.52).sub(p),h);
          crossed ||= door.worldToLocal(end).z*side < -.29;
        }
        const label = [door.name,side,h,open].join(' ');
        assert.ok(aimed,'bidik '+label);
        assert.equal(crossed,open,'lintas '+label);
      }
    }
    game.setRoomOpen(door,false);
  }
});

test('GLB • Muat di titik patroli, tertangkap, simpan dan muat kembali', async t => {
  const {game,root,collision,loads} = await loadMansion(t);
  const {GhostAI} = await server.ssrLoadModule('/src/systems/GhostAI.ts');
  const child = new GhostAI(root,undefined,'child',collision);
  const husband = new GhostAI(root,undefined,'husband',collision);
  await Promise.all(loads);
  game.enemies.push(child,husband);
  const save = game.createSaveData();
  save.puzzle.solved = save.doors.bedroomOpen = true;
  save.keys = ['Basement Key','Cobalt Key'];
  save.inventory = ['Stun Device','Master Key'];
  save.masterKeyOwned = true;
  save.stunCharges = 1;
  save.stunCooldown = 4;
  save.documents = ['archive'];
  save.relayStep = 2;
  save.fuseInstalled = true;
  for (const guard of [husband,child]) {
    guard.deactivate();
    guard.restartPatrol();
    const eye = guard.root.position.clone().add(vec(0,1.65,0));
    guard.deactivate();
    save.player.position = eye;
    assert.ok(game.saveStore.save(save));
    game.loadGame(true);
    assert.ok(game.camera.position.distanceTo(eye)<.05, 'posisi '+eye.toArray());
    assert.ok(guard.root.visible && guard.root.position.distanceTo(game.camera.position)>6,
      'jarak patroli saat Muat '+guard.modelKind);
  }
  game.safeRespawnTime = 0;
  game.renderer.instance.domElement.style = {};
  game.controls.pointerLock.lock();
  game.beginCapture(child);
  game.animateCapture(.5);
  document.exitPointerLock();
  assert.equal(game.padMenu.open,false);
  game.animateCapture(.5);
  assert.ok(game.camera.position.equals(game.checkpoint));
  assert.ok(game.padMenu.open,'Esc saat tertangkap harus menyediakan jalan kembali setelah respawn');
  game.padMenu.querySelector('button').click();
  assert.ok(game.controls.isLocked);
  assert.ok(child.root.position.distanceTo(game.camera.position)>6,'jarak patroli saat respawn');
  game.saveGame();
  assert.equal(game.saveStore.load().data.lives,save.lives-1);
  game.loadGame(true);
  assert.equal(game.lives,save.lives-1);
  assert.ok(game.keys.has('Basement Key') && game.keys.has('Cobalt Key'));
  assert.ok(game.inventory.has('Master Key') && game.inventory.has('Stun Device'));
  assert.ok(game.puzzle.isSolved && game.fuseInstalled && game.foundDocuments.has('archive'));
  assert.equal(game.relayStep,2);
  assert.equal(game.stunCharges,1);
  assert.equal(game.stunCooldown,4);
});

test('GLB • sekat timur kedua lantai, pipi tangga dan titik interaksi misi', async t => {
  const {game,root,collision} = await loadMansion(t);
  const clear = (p,h) => collision.isModelPositionClear(p,h);
  for (const h of [1.05,1.65]) for (const side of [-1,1]) {
    for (const floor of [1.269,4.739]) {
      let samples = 0;
      for (const z of [3,4.7,5.15,5.45,5.9,6.1]) {
        const p = vec(13 + side*.54, floor+h, z);
        if (!clear(p,h)) continue;
        for (const drift of [-.18,0,.18]) {
          const end = collision.movePlayerInModel(p, vec(-side*1.3,0,drift), h);
          assert.ok((end.x-13)*side > .22, 'sekat ' + p.toArray());
          samples++;
        }
      }
      assert.ok(samples >= 3);
    }
    for (const [z,height] of [[11.63,.525],[11.9,.35],[12.4,.175]]) {
      for (const outside of [true,false]) {
        const p = vec(side*(outside?2.35:1.1),h+(outside?0:height),z);
        assert.ok(clear(p,h));
        const end = collision.movePlayerInModel(p,vec(side*(outside?-1.3:1.3),0,0),h);
        assert.ok(outside ? end.x*side>1.92 : end.x*side<1.7, 'sisi tangga '+p.toArray());
      }
    }
  }

  for (const area of KEY_SEARCH_AREAS) {
    const p = root.getObjectByName(area.id).position;
    assert.ok(Math.hypot((area.x-p.x)/area.radiusX,(area.z-p.z)/area.radiusZ) <= 1, area.id);
  }
  for (const name of ['Basement Key','Stun Device']) {
    const item = root.getObjectByName(name);
    assert.ok(item.position.distanceTo(root.userData.playerSpawnPosition) > 18);
  }
  assert.equal(game.furniture.length,5);
  for (const unit of game.furniture) {
    const pos = unit.localToWorld(vec(0,1.65,1.2));
    assert.ok(clear(pos,1.65),unit.label);
    assert.ok(game.isSafeSavePosition(pos),unit.label);
    assert.ok(!unit.key.visible);
    assert.ok(Math.abs(unit.position.z)<6);
    if (unit.key.name === 'Basement Key') assert.ok(unit.position.y < 0 && unit.position.x > 16);
    else assert.ok(unit.position.y>1);
  }
  for (const spot of root.children.filter(x=>x.userData.isHidingSpot)) {
    const exit = game.safeHideExit(spot);
    assert.ok(exit && clear(exit,1.65),spot.name);
    assert.ok(spot.position.y < 0 || (Math.abs(spot.position.x)<5 && spot.position.z<5));
  }
  const drawer = root.getObjectByName('Laci Nakas');
  drawer.open = true;
  drawer.updateMotion(.5,false);
  assert.equal(droppedMasterKeyArea(root),undefined);
  const gate = game.interaction.interactables.get(root.getObjectByName('Main Exit Door'));
  game.fuseInstalled = true;
  game.inventory.add('Master Key');
  gate.onInteract();
  assert.equal(game.endings.current,'none');
  const contact = game.interaction.interactables.get(game.relay[1]);
  contact.onInteract();
  assert.equal(game.relayStep,0);
  const legacy = game.createSaveData();
  delete legacy.relayStep;
  game.checkpoint.copy(root.userData.checkpoints.bedroom);
  assert.ok(game.restoreSaveData(legacy));
  assert.equal(game.relayStep,3);
  const saved = game.createSaveData();
  assert.ok(game.saveStore.save(saved));
  for (const relayStep of [4,-1,1.5,'1']) assert.equal(game.saveStore.save({...saved,relayStep}),false);
  assert.equal(game.saveStore.load().data.relayStep,3);
});

test('GLB • kunci di dalam laci, terhalang dari luar, ikut bergerak dan tersembunyi saat ditutup', async t => {
  const {game,root} = await loadMansion(t);
  const {camera,interaction} = game;
  for (const unit of game.furniture) {
    const key = unit.key;
    const pickup = interaction.interactables.get(key);
    const aim = (x,y,z) => {
      camera.position.copy(unit.localToWorld(vec(x,y,z)));
      camera.lookAt(key.position);
      return interaction.update()?.interactable.object;
    };
    const checkTray = () => {
      if (!unit.label.startsWith('Laci')) return;
      // Measure every vertex of the key relative to the moving tray.
      const inverse = unit.panel.matrixWorld.clone().invert();
      const bounds = new THREE.Box3();
      key.traverse(part => {
        if (!part.isMesh) return;
        const attr = part.geometry.attributes.position;
        const matrix = inverse.clone().multiply(part.matrixWorld);
        for (let i=0;i<attr.count;i++) bounds.expandByPoint(vec().fromBufferAttribute(attr,i).applyMatrix4(matrix));
      });
      assert.ok(Math.abs(bounds.min.y - .7125) < .0001, key.name+' menyentuh alas');
      assert.ok(bounds.max.y < .905 && bounds.min.z > -.2125 && bounds.max.z < .235);
      assert.ok(bounds.min.x > -.265 && bounds.max.x < .265);
    };
    assert.equal(root.getObjectByName(key.name+' crate'),undefined);
    assert.equal(aim(0,1.65,1.2),unit);
    assert.ok(!pickup.canInteract() && !key.visible);
    checkTray();
    assert.ok(interaction.interactCurrent());
    unit.updateMotion(.2,false);
    checkTray();
    assert.ok(!pickup.canInteract() && !key.visible);
    assert.notEqual(aim(0,1.65,1.2),key);
    unit.updateMotion(.2,false);
    checkTray();
    assert.ok(key.visible);
    for (const side of [[1.2,1.65,.45],[-1.2,1.65,.45],[0,1.65,-1],[0,.45,1.2],[0,2.4,0]]) {
      assert.notEqual(aim(...side),key);
      assert.equal(pickup.canInteract(),false);
    }
    assert.equal(aim(0,1.65,1.2),key);
    assert.notEqual(aim(0,1.65,3.5),key,'di luar jangkauan');
    assert.equal(aim(0,1.65,1.2),key);
    unit.open = false;
    assert.equal(key.visible,false);
    assert.equal(interaction.interactCurrent(),false,'target lama tidak dapat diambil');
    unit.updateMotion(.2,false);
    checkTray();
    unit.updateMotion(.2,false);
    assert.equal(aim(0,1.65,1.2),unit);
    assert.ok(interaction.interactCurrent());
    unit.updateMotion(.4,false);
    assert.equal(aim(0,1.65,1.2),key);
    assert.ok(interaction.interactCurrent());
    assert.ok(game.keys.has(key.name) || game.inventory.has(key.name));
    unit.updateMotion(.1,true);
    assert.equal(key.visible,false);
  }
});

test('GLB • meja penjaga B1 sebelum dan sesudah Muat serta respawn dengan Child aktif', async t => {
  const {game,root,collision,loads} = await loadMansion(t);
  const {GhostAI} = await server.ssrLoadModule('/src/systems/GhostAI.ts');
  const child = new GhostAI(root,undefined,'child',collision);
  await Promise.all(loads);
  game.enemies.push(child);
  const desk = root.getObjectByName('Laci Meja Penjaga');
  const eye = desk.localToWorld(vec(0,1.65,1.2));
  const original = game.createSaveData();
  const interact = object => {
    game.camera.lookAt(object === desk ? desk.localToWorld(vec(0,.79,.31)) : object.position);
    assert.equal(game.interaction.update()?.interactable.object,object);
    assert.ok(game.interaction.interactCurrent());
  };
  for (const [difficulty,lives] of [['easy',5],['normal',3],['hard',2]]) {
    const save = {...original, lives, keys:[], puzzle:{...original.puzzle,solved:true,difficulty},
      player:{...original.player,position:{x:eye.x,y:eye.y,z:eye.z}}, doors:{...original.doors,bedroomOpen:true}};
    assert.ok(game.saveStore.save(save));
    game.loadGame(true);
    assert.ok(game.camera.position.distanceTo(eye)<.05);
    assert.equal(game.settings.difficulty,difficulty);
    assert.equal(root.getObjectByName('B1 Stair gate').userData.isOpen,false);
    assert.ok(!desk.open && !desk.key.visible);
    interact(desk);
    desk.updateMotion(.4,false);
    assert.ok(desk.key.visible);
    assert.ok(game.saveStore.save(game.createSaveData()));
    game.loadGame(true);
    assert.ok(!desk.open && !desk.key.visible);
    child.restartPatrol(eye);
    assert.ok(child.root.visible);
    interact(desk);
    for (let i=0;i<5;i++) {
      assert.equal(child.update(.1,eye,false,false,false).caught,false);
      desk.updateMotion(.1,false);
    }
    interact(desk.key);
    assert.ok(game.keys.has('Basement Key'));
    assert.ok(game.saveStore.save(game.createSaveData()));
    game.loadGame(true);
    assert.ok(game.returnToCheckpoint('caught'));
    assert.ok(game.keys.has('Basement Key'));
    desk.open = true;
    desk.updateMotion(.5,game.keys.has('Basement Key'));
    assert.equal(desk.key.visible,false);
  }
});

test('Pengaman • petunjuk per tahap dan prioritas barang jatuh', () => {
  const state = { solved:true, basementKey:true, installed:true, master:true, floor:'L1', relay:0 };
  const dining = {...state, installed:false, master:false, ivory:true, copper:false};
  assert.match(objectiveText(dining),/Kobalt/);
  assert.match(objectiveText({...dining,cobalt:true}),/Opsional.*Tembaga/);
  assert.match(objectiveText(state),/Kobalt/);
  state.cobalt = true;
  assert.match(objectiveText(state),/Kamar 3/);
  state.sequenceKnown = true;
  state.relay = 2;
  assert.match(objectiveText(state),/ruang santai.*2\/3/);
  assert.equal(objectiveText({...state,master:false,droppedKey:'Ambil kembali'}),'Ambil kembali');
  assert.match(objectiveText({...state,relay:3}),/gerbang/);
});
