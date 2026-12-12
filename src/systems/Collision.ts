import { HOUSE_LAYOUT, type HouseWallLayout } from '../world/HouseLayout';
import {
  buildWallColliders,
  resolveCircleMovement,
  type Aabb2D,
  type Position2D,
} from './CollisionMath';

const PLAYER_RADIUS = 0.28;
const COLLISION_EPSILON = 1e-6;

export class CollisionSystem {
  private bedroomDoorOpen = false;
  private colliders: Aabb2D[] = [];

  constructor() {
    this.rebuildColliders();
  }

  movePlayer(position: Position2D, deltaX: number, deltaZ: number): Position2D {
    return resolveCircleMovement(
      position,
      deltaX,
      deltaZ,
      PLAYER_RADIUS,
      this.colliders,
    );
  }

  setBedroomDoorOpen(open: boolean): void {
    if (this.bedroomDoorOpen === open) {
      return;
    }
    this.bedroomDoorOpen = open;
    this.rebuildColliders();
  }

  private rebuildColliders(): void {
    this.colliders = buildWallColliders(
      HOUSE_LAYOUT.walls,
      HOUSE_LAYOUT.wallThickness,
      (wall) =>
        this.isMainExitDoor(wall) ||
        (this.isBedroomDoor(wall) && !this.bedroomDoorOpen),
    );
  }

  private isMainExitDoor(wall: HouseWallLayout): boolean {
    const mainExit = HOUSE_LAYOUT.rooms.find((room) => room.id === 'mainExit');
    if (!mainExit || wall.axis !== 'x' || !wall.opening) {
      return false;
    }

    const northWallZ = mainExit.center.z + mainExit.depth / 2;
    return Math.abs(wall.line - northWallZ) < COLLISION_EPSILON;
  }

  private isBedroomDoor(wall: HouseWallLayout): boolean {
    const bedroom = HOUSE_LAYOUT.rooms.find((room) => room.id === 'bedroom');
    if (!bedroom || wall.axis !== 'x' || !wall.opening) {
      return false;
    }

    const southWallZ = bedroom.center.z - bedroom.depth / 2;
    return Math.abs(wall.line - southWallZ) < COLLISION_EPSILON;
  }
}
