export interface Position2D {
  readonly x: number;
  readonly z: number;
}

export interface Aabb2D {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface WallDefinition {
  readonly axis: 'x' | 'z';
  readonly line: number;
  readonly start: number;
  readonly end: number;
  readonly opening?: {
    readonly center: number;
    readonly width: number;
  };
}

export function buildWallColliders(
  walls: readonly WallDefinition[],
  wallThickness: number,
  isDoorClosed: (wall: WallDefinition) => boolean,
): Aabb2D[] {
  const colliders: Aabb2D[] = [];
  const halfThickness = wallThickness / 2;

  const addSegment = (wall: WallDefinition, start: number, end: number): void => {
    if (end <= start) {
      return;
    }

    colliders.push(
      wall.axis === 'x'
        ? {
            minX: start,
            maxX: end,
            minZ: wall.line - halfThickness,
            maxZ: wall.line + halfThickness,
          }
        : {
            minX: wall.line - halfThickness,
            maxX: wall.line + halfThickness,
            minZ: start,
            maxZ: end,
          },
    );
  };

  for (const wall of walls) {
    const opening = wall.opening;
    if (!opening) {
      addSegment(wall, wall.start, wall.end);
      continue;
    }

    const openingStart = opening.center - opening.width / 2;
    const openingEnd = opening.center + opening.width / 2;
    addSegment(wall, wall.start, openingStart);
    addSegment(wall, openingEnd, wall.end);

    if (isDoorClosed(wall)) {
      addSegment(wall, openingStart, openingEnd);
    }
  }

  return colliders;
}

export function circleIntersectsAabb(
  position: Position2D,
  radius: number,
  box: Aabb2D,
): boolean {
  const closestX = Math.max(box.minX, Math.min(position.x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(position.z, box.maxZ));
  const offsetX = position.x - closestX;
  const offsetZ = position.z - closestZ;

  return offsetX * offsetX + offsetZ * offsetZ < radius * radius;
}

export function resolveCircleMovement(
  start: Position2D,
  deltaX: number,
  deltaZ: number,
  radius: number,
  colliders: readonly Aabb2D[],
): Position2D {
  const maxStep = Math.max(radius * 0.5, 0.01);
  const stepCount = Math.max(
    1,
    Math.ceil(Math.max(Math.abs(deltaX), Math.abs(deltaZ)) / maxStep),
  );
  const stepX = deltaX / stepCount;
  const stepZ = deltaZ / stepCount;
  let x = start.x;
  let z = start.z;

  for (let step = 0; step < stepCount; step += 1) {
    const nextX = { x: x + stepX, z };
    if (!colliders.some((box) => circleIntersectsAabb(nextX, radius, box))) {
      x = nextX.x;
    }

    const nextZ = { x, z: z + stepZ };
    if (!colliders.some((box) => circleIntersectsAabb(nextZ, radius, box))) {
      z = nextZ.z;
    }
  }

  return { x, z };
}
