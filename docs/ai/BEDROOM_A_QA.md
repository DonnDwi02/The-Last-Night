# Bedroom A Visual & Gameplay QA

Date: 2026-12-13
Scope: verify the TASK 04 writing-desk relocation, hallway clearance, collider consistency, and keypad/progression artifacts.
Changes during QA: documentation only. No source, asset, or design edits were made.

## Environment and method

- Read `AGENTS.md`, `docs/ai/HANDOFF.md`, and `docs/ai/DEVELOPMENT_STATUS.md`.
- Checked for Chromium, Chrome, Firefox, Playwright, Puppeteer, and browser tools. None were available. The game was **not** launched in a browser.
- Reviewed generated Bedroom A coordinates and reran `node --test tests/CollisionSystem.test.mjs tests/Puzzle.test.mjs`.
- The collision test constructs the runtime interior, uses the actual `CollisionSystem` Octree, removes collision from the Bedroom Door to represent the unlocked state, and moves a normal-height (`1.65 m`) player capsule with radius `0.24 m` from the Bedroom A spawn through the hallway opening.

## Results

### Visual inspection — NOT PERFORMED

No browser or renderer was available, so desk appearance, visual integration with Bedroom A, clipping/occlusion, and the rendered width of the opening were not observed. No claim is made that the new placement looks natural in the scene.

Static coordinate check only: `furnishBedroom()` uses the `start` style for Bedroom A at center `(-3.0, -4.7)`. The moved desk is centered at `(-2.45, -2.45)` and measures `1.05 × 0.78 × 0.5 m`, giving footprint `x=[-2.975,-1.925]`, `z=[-2.70,-2.20]`. It is within Bedroom A's declared bounds `x=[-4.85,-1.25]`, `z=[-5.85,-1.55]`. This supports that it is positioned inside the room; it does not establish visual quality.

### Gameplay traversal — PASS IN COLLISION SIMULATION; BROWSER WALK NOT RUN

The regression test passed movement from Bedroom A's configured spawn through the opened Bedroom Door into the hallway using the generated room meshes and actual Octree collision. The doorway is `1.24 m` wide. The player radius is `0.24 m`, leaving a theoretical `0.76 m` center-path interval. The capsule cleared the passage in the test.

This verifies the tested geometry and collision path. It does not exercise pointer lock, live input timing, gravity/surface following, or a visual play session.

### Visual/collision consistency — STATIC + COLLISION TEST PASS

The desk remains a regular `BoxGeometry` created by `box()` and is still `collisionEligible: true`. The Octree is built from that same mesh geometry, so the tested blocking volume corresponds to the desk's generated box. The test confirms this flag and confirms that the desk no longer blocks the door route. Browser inspection of mesh appearance against the collision surface remains unavailable.

### Keypad and progression — STRUCTURE PASS; FULL UI FLOW NOT RUN

The regression test confirms the generated `Keypad`, `Note`, `Photograph`, `Calendar`, `Fuse`, `Master Key`, and `Fuse Panel` objects remain present and that Bedroom Door is initially locked. `Puzzle.test.mjs` passes. Source inspection confirms the successful keypad callback calls the door-unlock path, which hides the door and removes its collision.

The keypad was not operated through the game UI; clue inspection, code entry, and hallway traversal as one live browser sequence remain unverified.

## Test result

Command:

```sh
node --test tests/CollisionSystem.test.mjs tests/Puzzle.test.mjs
```

Result: **PASS**, 2 test files, 0 failures. The collision test includes the Bedroom A doorway regression case.

## Issues found

- **Visual:** UNKNOWN. The relocated desk has not been rendered or inspected in context.
- **Gameplay:** The headless Octree traversal passed. Normal browser controls and full keypad sequence were not exercised, so their live behavior is UNKNOWN.
- **Collision:** No remaining doorway blocker was found in the tested capsule path. The test covered the opened door and one route from the configured spawn.

## Recommended next action

When a browser runtime is available, run the game and complete one visual and interactive pass: inspect the desk from the spawn and doorway, examine all three clues, enter the keypad code, then walk through the opened doorway using normal controls. Capture any visual clipping or live movement discrepancy separately from the passing Octree regression test.
