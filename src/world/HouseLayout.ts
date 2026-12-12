export type HouseRoomId =
  | 'bedroom'
  | 'hallway'
  | 'livingRoom'
  | 'kitchen'
  | 'storageRoom'
  | 'mainExit';

export interface HouseRoomLayout {
  readonly id: HouseRoomId;
  readonly label: string;
  readonly center: { readonly x: number; readonly z: number };
  readonly width: number;
  readonly depth: number;
}

export type HouseWallAxis = 'x' | 'z';

export interface HouseWallLayout {
  /** The wall runs along X or Z. */
  readonly axis: HouseWallAxis;
  /** The fixed coordinate perpendicular to the wall. */
  readonly line: number;
  /** Start and end coordinates along the wall's axis. */
  readonly start: number;
  readonly end: number;
  /** An opening centered along the wall, measured from the world origin. */
  readonly opening?: {
    readonly center: number;
    readonly width: number;
  };
}

/**
 * Greybox dimensions use meters as a working scale. Room bounds meet exactly
 * at shared walls; the wall list below creates each shared wall only once.
 */
export const HOUSE_LAYOUT = {
  roomHeight: 2.8,
  wallThickness: 0.15,
  floorThickness: 0.12,
  doorWidth: 1.2,
  doorHeight: 2.2,
  rooms: [
    {
      id: 'bedroom',
      label: 'Bedroom',
      center: { x: 0, z: 7 },
      width: 6,
      depth: 6,
    },
    {
      id: 'hallway',
      label: 'Hallway',
      center: { x: 0, z: -2 },
      width: 2.4,
      depth: 12,
    },
    {
      id: 'livingRoom',
      label: 'Living Room',
      center: { x: -4.2, z: -1 },
      width: 6,
      depth: 7,
    },
    {
      id: 'kitchen',
      label: 'Kitchen',
      center: { x: 4.2, z: -1 },
      width: 6,
      depth: 7,
    },
    {
      id: 'storageRoom',
      label: 'Storage Room',
      center: { x: 10.2, z: -1 },
      width: 6,
      depth: 7,
    },
    {
      id: 'mainExit',
      label: 'Main Exit',
      center: { x: 0, z: -11 },
      width: 5,
      depth: 6,
    },
  ] satisfies readonly HouseRoomLayout[],
  walls: [
    // Bedroom perimeter; south opening meets the north end of the Hallway.
    { axis: 'x', line: 10, start: -3, end: 3 },
    { axis: 'z', line: -3, start: 4, end: 10 },
    { axis: 'z', line: 3, start: 4, end: 10 },
    { axis: 'x', line: 4, start: -3, end: 3, opening: { center: 0, width: 1.2 } },

    // Hallway side walls; each side opening aligns with its adjoining room.
    {
      axis: 'z',
      line: -1.2,
      start: -8,
      end: 4,
      opening: { center: -1, width: 1.2 },
    },
    {
      axis: 'z',
      line: 1.2,
      start: -8,
      end: 4,
      opening: { center: -1, width: 1.2 },
    },

    // Living Room outer walls. Its east wall is the west Hallway wall above.
    { axis: 'z', line: -7.2, start: -4.5, end: 2.5 },
    { axis: 'x', line: 2.5, start: -7.2, end: -1.2 },
    { axis: 'x', line: -4.5, start: -7.2, end: -1.2 },

    // Kitchen outer walls. Its west wall is the east Hallway wall above;
    // its east wall is the Kitchen–Storage doorway below.
    { axis: 'x', line: 2.5, start: 1.2, end: 7.2 },
    { axis: 'x', line: -4.5, start: 1.2, end: 7.2 },

    // Kitchen–Storage shared wall, created once with a centered doorway.
    {
      axis: 'z',
      line: 7.2,
      start: -4.5,
      end: 2.5,
      opening: { center: -1, width: 1.2 },
    },
    { axis: 'z', line: 13.2, start: -4.5, end: 2.5 },
    { axis: 'x', line: 2.5, start: 7.2, end: 13.2 },
    { axis: 'x', line: -4.5, start: 7.2, end: 13.2 },

    // Main Exit perimeter; north opening meets the south end of the Hallway.
    { axis: 'z', line: -2.5, start: -14, end: -8 },
    { axis: 'z', line: 2.5, start: -14, end: -8 },
    { axis: 'x', line: -14, start: -2.5, end: 2.5 },
    { axis: 'x', line: -8, start: -2.5, end: 2.5, opening: { center: 0, width: 1.2 } },
  ] satisfies readonly HouseWallLayout[],
} as const;
