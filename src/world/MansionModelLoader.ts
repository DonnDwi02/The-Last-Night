import { SearchFurniture } from "./SearchFurniture";
import { addPickup, addRoomDoors, bindEstateGate, clearBathroom, clearStorageFixtures, relocateFridge } from './MansionAccess';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bindPrisonStart, buildMansionInterior } from './MansionInteriorBuilder';

export const MANSION_MODEL_URL = '/assets/models/files/The_Last_Night_Mansion%20(1).glb';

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
  /ground floor interior|upper floor bedroom interior|third floor interior slab|fourth floor interior slab|interior.*floor|landscape_mat_stone_dirty|runtime floor|staircase .* step|broad entrance stair|runtime staircase/i;
/** Loads the partner GLB and applies runtime-only gameplay adaptations. */
export class MansionModelLoader {
  private readonly loader = new GLTFLoader();

  load(url = MANSION_MODEL_URL): Promise<MansionModelResult> {
    return new Promise((resolve, reject) => {
      this.loader.load(
        url,
        (gltf) => {
          gltf.scene.updateMatrixWorld(true);
          const authoredMansion = this.isAuthoredMansion(gltf.scene);
          const generatedSurfaces = authoredMansion
            ? this.configureAuthoredMansion(gltf.scene)
            : this.createPlayableStairwells(gltf.scene);
          const meshes: THREE.Mesh[] = [];
          const interactiveNodes = new Map<string, THREE.Object3D>();
          const doors: THREE.Object3D[] = [];
          const colliders: ModelCollider[] = [];
          const walkableSurfaces: THREE.Mesh[] = [...generatedSurfaces];
          if (authoredMansion) {
            doors.push(...bindPrisonStart(gltf.scene), bindEstateGate(gltf.scene), ...addRoomDoors(gltf.scene));
            addPickup(gltf.scene, 'Flashlight', -3.17);
            addPickup(gltf.scene, 'Stun Device', -2.56);
            placeSupplies(gltf.scene);
            interactiveNodes.set('mainExit', doors[1]);
          } else if (gltf.scene.userData.exteriorOnly) {
            // Preserve the source facade proportions and extend its rear wing
            // to produce a true 10 × 12 m footprint without stretching it.
            const uniformScale = 10 / 8.24;
            const shellScale = new THREE.Vector3(uniformScale, 1, uniformScale);
            gltf.scene.scale.copy(shellScale);
            gltf.scene.position.z = 6 - 2.78 * uniformScale;
            this.openFrontEntry(gltf.scene);
            this.openRoofForTerrace(gltf.scene, 8.84);
            this.addRearWing(gltf.scene, uniformScale);
            const interior = buildMansionInterior(gltf.scene, shellScale);
            walkableSurfaces.push(...interior.walkableSurfaces);
            doors.push(...interior.doors);
          } else {
            this.addEntranceSteps(gltf.scene, walkableSurfaces);
            this.addInterior(gltf.scene, walkableSurfaces, doors);
          }
          gltf.scene.traverse((object) => {
            if ((object as THREE.Light).isLight && /^(WindowGlow_|Moonlight$)/.test(object.name)) {
              object.visible = false;
            }
            if ((object as THREE.Mesh).isMesh) {
              const mesh = object as THREE.Mesh;
              meshes.push(mesh);
              if (!authoredMansion && gltf.scene.userData.exteriorOnly) {
                // Keep Octree construction limited to the building shell.
                // Grass, roof trim, props, and the yard are visual detail.
                mesh.userData.collisionEligible =
                  mesh.userData.collisionEligible === true ||
                  /^(Walls|Entrance)_/i.test(mesh.name);
              }
              mesh.receiveShadow = true;
              const bounds = new THREE.Box3().setFromObject(mesh);
              const size = bounds.getSize(new THREE.Vector3());
              mesh.castShadow =
                (!authoredMansion || !/^(Grounds|Exterior_Details|Sky)/.test(mesh.name)) &&
                Math.max(size.x, size.y, size.z) > 0.8 &&
                size.y > 0.3 &&
                !/grass|branch|picket|window|stain|trim|rail/i.test(mesh.name);
              if (
                mesh.visible &&
                (WALKABLE_SURFACE_PATTERN.test(mesh.name) ||
                  (authoredMansion && /^(L1_Hall|L2_Hall|L1_Architecture|L2_Architecture|D4_Stair)$/i.test(mesh.name)))
              ) {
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
              !authoredMansion && /door/i.test(object.name) &&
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

  private isAuthoredMansion(root: THREE.Group): boolean {
    let hasFirstFloor = false;
    let hasSecondFloor = false;
    root.traverse((object) => {
      if (object.name === 'L1_Architecture') hasFirstFloor = true;
      if (object.name === 'L2_Architecture') hasSecondFloor = true;
    });
    return hasFirstFloor && hasSecondFloor;
  }

  /** Preserve the new asset's authored house and prepare only gameplay metadata. */
  private configureAuthoredMansion(root: THREE.Group): THREE.Mesh[] {
    root.userData.authoredMansion = true;
    // Keep collision generation focused on the building; the GLB also contains
    // a large ground plane, sky, and distant environment props.
    root.userData.exteriorOnly = true;
    // D4 is the redundant descent below the prison. Retire its underground
    // branch before collecting walkable surfaces, lights and collision.
    for (const section of [...root.children]) {
      if (/^(D4_Stair|B2_)/.test(section.name) ||
          (section instanceof THREE.Light && section.position.y < -4.5)) root.remove(section);
    }
    const sky = root.getObjectByName('Sky__sky');
    if (sky) sky.visible = false;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(4, 0.3, 3.7),
      new THREE.MeshStandardMaterial({ color: 0x574f49, roughness: 1 }));
    slab.name = 'Sealed D4 shaft';
    slab.position.set(5.6, -4.65, 3.35);
    root.add(slab);
    // Continuous deck support across coplanar seams, behind the front steps.
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 4.58), new THREE.MeshBasicMaterial({visible:false}));
    deck.name = 'Porch deck support';
    deck.rotation.x = -Math.PI/2;
    deck.position.set(0,0.7,9);
    deck.layers.set(1);
    root.add(deck);
    const walkable: THREE.Mesh[] = [slab, deck];
    // Each named glTF node contains multiple material primitives. Match the
    // parent, then select solid structure separately from tread tops and decor.
    root.children.forEach((section) => {
      section.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        const mat = object.material.name;
        const zone = section.name;
        if (zone === 'B1_Prison') clearStorageFixtures(object);
        if (zone === 'L1_West') relocateFridge(object);
        if (zone === 'L2_West') clearBathroom(object);
        const structure = (/^L[12]_Architecture$/.test(zone) && !['planks', 'tile', 'TLN | Antique brass'].includes(mat)) ||
          (zone === 'Exterior_Walls' && mat === 'stone') ||
          (zone === 'Exterior_Details' && /glass|leaded|brick/.test(mat)) ||
          (zone === 'B1_Prison' && ['stone', 'concrete', 'planks'].includes(mat));
        // Large faces of furniture, railings and underground walls. Exclude
        // shallow trim and stair risers, which would catch the capsule.
        const props = /^L[12]_(East|West|Hall)$/.test(zone) ||
          /^B1_/.test(zone) || (zone === 'Porch' && mat !== 'tile') ||
          (zone === 'Exterior_Details' && /trim|stone|iron/.test(mat));
        object.userData.collisionEligible = structure || props;
        if (props && !structure) object.userData.solidFaces = zone;
        const surface =
          (/^Grounds__/.test(zone)) ||
          (zone === 'B1_Prison' && ['concrete', 'tile'].includes(mat)) ||
          (zone === 'B1_Entrance' && mat === 'concrete') ||
          (zone === 'Exterior_Details' && ['planks', 'stone'].includes(mat)) ||
          (zone === 'Porch' && mat === 'tile') ||
          (/^L[12]_(Architecture|Hall)$/.test(zone) && ['planks', 'tile'].includes(mat));
        if (surface) walkable.push(object);
      });
    });
    // Both partitions stop 1.6 m short of their respective bay windows.
    const walnut = new THREE.MeshStandardMaterial({ color: 0x4d3327, roughness: 0.88 });
    for (const [floor, ceiling] of [[1.25, 4.50], [4.72, 7.75]]) {
      const architecture = root.getObjectByName(floor < 2 ? 'L1_Architecture' : 'L2_Architecture')!;
      const geometry = new THREE.BoxGeometry(.14, ceiling - floor, 1.61);
      for (const [name,x,z] of [['East study divider',13,5.8], ['West bay divider',-13,6.8]] as const) {
        const divider = new THREE.Mesh(geometry, walnut);
        divider.name = name;
        divider.position.set(x, (floor + ceiling) / 2, z);
        divider.userData.collisionEligible = true;
        architecture.add(divider);
      }
    }
    // Continuous two-sided backing between jambs and bay wall, independent
    // of the individual wallpaper and window triangles in the GLB.
    const backing = new THREE.MeshBasicMaterial({ visible: false });
    for (const floor of [1.25, 4.72]) {
      for (const [start, end] of [[-1, 1.385], [2.675, 6.6]]) {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(.14, 3, end-start), backing);
        wall.name = 'Study partition collision';
        wall.position.set(13, floor+1.5, (start+end)/2);
        wall.visible = false;
        wall.userData.collisionEligible = true;
        root.add(wall);
      }
    }
    this.addPorchRailColliders(root);
    slab.userData.collisionEligible = true;
    return walkable;
  }

  // Exterior_Details_1 top rails: x ±6.44..6.56 and z 10.84..10.96.
  // Extend to the deck footing to prevent slipping underneath from the yard.
  private addPorchRailColliders(root: THREE.Group): void {
    const material = new THREE.MeshBasicMaterial({ visible: false });
    const barrier = (x: number, z: number, width: number, depth: number, height: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
      mesh.name = 'Porch collision';
      mesh.position.set(x, height / 2, z);
      mesh.visible = false;
      mesh.userData.collisionEligible = true;
      root.add(mesh);
    };
    const stone = new THREE.MeshStandardMaterial({ color: 0x615950, roughness: .96 });
    for (const side of [-1, 1]) {
      barrier(side * 6.5, 8.75, 0.12, 4.3, 1.9);
      barrier(side * 4.1, 10.9, 4.8, 0.12, 1.9);
      // A flush curb lets the capsule slide over the edge from above.
      // Raise solid cheeks on the outside of the 3.4 m stair opening.
      for (let i = 0; i < 4; i++) {
        const height = 1.32 - i * .175;
        const cheek = new THREE.Mesh(new THREE.BoxGeometry(.22, height, .42), stone);
        cheek.name = 'Porch stair cheek';
        cheek.position.set(side * 1.81, height / 2, 11.09 + i * .42);
        cheek.userData.collisionEligible = true;
        root.add(cheek);
      }
      // Continuous core closes the seams between the four stair cheeks.
      barrier(side * 1.81, 11.72, .2, 1.68, .79);
      // Front foundation ends at the stair edges, not the balustrade ends.
      barrier(side * 4.2, 11.25, 5, 0.1, 0.7);
    }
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
    let hasNewInteriorLayout = false;
    root.traverse((object) => {
      if (/^(L1|L2)_Architecture$/.test(object.name)) hasNewInteriorLayout = true;
      if (!(object as THREE.Mesh).isMesh) return;
      const mesh = object as THREE.Mesh;
      if (floorNames.includes(mesh.name) || /interior.*floor/i.test(mesh.name)) {
        floorMeshes.set(mesh.name, mesh);
      }
      if (/^Bedroom chair (back|seat)$/.test(mesh.name)) {
        mesh.position.z -= 0.5;
      }
      if (/^Staircase (second to third|third to fourth) floor .*step \d+$/.test(mesh.name)) {
        oldStairMeshes.push(mesh);
      }
    });

    // The replacement GLB has a furnished two-level interior (L1/L2), rather
    // than the four individually named floor slabs used by the previous asset.
    // Keep its own architecture and stairs instead of treating it as an
    // exterior-only showcase and building a second shell around it.
    if (hasNewInteriorLayout) {
      root.userData.exteriorOnly = false;
      return [];
    }

    const floors = floorNames.map((name) => floorMeshes.get(name));
    if (floors.some((floor) => !floor)) {
      // The HD asset is an exterior showcase with no traversable interior.
      root.userData.exteriorOnly = true;
      // Spawn on the path in front of the main entrance, facing toward -Z.
      root.userData.playerSpawnPosition = new THREE.Vector3(0, 2.15, 6.1);
      return [];
    }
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

  private openFrontEntry(root: THREE.Group): void {
    root.traverse((object) => {
      if (!(object as THREE.Mesh).isMesh) return;
      const mesh = object as THREE.Mesh;
      if (!/^(Walls|Entrance|Windows)_/i.test(mesh.name)) return;
      const geometry = mesh.geometry;
      const position = geometry.getAttribute('position');
      const sourceIndex = geometry.index;
      const indices = sourceIndex ? sourceIndex.array : undefined;
      const triangleCount = sourceIndex ? sourceIndex.count / 3 : position.count / 3;
      const kept: number[] = [];
      const point = new THREE.Vector3();
      for (let triangle = 0; triangle < triangleCount; triangle += 1) {
        const ids = [0, 1, 2].map((corner) =>
          indices
            ? indices[triangle * 3 + corner]
            : triangle * 3 + corner,
        );
        const center = new THREE.Vector3();
        for (const id of ids) {
          center.add(point.fromBufferAttribute(position, id));
        }
        center.multiplyScalar(1 / 3);
        const isReversedFrontStep =
          mesh.name === 'Entrance_MAT_Stone_AgedTrim' &&
          Math.abs(center.x) < 1.25 && center.z > 2.8 && center.y < 1.7;
        const isDoorway =
          /^(Walls|Entrance)_/.test(mesh.name) &&
          Math.abs(center.x) < 0.67 &&
          center.y > 0.45 && center.y < 2.75 &&
          center.z > 2.52;
        const isRearHallwayOpening =
          /^(Walls|Entrance|Windows)_/.test(mesh.name) &&
          Math.abs(center.x) < 1.0 &&
          center.y > 0.45 && center.y < 2.75 &&
          center.z < -3.0;
        const remove = isReversedFrontStep || isDoorway || isRearHallwayOpening;
        if (!remove) kept.push(...ids);
      }
      if (kept.length === triangleCount * 3) return;
      geometry.setIndex(kept);
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      mesh.userData.collisionEligible = true;
    });
    root.updateMatrixWorld(true);
  }

  private addRearWing(root: THREE.Group, scale: number): void {
    const endZ = (-6 - root.position.z) / scale;
    const startZ = -3.16;
    const length = startZ - endZ;
    const centerZ = (startZ + endZ) / 2;
    const siding = new THREE.MeshStandardMaterial({ color: 0x302721, roughness: 0.94 });
    const trim = new THREE.MeshStandardMaterial({ color: 0x514337, roughness: 0.9 });
    const glass = new THREE.MeshStandardMaterial({
      color: 0x101419,
      emissive: 0x2e2118,
      roughness: 0.38,
      metalness: 0.16,
    });
    const add = (name: string, material: THREE.Material, width: number, height: number, depth: number, x: number, y: number, z: number): THREE.Mesh => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
      mesh.name = name;
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.collisionEligible = /siding|back wall/i.test(name);
      root.add(mesh);
      return mesh;
    };
    add('Rear wing left siding', siding, 0.16, 8.44, length, -4.04, 4.62, centerZ);
    add('Rear wing right siding', siding, 0.16, 8.44, length, 4.04, 4.62, centerZ);
    add('Rear wing back wall', siding, 8.2, 8.44, 0.16, 0, 4.62, endZ);
    for (const level of [2.1, 4.8, 7.4]) {
      for (const x of [-2.55, 0, 2.55]) {
        add('Rear wing window', glass, 1.1, 1.55, 0.035, x, level, endZ + 0.095);
        add('Rear wing window sill', trim, 1.28, 0.1, 0.12, x, level - 0.82, endZ + 0.12);
      }
      add('Rear wing trim band', trim, 8.2, 0.11, 0.1, 0, level - 1.1, endZ + 0.09);
    }
  }

  /** Remove the pitched source roof and trim the shell to a walkable rooftop. */
  private openRoofForTerrace(root: THREE.Group, roofline: number): void {
    root.traverse((object) => {
      if (/^Roof_/i.test(object.name)) {
        object.visible = false;
        object.layers.disable(0);
        return;
      }
      if (!(object as THREE.Mesh).isMesh || !/^Walls_/i.test(object.name)) return;
      const mesh = object as THREE.Mesh;
      const position = mesh.geometry.getAttribute('position');
      const index = mesh.geometry.index;
      const count = index ? index.count : position.count;
      const kept: number[] = [];
      for (let triangle = 0; triangle < count; triangle += 3) {
        const ids = [0, 1, 2].map((corner) =>
          index ? index.getX(triangle + corner) : triangle + corner,
        );
        const centerY = ids.reduce((sum, id) => sum + position.getY(id), 0) / 3;
        if (centerY <= roofline) kept.push(...ids);
      }
      if (kept.length === count) return;
      mesh.geometry.setIndex(kept);
      mesh.geometry.computeBoundingBox();
      mesh.geometry.computeBoundingSphere();
      mesh.userData.collisionEligible = true;
    });
    root.updateMatrixWorld(true);
  }

  private addEntranceSteps(root: THREE.Group, walkable: THREE.Mesh[]): void {
    const stone = new THREE.MeshStandardMaterial({ color: 0x77746e, roughness: 0.92 });
    const treadDepth = 0.62;
    const stepHeight = 0.08;
    for (let step = 0; step < 3; step += 1) {
      const top = 0.35 + stepHeight * (step + 1);
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 0.12, treadDepth),
        stone,
      );
      mesh.name = `Runtime entrance step ${step + 1}`;
      mesh.position.set(0, top - 0.06, 7.55 - step * treadDepth);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      mesh.userData.collisionEligible = true;
      root.add(mesh);
      walkable.push(mesh);
    }
  }

  private addInterior(
    root: THREE.Group,
    walkable: THREE.Mesh[],
    doors: THREE.Object3D[],
  ): void {
    const wall = new THREE.MeshStandardMaterial({ color: 0x66584b, roughness: 0.9 });
    const plaster = new THREE.MeshStandardMaterial({ color: 0x8c8172, roughness: 0.95 });
    const authoredFloor = root.getObjectByName('Interior_MAT_Floor_DustyPlanks') as THREE.Mesh | undefined;
    if (authoredFloor) {
      authoredFloor.visible = false;
      authoredFloor.layers.disable(0);
    }
    const floorMaterial = authoredFloor
      ? Array.isArray(authoredFloor.material)
        ? authoredFloor.material[0]
        : authoredFloor.material
      : new THREE.MeshStandardMaterial({ color: 0x55483a, roughness: 0.82 });
    const floor = floorMaterial;
    const darkWood = new THREE.MeshStandardMaterial({ color: 0x30241d, roughness: 0.75 });
    const trim = new THREE.MeshStandardMaterial({ color: 0x9a7447, roughness: 0.62 });
    const levels = [0.65, 3.45, 5.55, 7.75];
    const shaft = { minX: 1.15, maxX: 3.85, minZ: -2.55, maxZ: 0.2 };

    const addBox = (
      name: string,
      material: THREE.Material,
      size: THREE.Vector3,
      position: THREE.Vector3,
      addWalkable = false,
    ): THREE.Mesh => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), material);
      mesh.name = name;
      mesh.position.copy(position);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (root.userData.exteriorOnly) mesh.userData.collisionEligible = true;
      root.add(mesh);
      if (addWalkable) walkable.push(mesh);
      return mesh;
    };

    for (let level = 0; level < levels.length; level += 1) {
      const y = levels[level];
      const slabY = y - 0.09;
      const thickness = 0.18;
      const backZ = -2.88;
      const frontZ = 2.58;
      const pieces = [
        [backZ, shaft.minZ, -4.03, 4.03],
        [shaft.maxZ, frontZ, -4.03, 4.03],
        [shaft.minZ, shaft.maxZ, -4.03, shaft.minX],
        [shaft.minZ, shaft.maxZ, shaft.maxX, 4.03],
      ];
      pieces.forEach(([z0, z1, x0, x1], index) => {
        if (z1 <= z0 || x1 <= x0) return;
        addBox(
          `Runtime floor level ${level + 1} section ${index + 1}`,
          floor,
          new THREE.Vector3(x1 - x0, thickness, z1 - z0),
          new THREE.Vector3((x0 + x1) / 2, slabY, (z0 + z1) / 2),
          true,
        );
      });

      // Open-plan ground floor; upper levels get room dividers and door gaps.
      if (level === 0) {
        addBox('Living room divider left', wall, new THREE.Vector3(2.3, 2.15, 0.12), new THREE.Vector3(-2.78, y + 1.08, -0.25));
        addBox('Kitchen side partition', plaster, new THREE.Vector3(0.12, 2.15, 1.6), new THREE.Vector3(-3.65, y + 1.08, -1.55));
      } else if (level < 3) {
        addBox(`Level ${level + 1} partition left`, wall, new THREE.Vector3(2.1, 2.15, 0.12), new THREE.Vector3(-2.88, y + 1.08, -0.2));
        addBox(`Level ${level + 1} back divider`, plaster, new THREE.Vector3(0.12, 2.15, 1.25), new THREE.Vector3(-2.3, y + 1.08, -1.85));
      }

      this.addFurniture(level, y, addBox, darkWood, trim, plaster);
      this.addRoomLight(root, level, y);
    }

    this.addInteriorStairs(root, levels, shaft, addBox, trim);
    this.addClueBoard(root, 'Note', 'CATATAN TERAKHIR', 'Rumah ini mengingat\napa yang disembunyikan kalender.', -3.75, 1.65, 1.15, trim);
    this.addClueBoard(root, 'Photograph', 'FOTO KELUARGA', 'SEJAK 1987', -3.75, 1.65, -0.15, trim);
    this.addClueBoard(root, 'Calendar', 'OKTOBER', 'Tanggal 14 dilingkari', -3.75, 1.65, -1.35, trim);
    const atticDoor = this.addDoor(root, 'Attic Door', -2.9, levels[2], -2.72, darkWood, trim);
    atticDoor.userData.locked = true;
    doors.push(atticDoor);
    const entranceDoor = this.addDoor(root, 'Main Entrance Door', 0, 0.58, 2.55, darkWood, trim);
    entranceDoor.userData.unlocked = true;
    doors.push(entranceDoor);
    root.userData.playerSpawnPosition = new THREE.Vector3(0, 2.2, 6.1);
  }

  private addFurniture(
    level: number,
    y: number,
    addBox: (name: string, material: THREE.Material, size: THREE.Vector3, position: THREE.Vector3, addWalkable?: boolean) => THREE.Mesh,
    wood: THREE.Material,
    trim: THREE.Material,
    cloth: THREE.Material,
  ): void {
    const place = (name: string, material: THREE.Material, x: number, z: number, w: number, h: number, d: number): void => {
      addBox(name, material, new THREE.Vector3(w, h, d), new THREE.Vector3(x, y + h / 2, z));
    };
    if (level === 0) {
      place('Living room sofa', cloth, -1.45, 1.2, 1.9, 0.72, 0.72);
      place('Living room coffee table', wood, 0.2, 1.0, 1.2, 0.42, 0.72);
      place('Kitchen counter', trim, -2.7, -2.05, 1.7, 0.95, 0.62);
      place('Dining table', wood, 0.2, -1.7, 1.5, 0.82, 0.95);
      place('Dining chair one', cloth, -0.85, -1.65, 0.42, 0.85, 0.42);
      place('Dining chair two', cloth, 0.72, -1.65, 0.42, 0.85, 0.42);
    } else if (level === 1) {
      place('Bedroom bed frame', wood, -1.65, 1.05, 2.0, 0.38, 2.5);
      place('Bedroom mattress', cloth, -1.65, 1.05, 1.9, 0.28, 2.36);
      place('Bedroom wardrobe', wood, -3.15, -1.6, 0.8, 1.9, 1.15);
      place('Bedroom bedside table', trim, 0.0, 1.65, 0.6, 0.64, 0.6);
    } else if (level === 2) {
      for (let shelf = 0; shelf < 4; shelf += 1) {
        place(`Library bookshelf ${shelf + 1}`, wood, -3.2, 1.7 - shelf * 1.25, 0.8, 1.85, 0.72);
      }
      place('Study desk', wood, -0.1, -1.65, 1.65, 0.78, 0.82);
      place('Study chair', cloth, 0.85, -1.0, 0.48, 0.95, 0.48);
    } else {
      place('Attic storage trunk', wood, -1.2, -1.8, 1.2, 0.85, 0.8);
      place('Attic shelf', wood, -3.25, -1.4, 0.55, 1.65, 1.5);
      place('Attic covered object', cloth, 0.35, 0.5, 1.2, 0.85, 0.9);
    }
  }

  private addRoomLight(root: THREE.Group, index: number, floorY: number): void {
    // Keep the rooms dim; Scene.updateEffects adds the irregular flicker.
    const light = new THREE.PointLight(0xffa45f, 5.2, 6.2, 2);
    light.name = `Interior room light ${index + 1}`;
    light.position.set(-0.5, floorY + 2.05, -0.65);
    root.add(light);
  }

  private addInteriorStairs(
    root: THREE.Group,
    levels: readonly number[],
    shaft: { minX: number; maxX: number; minZ: number; maxZ: number },
    addBox: (name: string, material: THREE.Material, size: THREE.Vector3, position: THREE.Vector3, addWalkable?: boolean) => THREE.Mesh,
    material: THREE.Material,
  ): void {
    const flights = 16;
    for (let level = 0; level < levels.length - 1; level += 1) {
      const low = levels[level];
      const rise = levels[level + 1] - low;
      const reverse = level % 2 === 1;
      const startZ = reverse ? shaft.minZ + 0.1 : shaft.maxZ - 0.1;
      const endZ = reverse ? shaft.maxZ - 0.1 : shaft.minZ + 0.1;
      const tread = Math.abs(endZ - startZ) / flights;
      for (let step = 0; step < flights; step += 1) {
        const top = low + rise * (step + 1) / flights;
        const z = startZ + (endZ - startZ) * (step + 0.5) / flights;
        const stair = addBox(
          `Staircase floor ${level + 1} to ${level + 2} step ${step + 1}`,
          material,
          new THREE.Vector3(shaft.maxX - shaft.minX, 0.11, tread * 0.98),
          new THREE.Vector3((shaft.minX + shaft.maxX) / 2, top - 0.055, z),
          true,
        );
        stair.layers.enable(1);
        stair.userData.generatedForNavigation = true;
        if (step < flights - 1) {
          const riserZ = startZ + (endZ - startZ) * (step + 1) / flights;
          const riser = addBox(
            `Staircase floor ${level + 1} to ${level + 2} riser ${step + 1}`,
            material,
            new THREE.Vector3(shaft.maxX - shaft.minX, rise / flights, 0.06),
            new THREE.Vector3(
              (shaft.minX + shaft.maxX) / 2,
              low + rise * (step + 0.5) / flights,
              riserZ,
            ),
          );
          riser.layers.enable(1);
        }
      }
    }
    root.userData.interiorStairwell = shaft;
  }

  private addDoor(
    root: THREE.Group,
    name: string,
    x: number,
    y: number,
    z: number,
    wood: THREE.Material,
    metal: THREE.Material,
  ): THREE.Group {
    const door = new THREE.Group();
    door.name = name;
    door.position.set(x - 0.8, y, z);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.05, 0.12), wood);
    leaf.name = `${name} leaf`;
    leaf.position.set(0.8, 1.025, 0);
    leaf.castShadow = true;
    leaf.userData.collisionEligible = true;
    door.add(leaf);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), metal);
    knob.position.set(1.42, 1.0, 0.11);
    door.add(knob);
    root.add(door);
    return door;
  }

  private addClueBoard(
    root: THREE.Group,
    name: string,
    heading: string,
    text: string,
    x: number,
    y: number,
    z: number,
    frame: THREE.Material,
  ): void {
    const clue = new THREE.Group();
    clue.name = name;
    clue.position.set(x, y, z);
    const backing = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.92), frame);
    clue.add(backing);
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 384;
    const context = canvas.getContext('2d');
    if (context) {
      context.fillStyle = '#d7c9a7';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#30271e';
      context.textAlign = 'center';
      context.font = 'bold 34px serif';
      context.fillText(heading, 256, 76);
      context.font = '28px serif';
      text.split('\n').forEach((line, index) => context.fillText(line, 256, 170 + index * 48));
    }
    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.95, emissive: 0x262014 });
    const card = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.58), material);
    card.rotation.y = Math.PI / 2;
    card.position.x = 0.05;
    clue.add(card);
    root.add(clue);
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

function placeSupplies(root: THREE.Group): void {
  const master = root.getObjectByName('Master Key')!;
  const oak = new THREE.MeshStandardMaterial({ color: 0x48332a, roughness: 0.93 });
  const locations: [string, number, number, number, number, string?, number?][] = [
    ['Basement Key', 16.62, -4.5, -3.35, 0xffba55, 'Laci Meja Penjaga', Math.PI / 2],
    ['Stun Device', 2, -4.5, 4.78, 0x70cfff, 'Laci Meja Gudang'],
    ['Ivory Key', -7.42, 1.269, 5.18, 0xffedcb, 'Lemari'],
    ['Copper Key', -11.85, 1.269, -2.32, 0xd27740, 'Kulkas'],
    ['Cobalt Key', 7.2, 1.269, 4.42, 0x62aeff, 'Laci Meja'],
    ['Master Key', -16.7, 4.739, -3.7, 0xffb347, 'Laci Nakas', 0],
    ['Panel note', -7, 4.76, -3, 0xffe2bd],
    ['Archive note', 7.5, 4.739, -3.4, 0xffe2bd],
  ];
  for (const [name,x,y,z,color,label,yaw] of locations) {
    const item = name.endsWith('note')
      ? new THREE.Mesh(new THREE.BoxGeometry(0.34,0.012,0.23),new THREE.MeshStandardMaterial({color,emissive:0x583f26}))
      : root.getObjectByName(name) ?? master.clone();
    item.name = name;
    item.position.set(x,y+0.84+(name.endsWith('note') ? 0.006 : 0.018),z);
    if (name.endsWith('Key')) item.traverse(o => {
      if (o instanceof THREE.Mesh) o.material = new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:0.55});
    });
    root.add(item);
    if (label) {
      root.add(new SearchFurniture(item, label, y, yaw));
      continue;
    }
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.66,0.84,0.54), oak);
    stand.name = name + ' crate';
    stand.position.set(x,y+0.42,z);
    stand.userData.collisionEligible = true;
    const glint = new THREE.Mesh(new THREE.BoxGeometry(0.22,0.026,0.55),new THREE.MeshBasicMaterial({color}));
    glint.position.y = 0.34;
    stand.add(glint);
    root.add(stand);
  }
  root.updateMatrixWorld(true);
}
