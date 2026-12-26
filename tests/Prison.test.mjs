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
  const { MansionModelLoader } = await server.ssrLoadModule('/src/world/MansionModelLoader.ts');
  const { CollisionSystem } = await server.ssrLoadModule('/src/systems/Collision.ts');
  const { Player } = await server.ssrLoadModule('/src/game/Player.ts');
  const loads = [];
  t.mock.method(GLTFLoader.prototype, 'load', function (url, done, progress, fail) {
    loads.push(readFile('public/' + decodeURIComponent(url)).then(file => this.parseAsync(
      file.buffer.slice(file.byteOffset, file.byteOffset+file.length),'')).then(done,fail));
  });
  const {root, walkableSurfaces, doors} = await new MansionModelLoader().load();
  const collision = new CollisionSystem(false);
  assert.equal(doors.length, 28);
  collision.setModelRoot(root);
  assert.equal(root.getObjectByName('D4_Stair'), undefined);
  assert.ok(!root.children.some(o => o.name.startsWith('B2_')));
  assert.ok(new THREE.Raycaster(new THREE.Vector3(5.6,-4,3.35),new THREE.Vector3(0,-1,0),0,.6).intersectObjects(walkableSurfaces,false).length);

  const camera = new THREE.PerspectiveCamera();
  const { InteractionSystem } = await server.ssrLoadModule('/src/systems/Interaction.ts');
  for (const label of ['Lemari','Kulkas','Laci Meja']) {
    const unit = root.getObjectByName(label);
    const aim = new InteractionSystem(camera, 2.5, (ray,d) => collision.blocksAim(ray,d));
    for (const object of [unit, unit.key]) aim.register({object});
    camera.position.copy(unit.position).add(new THREE.Vector3(0,1.65,-1.2));
    assert.ok(collision.isModelPositionClear(camera.position), label);
    camera.lookAt(unit.key.position);
    assert.equal(unit.key.visible, false);
    assert.equal(aim.update()?.interactable.object.name,label);
    unit.open = true;
    unit.updateMotion(.5,false);
    root.updateMatrixWorld(true);
    camera.lookAt(unit.key.position);
    assert.equal(aim.update()?.interactable.object.name,unit.key.name);
    unit.updateMotion(.1,true);
    assert.equal(unit.key.visible,false);
    unit.reset();
    root.updateMatrixWorld(true);
  }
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
  const { GhostAI, GHOST_DIFFICULTY } = await server.ssrLoadModule('/src/systems/GhostAI.ts');
  for (const field of ['pace','detection','chase','search','hearing','attack']) {
    assert.ok(GHOST_DIFFICULTY.easy[field] < GHOST_DIFFICULTY.normal[field] || field === 'attack');
    if (field === 'attack') assert.ok(GHOST_DIFFICULTY.easy.attack > GHOST_DIFFICULTY.normal.attack && GHOST_DIFFICULTY.normal.attack > GHOST_DIFFICULTY.hard.attack);
    else assert.ok(GHOST_DIFFICULTY.normal[field] < GHOST_DIFFICULTY.hard[field]);
  }
  root.userData.walkableSurfaces = walkableSurfaces;
  const {GuardPath} = await server.ssrLoadModule('/src/systems/GuardPath.ts');
  const nav = new GuardPath(collision,walkableSurfaces,1.89,0.24);
  for (const [x,y,z,dx,dz,pass] of [
    [-6.7,1.269,2.5,0,2,true], // around the dining crate
    [-4.1,1.269,-5.54,-2,0,false], // closed kitchen
    [-18,-4.5,4.7,0,1.6,false], // locked stairs
  ]) {
    const position = new THREE.Vector3(x,y,z);
    const end = position.clone().add(new THREE.Vector3(dx,0,dz));
    for(let i=0;i<90;i++) {
      nav.advance(position,end,0.07,0.05);
      assert.ok(collision.isModelPositionClear(position.clone().setY(position.y+1.89),1.89,0.24));
    }
    assert.equal(position.distanceTo(end)<0.1,pass);
    nav.reset();
  }
  const ghost = new GhostAI(root,undefined,'husband',collision);
  const child = new GhostAI(root,undefined,'child',collision);
  await Promise.all(loads);
  child.activate();
  const childPatrol = child.waypoints;
  const childNames = childPatrol.map(point => point.name);
  assert.deepEqual(childNames, ['east','cells-east','cells-west','cell','crossing','stairs','stair-corner','west-turn','far-corner','west-corridor','west-corner','vault-entry','gold-room','beyond-gold','east-corridor','vault-junction','east-hall','east-end']);
  assert.equal(childPatrol[6].position.z, 3.8, 'patrol reaches the basement stair corner without entering the gate');
  assert.ok(childPatrol[6].position.x < -19, 'stair-corner waypoint stays clear of the gate centerline');
  assert.ok(childPatrol.filter(point => point.pause).length >= 3, 'Child pauses briefly at multiple hallway waypoints');
  for (const point of childPatrol) {
    assert.ok(collision.isModelPositionClear(point.position.clone().setY(point.position.y + 0.82),0.82,0.32), point.name + ' patrol capsule clearance');
  }
  for (const name of ['left shell','right shell','back shell','top shell','bottom shell','door upper panel','door lower panel']) {
    assert.ok(root.getObjectByName('Bedroom Wardrobe ' + name), 'opaque wardrobe detail: ' + name);
  }
  const wardrobe = root.getObjectByName('Bedroom Wardrobe');
  const cabinetRay = new THREE.Raycaster(
    wardrobe.localToWorld(new THREE.Vector3(0,1.66,-0.03)), new THREE.Vector3(0,0,1), 0, 0.7,
  );
  assert.equal(cabinetRay.intersectObject(wardrobe,true).length,0,'eye slit remains open without transparent cabinet materials');
  let translucentCabinetMaterials = 0;
  wardrobe.traverse(o => { if (o.isMesh && o.material.transparent) translucentCabinetMaterials++; });
  assert.equal(translucentCabinetMaterials,0,'hiding cabinet is opaque');
  let visitedChildStops = new Set();
  let childPaused = false;
  const distantBasementPlayer = new THREE.Vector3(0,-2.85,20);
  let reachedEast = false;
  let returnedToCells = false;
  for (let i=0;i<4800;i++) {
    const previous = child.root.position.clone();
    child.update(0.05,distantBasementPlayer,false,false,true);
    assert.ok(previous.distanceTo(child.root.position) < 0.1, 'continuous patrol movement');
    reachedEast ||= child.root.position.x > 19.75 && Math.abs(child.root.position.z) < 0.25;
    returnedToCells ||= reachedEast && child.root.position.x < -9;
    for (const point of childPatrol) if (child.root.position.distanceTo(point.position) < 0.22) visitedChildStops.add(point.name);
    childPaused ||= child.patrolPauseTimer > 0;
    assert.ok(collision.isModelPositionClear(child.root.position.clone().setY(child.root.position.y + 0.82),0.82,0.32));
    assert.ok(child.root.position.distanceTo(new THREE.Vector3(-18.6,-4.48,5.55)) > 1.4, 'Child does not occupy the stair-gate opening');
  }
  assert.deepEqual([...visitedChildStops].sort(), [...childNames].sort(), 'Child patrol visits both ends and stair corner');
  assert.ok(returnedToCells, 'Child turns around at the east end and returns to the cells');
  assert.equal(childPaused,true,'patrol includes deliberate short rests');
  assert.equal(ghost.proximity(camera.position), 0);
  ghost.activate();
  assert.ok(ghost.proximity(ghost.root.position.clone().add(new THREE.Vector3(0,1.65,0))) > .9);
  assert.equal(atmosphere.warn(.01, 1), true);
  assert.equal(atmosphere.warn(.01, 1), false);
  atmosphere.update(2, camera.position);
  assert.ok(child.root.position.y < 0);
  let lowest = 5, farthest = 0;
  const upperStops = new Set();
  for (let i=0;i<4800;i++) {
    const old = ghost.root.position.clone();
    ghost.update(0.05,camera.position,false,false,false);
    const p = ghost.root.position;
    assert.ok(old.distanceTo(p)<0.33);
    assert.ok(collision.isModelPositionClear(p.clone().setY(p.y+1.89),1.89,0.24));
    if (i === 1799) assert.ok(p.y > 4.7, "back upstairs within 90 seconds");
    for (const point of ghost.waypoints) if (p.distanceTo(point.position)<0.22) upperStops.add(point.name);
    lowest = Math.min(lowest,p.y);
    farthest = Math.max(farthest,p.z);
  }
  assert.equal(upperStops.size, ghost.waypoints.length);
  assert.ok(lowest<0.1 && farthest>24, 'L2 to courtyard and back');
  assert.equal(child.stun(camera.position,false),false);
  ghost.resetNear(root.userData.checkpoints.storage);
  assert.ok(Math.abs(ghost.root.position.y - 4.74)<0.002);
  ghost.resetNear(new THREE.Vector3(4.1,4.74,1.47));
  for (const level of ['easy','normal','hard']) {
    ghost.setDifficulty(level);
    const source = ghost.root.position.clone();
    source.x += GHOST_DIFFICULTY[level].hearing + 0.01;
    assert.equal(ghost.hearDoor(source),false);
    source.x -= 0.02;
    assert.equal(ghost.hearDoor(source),true);
    source.y -= 3.47;
    assert.equal(ghost.hearDoor(source),false);
  }
  ghost.setDifficulty('easy');
  const tooFarForEasy = ghost.root.position.clone().add(new THREE.Vector3(5,0,0));
  assert.equal(ghost.hearDoor(tooFarForEasy),false,'Easy Husband hearing is bounded to its profile radius');
  ghost.setDifficulty('normal');
  const sourceDoor = root.getObjectByName('L2 Upper study');
  const nearbyDoor = sourceDoor.getWorldPosition(new THREE.Vector3());
  const behindDoor = new THREE.Vector3(5.9,6.39,1.47);
  ghost.root.rotation.y = Math.PI/2;
  assert.equal(ghost.update(0,behindDoor,false,false,false).alerted,false,'cannot see through closed study door');
  assert.equal(ghost.stun(behindDoor,false),false,'closed door blocks a nearby stun');
  assert.equal(ghost.stun(new THREE.Vector3(1.6,6.39,1.47),false),false,'stun requires proximity');
  const probe = new THREE.Vector3(4.1,4.74,1.47);
  const beyond = new THREE.Vector3(5.95,4.74,1.47);
  for (let i=0;i<30;i++) {
    nav.advance(probe,beyond,0.07,0.05);
    assert.ok(probe.x<5.2,'closed study door stops guard');
  }
  ghost.hearDoor(beyond);
  let recovered = false;
  for (let i=0;i<240;i++) {
    ghost.update(0.05,distantBasementPlayer,false,false,true);
    recovered ||= ghost.currentState === 'PATROL';
  }
  assert.ok(recovered,'unreachable investigation gives way to patrol');
  ghost.resetNear(new THREE.Vector3(4.1,6.39,1.47));
  ghost.hearDoor(beyond);
  let planningTime = 0;
  for (let i=0;i<120 && ghost.currentState==='INVESTIGATE';i++) {
    ghost.update(0.1,distantBasementPlayer,false,false,true);
    if (ghost.navigation.planning) planningTime += 0.1;
  }
  assert.ok(planningTime>1.2,'slow frames allow the bounded planner to run beyond the stall deadline');
  assert.notEqual(ghost.currentState,'INVESTIGATE','failed search still terminates');
  ghost.resetNear(new THREE.Vector3(4.1,6.39,1.47));
  assert.ok(collision.rotateDoor(sourceDoor,sourceDoor.userData.swing));
  for (let i=0;i<60;i++) nav.advance(probe,beyond,0.07,0.05);
  assert.ok(probe.distanceTo(beyond)<0.1,'same navigator proceeds when door opens');
  assert.equal(ghost.hearDoor(nearbyDoor),true,'Husband investigates a nearby same-floor door sound');
  assert.equal(ghost.currentState,'INVESTIGATE');
  assert.equal(ghost.lastKnownPosition.distanceTo(nearbyDoor),0,'investigation target is the actual sound source');
  assert.equal(child.hearDoor(nearbyDoor),false,'Child does not consume Husband-only door sound events');
  for(let i=0;i<30;i++) {
    const before = ghost.root.position.clone();
    ghost.update(0.05,new THREE.Vector3(0,-2.85,20),false,false,true);
    assert.ok(before.distanceTo(ghost.root.position)<0.33,'door investigation moves without teleporting');
    assert.ok(collision.isModelPositionClear(ghost.root.position.clone().setY(ghost.root.position.y+1.89),1.89,0.24));
  }
  assert.ok(ghost.root.position.distanceTo(nearbyDoor)<0.35);
  assert.equal(ghost.currentState,'SEARCH');
  collision.rotateDoor(sourceDoor,0);
  ghost.resetNear(root.userData.checkpoints.storage);
  ghost.state = 'CHASE';
  const concealed = ghost.root.position.clone();
  concealed.y += 1.65;
  assert.equal(ghost.update(1 / 60, concealed, false, false, true).caught, false);
  assert.ok(Math.abs(ghost.root.position.y - 4.74)<0.002, 'Ghost stays at floor level during chase');
  concealed.y -= 0.6;
  assert.equal(ghost.update(1 / 60, concealed, false, true, false).caught, true);
  assert.equal(ghost.update(1 / 60, concealed, false, true, false).caught, false,'attack cooldown prevents a second immediate hit');
  assert.ok(Math.abs(ghost.root.position.y - 4.74)<0.002);
  assert.equal(ghost.stun(concealed,true), true);
  assert.equal(ghost.proximity(concealed), 0);
  assert.equal(ghost.currentState,'STUN');
  ghost.activate();
  assert.equal(ghost.currentState,'STUN','duplicate activation cannot cancel the reported stun');
  const frozen = ghost.root.position.clone();
  for (let i=0;i<81;i++) {
    assert.equal(ghost.update(0.05,concealed,false,true,true).caught,false);
    assert.deepEqual(ghost.root.position.toArray(),frozen.toArray());
  }
  assert.equal(ghost.currentState,'SEARCH');
  const remembered = ghost.lastKnownPosition.clone();
  const hiddenEye = concealed.clone().add(new THREE.Vector3(1,0,0));
  for (let i=0;i<700;i++) ghost.update(0.05,hiddenEye,false,true,true);
  assert.deepEqual(ghost.lastKnownPosition.toArray(),remembered.toArray());
  assert.equal(ghost.currentState,'PATROL');
  const { GameplayEvents } = await server.ssrLoadModule('/src/core/GameplayEvents.ts');
  const { bindGuardSounds } = await server.ssrLoadModule('/src/systems/GuardSounds.ts');
  const events = new GameplayEvents();
  const corridorEye = new THREE.Vector3(-14,-2.83,0);
  assert.ok(child.hasLineOfSight(corridorEye,child.waypoints[0].position),'default spawn is visible along the corridor');
  child.restartPatrol(corridorEye);
  assert.equal(child.hasLineOfSight(corridorEye),false,'prefer a screened waypoint on restart');
  const unsubscribe = bindGuardSounds(events,[child,ghost]);
  for (const level of ['easy','normal','hard']) {
    child.setDifficulty(level);
    child.restartPatrol(camera.position);
    assert.ok(child.root.position.distanceTo(camera.position)>6);
    const source = child.root.position.clone().add(new THREE.Vector3(0.6,0.018,0));
    events.emit({type:'drop',item:'Master Key',position:source});
    assert.equal(child.currentState,'INVESTIGATE');
    assert.deepEqual(child.lastKnownPosition.toArray(),source.toArray());
    assert.equal(ghost.currentState,'PATROL');
    const eye = child.root.position.clone().add(new THREE.Vector3(0,1.65,0.25));
    child.root.rotation.y = 0;
    const beforeHide = child.lastKnownPosition.clone();
    assert.equal(child.update(0,eye,false,false,true).caught,false,'unseen hiding player cannot be caught');
    assert.deepEqual(child.lastKnownPosition.toArray(),beforeHide.toArray());
    assert.equal(child.update(0.05,eye,false,false,false).alerted,true);
    events.emit({type:'drop',item:'Fuse',position:source});
    assert.equal(child.currentState,'CHASE');
    const seen = child.lastKnownPosition.clone();
    for (let i=0;i<110;i++) child.update(0.05,hiddenEye,false,false,true);
    assert.equal(child.currentState,'SEARCH');
    assert.deepEqual(child.lastKnownPosition.toArray(),seen.toArray());
    eye.copy(child.root.position).add(new THREE.Vector3(0,1.65,0.25));
    assert.equal(child.update(0.05,eye,false,false,false).alerted,true);
  }
  unsubscribe();
  const interaction = new InteractionSystem(camera, 2.5, (ray, distance) => collision.blocksAim(ray, distance));
  const targets = ['Flashlight', 'Stun Device', 'Note', 'Calendar', 'Photograph', 'Keypad', 'Fuse', 'Master Key', 'Fuse Panel', 'Main Exit Door', 'Caretaker ledger'];
  for (const name of targets) {
    const object = root.getObjectByName(name);
    assert.ok(object, name);
    interaction.register({ object, prompt: name, onInteract() {} });
  }
  function aim(name) {
    const target = root.getObjectByName(name);
    camera.lookAt(new THREE.Box3().setFromObject(target).getCenter(new THREE.Vector3()));
    assert.equal(interaction.update()?.interactable.object.name, target.name, name);
  }
  for (const name of targets.slice(0, 6).filter(n=>n!=='Stun Device')) aim(name);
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
  // The walk helper advances Player alone, not the atmosphere clock.
  atmosphere.warn(10, 0);
  atmosphere.update(10, new THREE.Vector3(-17.61,-2.85,-2));
  atmosphere.update(0, camera.position);
  const crossing = lamps.map(l => l.intensity);
  atmosphere.update(0.8, camera.position);
  assert.equal(lamps.filter((l, i) => l.visible && l.intensity < crossing[i]).length, 1);
  atmosphere.update(1, camera.position);
  assert.deepEqual(lamps.map(l => l.intensity), crossing);
  walk(-18.6,2.8,-4.5);
  walk(-18,3.8,-4.5);
  const stairGate = root.getObjectByName('B1 Stair gate');
  for (let x=-19.5;x<=-16.5;x+=0.125) {
    const end = collision.movePlayerInModel(new THREE.Vector3(x,-2.85,4.8),new THREE.Vector3(0,0,2),1.65);
    assert.ok(end.z < 5.8, 'Stair gate bypass at '+x);
  }
  assert.ok(collision.movePlayerInModel(new THREE.Vector3(-18,-2.85,4.7),new THREE.Vector3(0,0,2),1.65).z<5.55);
  collision.rotateDoor(stairGate,stairGate.userData.swing);
  walk(-18,14,0);
  collision.rotateDoor(stairGate,0);
  walk(0,14,0);
  walk(0,4,1.27);
  const porch = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,0.4);
  porch.layers.enable(1);
  for (let x=-6.5;x<=6.5;x+=0.25) for (let z=7.5;z<=11.25;z+=0.25) {
    porch.ray.origin.set(x,1,z);
    assert.ok(porch.intersectObjects(walkableSurfaces,false).some(h=>Math.abs(h.point.y-0.7)<0.002));
  }
  // The authored porch rails meet at corners via measured runtime collision
  // proxies. Test both sides, the entry/stair cross-rails, and diagonal corner approaches.
  for (const [x,z,dx,dz,label] of [
    [5,9,2,0,'east fence'],[-5,9,-2,0,'west fence'],
    [4,8.5,0,-3,'entry-side wall'],[4,8.5,0,3,'stair-side fence'],
    [4,9.5,3,3,'east front corner'],[-4,9.5,-3,3,'west front corner'],
    [5,8,1,-1,'east entry corner'],[-5,8,-1,-1,'west entry corner'],
  ]) {
    const start = new THREE.Vector3(x,2.35,z);
    assert.ok(collision.isModelPositionClear(start), label + ' approach is not occupied');
    const moved = collision.movePlayerInModel(start,new THREE.Vector3(dx,0,dz),1.65);
    assert.ok(moved.distanceTo(start) < Math.hypot(dx,dz) * 0.9, label + ' blocks penetration');
    assert.ok(Math.abs(moved.x) < 6.5 && moved.z > 6.3 && moved.z < 10.9, label + ' keeps player on the porch side');
  }
  for (const sign of [-1,1]) {
    for (const [x,z,dx,dz] of [[9,9,-4,0],[4,14,0,-4]]) {
      const start = new THREE.Vector3(sign*x,1.65,z);
      assert.ok(collision.isModelPositionClear(start),start.toArray().join());
      const end = collision.movePlayerInModel(start,new THREE.Vector3(sign*dx,0,dz),1.65);
      assert.ok(dx ? sign*end.x > 6.5 : end.z > 11.2, 'outside porch approach');
    }
  }
  // Traverse both stair cheeks from the steps and from the yard.
  for (const sign of [-1,1]) for (const outside of [true,false]) {
    for (const [sprinting,crouching] of [[false,false],[true,false],[false,true]]) {
      for (const drift of [0,.15,-.15]) {
        const cam = new THREE.PerspectiveCamera();
        const walker = new Player(cam,{isLocked:true,forwardAxis:1,rightAxis:0,sprinting,crouching},collision);
        walker.setWalkableSurfaces(walkableSurfaces);
        cam.position.set(sign*(outside?2.45:1.1),1.65+(outside?0:.35),11.95);
        cam.lookAt(sign*(outside?1:2.5),cam.position.y,11.95+drift);
        for (let frame=0;frame<6;frame++) {
          walker.update(.1);
          assert.ok(outside ? sign*cam.position.x>1.92 : sign*cam.position.x<1.7,'porch '+cam.position.toArray());
          assert.ok(!walker.falling,'porch floor '+cam.position.toArray());
        }
      }
    }
  }
  walk(-2.3,4.6,1.27);
  aim('Caretaker ledger');
  walk(0,4,1.27);
  walk(0,2,1.27);
  walk(-2.45,1,1.27);
  walk(-2.45,-2.8,1.27);
  walk(2.45,-2.8,4.74);
  walk(2.45,2.47,4.74);
  walk(-1,2.47,4.74);
  walk(-1,4.1,4.74);
  walk(2.1,4.1,4.74);
  const stun = root.getObjectByName('Stun Device');
  assert.deepEqual([stun.position.x, stun.position.z], [2, 4.78]);
  assert.ok(root.getObjectByName('Master Key').position.x < -13);
  for (const name of ['Ivory Key','Copper Key','Cobalt Key','Basement Key','Stun Device','Master Key','Panel note','Archive note']) {
    const item = root.getObjectByName(name);
    const p = item.position.clone();
    p.z += name === 'Copper Key' || name === 'Archive note' ? -0.8 : p.z > 0 || name === 'Panel note' ? -1 : 1;
    p.y = (p.y < 0 ? -4.5 : p.y>5 ? 4.739 : 1.269)+1.65;
    assert.ok(collision.isModelPositionClear(p), name);
    assert.equal(collision.isModelPositionClear(p.clone().setZ(item.position.z)),false,name);
  }
  walk(-1,4.1,4.74);
  walk(-1,2.47,4.74);
  walk(2.45,2.47,4.74);
  const study = root.getObjectByName('L2 Upper study');
  const archive = root.getObjectByName('L2 Archive');
  // Independently discover visible faces in the two upper east rooms rather
  // than assuming that the collision mesh contains every visible partition.
  const eastGeometry = ['L2_Architecture','L2_East'].map(name => root.getObjectByName(name));
  assert.ok(eastGeometry.every(Boolean));
  const wallRay = new THREE.Raycaster();
  wallRay.far = 0.8;
  let testedFaces = 0;
  for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const direction = new THREE.Vector3(dx,0,dz);
    for (let x=5;x<22;x+=0.4) for (let z=-1;z<6.5;z+=0.4) {
      const start = new THREE.Vector3(x,6.389,z);
      if (!collision.isModelPositionClear(start)) continue;
      wallRay.set(start.clone().setY(5.8),direction);
      const face = wallRay.intersectObjects(eastGeometry,true).find(hit => hit.face &&
        Math.abs(hit.face.normal.clone().transformDirection(hit.object.matrixWorld).dot(direction))>0.8);
      if (!face) continue;
      const end = collision.movePlayerInModel(start,direction.clone().multiplyScalar(face.distance+0.35),1.65);
      assert.ok(end.sub(start).dot(direction)<=face.distance+0.15,face.object.name+' at '+start.toArray());
      testedFaces++;
    }
  }
  assert.ok(testedFaces>=190,'cover measured approaches to rendered geometry');
  // Sweep the solid partitions beside the two L2 entrances, not the door leaves.
  for (const partition of [study, archive]) {
    for (const height of [1.65, 1.05]) for (const side of [-1, 1]) {
      let checked = 0;
      for (let z=-0.75;z<=5.75;z+=0.125) {
        const offset = partition.position.z-z;
        if (Math.abs(offset)<0.75) continue;
        const start = partition.localToWorld(new THREE.Vector3(offset,height,side*0.65));
        if (!collision.isModelPositionClear(start,height)) continue;
        const target = partition.localToWorld(new THREE.Vector3(offset,height,-side*0.65));
        const end = collision.movePlayerInModel(start,target.sub(start),height);
        assert.ok(partition.worldToLocal(end).z*side>0,partition.name+' partition '+offset);
        checked++;
      }
      assert.ok(checked>0,partition.name+' has clear partition approaches');
    }
  }
  // The transverse walls behind the study and archive have separate passage doors.
  for (const [name,minX,maxX] of [['L2 East passage',5.5,12.7],['L2 Archive passage',13.3,20]]) {
    const door = root.getObjectByName(name);
    for (const height of [1.05,1.65]) for (const side of [-1,1]) {
      let checked = 0;
      for (let x=minX;x<=maxX;x+=0.125) {
        const start = new THREE.Vector3(x,4.739+height,door.position.z+side*0.7);
        if (!collision.isModelPositionClear(start,height)) continue;
        const end = collision.movePlayerInModel(start,new THREE.Vector3(0,0,-side*1.4),height);
        assert.ok((end.z-door.position.z)*side>0,name+' at x='+x);
        checked++;
      }
      assert.ok(checked>0);
    }
  }
  // Exercise actual movement and floor following, with the door leaves open:
  // a nearby closed leaf must not mask a missing wall collider.
  for (const door of [study, archive, root.getObjectByName('L1 Study'), root.getObjectByName('L1 Lounge')]) {
    assert.ok(collision.rotateDoor(door,door.userData.swing));
    for (const side of [-1,1]) for (const [sprinting,crouching] of [[false,false],[true,false],[false,true]]) {
      for (const drift of [0,.2]) {
        const cam = new THREE.PerspectiveCamera();
        const walker = new Player(cam,{isLocked:true,forwardAxis:1,rightAxis:0,sprinting,crouching},collision);
        walker.setWalkableSurfaces(walkableSurfaces);
        const offset = [-1.6,1.6,-2,2,-1.2,1.2].find(x =>
          [0.85,0.55,0.4].every(z => collision.isModelPositionClear(
            door.localToWorld(new THREE.Vector3(x,1.65,side*z)))));
        assert.notEqual(offset,undefined,door.name+' clear approach from side '+side);
        cam.position.copy(door.localToWorld(new THREE.Vector3(offset,1.65,side*0.85)));
        cam.lookAt(door.localToWorld(new THREE.Vector3(offset+drift*Math.sign(offset),1.65,-side)));
        for (let frame=0;frame<20;frame++) {
          walker.update(0.1);
          assert.ok(door.worldToLocal(cam.position.clone()).z*side>0,door.name+' oblique wall crossing');
          assert.ok(Math.abs(cam.position.y-door.position.y-(crouching?1.05:1.65))<.1,door.name+' floor');
        }
      }
    }
    collision.rotateDoor(door,0);
  }
  assert.ok(archive.userData.requiresKey && root.getObjectByName('L2 Archive passage').userData.requiresKey);
  for (const door of doors.slice(2)) interaction.register({object:door,prompt:door.name,onInteract() {}});
  const path = [[2.45,-.2],[4.1,-.2],[4.1,1.47],[6,1.47],[7,.85],[11.5,.85],[12,2.03],[14.26,2.03]];
  for(const [x,z] of path) {
    walk(x,z,4.74);
    const door = x === 4.1 && z > 0 ? study : x === 12 ? archive : null;
    if (door) assert.ok(collision.rotateDoor(door,door.userData.swing,camera.position));
  }
  aim('Fuse');
  for(const [x,z] of path.reverse()) walk(x,z,4.74);
  for(const d of [study,archive]) collision.rotateDoor(d,0);
  walk(2.45,-2.8,4.74);
  walk(-2.45,-2.8,1.27);
  walk(-2.45,1,1.27);
  walk(0,2,1.27);
  walk(0,4,1.27);
  walk(1.75,4.55,1.27);
  aim('Fuse Panel');
  walk(0,4,1.27);
  walk(0,6,1.27);
  walk(0,32.6,0.05);
  aim('Main Exit Door');
  for (const [x,z,dx,dz] of [[0,32.6,0,3], [-30,32,0,4], [30,32,0,4],
    [0,-32,0,-4], [-50,0,-4,0], [50,0,4,0]]) {
    const start = new THREE.Vector3(x,1.65,z);
    const moved = collision.movePlayerInModel(start, new THREE.Vector3(dx,0,dz), 1.65);
    assert.ok(moved.distanceTo(start) < 2, 'Perimeter ' + [x,z]);
  }
  // The main gate spans the actual opening, including its outer bars.
  for (const x of [-3.3, 0, 3.3]) {
    const start = new THREE.Vector3(x, 1.65, 32.8);
    const step = new THREE.Vector3(0, 0, 2.4);
    assert.ok(collision.movePlayerInModel(start, step, 1.65).z < 34);
    collision.setModelDoorBlocking(doors[1], false);
    assert.ok(collision.movePlayerInModel(start, step, 1.65).z > 34);
    collision.setModelDoorBlocking(doors[1], true);
  }
  for (const door of doors.slice(2)) {
    for (const side of [-1,1]) {
      const start = door.localToWorld(new THREE.Vector3(0,1.65,side*0.55));
      const end = door.localToWorld(new THREE.Vector3(0,1.65,-side*0.55));
      const delta = end.clone().sub(start);
      assert.ok(collision.isModelPositionClear(start), door.name);
      camera.position.copy(start);
      aim(door.name);
      assert.ok(collision.movePlayerInModel(start, delta, 1.65).distanceTo(end) > 0.5, door.name);
      assert.ok(collision.rotateDoor(door, door.userData.swing / 2));
      assert.equal(collision.rotateDoor(door, 0, door.localToWorld(new THREE.Vector3(0,1.65,0))), false);
      assert.equal(door.children[0].rotation.y, door.userData.swing / 2);
      assert.ok(collision.rotateDoor(door, door.userData.swing, start));
      assert.ok(collision.movePlayerInModel(start, delta, 1.65).distanceTo(end) < 0.04, door.name);
      collision.rotateDoor(door,0);
    }
  }
  // Sweep locked jambs from both rooms, including oblique approaches.
  for (const door of doors.filter(d => d.userData.requiresKey)) {
    for (const side of [-1, 1]) for (const edge of [-1, 1]) {
      const start = door.localToWorld(new THREE.Vector3(edge * 0.28, 1.65, side * 0.55));
      const target = door.localToWorld(new THREE.Vector3(edge * 0.88, 1.65, -side * 0.7));
      assert.ok(collision.isModelPositionClear(start), door.name + ' jamb approach');
      const end = collision.movePlayerInModel(start, target.sub(start), 1.65);
      assert.ok(door.worldToLocal(end).z * side > 0, door.name + ' diagonal bypass');
    }
  }
  // With ordinary doors open, no key room may be reachable through a partition.
  // Then check floor connectivity after all doors have been opened. Flood from the
  // hall over standing-capsule samples, not through the narrow central void.
  for (const [level, locked] of [[2,true],[1,false],[2,false]]) {
    for (const d of doors.slice(2)) collision.rotateDoor(d, locked && d.userData.requiresKey ? 0 : d.userData.swing);
    const y = level === 1 ? 2.919 : 6.389;
    const queue = [[0,16]], visited = new Set(), clear = new Set();
    const probe = new THREE.Vector3();
    const down = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,-1,0),0,0.32);
    const surfaces = walkableSurfaces.filter(o => o.parent.name.startsWith('L'+level+'_'));
    for(let i=0; i<queue.length; i++) {
      const [x,z] = queue[i];
      if (x < -96 || x > 88 || z < -28 || z > 32) continue;
      const id = x*100+z;
      if(visited.has(id)) continue;
      visited.add(id);
      probe.set(x/4, y, z/4);
      down.ray.origin.set(probe.x, y-1.5, probe.z);
      if(!collision.isModelPositionClear(probe) || !down.intersectObjects(surfaces,false).length) continue;
      clear.add(id);
      queue.push([x-1,z],[x+1,z],[x,z-1],[x,z+1]);
    }
    if (locked) {
      for (const d of doors.filter(d => d.name.startsWith('L2') && d.userData.requiresKey)) {
        const reached = [-1,1].map(side => {
          const p = d.localToWorld(new THREE.Vector3(0,1.65,side*0.6));
          return clear.has(Math.round(p.x*4)*100 + Math.round(p.z*4));
        });
        assert.ok(!reached.every(Boolean), 'Both sides reachable around ' + d.name);
      }
      continue;
    }
    for(const d of doors.slice(2).filter(d=>d.name.startsWith('L'+level))) {
      const id = Math.round(d.position.x*4)*100+Math.round(d.position.z*4);
      assert.ok(clear.has(id), 'No sampled route from hall to ' + d.name);
    }
  }
});
