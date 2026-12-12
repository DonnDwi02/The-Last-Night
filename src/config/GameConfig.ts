export const GAME_CONFIG = {
  camera: {
    fieldOfView: 78,
    near: 0.1,
    far: 100,
    // Bedroom floor (3.54 authored units × 1.25 runtime vertical scale) + eye height.
    initialPosition: { x: 0.45, y: 6.075, z: -0.4 },
  },
  renderer: {
    maxPixelRatio: 1.5,
  },
} as const;
