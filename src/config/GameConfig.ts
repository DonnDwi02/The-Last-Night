export const GAME_CONFIG = {
  camera: {
    fieldOfView: 75,
    near: 0.1,
    far: 100,
    initialPosition: { x: 0, y: 1.65, z: 7 },
  },
  renderer: {
    maxPixelRatio: 2,
  },
} as const;
