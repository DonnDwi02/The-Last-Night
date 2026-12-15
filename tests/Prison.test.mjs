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
    loads.push(readFile('public' + decodeURIComponent(url)).then(file => this.parseAsync(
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
  assert.deepEqual(childNames, ['east','cells-east','cells-west','cell','crossing','stairs','stair-corner']);
  assert.equal(childPatrol.at(-1).position.z, 3.8, 'patrol reaches the basement stair corner without entering the gate');
  assert.ok(childPatrol.at(-1).position.x < -19, 'stair-corner waypoint stays clear of the gate centerline');
  assert.ok(childPatrol.filter(point => point.pause).length >= 3, 'Child pauses briefly at multiple hallway waypoints');
  for (const point of childPatrol) {
    assert.ok(collision.isModelPositionClear(point.position.clone().setY(point.position.y + 0.82),0.82,0.32), point.name + ' patrol capsule clearance');
  }
  let visitedChildStops = new Set();
  let childPaused = false;
  const distantBasementPlayer = new THREE.Vector3(0,-2.85,20);
  for (let i=0;i<1200;i++) {
    child.update(0.05,distantBasementPlayer,false,false,true);
    for (const point of childPatrol) if (child.root.position.distanceTo(point.position) < 0.22) visitedChildStops.add(point.name);
    childPaused ||= child.patrolPauseTimer > 0;
    assert.ok(collision.isModelPositionClear(child.root.position.clone().setY(child.root.position.y + 0.82),0.82,0.32));
    assert.ok(child.root.position.distanceTo(new THREE.Vector3(-18.6,-4.48,5.55)) > 1.4, 'Child does not occupy the stair-gate opening');
  }
  assert.deepEqual([...visitedChildStops].sort(), [...childNames].sort(), 'Child patrol visits the hallway and stair corner');
  assert.equal(childPaused,true,'patrol includes deliberate short rests');
  assert.equal(ghost.proximity(camera.position), 0);
  ghost.activate();
  assert.ok(ghost.proximity(ghost.root.position.clone().add(new THREE.Vector3(0,1.65,0))) > .9);
  assert.equal(atmosphere.warn(.01, 1), true);
  assert.equal(atmosphere.warn(.01, 1), false);
  atmosphere.update(2, camera.position);
  assert.ok(child.root.position.y < 0);
  let lowest = 5, farthest = 0;
  for (let i=0;i<1800;i++) {
    const old = ghost.root.position.clone();
    ghost.update(0.05,camera.position,false,false,false);
    const p = ghost.root.position;
    assert.ok(old.distanceTo(p)<0.33);
    assert.ok(collision.isModelPositionClear(p.clone().setY(p.y+1.89),1.89,0.24));
    lowest = Math.min(lowest,p.y);
    farthest = Math.max(farthest,p.z);
  }
  assert.ok(lowest<0.1 && farthest>24 && ghost.root.position.y>4.7, 'L2 to courtyard and back');
  assert.equal(child.stun(camera.position,false),false);
  ghost.resetNear(root.userData.checkpoints.storage);
  assert.ok(Math.abs(ghost.root.position.y - 4.74)<0.002);
  ghost.state = 'CHASE';
  const concealed = ghost.root.position.clone();
  concealed.y += 1.65;
  assert.equal(ghost.update(1 / 60, concealed, false, false, true).caught, false);
  assert.ok(Math.abs(ghost.root.position.y - 4.74)<0.002, 'Ghost stays at floor level during chase');
  concealed.y -= 0.6;
  assert.equal(ghost.update(1 / 60, concealed, false, true, false).caught, true);
  assert.ok(Math.abs(ghost.root.position.y - 4.74)<0.002);
  assert.equal(ghost.stun(concealed,true), true);
  assert.equal(ghost.proximity(concealed), 0);
  const { InteractionSystem } = await server.ssrLoadModule('/src/systems/Interaction.ts');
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
  assert.ok(root.getObjectByName('Master Key').position.x < -13);
  for (const name of ['Ivory Key','Copper Key','Cobalt Key','Basement Key','Stun Device','Master Key','Panel note','Archive note']) {
    const item = root.getObjectByName(name);
    const p = item.position.clone();
    p.z += name === 'Archive note' ? -0.8 : p.z > 0 || name === 'Panel note' ? -1 : 1;
    p.y = (p.y < 0 ? -4.5 : p.y>5 ? 4.739 : 1.269)+1.65;
    assert.ok(collision.isModelPositionClear(p), name);
    assert.equal(collision.isModelPositionClear(p.clone().setZ(item.position.z)),false,name);
  }
  walk(-1,4.1,4.74);
  walk(-1,2.47,4.74);
  walk(2.45,2.47,4.74);
  const study = root.getObjectByName('L2 Upper study');
  const archive = root.getObjectByName('L2 Archive');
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
  // Check floor connectivity after doors have been opened. Flood from the
  // hall over standing-capsule samples, not through the narrow central void.
  for (const d of doors.slice(2)) collision.rotateDoor(d, d.userData.swing);
  for (const level of [1,2]) {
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
    for(const d of doors.slice(2).filter(d=>d.name.startsWith('L'+level))) {
      const id = Math.round(d.position.x*4)*100+Math.round(d.position.z*4);
      assert.ok(clear.has(id), 'No sampled route from hall to ' + d.name);
    }
  }
});
