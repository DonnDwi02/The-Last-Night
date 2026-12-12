import * as THREE from 'three';
import { GAME_CONFIG } from '../config/GameConfig';

export class Renderer {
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
    this.instance.setPixelRatio(
      Math.min(window.devicePixelRatio, GAME_CONFIG.renderer.maxPixelRatio),
    );
    this.instance.setSize(width, height);
  };

  constructor(container: HTMLElement, camera: THREE.PerspectiveCamera) {
    this.container = container;
    this.camera = camera;
    this.instance = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'low-power',
    });
    this.instance.outputColorSpace = THREE.SRGBColorSpace;
    this.instance.toneMapping = THREE.ACESFilmicToneMapping;
    this.instance.toneMappingExposure = 1.12;
    this.instance.shadowMap.enabled = true;
    this.instance.shadowMap.type = THREE.PCFSoftShadowMap;
    this.instance.setPixelRatio(
      Math.min(window.devicePixelRatio, GAME_CONFIG.renderer.maxPixelRatio),
    );
    this.container.appendChild(this.instance.domElement);
    window.addEventListener('resize', this.handleResize);
    this.handleResize();
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    this.instance.render(scene, camera);
  }

  dispose(): void {
    window.removeEventListener('resize', this.handleResize);
    this.instance.dispose();
    this.instance.domElement.remove();
  }
}
