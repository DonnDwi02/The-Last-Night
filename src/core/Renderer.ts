import * as THREE from 'three';
import { GAME_CONFIG } from '../config/GameConfig';

import { defaults, type Settings } from '../ui/Settings';

export class WebGLInitializationError extends Error {
  constructor(cause: unknown) {
    super('WebGL could not be initialized.', { cause });
    this.name = 'WebGLInitializationError';
  }
}

export function graphicsProfile(s: Settings, dpr: number) {
  const cap = GAME_CONFIG.renderer.maxPixelRatio;
  const ratio = s.quality === 'low' ? Math.min(dpr, 1) * 0.8 :
    s.quality === 'high' ? Math.min(cap, dpr * 1.25) : Math.min(cap, dpr);
  return {
    ratio: ratio * s.renderScale / 100,
    shadow: { low: 512, medium: 1024, high: 2048 }[s.quality],
    exposure: 1.01 * s.brightness / 100,
  };
}

export class Renderer {
  private settings = defaults;
  private lastRender?: number;
  private dirty = true;
  readonly instance: THREE.WebGLRenderer;

  private readonly camera: THREE.PerspectiveCamera;
  private readonly container: HTMLElement;
  private readonly handleResize = (): void => {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;

    if (width === 0 || height === 0) {
      return;
    }

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    const ratio = graphicsProfile(this.settings, window.devicePixelRatio || 1).ratio;
    if (this.instance.getPixelRatio() !== ratio) this.instance.setPixelRatio(ratio);
    this.instance.setSize(width, height);
    this.dirty = true;
  };

  constructor(container: HTMLElement, camera: THREE.PerspectiveCamera) {
    this.container = container;
    this.camera = camera;
    try {
      this.instance = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'low-power',
      });
    } catch (error) {
      throw new WebGLInitializationError(error);
    }
    this.instance.outputColorSpace = THREE.SRGBColorSpace;
    this.instance.toneMapping = THREE.ACESFilmicToneMapping;
    this.instance.toneMappingExposure = 1.01;
    this.instance.shadowMap.enabled = true;
    this.instance.shadowMap.type = THREE.PCFSoftShadowMap;
    document.addEventListener('fullscreenchange', this.handleResize);
    this.container.appendChild(this.instance.domElement);
    window.addEventListener('resize', this.handleResize);
    this.handleResize();
  }

  configure(settings: Settings, scene: THREE.Scene): void {
    const previous = this.settings;
    this.settings = { ...settings };
    const profile = graphicsProfile(settings, window.devicePixelRatio || 1);
    this.instance.toneMappingExposure = profile.exposure;
    if (settings.quality !== previous.quality || settings.renderScale !== previous.renderScale) this.handleResize();
    if (settings.quality !== previous.quality) {
      for (const light of scene.children) {
        if (!(light instanceof THREE.DirectionalLight) || !light.castShadow) continue;
        const size = Math.min(profile.shadow, this.instance.capabilities.maxTextureSize);
        light.shadow.mapSize.set(size, size);
        light.shadow.map?.dispose();
        light.shadow.map = null;
        light.shadow.needsUpdate = true;
      }
    }
    this.dirty = true;
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, time: number, paused = false): void {
    const { fps } = this.settings;
    if (!this.dirty && paused) return;
    if (!this.dirty && fps && this.lastRender !== undefined) {
      const interval = 1000 / fps;
      const elapsed = time - this.lastRender;
      if (elapsed + 0.01 < interval) return;
      this.lastRender += Math.floor((elapsed + 0.01) / interval) * interval;
    } else this.lastRender = time;
    this.dirty = false;
    this.instance.render(scene, camera);
  }

  dispose(): void {
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('fullscreenchange', this.handleResize);
    this.instance.dispose();
    this.instance.domElement.remove();
  }
}
