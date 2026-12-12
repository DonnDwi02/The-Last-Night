import * as THREE from 'three';
import { MansionModelLoader, MANSION_MODEL_URL } from './MansionModelLoader';

export class Scene {
  readonly instance: THREE.Scene;
  readonly modelReady: Promise<boolean>;
  private mansionRoot: THREE.Object3D | undefined;

  constructor() {
    this.instance = new THREE.Scene();
    this.instance.background = new THREE.Color(0x080a0e);
    this.instance.fog = new THREE.Fog(0x07080c, 16, 42);
    this.addLighting();
    this.modelReady = this.loadPartnerModel();
  }

  get mansionModel(): THREE.Object3D | undefined {
    return this.mansionRoot;
  }

  private async loadPartnerModel(): Promise<boolean> {
    try {
      const result = await new MansionModelLoader().load(MANSION_MODEL_URL);
      this.mansionRoot = result.root;
      result.root.name = 'PartnerMansionModel';
      const yardSurfaces = this.addExteriorYard(result.root);
      result.root.userData.modelDoors = result.doors;
      result.root.userData.modelColliders = result.colliders;
      result.root.userData.walkableSurfaces = [
        ...result.walkableSurfaces,
        ...yardSurfaces,
      ];
      this.instance.add(result.root);
      return true;
    } catch (error) {
      console.warn(`Mansion GLB unavailable at ${MANSION_MODEL_URL}; no mansion geometry was loaded.`, error);
      return false;
    }
  }

  private addExteriorYard(root: THREE.Group): THREE.Mesh[] {
    const lawn = new THREE.Mesh(
      new THREE.PlaneGeometry(100, 100),
      new THREE.MeshStandardMaterial({ color: 0x293323, roughness: 1 }),
    );
    lawn.name = 'Runtime yard ground';
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(0, -0.2, 0);
    lawn.layers.disable(0);
    lawn.layers.enable(1);
    lawn.receiveShadow = true;

    const entrancePath = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 13),
      new THREE.MeshStandardMaterial({ color: 0x45423c, roughness: 1 }),
    );
    entrancePath.name = 'Runtime yard entrance path';
    entrancePath.rotation.x = -Math.PI / 2;
    entrancePath.position.set(0, -0.175, 7.4);
    entrancePath.layers.disable(0);
    entrancePath.layers.enable(1);
    entrancePath.receiveShadow = true;

    root.add(lawn, entrancePath);
    return [lawn, entrancePath];
  }

  private addLighting(): void {
    const ambientLight = new THREE.HemisphereLight(0x596a85, 0x1a1518, 0.52);
    const moonlight = new THREE.DirectionalLight(0x71819d, 0.58);

    moonlight.position.set(-5, 9, 4);
    moonlight.castShadow = true;
    moonlight.shadow.mapSize.set(1024, 1024);
    moonlight.shadow.camera.near = 0.5;
    moonlight.shadow.camera.far = 28;
    moonlight.shadow.bias = -0.0003;
    const floorLampHeights = [2.5, 6.15, 8.65, 11.4];
    const roomLights = floorLampHeights.map((height, index) => {
      const light = new THREE.PointLight(
        index === 0 ? 0xffc58a : 0xd5b78e,
        4,
        7,
        2,
      );
      light.name = `Warm room fill ${index + 1}`;
      light.position.set(0, height, -0.35);
      return light;
    });
    this.instance.add(ambientLight, moonlight, ...roomLights);
  }

}
