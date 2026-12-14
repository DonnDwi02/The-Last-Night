# TASK 14 — Gameplay Blocker Investigation & Fix

Date: 2026-12-14  
Status: **source fixes implemented; build and headless tests pass; browser verification unavailable**

## Findings and root causes

### A. Bedroom A keypad response

`KeypadUI.submitEntry()` called the existing puzzle/Game callback synchronously. `Game` solved `8714`, hid the door leaf, and removed its collider in that callback; there is no door animation in the active runtime, and the keypad CSS defines no success animation. The visible keypad remained open and kept gameplay input locked for an explicit **900 ms** success timeout. That post-success UI lockout made the interaction feel slow; door unlock itself was not waiting for an animation.

The keypad registered one `keydown` listener on `document`; digit input, Enter, Backspace and Delete were handled there, while keypad buttons had their own click handlers. `event.preventDefault()` is used for Enter to prevent native focused-button activation. The callback is not registered repeatedly during the game loop: the Bedroom Door and separate Keypad each have one interactable, both routed to the same open function. A solved-state guard now makes a second submit attempt a no-op.

**Change:** reduced success close delay to 150 ms, preserving a short confirmation while quickly releasing the input lock. No animation was removed because none was implemented. Code `8714`, wrong-code handling, and the shared callback remain intact.

### B. Confirmed access blockers

1. **Floor 1 lower stair landing was physically sealed.** `L1 front foyer return` built a collidable wall panel across `x=[1.85,4.85]` at `z=3.55` with no opening. That panel crossed the lower stair approach and blocked the player before the first flight. A full runtime capsule test reached the wall and stalled at approximately `z=3.86`.
2. **Floor 2/3 lower stair approaches were covered by bedroom furniture.** Bedroom C and E doorway-to-landing capsule paths intersected their bed/nightstand collision footprints. The pre-fix headless route failed before reaching the lower stair landing. This was a collision obstruction from the runtime furniture meshes, not a door-state or Octree build omission.
3. **Discrete tread side faces stopped ascent.** Each visible box tread was collision eligible, while `Player.followWalkableSurface()` raycast only below the player's center. The capsule met a tread riser before the center ray reached the next tread, so the configured 0.32 m snap allowance could not lift the player over the 0.175 m riser. Stairs were in the Octree and walkable list; the failure came from capsule response to riser geometry and probe placement.

Bedroom A’s existing open-door capsule regression still covers the desk/door route; no additional Bedroom A obstruction was reproduced in this task.

### C. Access and collision corrections

- Opened a 1.24 m span centered on the stair core in the Floor 1 foyer return wall. The rest of the wall remains collidable.
- Shifted only Bedroom C and Bedroom E beds/nightstands to clear their doorway-to-stair approach, keeping the furniture within the declared room bounds. These are prototype runtime coordinates, not a final mansion layout decision.
- Kept visible stair treads, but removed their vertical box faces from capsule collision. Added invisible top-face walkable probes at the visible tread footprints; they use the existing Player walkable-surface following logic.
- Added a 0.38 m forward surface probe limited to named runtime stair treads. It detects the next valid tread within the existing step-up/fall-snap bounds. No global movement speed or gravity changes were made.
- Enabled collision on the existing stair handrail meshes so the visible rails also bound the capsule path. Centerline traversal tests confirm they do not block the stairs.

The active mansion is still a runtime prototype. The mesh/material additions made for the final mansion by the other team were not touched.

## Verification

Added `tests/StairTraversal.test.mjs`, which builds the actual runtime interior, uses the production `Player` and `CollisionSystem`, and runs capsule movement for all three flights upward and downward. For Floor 2 and Floor 3 ascent it first traverses the authored hall/bedroom openings and the furniture approach. This is a headless simulation using fixed input axes; it is not browser or visual proof.

- **Before targeted fixes:** the headless route reproduced the Floor 1 sealed landing and blocked stair approach.
- **After fixes:** `node --test tests/StairTraversal.test.mjs` — PASS; all three stair flights traversed up and down, including the tested Bedroom C/E approach routes.
- `npm run build` — PASS; TypeScript and Vite build succeeded. Bundle advisory: 668.42 kB minified, above 500 kB.
- `npm test` — PASS, 7 files, 0 failures.
- `git diff --check` — PASS.
- No browser executable/automation was available. Visual navigation cues, normal keyboard/pointer controls, live keypad response, enemy pressure during stairs, and final model integration were not tested in a browser.

## Remaining blockers and integration requirements

- The new team's final mansion may replace or bypass `MansionInteriorBuilder`; re-check all findings against that final hierarchy and authored openings. Do not copy prototype coordinates without testing the new geometry.
- Verify that its three flights have continuous accessible landings, stair openings in adjacent floor/ceiling meshes, appropriate capsule collision surfaces, and collidable rails that preserve a safe lane.
- Repeat the New Game → Bedroom A keypad → Floor 1/2/3 route to Fuse/Storage → Main Exit playthrough in a browser after final model integration.
- This headless test exercises straight flights and entry approaches, not lateral edge/fall behavior, visual stair discovery, or enemy navigation. Those remain UNKNOWN.
- No other furniture collision was changed. Reachability of every clue/objective and all remaining rooms is still UNKNOWN; the test does not certify the whole mansion.

## Files changed in TASK 14

- `src/ui/KeypadUI.ts` — shorter success close delay and solved-state submit guard.
- `src/game/Player.ts` — local forward probe for runtime stair treads, using the existing surface-following mechanism.
- `src/world/MansionInteriorBuilder.ts` — Floor 1 stair opening, Bedroom C/E approach clearance, stair tread top surfaces and rail collision. This file also contains prior TASK 04/10/11 changes; those were preserved.
- `tests/StairTraversal.test.mjs` — headless runtime capsule tests for three flights in both directions and the floor 2/3 approach routes.
- `docs/ai/TASK14_GAMEPLAY_BLOCKER_REPORT.md`, `docs/ai/HANDOFF.md`, `docs/ai/DEVELOPMENT_STATUS.md` — findings, test evidence, integration risks and next action.

No GLB, asset, story, GDD, or commit was changed/created.
