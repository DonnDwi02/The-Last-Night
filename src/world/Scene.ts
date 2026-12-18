import { MansionAtmosphere } from './MansionAtmosphere';
import * as THREE from 'three';
import { MansionModelLoader, MANSION_MODEL_URL } from './MansionModelLoader';

export class Scene {
  readonly instance: THREE.Scene;
  readonly modelReady: Promise<boolean>;
  private atmosphere?: MansionAtmosphere;
  private mansionRoot: THREE.Object3D | undefined;
  private porchLantern: THREE.PointLight | undefined;
  private porchLanternBaseIntensity = 0;
  private readonly porchFlameMaterials: THREE.MeshStandardMaterial[] = [];
  private porchFlameBaseIntensity = 0;
  private porchFlickerTime = 0;
  private nextPorchFlicker = 0;
  private porchFlickerIntensity = 1;
  private readonly interiorLights: { light: THREE.PointLight; baseIntensity: number; timer: number; flicker: number }[] = [];

  constructor() {
    this.instance = new THREE.Scene();
    this.instance.background = new THREE.Color(0x090e17);
    this.instance.fog = new THREE.Fog(0x090e17, 4, 34);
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
      this.findPorchLantern(result.root);
      if (result.root.userData.authoredMansion) this.atmosphere = new MansionAtmosphere(result.root);
      else this.findInteriorLights(result.root);
      const yardSurfaces = result.root.userData.authoredMansion === true
        ? []
        : this.addExteriorYard(result.root);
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

  warn(dt: number, threat: number): boolean {
    return this.atmosphere?.warn(dt, threat) ?? false;
  }

  disturbLight(): void {
    this.atmosphere?.disturbLight();
  }

  get warningActive(): boolean { return this.atmosphere?.warningActive ?? false; }

  updateEffects(deltaTime: number, eye: THREE.Vector3, reducedMotion = false): void {
    this.atmosphere?.update(deltaTime, eye, reducedMotion);
    if (this.porchLantern && this.porchFlameMaterials.length) {
      this.nextPorchFlicker -= deltaTime;
      if (this.nextPorchFlicker <= 0) {
        this.porchFlickerIntensity = Math.random() < 0.2
          ? 0.06 + Math.random() * 0.12
          : 0.62 + Math.random() * 0.5;
        this.nextPorchFlicker = 0.035 + Math.random() * 0.16;
      }

      this.porchFlickerTime += deltaTime;
      const flicker = this.porchFlickerIntensity *
        (0.94 + Math.sin(this.porchFlickerTime * 29) * 0.06);
      this.porchLantern.intensity = this.porchLanternBaseIntensity * flicker;
      for (const material of this.porchFlameMaterials) {
        material.emissiveIntensity = this.porchFlameBaseIntensity * flicker;
      }
    }

    for (const state of this.interiorLights) {
      state.timer -= deltaTime;
      if (state.timer <= 0) {
        // Mostly low, uneven output with occasional brief brown-outs.
        state.flicker = Math.random() < 0.16
          ? 0.08 + Math.random() * 0.12
          : 0.42 + Math.random() * 0.38;
        state.timer = 0.045 + Math.random() * 0.22;
      }
      state.light.intensity = state.baseIntensity * state.flicker;
    }
  }

  private findInteriorLights(root: THREE.Group): void {
    root.traverse((object) => {
      if (!/^Interior room light \d+$/.test(object.name) || !(object as THREE.PointLight).isPointLight) return;
      const light = object as THREE.PointLight;
      this.interiorLights.push({ light, baseIntensity: light.intensity, timer: Math.random() * 0.2, flicker: 0.55 });
    });
  }

  private findPorchLantern(root: THREE.Group): void {
    root.traverse((object) => {
      if (object.name === 'PorchLantern' && (object as THREE.PointLight).isPointLight) {
        this.porchLantern = object as THREE.PointLight;
        this.porchLanternBaseIntensity = this.porchLantern.intensity;
      }
      if (object.name !== 'Entrance_MAT_Lantern_Flame' || !(object as THREE.Mesh).isMesh) {
        return;
      }
      const materials = Array.isArray((object as THREE.Mesh).material)
        ? (object as THREE.Mesh).material as THREE.Material[]
        : [(object as THREE.Mesh).material as THREE.Material];
      for (const material of materials) {
        if (!(material as THREE.MeshStandardMaterial).isMeshStandardMaterial) continue;
        const standardMaterial = material as THREE.MeshStandardMaterial;
        this.porchFlameMaterials.push(standardMaterial);
        this.porchFlameBaseIntensity = standardMaterial.emissiveIntensity;
      }
    });
  }

  private addExteriorYard(root: THREE.Group): THREE.Mesh[] {
    const yard = new THREE.Group();
    yard.name = 'Runtime Yard';
    yard.scale.set(8.24 / 10, 1, 5.94 / 12);
    root.add(yard);
    const lawn = new THREE.Mesh(
      new THREE.PlaneGeometry(100, 100),
      new THREE.MeshStandardMaterial({ color: 0x293323, roughness: 1 }),
    );
    lawn.name = 'Runtime yard ground';
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(0, 0.26, 0);
    lawn.layers.enable(1);
    lawn.receiveShadow = true;

    const entrancePath = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 13),
      new THREE.MeshStandardMaterial({ color: 0x45423c, roughness: 1 }),
    );
    entrancePath.name = 'Runtime yard entrance path';
    entrancePath.rotation.x = -Math.PI / 2;
    entrancePath.position.set(0, 0.36, 13.2);
    entrancePath.layers.enable(1);
    entrancePath.receiveShadow = true;

    yard.add(lawn, entrancePath);
    return [lawn, entrancePath];
  }

  private addLighting(): void {
    const ambientLight = new THREE.HemisphereLight(0x9eb2ca, 0x342833, 0.46);
    const moonlight = new THREE.DirectionalLight(0x839dd1, 0.55);

    moonlight.position.set(-7, 14, 8);
    moonlight.castShadow = true;
    moonlight.shadow.mapSize.set(1024, 1024);
    moonlight.shadow.camera.near = 0.5;
    moonlight.shadow.camera.far = 60;
    moonlight.shadow.camera.left = -28;
    moonlight.shadow.camera.right = 28;
    moonlight.shadow.camera.top = 28;
    moonlight.shadow.camera.bottom = -28;
    moonlight.shadow.bias = -0.0003;
    moonlight.shadow.normalBias = 0.018;
    this.instance.add(ambientLight, moonlight);
  }

}
