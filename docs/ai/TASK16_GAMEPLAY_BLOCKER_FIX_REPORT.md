# TASK 16 — Critical Gameplay Blocker Reproduction & Fix

Date: 2026-12-14  
Status: **source fixes and headless regressions pass; browser gameplay/visual verification unavailable**

## Scope and verification method

Read `AGENTS.md`, `docs/ai/HANDOFF.md`, `docs/ai/DEVELOPMENT_STATUS.md`, and `docs/ai/TASK14_GAMEPLAY_BLOCKER_REPORT.md`, then traced the active runtime source. Checked for installed browser executables and Playwright/Puppeteer packages; none were found. No screenshot, live browser session, browser console, or runtime visual timing measurement was available. The task's visual/gameplay claims below are separated from the code and headless evidence.

## Confirmed root causes

### 1. Flashlight

- `Controls` already listened for `KeyF` and delivered a single press; that binding was not missing.
- `Game` attached a `SpotLight` and its target under the camera, but never added the camera to the rendered `Scene`. Three.js renders scene descendants, so the detached camera's light hierarchy was not part of scene traversal. This explains why toggling the light could produce no visible beam.
- There was no held flashlight mesh at all. Pickup only hid the world item and added the string ID to inventory. Thus no handheld model could appear after pickup.

### 2. Mansion stairs/navigation

- `MansionInteriorBuilder` did create 42 visible stair tread meshes (14 per flight) plus 42 invisible walk-surface probes. The previous `StairTraversal.test.mjs` directly spawned its capsule at each stair flight/landing; Floor 2/3 approach checks used a south-side test start. It did not walk from Bedroom A, test the upper/north landing approach, or assert visible tread meshes. Passing the prior test therefore did not prove the complete player route or browser visibility.
- The Floor 2 and Floor 3 stair-west screen openings on the north side were centered at `z=-0.8`. The adjacent floor slab's stairwell cut ends at `z=-1.2`, so that doorway opens over the shaft instead of onto the north landing. This broke the Floor 2-to-Floor 1 landing connection. Both north openings are now centered at `z=-1.9`, overlapping the walkable north landing while preserving the existing south opening and stair geometry.
- Source and headless tests cannot prove what the browser camera sees, whether shell occlusion occurs in the rendered GLB, or whether the stair route is visually discoverable. Those remain unverified.

### 3. Hiding

- `addHideSpot()` assigned the Bedroom Wardrobe exit at `x+1`, putting its center at `(-3.35, -4.35)` in the Bedroom A bed footprint. Game copied that position directly to the camera with no collision clearance check.
- The new collision query initially had to account for Three.js `Octree.capsuleIntersect()` returning `false` when clear (not `null`). The production helper now uses the actual `0.24 m` capsule and a small vertical tolerance above floor contact.

### 4. Keypad

- The actual `8714` callback already solved the puzzle, hid the door leaf, and removed its collision synchronously. No door-opening animation or extra door delay existed.
- `KeypadUI` still held gameplay input and pointer lock for the remaining 150 ms success-close timer. That UI lockout could feel like the door had not responded. Correct success now closes the keypad synchronously after the Game callback has updated the door, puzzle, ghost, and success HUD message.

## Fixes implemented

- Added `src/game/FlashlightRig.ts`: a camera-attached low-poly handheld flashlight model, SpotLight, and explicit inventory-owned/toggle state.
- `src/core/Game.ts`: added the camera to the rendered scene graph; show the handheld model after pickup; route F through the rig; restore ownership from loaded inventory; and validate hiding exit positions against the standing capsule before moving the player. If the exit is blocked, the player stays hidden and receives feedback.
- `src/systems/Collision.ts`: added `isModelPositionClear()` using the existing model Octree and capsule dimensions.
- `src/world/MansionInteriorBuilder.ts`: moved Bedroom Wardrobe, Hallway Cabinet, and Storage Cover exits to clear positions; fixed the Floor 2/3 north landing openings. No Bedroom A spawn, room layout, GLB, or gameplay progression was changed.
- `src/ui/KeypadUI.ts`: removed the unnecessary 150 ms success close/input-lock delay; code `8714` and success feedback through the existing Game message remain.
- `tests/GameplayBlockerRegression.test.mjs`: covers held flashlight visibility and beam scene membership, F key press delivery and input-lock behavior, actual capsule clearance of all hiding exits (and collision at the former Bedroom A exit), and synchronous keypad success/door/input response.
- `tests/StairTraversal.test.mjs`: retains all three flights up/down and adds a Bedroom A spawn → unlocked doorway → hallway → north stair landing → Floor 1 descent route; asserts the 42 visible stair tread meshes exist in the runtime builder.

## Tests actually run

- `node --input-type=module -e "import('./tests/GameplayBlockerRegression.test.mjs')"` — **PASS**, 4 tests.
- `node --input-type=module -e "import('./tests/StairTraversal.test.mjs')"` — **PASS**, 2 tests (all three flights up/down plus Bedroom A route). The headless traversal suite takes about 36 seconds.
- `npm run build` — **PASS** (TypeScript + Vite). Vite reports a 670.40 kB minified JS chunk advisory above 500 kB.
- `npm test` — **PASS**, 8 test files, 0 failures.
- `git diff --check` — **PASS**.

The keypad regression measures the synchronous callback/close path in a fake DOM, not wall-clock response in a rendered browser. The stair regression executes production Player/CollisionSystem against runtime geometry but does not render it. The flashlight regression verifies the light and held model are in the scene graph and that the rig toggles; it does not measure rendered illumination.

## Browser verification and unresolved issues

- Browser automation/browser executable was unavailable. No live F key, pickup, flashlight beam, rendered stair visibility, full control traversal, hide/exit, or keypad timing test is claimed.
- A browser review must confirm the held flashlight sits in the intended screen-space position and the SpotLight visibly illuminates surfaces with the active renderer/material settings.
- Visually inspect both stair flights from the Floor 2 hall, verify shell/interior occlusion, and traverse Bedroom A to every floor using normal controls. The measured headless route is not visual proof.
- Repeat hiding entry/exit near each wardrobe/cabinet in the browser and confirm the normal camera capsule resumes movement.
- Verify wrong keypad codes still show feedback and lockout behavior, then enter `8714`; the focused regression exercises correct-code handling only.
- Existing unrelated unknowns remain: final teammate mansion is absent, browser campaign and visual quality are uncertified, and the TASK 13 MVP status remains un-certified.

## Status

Source-level root causes were fixed and targeted plus full automated tests/build pass. Browser acceptance criteria are **not fully verified**; do not mark flashlight render, visual stair discovery, or browser gameplay as passed until a real browser walkthrough is recorded.
