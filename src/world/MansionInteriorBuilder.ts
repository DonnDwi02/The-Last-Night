import * as THREE from 'three';

export interface MansionInteriorBuild {
  readonly root: THREE.Group;
  readonly doors: readonly THREE.Object3D[];
  readonly walkableSurfaces: readonly THREE.Mesh[];
}

const LEVELS = [0.65, 3.1, 5.55, 8.0];
const FLOOR_THICKNESS = 0.18;
const WALL_HEIGHT = 2.42;
const WALL_THICKNESS = 0.14;
const HOUSE = { minX: -4.85, maxX: 4.85, minZ: -5.85, maxZ: 5.85 };
const STAIR = { minX: 2.35, maxX: 4.35, minZ: -1.2, maxZ: 3.55, centerX: 3.35 };

/** Runtime four-floor adaptation of the supplied plan, carrying the GDD objectives. */
export function buildMansionInterior(
  mansion: THREE.Group,
  wallShellScale: THREE.Vector3,
): MansionInteriorBuild {
  const root = new THREE.Group();
  root.name = 'Runtime Mansion Interior';
  root.scale.set(1 / wallShellScale.x, 1, 1 / wallShellScale.z);
  root.position.z = -mansion.position.z / wallShellScale.z;
  root.userData.collisionEligible = true;
  root.userData.exteriorOnly = true;
  mansion.add(root);

  const authoredInteriorFloor = mansion.getObjectByName('Interior_MAT_Floor_DustyPlanks');
  if (authoredInteriorFloor) {
    authoredInteriorFloor.visible = false;
    authoredInteriorFloor.traverse((object) => object.layers.disable(0));
  }

  const floorTexture = makeTileTexture();
  const material = {
    floor: new THREE.MeshStandardMaterial({ map: floorTexture, color: 0xaaa59e, roughness: 0.94 }),
    wall: new THREE.MeshStandardMaterial({ color: 0x746b60, roughness: 0.96 }),
    wornWall: new THREE.MeshStandardMaterial({ color: 0x51443e, roughness: 0.98 }),
    plaster: new THREE.MeshStandardMaterial({ color: 0x625a52, roughness: 0.95 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x38271d, roughness: 0.86 }),
    darkWood: new THREE.MeshStandardMaterial({ color: 0x211b18, roughness: 0.88 }),
    fabric: new THREE.MeshStandardMaterial({ color: 0x4b4545, roughness: 1 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x77746d, metalness: 0.48, roughness: 0.62 }),
    brass: new THREE.MeshStandardMaterial({ color: 0x8b704a, metalness: 0.55, roughness: 0.56 }),
    stone: new THREE.MeshStandardMaterial({ color: 0x4b4a46, roughness: 0.94 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x17222b, emissive: 0x223440, roughness: 0.3, metalness: 0.12 }),
    windowGlass: new THREE.MeshPhysicalMaterial({
      color: 0x71808a,
      roughness: 0.22,
      metalness: 0.08,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x34412d, roughness: 0.96 }),
    rug: new THREE.MeshStandardMaterial({ color: 0x372b29, roughness: 1 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0x9e805c, emissive: 0x38200e, roughness: 0.8 }),
  };
  const walkable: THREE.Mesh[] = [];
  const doors: THREE.Object3D[] = [];
  const collisionMeshes: THREE.Mesh[] = [];
  const stairSurfaceMaterial = new THREE.MeshBasicMaterial({ visible: false });

  const box = createBox(root, walkable, collisionMeshes);

  for (let stepIndex = 0; stepIndex < 3; stepIndex += 1) {
    const top = 0.66 - stepIndex * 0.1;
    box(`Front entry stone step ${stepIndex + 1}`, material.stone, 1.9, 0.13, 0.62,
      0, top - 0.065, 6.35 + stepIndex * 0.62, { walkable: true });
  }

  const wallZ = (name: string, x: number, z0: number, z1: number, y: number, openings: number[] = [], mat = material.wall): void => {
    addWallSegments(name, z0, z1, openings, (a, b) => box(`${name} panel`, mat, WALL_THICKNESS, WALL_HEIGHT, b - a, x, y + WALL_HEIGHT / 2, (a + b) / 2));
  };
  const wallX = (name: string, z: number, x0: number, x1: number, y: number, openings: number[] = [], mat = material.wall): void => {
    addWallSegments(name, x0, x1, openings, (a, b) => box(`${name} panel`, mat, b - a, WALL_HEIGHT, WALL_THICKNESS, (a + b) / 2, y + WALL_HEIGHT / 2, z));
  };

  // Four 10 × 12 m floors. The stairwell opening is split from slabs so the
  // stair flight remains visible and traversable between every level.
  for (let level = 0; level < LEVELS.length; level += 1) {
    const y = LEVELS[level];
    const floorName = `Floor ${level + 1} 10x12m`;
    box(`${floorName} west slab`, material.floor, STAIR.minX - HOUSE.minX, FLOOR_THICKNESS, 11.7,
      (HOUSE.minX + STAIR.minX) / 2, y - FLOOR_THICKNESS / 2, 0, { walkable: true });
    box(`${floorName} east slab`, material.floor, HOUSE.maxX - STAIR.maxX, FLOOR_THICKNESS, 11.7,
      (STAIR.maxX + HOUSE.maxX) / 2, y - FLOOR_THICKNESS / 2, 0, { walkable: true });
    box(`${floorName} north landing`, material.floor, STAIR.maxX - STAIR.minX, FLOOR_THICKNESS, STAIR.minZ - HOUSE.minZ,
      STAIR.centerX, y - FLOOR_THICKNESS / 2, (HOUSE.minZ + STAIR.minZ) / 2, { walkable: true });
    box(`${floorName} south landing`, material.floor, STAIR.maxX - STAIR.minX, FLOOR_THICKNESS, HOUSE.maxZ - STAIR.maxZ,
      STAIR.centerX, y - FLOOR_THICKNESS / 2, (STAIR.maxZ + HOUSE.maxZ) / 2, { walkable: true });

    // Roof cover for each interior level; the fourth floor is an open terrace.
    if (level < 3) {
      const ceilingY = y + WALL_HEIGHT + 0.02;
      box(`Floor ${level + 1} west ceiling`, material.darkWood, STAIR.minX - HOUSE.minX, 0.1, 11.7,
        (HOUSE.minX + STAIR.minX) / 2, ceilingY, 0, { collision: false });
      box(`Floor ${level + 1} east ceiling`, material.darkWood, HOUSE.maxX - STAIR.maxX, 0.1, 11.7,
        (STAIR.maxX + HOUSE.maxX) / 2, ceilingY, 0, { collision: false });
      box(`Floor ${level + 1} north ceiling`, material.darkWood, STAIR.maxX - STAIR.minX, 0.1, STAIR.minZ - HOUSE.minZ,
        STAIR.centerX, ceilingY, (HOUSE.minZ + STAIR.minZ) / 2, { collision: false });
      box(`Floor ${level + 1} south ceiling`, material.darkWood, STAIR.maxX - STAIR.minX, 0.1, HOUSE.maxZ - STAIR.maxZ,
        STAIR.centerX, ceilingY, (STAIR.maxZ + HOUSE.maxZ) / 2, { collision: false });
    }
    addPerimeter(box, y, material, level === 3);
    addInteriorTrim(box, y, material);
    addLevelLighting(root, y, level);
  }

  // Lantai 1: kitchen and dining at the back, bathroom and family room to the
  // left, with the entry hall and stair core on the right.
  const y1 = LEVELS[0];
  wallZ('L1 kitchen hall partition', -1.55, -5.85, -1.8, y1, [-2.8], material.wornWall);
  wallZ('L1 bathroom hall partition', -1.55, -1.8, 1.05, y1, [-0.3], material.wall);
  wallZ('L1 living hall partition', -1.55, 1.05, 5.85, y1, [3.0], material.wornWall);
  wallZ('L1 dining hall partition', 1.55, -5.85, -1.8, y1, [-2.8], material.wornWall);
  wallZ('L1 stair hall partition', 1.85, -5.85, 5.85, y1, [-0.8, 3.25], material.wall);
  wallX('L1 kitchen bathroom divider', -1.8, -4.85, -1.55, y1, [], material.wall);
  wallX('L1 bathroom living divider', 1.05, -4.85, -1.55, y1, [-2.6], material.wornWall);
  wallX('L1 front foyer return', 3.55, 1.85, 4.85, y1, [STAIR.centerX], material.wall);
  furnishKitchen(box, y1, material);
  furnishDining(box, y1, material);
  furnishBathroom(box, y1, material, 'Ground floor bathroom', -3.15, -0.35);
  furnishLivingRoom(box, y1, material, -3.2, 3.25, 'Ground floor family room');
  addFloorOneInteriorDetails(box, root, y1, material);

  // Lantai 2: two bedrooms at the back, bathroom and study to the west,
  // bedroom C and staircase to the east. Bedroom A is the GDD start room.
  const y2 = LEVELS[1];
  wallZ('L2 west bedroom corridor partition', -1.25, -5.85, -1.55, y2, [-3.35], material.wornWall);
  wallZ('L2 west bathroom corridor partition', -1.25, -1.55, 1.15, y2, [-0.2], material.wall);
  wallZ('L2 study corridor partition', -1.25, 1.15, 5.85, y2, [3.15], material.wornWall);
  wallZ('L2 east bedroom corridor partition', 1.65, -5.85, -1.55, y2, [-3.35], material.wall);
  wallZ('L2 stair east wall', STAIR.maxX, STAIR.minZ, STAIR.maxZ, y2, [], material.wornWall);
  // The north opening must overlap the upper landing beyond the stairwell
  // slab cut; a doorway at z=-0.8 opened directly over the shaft.
  wallZ('L2 stair west screen', STAIR.minX, STAIR.minZ, STAIR.maxZ, y2, [-1.9, 3.25], material.wall);
  wallX('L2 bedroom A B divider', -1.55, -4.85, -1.25, y2, [-3.35], material.wornWall);
  wallX('L2 bathroom study divider', 1.15, -4.85, -1.25, y2, [-2.8], material.wall);
  wallX('L2 bedroom C north wall', 3.65, 1.65, 4.85, y2, [2.65], material.wornWall);
  furnishBedroom(box, y2, material, -3.0, -4.7, 'Bedroom A', 'start');
  furnishBedroom(box, y2, material, 2.55, -4.7, 'Bedroom B');
  furnishBathroom(box, y2, material, 'Second floor bathroom', -3.15, -0.2);
  furnishStudy(box, y2, material);
  furnishBedroom(box, y2, material, 3.15, 4.75, 'Bedroom C', 'compact');
  addDoorwayFrame(box, 'Bedroom A doorway', -1.25, -3.35, y2, material);

  // Lantai 3: Living Room and Master Bedroom north, Storage to the west,
  // with two additional bedrooms around the shared hall.
  const y3 = LEVELS[2];
  wallZ('L3 living hall partition', -1.4, -5.85, -1.45, y3, [-3.4], material.wornWall);
  wallZ('L3 storage hall partition', -1.4, -1.45, 1.75, y3, [0.1], material.wall);
  wallZ('L3 bedroom D hall partition', -1.4, 1.75, 5.85, y3, [3.6], material.wornWall);
  wallZ('L3 master hall partition', 1.4, -5.85, -1.45, y3, [-3.4], material.wornWall);
  wallZ('L3 stair east wall', STAIR.maxX, STAIR.minZ, STAIR.maxZ, y3, [], material.wall);
  wallZ('L3 stair west screen', STAIR.minX, STAIR.minZ, STAIR.maxZ, y3, [-1.9, 3.25], material.wornWall);
  wallX('L3 living master divider', -1.45, -4.85, -1.4, y3, [-3.35], material.wall);
  wallX('L3 storage bedroom D divider', 1.75, -4.85, -1.4, y3, [-2.8], material.wornWall);
  wallX('L3 bedroom E north wall', 3.65, 1.4, 4.85, y3, [3.0], material.wornWall);
  furnishLivingRoom(box, y3, material, -3.15, -3.6, 'Living Room');
  furnishBedroom(box, y3, material, 2.65, -3.8, 'Master Bedroom', 'suite');
  furnishStorage(box, y3, material);
  furnishBedroom(box, y3, material, -3.05, 3.8, 'Bedroom D');
  furnishBedroom(box, y3, material, 3.15, 4.75, 'Bedroom E', 'compact');
  addDoorwayFrame(box, 'Storage Room doorway', -1.4, 0.1, y3, material);
  addObjective(box, 'Master Key', -2.45, y3 + 0.98, -0.75, material.brass, 0.24, 0.08, 0.13);
  addHideSpot(root, box, 'Storage Cover', -1.85, y3, -0.55, material);

  // Lantai 4: roof terrace and lounge, with the stair arrival protected by a
  // waist-high parapet and plant beds used as readable landmarks.
  const y4 = LEVELS[3];
  wallX('Rooftop lounge divider west', 0.15, -4.85, 2.3, y4, [], material.wornWall);
  wallX('Rooftop lounge divider east', 0.15, 4.35, 4.85, y4, [], material.wornWall);
  addRoofParapet(box, y4, material);
  furnishRooftop(box, y4, material);
  addRooftopPlants(box, y4, material);
  addRailing(box, 'Rooftop stair guard', 2.25, y4 + 0.58, 3.85, 2.05, material.metal);

  // Low-poly stair runs reuse one tread geometry per flight and follow the
  // drawing's straight right-side stair core. Railings mark the open shaft.
  const stairGeometry = new THREE.BoxGeometry(1.42, 0.105, 0.3);
  for (let flight = 0; flight < 3; flight += 1) {
    const baseY = LEVELS[flight];
    const rise = LEVELS[flight + 1] - baseY;
    const count = 14;
    for (let step = 0; step < count; step += 1) {
      const topY = baseY + rise * (step + 1) / count;
      const tread = new THREE.Mesh(stairGeometry, material.stone);
      tread.name = `Floor ${flight + 1} to ${flight + 2} stair ${step + 1}`;
      tread.position.set(STAIR.centerX, topY - 0.0525, 3.38 - step * 0.35);
      tread.castShadow = true;
      tread.receiveShadow = true;
      tread.userData.collisionEligible = false;
      root.add(tread);
      const stairSurface = new THREE.Mesh(
        new THREE.PlaneGeometry(1.42, 0.3),
        stairSurfaceMaterial,
      );
      stairSurface.name = tread.name;
      stairSurface.rotation.x = -Math.PI / 2;
      stairSurface.position.set(STAIR.centerX, topY, 3.38 - step * 0.35);
      // These invisible top faces drive Player's walkable-surface probe. Keeping
      // their vertical riser faces out of the Octree avoids capsule lock-up.
      stairSurface.userData.collisionEligible = false;
      root.add(stairSurface);
      walkable.push(stairSurface);
    }
    addStairRail(box, `Flight ${flight + 1} handrail left`, STAIR.centerX - 0.79, baseY + 0.18, 3.3,
      STAIR.centerX - 0.79, baseY + rise - 0.2, -0.68, material.metal);
    addStairRail(box, `Flight ${flight + 1} handrail right`, STAIR.centerX + 0.79, baseY + 0.18, 3.3,
      STAIR.centerX + 0.79, baseY + rise - 0.2, -0.68, material.metal);
  }
  for (let index = 0; index < 3; index += 1) {
    const baseY = LEVELS[index];
    addDoorwayFrame(box, `Stair hall lower landing ${index + 1}`, STAIR.minX, 3.25, baseY, material);
    addDoorwayFrame(box, `Stair hall upper landing ${index + 1}`, STAIR.minX, -0.8, baseY, material);
  }

  // GDD key rooms and checkpoints live on the floors shown in the reference.
  const bedroomSpawn = new THREE.Vector3(-3.55, y2 + 1.65, -2.65);
  const storageCheckpoint = new THREE.Vector3(-2.85, y3 + 1.65, 0.55);
  mansion.userData.playerSpawnPosition = bedroomSpawn;
  mansion.userData.checkpoints = { bedroom: bedroomSpawn.clone(), storage: storageCheckpoint };
  mansion.userData.roomBounds = {
    Bedroom: { minX: -4.85, maxX: -1.25, minZ: -5.85, maxZ: -1.55, minY: y2, maxY: y2 + WALL_HEIGHT },
    Hallway: { minX: -1.25, maxX: 1.65, minZ: -5.85, maxZ: 5.85, minY: y1, maxY: y4 + WALL_HEIGHT },
    'Living Room': { minX: -4.85, maxX: -1.4, minZ: -5.85, maxZ: -1.45, minY: y3, maxY: y3 + WALL_HEIGHT },
    Kitchen: { minX: -4.85, maxX: -1.55, minZ: -5.85, maxZ: -1.8, minY: y1, maxY: y1 + WALL_HEIGHT },
    'Storage Room': { minX: -4.85, maxX: -1.4, minZ: -1.45, maxZ: 1.75, minY: y3, maxY: y3 + WALL_HEIGHT },
    'Main Exit': { minX: -1.55, maxX: 1.85, minZ: 3.55, maxZ: 5.85, minY: y1, maxY: y1 + WALL_HEIGHT },
  };
  mansion.userData.runtimeInteriorColliders = collisionMeshes;
  mansion.userData.floorHeights = [...LEVELS];

  // The keypad/clues go in Bedroom A; objective A is Living Room and the panel
  // is next to the ground-floor exit. This keeps the GDD's puzzle chain intact.
  const bedroomDoor = addDoor(root, box, 'Bedroom Door', -1.25, y2, -3.35, material, Math.PI / 2);
  bedroomDoor.userData.locked = true;
  bedroomDoor.userData.isBedroomDoor = true;
  doors.push(bedroomDoor);
  addClue(root, 'Note', 'CATATAN TERAKHIR', 'Dua angka terakhir dari tahun.\nLalu tanggal yang ditandai.', -4.62, y2 + 1.5, -2.0, material.brass, Math.PI / 2);
  addClue(root, 'Photograph', 'FOTO KELUARGA', 'OKTOBER 1987', -4.62, y2 + 1.5, -2.8, material.brass, Math.PI / 2);
  addClue(root, 'Calendar', 'OKTOBER', 'Tanggal 14 dilingkari', -4.62, y2 + 1.5, -3.6, material.brass, Math.PI / 2);
  // Mount the keypad on Bedroom A's side of the closed leaf so it can be seen
  // and targeted before the player unlocks the door.
  addKeypad(root, -1.38, y2 + 1.35, -3.35, material);
  addObjective(box, 'Fuse', -3.7, y3 + 0.92, -2.2, material.brass, 0.32, 0.12, 0.12);
  addObjective(box, 'Flashlight', -2.8, y2 + 0.82, -1.95, material.metal, 0.24, 0.1, 0.1);
  addObjective(box, 'Stun Device', -2.1, y2 + 0.82, -2.0, material.brass, 0.2, 0.12, 0.12);
  addObjective(box, 'Fuse Panel', 1.15, y1 + 1.05, 5.47, material.metal, 0.64, 0.9, 0.2);
  const mainExitDoor = addDoor(root, box, 'Main Exit Door', 0, y1, 5.7, material, 0);
  mainExitDoor.userData.isMainExit = true;
  doors.push(mainExitDoor);
  addHideSpot(root, box, 'Bedroom Wardrobe', -4.35, y2, -4.35, material);
  addHideSpot(root, box, 'Hallway Cabinet', 0.78, y1, 0.6, material);

  return { root, doors, walkableSurfaces: walkable };
}

function addWallSegments(name: string, start: number, end: number, centers: number[], add: (a: number, b: number) => void): void {
  const halfOpening = 0.62;
  const openings = centers.map((center) => [center - halfOpening, center + halfOpening] as const)
    .sort((a, b) => a[0] - b[0]);
  let cursor = start;
  for (const [openStart, openEnd] of openings) {
    if (openStart > cursor) add(cursor, Math.min(openStart, end));
    cursor = Math.max(cursor, openEnd);
  }
  if (cursor < end) add(cursor, end);
  void name;
}

function addPerimeter(
  box: (name: string, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, options?: { collision?: boolean; walkable?: boolean; castShadow?: boolean }) => THREE.Mesh,
  floorY: number,
  m: Record<string, THREE.Material>,
  rooftop: boolean,
): void {
  const height = rooftop ? 0.82 : WALL_HEIGHT;
  const centerY = floorY + height / 2;
  box(`Exterior inner wall left ${floorY}`, m.wornWall, WALL_THICKNESS, height, 11.7, -4.87, centerY, 0);
  box(`Exterior inner wall right ${floorY}`, m.wornWall, WALL_THICKNESS, height, 11.7, 4.87, centerY, 0);
  box(`Exterior inner wall back ${floorY}`, m.wall, 9.7, height, WALL_THICKNESS, 0, centerY, -5.87);
  if (rooftop) {
    box('Rooftop front parapet', m.wornWall, 9.7, height, WALL_THICKNESS, 0, centerY, 5.87);
  } else if (floorY === LEVELS[0]) {
    box(`Exterior inner wall front left ${floorY}`, m.wornWall, 4.0, height, WALL_THICKNESS, -2.85, centerY, 5.87);
    box(`Exterior inner wall front right ${floorY}`, m.wornWall, 4.0, height, WALL_THICKNESS, 2.85, centerY, 5.87);
  } else {
    box(`Exterior inner wall front ${floorY}`, m.wornWall, 9.7, height, WALL_THICKNESS, 0, centerY, 5.87);
    for (const x of [-3.1, -1.0, 1.0, 3.1]) {
      box(`Interior front window glow ${floorY} ${x}`, m.glass, 0.95, 1.05, 0.035, x, floorY + 1.35, 5.775,
        { collision: false, castShadow: false });
      box(`Interior front window header ${floorY} ${x}`, m.brass, 1.1, 0.06, 0.08, x, floorY + 1.91, 5.77,
        { collision: false, castShadow: false });
    }
  }
  if (!rooftop) {
    const sillY = floorY + 0.95;
    for (const side of [-1, 1]) {
      for (const z of [-4.25, -0.4, 4.0]) {
        box(`Interior window glow ${floorY} ${side} ${z}`, m.glass, 0.035, 1.0, 1.2, side * 4.775, sillY, z, { collision: false, castShadow: false });
        box(`Interior window sill ${floorY} ${side} ${z}`, m.brass, 0.16, 0.07, 1.36, side * 4.72, floorY + 0.42, z, { collision: false, castShadow: false });
      }
    }
  }
}

function addInteriorTrim(
  box: (name: string, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, options?: { collision?: boolean; walkable?: boolean; castShadow?: boolean }) => THREE.Mesh,
  floorY: number,
  m: Record<string, THREE.Material>,
): void {
  for (const side of [-1, 1]) {
    box(`Wainscot run ${floorY} ${side}`, m.darkWood, 0.08, 0.78, 11.4, side * 4.72, floorY + 0.39, 0, { collision: false });
  }
  box(`Back crown moulding ${floorY}`, m.brass, 9.5, 0.09, 0.1, 0, floorY + WALL_HEIGHT - 0.12, -5.74, { collision: false });
  box(`Front crown moulding ${floorY}`, m.brass, 9.5, 0.09, 0.1, 0, floorY + WALL_HEIGHT - 0.12, 5.74, { collision: false });
}

function addLevelLighting(root: THREE.Group, floorY: number, level: number): void {
  const point = new THREE.PointLight(level === 1 ? 0xd0c1a4 : 0xffc98d, 4.4, 9.5, 2);
  point.name = `Floor ${level + 1} practical glow`;
  point.position.set(-0.7, floorY + 2.05, 0.4);
  root.add(point);
  const fixture = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.08, 0.42),
    new THREE.MeshStandardMaterial({ color: 0x9b805f, emissive: 0x66452a, emissiveIntensity: 0.55 }),
  );
  fixture.name = `Floor ${level + 1} ceiling fixture`;
  fixture.position.set(-0.7, floorY + WALL_HEIGHT - 0.08, 0.4);
  fixture.userData.collisionEligible = false;
  root.add(fixture);
}

function addFloorOneInteriorDetails(
  box: (name: string, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, options?: { collision?: boolean; walkable?: boolean; castShadow?: boolean }) => THREE.Mesh,
  root: THREE.Group,
  floorY: number,
  m: Record<string, THREE.Material>,
): void {
  // Room-local practicals keep the existing horror fill while making the
  // first-floor layout legible. These lights do not cast shadows.
  const practicals = [
    { name: 'Kitchen pendant', x: -3.25, z: -3.35, color: 0xffc987, intensity: 8, distance: 6.8 },
    { name: 'Dining pendant', x: 3.15, z: -3.75, color: 0xffd6a1, intensity: 8, distance: 6.6 },
    { name: 'Bathroom wall light', x: -3.15, z: -0.25, color: 0xffd6ae, intensity: 5.5, distance: 4.5 },
    { name: 'Family Room floor lamp', x: -3.15, z: 3.05, color: 0xffc987, intensity: 7, distance: 6.2 },
    { name: 'First floor hall sconce', x: 0.65, z: 1.55, color: 0xffd6a1, intensity: 8, distance: 7.2 },
    { name: 'First floor stair sconce', x: 3.25, z: 1.15, color: 0xffc987, intensity: 7, distance: 6.5 },
  ];

  for (const practical of practicals) {
    const light = new THREE.PointLight(
      practical.color,
      practical.intensity,
      practical.distance,
      2,
    );
    light.name = practical.name;
    light.position.set(practical.x, floorY + 2.02, practical.z);
    light.castShadow = false;
    root.add(light);

    const shade = new THREE.MeshStandardMaterial({
      color: 0x9b805f,
      emissive: practical.color,
      emissiveIntensity: 0.7,
      roughness: 0.8,
    });
    const fixture = box(
      `${practical.name} visible fixture`,
      shade,
      0.32,
      0.09,
      0.32,
      practical.x,
      floorY + 2.34,
      practical.z,
      { collision: false, castShadow: false },
    );
    fixture.receiveShadow = false;
  }

  // Warm edge trim makes room transitions readable when viewed from the hall.
  for (const [name, x, z] of [
    ['Kitchen', -1.55, -2.8],
    ['Dining', 1.55, -2.8],
    ['Bathroom', -1.55, -0.3],
    ['Family Room', -1.55, 3.0],
    ['Stair lower hall', 1.85, 3.25],
    ['Stair upper hall', 1.85, -0.8],
  ] as const) {
    addDoorwayFrame(box, `${name} prototype doorway`, x, z, floorY, m);
  }
}

function furnishKitchen(box: (name: string, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, options?: { collision?: boolean; walkable?: boolean; castShadow?: boolean }) => THREE.Mesh, y: number, m: Record<string, THREE.Material>): void {
  box('Kitchen long cabinet', m.wood, 2.7, 0.9, 0.62, -3.35, y + 0.47, -4.8);
  box('Kitchen stone counter', m.stone, 2.82, 0.1, 0.7, -3.35, y + 0.98, -4.8, { collision: false });
  box('Kitchen island cabinet', m.wood, 0.65, 0.9, 2.8, -4.25, y + 0.47, -3.2);
  box('Kitchen range', m.metal, 0.55, 0.12, 0.62, -3.85, y + 1.04, -4.8);
  box('Kitchen pantry', m.darkWood, 0.82, 2.05, 0.62, -1.98, y + 1.06, -5.15);
  box('Kitchen rug', m.rug, 1.45, 0.025, 1.0, -3.35, y + 0.012, -2.65, { collision: false, castShadow: false });
}

function furnishDining(box: (name: string, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, options?: { collision?: boolean; walkable?: boolean; castShadow?: boolean }) => THREE.Mesh, y: number, m: Record<string, THREE.Material>): void {
  box('Dining table', m.wood, 1.85, 0.14, 1.15, 3.15, y + 0.8, -3.85);
  for (const [x, z] of [[1.95, -3.85], [4.35, -3.85], [3.15, -4.68], [3.15, -3.02]] as const) {
    box('Dining chair seat', m.fabric, 0.45, 0.16, 0.45, x, y + 0.48, z);
    box('Dining chair back', m.wood, 0.45, 0.72, 0.12, x, y + 0.83, z - 0.2);
  }
  box('Dining cabinet', m.darkWood, 1.4, 1.4, 0.42, 4.15, y + 0.72, -5.28);
}

function furnishBathroom(box: (name: string, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, options?: { collision?: boolean; walkable?: boolean; castShadow?: boolean }) => THREE.Mesh, y: number, m: Record<string, THREE.Material>, label: string, x: number, z: number): void {
  box(`${label} bath`, m.stone, 1.45, 0.62, 0.72, x - 0.7, y + 0.33, z - 0.9);
  box(`${label} vanity cabinet`, m.wood, 0.72, 0.82, 0.54, x + 0.75, y + 0.41, z - 0.95);
  box(`${label} basin`, m.metal, 0.6, 0.12, 0.48, x + 0.75, y + 0.86, z - 0.95);
  const toilet = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.46, 10), m.fabric);
  toilet.name = `${label} low-poly toilet`;
  toilet.position.set(x + 0.82, y + 0.25, z + 0.72);
  toilet.userData.collisionEligible = true;
  rootAdd(box, toilet);
}

function furnishLivingRoom(box: (name: string, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, options?: { collision?: boolean; walkable?: boolean; castShadow?: boolean }) => THREE.Mesh, y: number, m: Record<string, THREE.Material>, x: number, z: number, label: string): void {
  box(`${label} sofa`, m.fabric, 2.2, 0.7, 0.86, x, y + 0.42, z);
  box(`${label} sofa back`, m.fabric, 2.2, 0.85, 0.22, x, y + 0.72, z - 0.34);
  box(`${label} coffee table`, m.wood, 1.35, 0.12, 0.72, x + 0.15, y + 0.48, z + 1.25);
  box(`${label} rug`, m.rug, 2.7, 0.025, 2.15, x + 0.1, y + 0.012, z + 0.55, { collision: false, castShadow: false });
  const sideCabinetX = label === 'Ground floor family room' ? x - 1.05 : x - 1.55;
  box(`${label} side cabinet`, m.darkWood, 0.62, 0.72, 0.52, sideCabinetX, y + 0.36, z - 0.3);
  box(`${label} portrait frame`, m.brass, 0.08, 0.78, 0.6, x + 0.25, y + 1.65, z - 1.85, { collision: false });
  box(`${label} portrait canvas`, m.darkWood, 0.035, 0.62, 0.45, x + 0.3, y + 1.65, z - 1.82, { collision: false });
}

function furnishBedroom(box: (name: string, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, options?: { collision?: boolean; walkable?: boolean; castShadow?: boolean }) => THREE.Mesh, y: number, m: Record<string, THREE.Material>, x: number, z: number, name: string, style = 'standard'): void {
  const bedWidth = style === 'compact' ? 1.15 : style === 'suite' ? 1.8 : 1.55;
  const isStairAccessBedroom = name === 'Bedroom C' || name === 'Bedroom E';
  const bedX = name === 'Bedroom C' ? x + 0.6 : name === 'Bedroom E' ? x + 0.7 : x;
  const nightstandX = name === 'Bedroom C'
    ? x + 1.44
    : name === 'Bedroom E'
      ? x + 1.54
      : x - bedWidth * 0.72;
  box(`${name} bed frame`, m.darkWood, bedWidth + 0.16, 0.32, 2.05, bedX, y + 0.22, z);
  box(`${name} mattress`, m.fabric, bedWidth, 0.22, 1.9, bedX, y + 0.49, z);
  box(`${name} headboard`, m.wood, bedWidth + 0.16, 1.0, 0.12, bedX, y + 0.6, z - 0.96);
  box(`${name} nightstand`, m.darkWood, isStairAccessBedroom ? 0.32 : 0.48, 0.62, 0.42, nightstandX, y + 0.31, z - 0.72);
  box(`${name} dresser`, m.wood, 0.82, 1.15, 0.42, x + 1.5, y + 0.58, z - 1.15);
  box(`${name} room rug`, m.rug, 1.2, 0.025, 1.25, x + 0.2, y + 0.014, z + 1.35, { collision: false, castShadow: false });
  if (style === 'start' || style === 'suite') {
    box(`${name} reading chair`, m.fabric, 0.58, 0.72, 0.58, x - 1.15, y + 0.36, z + 1.25);
    // Keep Bedroom A's solid desk clear of the only hallway doorway.
    const deskX = style === 'start' ? x + 0.55 : x + 1.3;
    const deskZ = style === 'start' ? z + 2.25 : z + 1.25;
    box(`${name} writing desk`, m.wood, 1.05, 0.78, 0.5, deskX, y + 0.39, deskZ);
  }
}

function furnishStudy(box: (name: string, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, options?: { collision?: boolean; walkable?: boolean; castShadow?: boolean }) => THREE.Mesh, y: number, m: Record<string, THREE.Material>): void {
  box('Study writing desk', m.wood, 1.65, 0.16, 0.72, -3.15, y + 0.82, 3.75);
  box('Study chair', m.fabric, 0.52, 0.82, 0.52, -3.15, y + 0.42, 4.65);
  for (let shelf = 0; shelf < 3; shelf += 1) {
    box(`Study bookcase ${shelf + 1}`, m.darkWood, 0.52, 1.92, 1.35, -4.45, y + 0.96, 2.4 + shelf * 1.2);
  }
}

function furnishStorage(box: (name: string, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, options?: { collision?: boolean; walkable?: boolean; castShadow?: boolean }) => THREE.Mesh, y: number, m: Record<string, THREE.Material>): void {
  for (let row = 0; row < 3; row += 1) {
    const x = -4.35 + row * 0.8;
    box(`Storage archive shelf ${row + 1}`, m.darkWood, 0.58, 1.9, 1.35, x, y + 0.95, 0.2);
    for (let tier = 0; tier < 3; tier += 1) {
      box(`Storage archive box ${row + 1}-${tier + 1}`, tier === 1 ? m.wood : m.stone, 0.42, 0.32, 0.46,
        x + 0.08, y + 0.5 + tier * 0.58, 0.2 + (tier % 2 ? 0.38 : -0.38), { collision: false });
    }
  }
  box('Storage work table', m.wood, 1.25, 0.14, 0.68, -2.65, y + 0.82, -0.82);
  box('Storage evidence board', m.darkWood, 0.08, 1.0, 1.4, -4.62, y + 1.7, 0.4, { collision: false });
}

function furnishRooftop(box: (name: string, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, options?: { collision?: boolean; walkable?: boolean; castShadow?: boolean }) => THREE.Mesh, y: number, m: Record<string, THREE.Material>): void {
  box('Rooftop lounge sofa', m.fabric, 2.3, 0.68, 0.76, -1.15, y + 0.36, 4.7);
  box('Rooftop lounge sofa back', m.fabric, 2.3, 0.8, 0.18, -1.15, y + 0.68, 4.38);
  box('Rooftop tea table', m.wood, 0.72, 0.42, 0.65, -1.15, y + 0.26, 3.55);
  box('Rooftop bench', m.darkWood, 1.35, 0.58, 0.45, 1.1, y + 0.29, 4.75);
  box('Terrace tile inset', m.stone, 5.8, 0.025, 4.8, -0.6, y + 0.012, -3.1, { collision: false, castShadow: false });
}

function addRooftopPlants(box: (name: string, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, options?: { collision?: boolean; walkable?: boolean; castShadow?: boolean }) => THREE.Mesh, y: number, m: Record<string, THREE.Material>): void {
  for (const [x, z] of [[-4.1, -4.9], [4.0, -4.8], [-4.0, -0.8], [4.0, -0.7], [-3.9, 4.6], [3.9, 4.7]] as const) {
    box('Rooftop stone planter', m.stone, 0.82, 0.42, 0.82, x, y + 0.21, z);
    const plant = new THREE.Mesh(new THREE.IcosahedronGeometry(0.46, 0), m.leaf);
    plant.name = 'Rooftop clipped shrub';
    plant.position.set(x, y + 0.75, z);
    plant.scale.set(1, 1.45, 1);
    plant.userData.collisionEligible = false;
    rootAdd(box, plant);
  }
}

function addRoofParapet(box: (name: string, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, options?: { collision?: boolean; walkable?: boolean; castShadow?: boolean }) => THREE.Mesh, y: number, m: Record<string, THREE.Material>): void {
  for (const side of [-1, 1]) {
    box(`Rooftop parapet cap ${side}`, m.brass, 0.18, 0.08, 11.5, side * 4.78, y + 0.86, 0, { collision: false });
  }
  box('Rooftop back parapet cap', m.brass, 9.5, 0.08, 0.18, 0, y + 0.86, -5.78, { collision: false });
  box('Rooftop front parapet cap', m.brass, 9.5, 0.08, 0.18, 0, y + 0.86, 5.78, { collision: false });
}

function addDoorwayFrame(box: (name: string, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, options?: { collision?: boolean; walkable?: boolean; castShadow?: boolean }) => THREE.Mesh, name: string, x: number, z: number, floorY: number, m: Record<string, THREE.Material>): void {
  // Slim jambs make the 1.24 m openings legible without adding door collision.
  for (const side of [-1, 1]) {
    box(`${name} brass jamb`, m.brass, 0.1, 2.16, 0.06, x, floorY + 1.08, z + side * 0.65, { collision: false });
  }
  box(`${name} lintel`, m.brass, 0.1, 0.08, 1.36, x, floorY + 2.18, z, { collision: false });
}

function addDoor(root: THREE.Group, box: (name: string, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => THREE.Mesh, name: string, x: number, floorY: number, z: number, m: Record<string, THREE.Material>, rotation: number): THREE.Group {
  const door = new THREE.Group();
  door.name = name;
  door.position.set(x, floorY, z);
  door.rotation.y = rotation;
  const leafWidth = name === 'Main Exit Door' ? 1.78 : 1.36;
  const leaf = box(`${name} leaf`, m.wood, leafWidth, 2.18, 0.12, 0, 1.09, 0);
  door.add(leaf);
  const handle = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), m.brass);
  handle.name = `${name} handle`;
  handle.position.set(0.66, 1.02, 0.1);
  handle.userData.collisionEligible = false;
  door.add(handle);
  root.add(door);
  return door;
}

function addClue(root: THREE.Group, name: string, heading: string, text: string, x: number, y: number, z: number, frame: THREE.Material, rotation: number): void {
  const clue = new THREE.Group();
  clue.name = name;
  clue.position.set(x, y, z);
  clue.rotation.y = rotation;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const context = canvas.getContext('2d');
  if (context) {
    context.fillStyle = '#d5c8ac';
    context.fillRect(0, 0, 512, 384);
    context.fillStyle = '#30271e';
    context.textAlign = 'center';
    context.font = 'bold 34px serif';
    context.fillText(heading, 256, 76);
    context.font = 'bold 32px serif';
    if (name === 'Photograph') {
      context.fillStyle = '#5b4c41';
      context.fillRect(92, 190, 328, 164);
      context.fillStyle = '#211c1b';
      for (const [x, y] of [[176, 244], [334, 239], [254, 286]]) {
        context.beginPath();
        context.arc(x, y, 26, 0, Math.PI * 2);
        context.fill();
        context.fillRect(x - 40, y + 26, 80, 354 - y - 26);
      }
      context.fillStyle = '#a88a6c';
      context.fillRect(118, 233, 284, 6);
    }
    if (name === 'Calendar') {
      context.fillStyle = '#801f18';
      context.font = 'bold 104px serif';
      context.fillText('14', 256, 274);
      context.beginPath();
      context.arc(256, 237, 97, 0, Math.PI * 2);
      context.strokeStyle = '#801f18';
      context.lineWidth = 7;
      context.stroke();
      text = '';
    }
    if (name === 'Note') {
      context.fillStyle = '#751f19';
      context.fillText('Jangan balas ketukan itu.', 256, 329, 480);
      context.fillStyle = '#30271e';
    }
    text.split('\n').forEach((line, index) => context.fillText(line, 256, 156 + index * 50, 480));
  }
  const backing = new THREE.Mesh(new THREE.BoxGeometry(0.79, 0.61, 0.075), frame);
  backing.userData.collisionEligible = false;
  clue.add(backing);
  const card = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.54), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(canvas), emissive: 0x302921, roughness: 0.96 }));
  card.position.z = 0.05;
  card.userData.collisionEligible = false;
  clue.add(card);
  root.add(clue);
}

function addKeypad(root: THREE.Group, x: number, y: number, z: number, m: Record<string, THREE.Material>, rotation = -Math.PI / 2): void {
  const keypad = new THREE.Group();
  keypad.name = 'Keypad';
  keypad.position.set(x, y, z);
  keypad.rotation.y = rotation;
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.38, 0.08), m.metal);
  face.name = 'Bedroom keypad face';
  face.userData.collisionEligible = false;
  keypad.add(face);
  root.add(keypad);
}

function addObjective(box: (name: string, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, options?: { collision?: boolean; walkable?: boolean; castShadow?: boolean }) => THREE.Mesh, name: string, x: number, y: number, z: number, mat: THREE.Material, w: number, h: number, d: number): void {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(x, y, z);
  const item = box(`${name} object`, mat, w, h, d, 0, 0, 0, { collision: false });
  group.add(item);
  rootAdd(box, group);
}

function addHideSpot(root: THREE.Group, box: (name: string, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, options?: { collision?: boolean; walkable?: boolean; castShadow?: boolean }) => THREE.Mesh, name: string, x: number, floorY: number, z: number, m: Record<string, THREE.Material>): void {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(x, floorY, z);
  // Build an opaque, solid cabinet shell instead of one monolithic block. The
  // split front leaves a narrow eye slit; the player can see out without
  // relying on transparent materials or disabling the cabinet's collision.
  const part = (partName: string, w: number, h: number, d: number, px: number, py: number, pz: number, mat = m.darkWood) => {
    const mesh = box(`${name} ${partName}`, mat, w, h, d, px, py, pz);
    group.add(mesh);
    return mesh;
  };
  part('left shell', 0.09, 2.05, 0.72, -0.405, 1.025, 0);
  part('right shell', 0.09, 2.05, 0.72, 0.405, 1.025, 0);
  part('back shell', 0.9, 2.05, 0.09, 0, 1.025, -0.315);
  part('top shell', 0.9, 0.08, 0.72, 0, 2.01, 0);
  part('bottom shell', 0.9, 0.08, 0.72, 0, 0.04, 0);
  part('door left stile', 0.09, 1.9, 0.07, -0.405, 1.03, 0.325, m.wood);
  part('door right stile', 0.09, 1.9, 0.07, 0.405, 1.03, 0.325, m.wood);
  part('door upper panel', 0.72, 0.28, 0.07, 0, 1.91, 0.325, m.wood);
  part('door lower panel', 0.72, 1.49, 0.07, 0, 0.805, 0.325, m.wood);
  const trim = new THREE.MeshStandardMaterial({color: 0x674832, emissive: 0x29190f});
  for (const y of [1.55, 1.77]) part('inner lip', 0.72, 0.045, 0.045, 0, y, 0.27, trim);
  part('door seam', 0.022, 1.89, 0.04, 0.18, 1.025, 0.26, trim);
  part('interior shelf', 0.68, 0.035, 0.45, 0, 1.18, -0.02, m.wood);
  part('interior hanging rail', 0.58, 0.035, 0.035, 0, 1.72, -0.12, m.brass);
  group.userData.isHidingSpot = true;
  group.userData.hidePosition = new THREE.Vector3(x, floorY + 1.66, z - 0.03);
  const exitPositions: Record<string, THREE.Vector3> = {
    // Bedroom A's previous +X exit landed inside its bed footprint.
    'Bedroom Wardrobe': new THREE.Vector3(-3.55, floorY + 1.65, -2.65),
    'Hallway Cabinet': new THREE.Vector3(-0.25, floorY + 1.65, 0.6),
    // Exit through the existing Storage/hall opening, clear of the work table.
    'Storage Cover': new THREE.Vector3(-0.2, floorY + 1.65, 0.1),
  };
  group.userData.hideExitPosition = exitPositions[name] ??
    new THREE.Vector3(x + 1, floorY + 1.65, z);
  root.add(group);
}

function addRailing(box: (name: string, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, options?: { collision?: boolean; walkable?: boolean; castShadow?: boolean }) => THREE.Mesh, name: string, x: number, y: number, z: number, length: number, mat: THREE.Material): void {
  box(`${name} lower rail`, mat, length, 0.07, 0.07, x + length / 2, y - 0.3, z, { collision: false });
  box(`${name} top rail`, mat, length, 0.08, 0.08, x + length / 2, y, z, { collision: false });
  for (let index = 0; index <= 4; index += 1) {
    box(`${name} baluster`, mat, 0.045, 0.62, 0.045, x + length * index / 4, y - 0.29, z, { collision: false });
  }
}

function addStairRail(box: (name: string, mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, options?: { collision?: boolean; walkable?: boolean; castShadow?: boolean }) => THREE.Mesh, name: string, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, mat: THREE.Material): void {
  const start = new THREE.Vector3(x0, y0, z0);
  const end = new THREE.Vector3(x1, y1, z1);
  const delta = end.clone().sub(start);
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, delta.length(), 6), mat);
  rail.name = name;
  rail.position.copy(start).add(end).multiplyScalar(0.5);
  rail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  rail.userData.collisionEligible = true;
  rootAdd(box, rail);
}

function makeTileTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const context = canvas.getContext('2d');
  if (context) {
    context.fillStyle = '#56534f';
    context.fillRect(0, 0, 512, 512);
    context.strokeStyle = '#353432';
    context.lineWidth = 3;
    for (let x = 0; x <= 512; x += 64) {
      context.beginPath(); context.moveTo(x, 0); context.lineTo(x, 512); context.stroke();
    }
    for (let y = 0; y <= 512; y += 64) {
      context.beginPath(); context.moveTo(0, y); context.lineTo(512, y); context.stroke();
    }
    context.fillStyle = 'rgba(20,18,17,0.22)';
    for (let index = 0; index < 420; index += 1) {
      const x = (index * 73) % 512;
      const y = (index * 137) % 512;
      context.fillRect(x, y, 2 + index % 4, 1 + index % 3);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 4);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function rootAdd<T extends THREE.Object3D>(box: unknown, object: T): T {
  const root = (box as { __root?: THREE.Group }).__root;
  root?.add(object);
  return object;
}

function createBox(root: THREE.Group, walkable: THREE.Mesh[], collisionMeshes: THREE.Mesh[]) {
  const box = (
    name: string,
    mat: THREE.Material,
    width: number,
    height: number,
    depth: number,
    x: number,
    y: number,
    z: number,
    options: { collision?: boolean; walkable?: boolean; castShadow?: boolean } = {},
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), mat);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.castShadow = options.castShadow ?? height > 0.32;
    mesh.receiveShadow = true;
    mesh.userData.collisionEligible = options.collision ?? true;
    root.add(mesh);
    if (options.collision !== false) collisionMeshes.push(mesh);
    if (options.walkable) walkable.push(mesh);
    return mesh;
  };
  Object.assign(box, { __root: root });

  return box;
}

// The partner GLB has baked rooms and props but no independently usable game nodes.
export function bindPrisonStart(root: THREE.Group): THREE.Object3D[] {
  const box = createBox(root, [], []);
  const wood = new THREE.MeshStandardMaterial({ color: 0x433326, roughness: 0.89 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x565d5b, roughness: 0.55 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xddac61, emissive: 0x442509 });
  const materials = { wood, darkWood: wood, metal, brass };
  const floor = -4.5;
  const spawn = new THREE.Vector3(-17.6, floor + 1.65, -3.55);
  root.userData.playerSpawnPosition = spawn;
  root.userData.checkpoints = { bedroom: spawn.clone(), storage: new THREE.Vector3(0, 6.39, 4.1) };
  root.userData.floorHeights = [floor, 0, 1.27, 4.74];
  root.userData.roomBounds = {
    'Storage Room': { minX: -2.8, maxX: 2.8, minZ: 3.48, maxZ: 6.4, minY: 4.74, maxY: 7.75 },
  };

  // Keep save and puzzle IDs stable while presenting the first door as a cell gate.
  const gate = addDoor(root, box, 'Bedroom Door', -17.61, floor, -1.3, materials, 0);
  gate.userData.isBedroomDoor = gate.userData.locked = true;
  addKeypad(root, -17.61, floor + 1.56, -1.4, materials, Math.PI);
  const keypad = root.getObjectByName('Keypad')!;
  const glow = new THREE.MeshBasicMaterial({ color: 0xb3d8cb });
  for (let key = 0; key < 12; key++) {
    const button = box('Keypad button', glow, 0.038, 0.03, 0.01,
      (key % 3 - 1) * 0.065, 0.065 - Math.floor(key / 3) * 0.061, 0.043, { collision: false });
    keypad.add(button);
  }
  keypad.add(box('Keypad display', glow, 0.17, 0.035, 0.01, 0, 0.137, 0.043, { collision: false }));
  for (const x of [-19.0, -16.44]) {
    const bars = box('Fixed cell bars', metal, 1.34, 3.6, 0.07, x, floor + 1.8, -1.3);
    bars.visible = false;
  }
  addClue(root, 'Note', 'CATATAN TERAKHIR', 'Dua angka terakhir dari tahun.\nLalu tanggal yang ditandai.\nKunci tangga di meja jaga timur.', -19.265, -2.96, -2.5, brass, Math.PI / 2);
  addClue(root, 'Photograph', 'FOTO KELUARGA', 'OKTOBER 1987', -19.265, -2.96, -3.55, brass, Math.PI / 2);
  addClue(root, 'Calendar', 'OKTOBER', 'Tanggal 14 dilingkari', -19.265, -2.96, -4.6, brass, Math.PI / 2);
  box('Cell shelf', wood, 0.52, 0.09, 1.45, -16.16, -3.54, -2.86);
  // The archive crate top is y=5.884.
  addClue(root, 'Caretaker ledger', 'LISTRIK PADAM', 'Sekring terkunci di arsip timur.\nPeriksa lemari ruang makan.', -2.3, 2.81, 6.477, brass, Math.PI);
  const fuse = new THREE.Group();
  fuse.name = 'Fuse';
  fuse.position.set(14.226, 5.943, 3.55);
  const ceramic = new THREE.MeshStandardMaterial({color: 0xe1d4b9, emissive: 0x332511});
  for (const offset of [-0.132, 0, 0.132]) {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.059, 0.059, offset ? 0.064 : 0.21, 16),
      offset ? brass : ceramic);
    body.position.x = offset;
    body.rotation.z = Math.PI / 2;
    fuse.add(body);
  }
  root.add(fuse);
  const key = new THREE.Group();
  key.name = 'Master Key';
  key.position.set(2.1, 5.284, 5.38);
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.067, 0.017, 8, 24), brass);
  bow.position.x = -0.127;
  bow.rotation.x = Math.PI / 2;
  key.add(bow);
  const detail = (parent: THREE.Object3D, material: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) =>
    parent.add(box(parent.name + ' detail', material, w, h, d, x, y, z, { collision: false }));
  detail(key, brass, 0.25, 0.035, 0.035, 0.06, 0, 0);
  for (const x of [0.108, 0.163]) detail(key, brass, 0.031, 0.03, 0.075, x, 0, -0.035);
  key.rotation.y = -0.3;
  root.add(key);
  addObjective(box, 'Fuse Panel', 1.65, 2.75, 6.39, metal, 0.64, 0.9, 0.2);
  const panel = root.getObjectByName('Fuse Panel')!;
  detail(panel, wood, 0.46, 0.52, 0.025, 0, 0, -0.11);
  for (const x of [-0.132, 0, 0.132]) detail(panel, ceramic, 0.053, 0.29, 0.045, x, 0, -0.14);
  detail(panel, new THREE.MeshBasicMaterial({ color: 0xe95b36 }), 0.1, 0.045, 0.028, 0, 0.34, -0.11);
  panel.children[panel.children.length - 1].name = 'Panel indicator';
  // The boundary follows the four brick walls, leaving the iron gate operable.
  for (const [x,z,w,d] of [[0,-34,104,0.68],[-52,0,0.68,68],[52,0,0.68,68],
    [-27.75,34,48.5,0.68],[27.75,34,48.5,0.68]]) {
    box('Estate perimeter', metal,w,2.7,d,x,1.35,z).visible = false;
  }
  for (const x of [-20.05,-15.95]) {
    box('Prison stair parapet', metal,0.5,6,7.9,x,-1.7,9.75).visible = false;
  }
  for (const x of [-1.916, 1.916]) {
    box('Landing guard', metal,0.11,1,3.7,x,5.24,0.05).visible = false;
  }
  for (const z of [-1.8,1.91]) {
    box('Landing guard', metal,3.84,1,0.11,0,5.24,z).visible = false;
  }
  for (const [name, x, y, z, yaw, exitX, exitZ] of [
    ['Bedroom Wardrobe', -16.5, floor, -5.275, 0, -17.4, -4.66],
    ['Supply Locker', 3.6, floor, 4.25, Math.PI, 3.6, 3.1],
    ['Hallway Cabinet', 4.58, 1.269, 3.65, -Math.PI / 2, 3.48, 3.65],
    ['Storage Cover', -4.6, 4.74, 3.45, Math.PI / 2, -3.5, 3.45],
  ] as const) {
    addHideSpot(root, box, name, x, y, z, materials);
    const spot = root.getObjectByName(name)!;
    spot.userData.hideExitPosition = new THREE.Vector3(exitX, y + 1.65, exitZ);
    spot.rotation.y = yaw;
    spot.userData.hideYaw = spot.rotation.y - Math.PI;
    spot.userData.hidePosition = spot.localToWorld(new THREE.Vector3(0, 1.66, -0.03));
  }
  return [gate];
}
