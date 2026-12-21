import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createServer } from 'vite';
import { menuSession, press, server } from './MechanicsHarness.mjs';

test('A5 • profil, resolusi, eksposur, alokasi bayangan dan jumlah render', async t => {
  menuSession(t);
  const api = await createServer({
    configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},
    optimizeDeps:{noDiscovery:true,include:[]},
    plugins:[{name:'gpu-stub', enforce:'pre',transform(source,id) {
      if (id.endsWith('/src/core/Renderer.ts')) return source.replace('new THREE.WebGLRenderer(', 'new window.FakeGPU(');
    }}],
  });
  t.after(()=>api.close());
  const { Renderer } = await api.ssrLoadModule('/src/core/Renderer.ts');
  const { defaults } = await server.ssrLoadModule('/src/ui/Settings.ts');
  window.FakeGPU = class {
    domElement = document.createElement('canvas');
    shadowMap = {};
    capabilities = { maxTextureSize:4096 };
    count = 0;
    getPixelRatio() { return this.ratio; }
    setPixelRatio(n) { this.ratio=n; }
    setSize(w,h) { this.size=[w,h]; }
    render() { this.count++; }
    dispose() {}
  };
  const container = { clientWidth:1280, clientHeight:720, appendChild(){} };
  const scene = new THREE.Scene();
  const light = new THREE.DirectionalLight();
  light.castShadow = true;
  light.shadow.mapSize.set(1024,1024);
  scene.add(light);
  const camera = new THREE.PerspectiveCamera();
  const renderer = new Renderer(container,camera);
  const gpu = renderer.instance;
  for (const [w,h] of [[1280,720],[1366,768],[1600,900],[1920,1080],[1920,1200]]) {
    container.clientWidth = w;
    container.clientHeight = h;
    window.devicePixelRatio = 1.25;
    window.dispatchEvent(new Event('resize'));
    assert.equal(camera.aspect,w/h);
    assert.deepEqual(gpu.size,[w,h]);
  }
  for (const [quality,shadow,dpr,fps] of [['low',512,.72,30],['high',2048,1.125,60],['medium',1024,1.125,0]]) {
    const dispose = t.mock.fn();
    light.shadow.map = {dispose};
    renderer.configure({...defaults,quality,fps},scene);
    assert.equal(light.shadow.mapSize.width,shadow);
    assert.equal(dispose.mock.callCount(),1);
    assert.equal(gpu.toneMappingExposure,1.01);
    assert.equal(gpu.ratio,dpr);
    gpu.count = 0;
    for(let i=0;i<120;i++) renderer.render(scene,camera,i*1000/120);
    assert.equal(gpu.count,fps||120);
    renderer.render(scene,camera,3000,true);
    assert.equal(gpu.count,fps||120);
  }
  renderer.configure({...defaults,renderScale:80,brightness:120},scene);
  assert.equal(gpu.ratio,1);
  assert.equal(gpu.toneMappingExposure,1.212);
  renderer.dispose();
});

test('A5 • layar penuh hanya setelah klik, sinkron saat Esc, penolakan aman', async t => {
  const game = menuSession(t);
  document.fullscreenEnabled = true;
  document.documentElement = { requestFullscreen: async () => { document.fullscreenElement = document.documentElement; } };
  document.exitFullscreen = async () => { document.fullscreenElement = null; };
  game.openMainMenu();
  game.mainMenu.buttons[1].click();
  const ui = game.mainMenu.editor;
  ui.actions[1].element.click();
  assert.equal(document.fullscreenElement,undefined);
  ui.fullscreenButton.click();
  await Promise.resolve();
  assert.equal(ui.fullscreenButton.textContent,'Keluar dari layar penuh');
  document.fullscreenElement = null;
  document.dispatchEvent(new Event('fullscreenchange'));
  assert.equal(ui.fullscreenButton.textContent,'Layar penuh');
  document.documentElement.requestFullscreen = async () => { throw Error('denied'); };
  ui.fullscreenButton.click();
  await Promise.resolve();
  assert.match(ui.status.textContent,/menolak/);
  press('Escape');
  assert.equal(game.mainMenu.page,'home');
});
