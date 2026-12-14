# TASK 11 — Bedroom Exit & Keypad Interaction Debug

Date: 2026-12-13  
Status: **code fix implemented and headless checks pass; browser verification unavailable**

## Root cause

The runtime Bedroom A door was registered as an interactable, but the separate `Keypad` group was not. `InteractionSystem` raycasts only registered object roots. In addition, the keypad was mounted behind the closed leaf from the Bedroom A viewpoint, so it was not a useful visible target from the room. The door-leaf callback itself was wired correctly; because the screenshot does not reveal the exact reticle position, camera direction, or interaction distance, I cannot claim that the reported E press on the leaf failed for a specific code-level reason. The concrete defects were that the keypad could not be targeted as its own object and was occluded from the starting side.

The keypad overlay also handled only Escape on the keyboard. It accepted digits and Enter through on-screen buttons, but not keyboard number keys or Enter. That prevented the expected keyboard entry even if the overlay had been opened. Puzzle validation already used the correct fixed code `8714`, and its incorrect-code feedback already existed.

## Position and collision audit

Runtime geometry source (`src/world/MansionInteriorBuilder.ts`):

- Bedroom A spawn: `(-3.55, 4.75, -2.65)`.
- Bedroom A floor: `y=3.1`; eye height is 1.65 m.
- Bedroom Door group: `(-1.25, 3.1, -3.35)`, opening width 1.24 m.
- Original keypad center: `(-1.13, 4.45, -3.35)`. It sat behind the closed door leaf along the line of sight from Bedroom A. It is now at `(-1.38, 4.45, -3.35)`, on the bedroom side of the leaf and facing into the bedroom.
- Door leaf is a child of the registered door group and participates in the runtime Octree. The Keypad face is a separate group/mesh and is visual-only for collision.

The spawn is in the Bedroom A room bounds. The existing doorway route test now walks the player capsule to the door: the closed leaf blocks forward movement; after `removeDoorFromModelCollision(door)` rebuilds the Octree without that leaf, the same route clears into the hall. An additional raycast test builds the actual runtime interior and hits the Keypad from the bedroom side within the configured 2.5 m interaction range.

## Fixes implemented

- `src/core/Game.ts`: registered the runtime Keypad as an interactable and routed it and the Bedroom Door to one shared keypad-opening callback. Both show `Press E to Use Keypad`. The existing solved-puzzle path still opens the door directly.
- `src/world/MansionInteriorBuilder.ts`: moved the keypad from `x=-1.13` to `x=-1.38` so it is visible and raycastable from the room before the door opens. Door and spawn coordinates remain unchanged.
- `src/ui/KeypadUI.ts`: added keyboard digits, Enter submission, Backspace correction, Delete clear, and retained Escape close. The overlay continues to lock gameplay movement while open.
- `src/systems/Puzzle.ts`: added `KeypadEntry.removeLast()` for Backspace. The correct code and puzzle progression are unchanged.
- `tests/Interaction.test.mjs`: added raycast/prompt/callback/range tests, including a test against the actual runtime Bedroom A keypad geometry.
- `tests/Puzzle.test.mjs`: added a digit-correction test.
- `tests/CollisionSystem.test.mjs`: strengthened the runtime doorway test to check the door blocks before its mesh is removed from the Octree and that the player clears the same path afterward.

## Gameplay preservation

The existing `PuzzleSystem` still owns code validation and clue state; code `8714` was not changed. On a correct submission, the existing callback marks the puzzle solved, hides the Bedroom Door leaf, removes its triangles from the model collision Octree, activates the ghost, and closes the keypad after its existing delay. Wrong-code feedback remains `Incorrect Code.` Inventory pickup, clue examination, checkpoint logic, and ghost activation code were not otherwise changed.

## Verification

- `npm run build` — **PASS**. TypeScript and Vite build succeeded. Vite reports the 658.96 kB minified JavaScript bundle above its 500 kB advisory threshold.
- `npm test` — **PASS**, all 4 test files passed.
- Interaction test registers both the actual runtime door and keypad, aims from a camera position on the Bedroom A side, and verifies the visible keypad is hit first within range. It also rejects a target beyond interaction range.
- Collision simulation specifically verifies blocked movement while closed and traversal after removing the door mesh from the collision Octree.
- Puzzle tests verify `8714` succeeds and wrong codes return the incorrect result; the keyboard event handler itself was not exercised in a real DOM/browser.
- Browser check: no Chromium, Chrome, Firefox, Playwright, or browser automation package is installed. **No browser test or visual confirmation is claimed.**

## Manual browser test

1. Run `npm run dev`, open the printed local URL, and click the game canvas to lock the pointer.
2. From Bedroom A spawn, move toward the doorway, align the reticle on the keypad, and get within about 2.5 m. Confirm `Press E to Use Keypad` appears. Also aim at the door leaf and confirm the same prompt.
3. Press `E`; confirm the keypad appears and movement is locked. Type `0000` and press Enter; confirm `Incorrect Code.` appears and the keypad stays open.
4. Press Backspace/Delete to correct/clear entry. Type `8714` and press Enter; confirm the success message, keypad close, and door leaf disappearance.
5. Walk through the doorway into the hallway. Confirm the player passes the former door plane.
6. Confirm the Note, Photograph, and Calendar can still be examined, the Bedroom A items remain in inventory when collected, and the ghost activates on a correct code. Continue to Storage and confirm its checkpoint remains functional if doing a full route.

Because this environment cannot run a browser, keypad display, physical keyboard event delivery, pointer-lock restoration, normal-control movement, and the full clue/inventory/checkpoint/ghost playthrough remain pending manual verification.
