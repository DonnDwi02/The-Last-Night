import * as THREE from 'three';
import { HOUSE_LAYOUT, type HouseWallLayout } from './HouseLayout';

const FLOOR_MATERIAL = new THREE.MeshStandardMaterial({
  color: 0x292825,
  roughness: 1,
});
const WALL_MATERIAL = new THREE.MeshStandardMaterial({
  color: 0x514c44,
  roughness: 0.95,
});
const DOOR_FRAME_MATERIAL = new THREE.MeshStandardMaterial({
  color: 0xa8875e,
  roughness: 0.8,
});
const DOOR_MATERIAL = new THREE.MeshStandardMaterial({
  color: 0x76543b,
  roughness: 0.85,
});
const DOOR_PANEL_MATERIAL = new THREE.MeshStandardMaterial({
  color: 0x96704d,
  roughness: 0.8,
});
const DOOR_HARDWARE_MATERIAL = new THREE.MeshStandardMaterial({
  color: 0xd2b16e,
  metalness: 0.55,
  roughness: 0.4,
});

const FRAME_WIDTH = 0.14;
const FRAME_DEPTH = HOUSE_LAYOUT.wallThickness + 0.08;
const DOOR_THICKNESS = 0.075;
const DOOR_EPSILON = 1e-6;

export class House extends THREE.Group {
  private bedroomDoorLeaf: THREE.Group | undefined;

  constructor() {
    super();
    this.name = 'HouseGreybox';

    this.addFloors();
    this.addWalls();
    this.addDoorways();
    this.addRoomLabels();
  }

  get bedroomDoor(): THREE.Group {
    if (!this.bedroomDoorLeaf) {
      throw new Error('Bedroom door placeholder was not created.');
    }
    return this.bedroomDoorLeaf;
  }

  openBedroomDoor(): void {
    this.bedroomDoor.rotation.y = Math.PI / 2;
    this.bedroomDoor.userData.isOpen = true;
  }

  private addFloors(): void {
    for (const room of HOUSE_LAYOUT.rooms) {
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(
          room.width,
          HOUSE_LAYOUT.floorThickness,
          room.depth,
        ),
        FLOOR_MATERIAL,
      );
      floor.name = `${room.id}-floor`;
      floor.position.set(
        room.center.x,
        -HOUSE_LAYOUT.floorThickness / 2,
        room.center.z,
      );
      floor.receiveShadow = true;
      this.add(floor);
    }
  }

  private addWalls(): void {
    for (const wall of HOUSE_LAYOUT.walls) {
      this.addWall(wall);
    }
  }

  private addDoorways(): void {
    for (const wall of HOUSE_LAYOUT.walls) {
      if (!wall.opening) {
        continue;
      }

      this.addDoorFrame(wall);
      this.addDoorLeaf(wall);
    }
  }

  private addDoorFrame(wall: HouseWallLayout): void {
    const opening = wall.opening;
    if (!opening) {
      return;
    }

    const openingStart = opening.center - opening.width / 2;
    const openingEnd = opening.center + opening.width / 2;
    const alongX = wall.axis === 'x';
    const jambGeometry = alongX
      ? new THREE.BoxGeometry(FRAME_WIDTH, HOUSE_LAYOUT.doorHeight, FRAME_DEPTH)
      : new THREE.BoxGeometry(FRAME_DEPTH, HOUSE_LAYOUT.doorHeight, FRAME_WIDTH);
    const lintelGeometry = alongX
      ? new THREE.BoxGeometry(
          opening.width + FRAME_WIDTH * 2,
          FRAME_WIDTH,
          FRAME_DEPTH,
        )
      : new THREE.BoxGeometry(
          FRAME_DEPTH,
          FRAME_WIDTH,
          opening.width + FRAME_WIDTH * 2,
        );

    for (const edge of [openingStart, openingEnd]) {
      const jamb = new THREE.Mesh(jambGeometry, DOOR_FRAME_MATERIAL);
      jamb.name = `door-frame-jamb-${wall.axis}-${wall.line}-${edge}`;
      jamb.position.set(
        alongX ? edge : wall.line,
        HOUSE_LAYOUT.doorHeight / 2,
        alongX ? wall.line : edge,
      );
      jamb.castShadow = true;
      jamb.receiveShadow = true;
      this.add(jamb);
    }

    const lintel = new THREE.Mesh(lintelGeometry, DOOR_FRAME_MATERIAL);
    lintel.name = `door-frame-lintel-${wall.axis}-${wall.line}`;
    lintel.position.set(
      alongX ? opening.center : wall.line,
      HOUSE_LAYOUT.doorHeight + FRAME_WIDTH / 2,
      alongX ? wall.line : opening.center,
    );
    lintel.castShadow = true;
    lintel.receiveShadow = true;
    this.add(lintel);
  }

  private addDoorLeaf(wall: HouseWallLayout): void {
    const opening = wall.opening;
    if (!opening) {
      return;
    }

    const mainExit = HOUSE_LAYOUT.rooms.find((room) => room.id === 'mainExit');
    const bedroom = HOUSE_LAYOUT.rooms.find((room) => room.id === 'bedroom');
    const isMainExit =
      wall.axis === 'x' &&
      mainExit !== undefined &&
      Math.abs(wall.line - (mainExit.center.z + mainExit.depth / 2)) < DOOR_EPSILON;
    const isBedroomDoor =
      wall.axis === 'x' &&
      bedroom !== undefined &&
      Math.abs(wall.line - (bedroom.center.z - bedroom.depth / 2)) < DOOR_EPSILON;
    const alongX = wall.axis === 'x';
    const leafWidth = opening.width - FRAME_WIDTH * 1.1;
    const hingeInset = (opening.width - leafWidth) / 2;
    const openingStart = opening.center - opening.width / 2;
    const leaf = new THREE.Group();
    leaf.name = isMainExit
      ? 'main-exit-door-closed'
      : isBedroomDoor
        ? 'bedroom-door-closed'
        : `internal-door-open-${wall.axis}-${wall.line}`;
    leaf.userData.doorId = isMainExit ? 'mainExit' : isBedroomDoor ? 'bedroom' : undefined;
    leaf.userData.isOpen = !isMainExit && !isBedroomDoor;

    if (alongX) {
      leaf.position.set(openingStart + hingeInset, 0, wall.line);
      // The Bedroom door starts closed and swings toward the Hallway after unlock.
      leaf.rotation.y = isMainExit || isBedroomDoor ? 0 : Math.PI / 2;
    } else {
      leaf.position.set(wall.line, 0, openingStart + hingeInset);
      // Swing away from the wall: west opens into Living Room; east doors
      // open into Kitchen or Storage Room, leaving the Hallway clear.
      leaf.rotation.y = wall.line < 0 ? Math.PI : 0;
    }

    const doorSlab = new THREE.Mesh(
      new THREE.BoxGeometry(leafWidth, HOUSE_LAYOUT.doorHeight, DOOR_THICKNESS),
      DOOR_MATERIAL,
    );
    doorSlab.name = 'door-placeholder-slab';
    doorSlab.position.set(leafWidth / 2, HOUSE_LAYOUT.doorHeight / 2, 0);
    doorSlab.castShadow = true;
    doorSlab.receiveShadow = true;
    leaf.add(doorSlab);

    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(leafWidth * 0.68, HOUSE_LAYOUT.doorHeight * 0.56, 0.025),
      DOOR_PANEL_MATERIAL,
    );
    panel.name = 'door-placeholder-panel';
    panel.position.set(
      leafWidth / 2,
      HOUSE_LAYOUT.doorHeight * 0.54,
      DOOR_THICKNESS / 2 + 0.0125,
    );
    leaf.add(panel);

    const handle = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 12, 8),
      DOOR_HARDWARE_MATERIAL,
    );
    handle.name = 'door-placeholder-handle';
    handle.position.set(
      leafWidth * 0.82,
      HOUSE_LAYOUT.doorHeight * 0.48,
      DOOR_THICKNESS / 2 + 0.055,
    );
    leaf.add(handle);

    this.add(leaf);
    if (isBedroomDoor) {
      this.bedroomDoorLeaf = leaf;
    }
  }

  private addWall(wall: HouseWallLayout): void {
    const opening = wall.opening;
    if (!opening) {
      this.addWallSegment(wall, wall.start, wall.end, 0, HOUSE_LAYOUT.roomHeight);
      return;
    }

    const openingStart = opening.center - opening.width / 2;
    const openingEnd = opening.center + opening.width / 2;
    const epsilon = 1e-6;

    if (openingStart < wall.start - epsilon || openingEnd > wall.end + epsilon) {
      throw new Error(`Door opening is outside its wall: ${JSON.stringify(wall)}`);
    }

    this.addWallSegment(wall, wall.start, openingStart, 0, HOUSE_LAYOUT.roomHeight);
    this.addWallSegment(wall, openingEnd, wall.end, 0, HOUSE_LAYOUT.roomHeight);
    this.addWallSegment(
      wall,
      openingStart,
      openingEnd,
      HOUSE_LAYOUT.doorHeight,
      HOUSE_LAYOUT.roomHeight - HOUSE_LAYOUT.doorHeight,
    );
  }

  private addWallSegment(
    wall: HouseWallLayout,
    start: number,
    end: number,
    bottom: number,
    height: number,
  ): void {
    if (end - start <= 1e-6 || height <= 1e-6) {
      return;
    }

    const length = end - start;
    const alongX = wall.axis === 'x';
    const geometry = alongX
      ? new THREE.BoxGeometry(length, height, HOUSE_LAYOUT.wallThickness)
      : new THREE.BoxGeometry(HOUSE_LAYOUT.wallThickness, height, length);
    const segment = new THREE.Mesh(geometry, WALL_MATERIAL);
    segment.name = `wall-${wall.axis}-${wall.line}-${start}-${end}`;
    segment.position.set(
      alongX ? (start + end) / 2 : wall.line,
      bottom + height / 2,
      alongX ? wall.line : (start + end) / 2,
    );
    segment.castShadow = true;
    segment.receiveShadow = true;
    this.add(segment);
  }

  private addRoomLabels(): void {
    for (const room of HOUSE_LAYOUT.rooms) {
      const label = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.12, 0.8),
        new THREE.MeshStandardMaterial({
          color: room.id === 'bedroom' ? 0x8b7452 : 0x68645d,
          roughness: 1,
        }),
      );
      label.name = `${room.id}-landmark`;
      label.position.set(room.center.x, 0.08, room.center.z);
      this.add(label);
    }
  }
}
