import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { menuSession, server } from './MechanicsHarness.mjs';

const { MansionAtmosphere } = await server.ssrLoadModule('/src/world/MansionAtmosphere.ts');
const room = new THREE.Vector3(-9,2.92,-4);
const hall = new THREE.Vector3(0,2.92,4);

function fixture() {
  const root = new THREE.Group();
  const lights = [hall,room].map(position => {
    const lamp = new THREE.PointLight(0xffffff,10);
    lamp.position.copy(position);
    root.add(lamp);
    return lamp;
  });
  const effect = new MansionAtmosphere(root);
  return {effect, lights, base:lights[0].intensity};
}

test('Aman: satu redup lembut saat masuk, tanpa tanda bahaya atau pengulangan', () => {
  const {effect,lights,base} = fixture();
  assert.equal(effect.warn(.1,0),false);
  effect.update(.8,room);
  assert.ok(lights[1].intensity > base*.6 && lights[1].intensity < base*.7);
  assert.equal(effect.warningActive,false);
  effect.update(1,room);
  effect.update(.8,hall);
  assert.equal(lights[0].intensity,base);
  effect.update(12,hall);
  effect.update(.8,room);
  assert.equal(lights[1].intensity,base);
});

test('Peringatan menang saat bersamaan, saat masuk di tengah efek, dan saat jeda', () => {
  const {effect,lights,base} = fixture();
  assert.equal(effect.warn(0,1),true);
  effect.update(.4,room);
  assert.equal(lights[1].intensity,base*.23);
  effect.disturbLight();
  assert.equal(effect.warn(.4,1),false);
  effect.update(.4,hall);
  assert.equal(lights[1].intensity,base*.04);
  assert.equal(lights[0].intensity,base);
  effect.update(1,hall);
  assert.equal(effect.warningActive,false);
  assert.equal(effect.warn(1.69,1),false);
  effect.update(.1,new THREE.Vector3(8,2.92,2));
  assert.equal(effect.warningActive,false);
  assert.equal(effect.warn(.011,1),true);
});

test('Tanpa suara dan gerak dikurangi: tanda bahaya tetap ada, ketukan tidak terpicu dua kali', t => {
  const game = menuSession(t);
  const {effect,lights,base} = fixture();
  game.camera.position.copy(room);
  game.settings.reducedMotion = true;
  game.ambience.setVolume(0);
  game.scene.warn = effect.warn.bind(effect);
  game.scene.updateEffects = effect.update.bind(effect);
  Object.defineProperty(game.scene,'warningActive',{get:()=>effect.warningActive});
  const knock = t.mock.method(game.ambience,'knock');
  const root = new THREE.Group();
  root.position.copy(room).addScalar(1);
  game.enemies.push({root,proximity:()=>1, currentState:'PATROL'});
  for (let i=1;i<=9;i++) game.renderFrame(i*100);
  assert.equal(knock.mock.callCount(),1);
  assert.equal(game.warningEdge.hidden,false);
  assert.ok(lights[1].intensity>=base*.86);
  for (let i=10;i<=19;i++) game.renderFrame(i*100);
  assert.equal(game.warningEdge.hidden,true);
});

test('Ketukan stereo tetap tiga kali dengan jeda asli, arah dan volume mengikuti ancaman', t => {
  const game = menuSession(t);
  const audio = game.ambience, times=[], peaks=[], pans=[];
  const node = {connect(){return this}};
  audio.output = {gain:{value:1}};
  audio.context = {state:'running',currentTime:0,close:async()=>{},
    createStereoPanner:()=>{const pan={};pans.push(pan);return {...node,pan}},
    createGain:()=>({...node,gain:{setValueAtTime(){},linearRampToValueAtTime(v){peaks.push(v)},exponentialRampToValueAtTime(){}}}),
    createOscillator:()=>({...node,frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},start(v){times.push(v)},stop(){}})};
  game.camera.position.set(0,0,0);
  game.camera.rotation.y=0;
  audio.knock(game.soundPan(new THREE.Vector3(-4,0,0)),.2);
  audio.knock(game.soundPan(new THREE.Vector3(1,0,0)),1);
  assert.deepEqual(times,[.18,.47,1.16,.18,.47,1.16]);
  assert.ok(pans[0].value<0 && pans[1].value>0 && peaks[0]<peaks[3]);
  audio.setVolume(0);
  assert.equal(audio.output.gain.value,0);
});

test('Suara jauh jarang terdengar, berhenti saat bahaya dan tidak menimpa ketukan', t => {
  const game = menuSession(t);
  game.controls.pointerLock.lock();
  game.camera.position.copy(hall);
  game.currentLevel='L1';
  const audio = game.ambience;
  game.updateRoomSound(21);
  assert.equal(audio.effects.size,0);
  game.updateRoomSound(1);
  const clock = audio.roomSound;
  assert.match(clock.src,/DetakJamDinding/);
  assert.ok(clock.volume<.16);
  assert.ok(game.roomSoundDelay>=28 && game.roomSoundDelay<=52);
  game.updateRoomSound(10);
  assert.equal(audio.effects.size,1);
  audio.knock();
  assert.ok(clock.paused && !audio.effects.has(clock));
  game.threat=.9;
  game.roomSoundDelay=0;
  game.updateRoomSound(1);
  assert.equal(game.roomSoundDelay,12);
  assert.equal(audio.effects.size,0);
  for (const [area,pattern] of [['L2',/GesekanKertasArsip/],['B1',/TetesanAirPenjara/]]) {
    audio.distantSound(area,.4,8);
    assert.match(audio.roomSound.src,pattern);
    audio.update(area,false,.4);
    assert.equal(audio.roomSound,undefined);
  }
});
