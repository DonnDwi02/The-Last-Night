import * as THREE from 'three';

export interface Interactable {
  readonly object: THREE.Object3D;
  readonly prompt: string;
  canInteract?(): boolean;
  onInteract(): void;
}

export interface InteractionTarget {
  readonly interactable: Interactable;
  readonly distance: number;
  readonly point: THREE.Vector3;
}

export class InteractionSystem {
  private readonly camera: THREE.Camera;
  private readonly raycaster = new THREE.Raycaster();
  private readonly screenCenter = new THREE.Vector2(0, 0);
  private readonly interactables = new Map<THREE.Object3D, Interactable>();
  private current: InteractionTarget | undefined;

  constructor(camera: THREE.Camera, private readonly maxDistance = 2.5,
    private readonly blocked?: (ray: THREE.Ray, distance: number) => boolean) {
    this.camera = camera;
    this.raycaster.far = maxDistance;
  }

  get currentTarget(): InteractionTarget | undefined {
    return this.current;
  }

  register(interactable: Interactable): () => void {
    this.interactables.set(interactable.object, interactable);
    return () => {
      this.interactables.delete(interactable.object);
      if (this.current?.interactable === interactable) {
        this.current = undefined;
      }
    };
  }

  update(): InteractionTarget | undefined {
    this.current = undefined;
    if (this.interactables.size === 0) {
      return undefined;
    }

    this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(this.screenCenter, this.camera);
    const roots = [...this.interactables.keys()].filter((root) => root.visible);
    const intersections = this.raycaster.intersectObjects(roots, true);

    for (const intersection of intersections) {
      const interactable = this.findInteractable(intersection.object);
      if (!interactable || intersection.distance > this.maxDistance) {
        continue;
      }

      if (this.blocked?.(this.raycaster.ray, intersection.distance)) break;
      if (interactable.canInteract && !interactable.canInteract()) break;
      this.current = {
        interactable,
        distance: intersection.distance,
        point: intersection.point.clone(),
      };
      break;
    }

    return this.current;
  }

  interactCurrent(): boolean {
    if (!this.current) {
      return false;
    }

    const target = this.current.interactable;
    const valid = this.update()?.interactable === target;
    this.current = undefined;
    if (!valid) return false;
    target.onInteract();
    return true;
  }

  clear(): void {
    this.interactables.clear();
    this.current = undefined;
  }

  private findInteractable(object: THREE.Object3D): Interactable | undefined {
    let current: THREE.Object3D | null = object;
    let target: Interactable | undefined;
    while (current) {
      if (!current.visible) return undefined;
      target ??= this.interactables.get(current);
      current = current.parent;
    }
    return target;
  }
}
