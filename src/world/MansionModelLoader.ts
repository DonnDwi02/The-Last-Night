import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const MANSION_MODEL_URL = '/assets/models/The_Last_Night_Mansion.glb';

export interface MansionModelResult {
  readonly root: THREE.Group;
  readonly meshes: readonly THREE.Mesh[];
  readonly interactiveNodes: ReadonlyMap<string, THREE.Object3D>;
  readonly doors: readonly THREE.Object3D[];
  readonly colliders: readonly ModelCollider[];
  readonly walkableSurfaces: readonly THREE.Mesh[];
}

export interface ModelCollider {
  readonly id: string;
  readonly ownerId?: string;
  readonly bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

const INTERACTIVE_NAME_PATTERNS: readonly [string, RegExp][] = [
  ['bedroomDoor', /bedroom.*door|door.*bedroom/i],
  ['keypad', /keypad/i],
  ['note', /note/i],
  ['photograph', /photo|family.*picture|picture/i],
  ['calendar', /calendar/i],
  ['masterKey', /master.*key/i],
  ['fuse', /fuse/i],
];

const COLLISION_NAME_PATTERN = /wall|partition|door/i;
const NON_COLLISION_NAME_PATTERN = /floor|roof|furniture|lamp|picture|frame|handle|grass|tree|window|trim|board|panel|cabinet|sofa|table|chair|bed|wardrobe|shelf|box|crate/i;
const WALKABLE_SURFACE_PATTERN =
  /ground floor interior|upper floor bedroom interior|third floor interior slab|fourth floor interior slab|runtime floor|staircase .* step|broad entrance stair|runtime staircase/i;

/** Loads the partner GLB and applies runtime-only gameplay adaptations. */
export class MansionModelLoader {
  private readonly loader = new GLTFLoader();

  load(url = MANSION_MODEL_URL): Promise<MansionModelResult> {
    return new Promise((resolve, reject) => {
      this.loader.load(
        url,
        (gltf) => {
          // Stretch the building vertically for first-person headroom while
          // keeping its floor plan, furniture widths, and room connections.
          gltf.scene.scale.y = 1.25;
          gltf.scene.updateMatrixWorld(true);
          const generatedSurfaces = this.createPlayableStairwells(gltf.scene);
          const meshes: THREE.Mesh[] = [];
          const interactiveNodes = new Map<string, THREE.Object3D>();
          const doors: THREE.Object3D[] = [];
          const colliders: ModelCollider[] = [];
          const walkableSurfaces: THREE.Mesh[] = [...generatedSurfaces];
          gltf.scene.traverse((object) => {
            if ((object as THREE.Mesh).isMesh) {
              const mesh = object as THREE.Mesh;
              meshes.push(mesh);
              mesh.receiveShadow = true;
              const bounds = new THREE.Box3().setFromObject(mesh);
              const size = bounds.getSize(new THREE.Vector3());
              mesh.castShadow =
                Math.max(size.x, size.y, size.z) > 0.8 &&
                size.y > 0.3 &&
                !/grass|branch|picket|window|stain|trim|rail/i.test(mesh.name);
              if (mesh.visible && WALKABLE_SURFACE_PATTERN.test(mesh.name)) {
                if (!walkableSurfaces.includes(mesh)) walkableSurfaces.push(mesh);
              }
              if (
                size.y > 0.6 &&
                COLLISION_NAME_PATTERN.test(object.name) &&
                !NON_COLLISION_NAME_PATTERN.test(object.name)
              ) {
                let owner: THREE.Object3D | null = object;
                while (owner && !/door/i.test(owner.name)) owner = owner.parent;
                colliders.push({
                  id: object.uuid,
                  ownerId: owner?.uuid,
                  bounds: {
                    minX: bounds.min.x,
                    maxX: bounds.max.x,
                    minZ: bounds.min.z,
                    maxZ: bounds.max.z,
                  },
                });
              }
            }
            if (
              /door/i.test(object.name) &&
              !/frame|handle|panel|wardrobe|cabinet/i.test(object.name) &&
              (object.userData.locked === true ||
                /locked|keypad|bedroom|main.?exit|storage|entrance door/i.test(object.name))
            ) {
              doors.push(object);
            }
            for (const [id, pattern] of INTERACTIVE_NAME_PATTERNS) {
              if (!interactiveNodes.has(id) && pattern.test(object.name)) {
                interactiveNodes.set(id, object);
              }
            }
          });
          resolve({
            root: gltf.scene,
            meshes,
            interactiveNodes,
            doors,
            colliders,
            walkableSurfaces,
          });
        },
        undefined,
        reject,
      );
    });
  }

  /** Build matching stair openings/flights at runtime; the source GLB stays intact. */
  private createPlayableStairwells(root: THREE.Group): THREE.Mesh[] {
    const floorNames = [
      'Ground floor interior',
      'Upper floor bedroom interior',
      'Third floor interior slab',
      'Fourth floor interior slab',
    ];
    const floorMeshes = new Map<string, THREE.Mesh>();
    const oldStairMeshes: THREE.Mesh[] = [];
    root.traverse((object) => {
      if (!(object as THREE.Mesh).isMesh) return;
      const mesh = object as THREE.Mesh;
      if (floorNames.includes(mesh.name)) floorMeshes.set(mesh.name, mesh);
      if (/^Bedroom chair (back|seat)$/.test(mesh.name)) {
        mesh.position.z -= 0.5;
      }
      if (/^Staircase (second to third|third to fourth) floor .*step \d+$/.test(mesh.name)) {
        oldStairMeshes.push(mesh);
      }
    });

    const floors = floorNames.map((name) => floorMeshes.get(name));
    if (floors.some((floor) => !floor)) return [];
    const typedFloors = floors as THREE.Mesh[];
    const floorTops = typedFloors.map((floor) => new THREE.Box3().setFromObject(floor).max.y);
    const verticalScale = root.scale.y || 1;
    root.userData.playerSpawnPosition = new THREE.Vector3(
      0.45,
      floorTops[1] + 1.65,
      -0.4,
    );
    const stairSource = oldStairMeshes[0];
    if (!stairSource) return [];

    for (const oldStair of oldStairMeshes) {
      oldStair.visible = false;
      oldStair.layers.disable(0);
    }

    const shaft = { minX: -2.3, maxX: 2.3, minZ: 0.78, maxZ: 2.22 };
    // Cut the same stairwell through every slab, including the ground floor.
    // Leaving the ground slab intact makes the first flight look correct but
    // blocks the player from entering it (and prevents descending back down).
    for (let floorIndex = 0; floorIndex < typedFloors.length; floorIndex += 1) {
      this.replaceFloorWithStairOpening(
        root,
        typedFloors[floorIndex],
        shaft,
        `Runtime floor ${floorIndex + 1}`,
      );
    }

    const generatedSurfaces: THREE.Mesh[] = [];
    const stairCount = 15;
    const treadDepth = 4 / stairCount;
    const stairWidth = shaft.maxZ - shaft.minZ - 0.2;
    const stairStartX = -2;
    const stairCenterZ = (shaft.minZ + shaft.maxZ) / 2;
    for (let flight = 0; flight < floorTops.length - 1; flight += 1) {
      const rise = floorTops[flight + 1] - floorTops[flight];
      const stepRise = rise / stairCount;
      const treadThickness = Math.min(0.12, stepRise * 0.6);
      for (let step = 0; step < stairCount; step += 1) {
        const topY = floorTops[flight] / verticalScale +
          (stepRise * (step + 1)) / verticalScale;
        const stair = new THREE.Mesh(
          new THREE.BoxGeometry(treadDepth * 0.96, treadThickness, stairWidth),
          stairSource.material,
        );
        stair.name = `Runtime staircase floor ${flight + 1} to ${flight + 2} step ${step + 1}`;
        stair.position.set(
          stairStartX + treadDepth * (step + 0.5),
          topY - treadThickness / 2,
          stairCenterZ,
        );
        stair.castShadow = true;
        stair.receiveShadow = true;
        stair.layers.disable(0);
        stair.layers.enable(1);
        stair.userData.generatedForNavigation = true;
        root.add(stair);
        generatedSurfaces.push(stair);

        if (step < stairCount - 1) {
          const riser = new THREE.Mesh(
            new THREE.BoxGeometry(0.045, stepRise / verticalScale, stairWidth),
            stairSource.material,
          );
          riser.name = `Runtime staircase floor ${flight + 1} to ${flight + 2} riser ${step + 1}`;
          riser.position.set(
            stairStartX + treadDepth * (step + 1),
            floorTops[flight] / verticalScale +
              (stepRise * (step + 0.5)) / verticalScale,
            stairCenterZ,
          );
          riser.layers.disable(0);
          riser.layers.enable(1);
          riser.userData.generatedForNavigation = true;
          root.add(riser);
        }
      }
    }

    root.updateMatrixWorld(true);
    return generatedSurfaces;
  }

  private replaceFloorWithStairOpening(
    root: THREE.Group,
    original: THREE.Mesh,
    shaft: { minX: number; maxX: number; minZ: number; maxZ: number },
    floorName: string,
  ): void {
    const bounds = new THREE.Box3().setFromObject(original);
    const verticalScale = root.scale.y || 1;
    const thickness = (bounds.max.y - bounds.min.y) / verticalScale;
    const floorBounds = {
      minX: bounds.min.x,
      maxX: bounds.max.x,
      minZ: bounds.min.z,
      maxZ: bounds.max.z,
    };
    if (
      shaft.minX <= floorBounds.minX ||
      shaft.maxX >= floorBounds.maxX ||
      shaft.minZ <= floorBounds.minZ ||
      shaft.maxZ >= floorBounds.maxZ
    ) {
      return;
    }

    original.visible = false;
    original.layers.disable(0);
    const addFloorPiece = (minX: number, maxX: number, minZ: number, maxZ: number, name: string): void => {
      if (maxX - minX < 0.01 || maxZ - minZ < 0.01) return;
      const floorPiece = new THREE.Mesh(
        new THREE.BoxGeometry(maxX - minX, thickness, maxZ - minZ),
        original.material,
      );
      floorPiece.name = `Runtime floor ${floorName} ${name}`;
      floorPiece.position.set(
        (minX + maxX) / 2,
        (bounds.min.y + bounds.max.y) / (2 * verticalScale),
        (minZ + maxZ) / 2,
      );
      floorPiece.receiveShadow = true;
      root.add(floorPiece);
    };

    addFloorPiece(floorBounds.minX, shaft.minX, floorBounds.minZ, floorBounds.maxZ, 'left');
    addFloorPiece(shaft.maxX, floorBounds.maxX, floorBounds.minZ, floorBounds.maxZ, 'right');
    addFloorPiece(shaft.minX, shaft.maxX, floorBounds.minZ, shaft.minZ, 'rear');
    addFloorPiece(
      floorBounds.minX,
      floorBounds.maxX,
      shaft.maxZ,
      floorBounds.maxZ,
      'front',
    );
  }
}
