export const GAME_CONFIG = {
  camera: {
    fieldOfView: 78,
    near: 0.055, // Leave room for the held flashlight inside the player capsule.
    far: 100,
    // GDD CP1: Bedroom spawn.
    initialPosition: { x: -3.55, y: 2.2, z: 2.05 },
  },
  renderer: {
    maxPixelRatio: 1.25,
  },
} as const;
