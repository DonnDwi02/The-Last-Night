import * as THREE from 'three';
import { GAME_CONFIG } from '../config/GameConfig';
import { Controls } from '../game/Controls';
import { Player } from '../game/Player';
import { Renderer } from './Renderer';
import { Scene } from '../world/Scene';

export class Game {
  private readonly scene: Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: Renderer;
  private readonly controls: Controls;
  private readonly player: Player;
  private frameId: number | undefined;
  private previousFrameTime = 0;
  private running = false;
  private currentDeltaTime = 0;

  constructor(container: HTMLElement) {
    this.scene = new Scene();
    this.camera = new THREE.PerspectiveCamera(
      GAME_CONFIG.camera.fieldOfView,
      1,
      GAME_CONFIG.camera.near,
      GAME_CONFIG.camera.far,
    );
    this.renderer = new Renderer(container, this.camera);
    this.controls = new Controls(this.camera, this.renderer.instance.domElement);
    this.player = new Player(this.camera, this.controls);
  }

  get deltaTime(): number {
    return this.currentDeltaTime;
  }

  start(): void {
    if (this.running) {
      return;
    }

    this.running = true;
    this.previousFrameTime = 0;
    this.frameId = requestAnimationFrame(this.renderFrame);
  }

  stop(): void {
    if (!this.running) {
      return;
    }

    this.running = false;
    if (this.frameId !== undefined) {
      cancelAnimationFrame(this.frameId);
      this.frameId = undefined;
    }
    this.controls.dispose();
    this.renderer.dispose();
  }

  private readonly renderFrame = (time: number): void => {
    if (!this.running) {
      return;
    }

    this.currentDeltaTime =
      this.previousFrameTime === 0
        ? 0
        : Math.min((time - this.previousFrameTime) / 1000, 0.1);
    this.previousFrameTime = time;

    this.player.update(this.currentDeltaTime);
    this.renderer.render(this.scene.instance, this.camera);
    this.frameId = requestAnimationFrame(this.renderFrame);
  };
}
