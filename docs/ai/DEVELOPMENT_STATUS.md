# Development Status — The Last Night

Last updated: 2026-12-15

## In progress — Indonesian UI, minimap key hints, Child Slendrina patrol

- Player-facing UI and clue-card copy are localized to Indonesian while game/save IDs remain unchanged. The minimap now shows approximate, floor-specific search zones for the Basement Key, each L2 room key, and Master Key; collected markers are filtered by saved key/inventory state.
- Child Slendrina's B1 patrol now covers the full cell corridor through a stair-corner waypoint offset from the gate centerline. Three brief rests are placed away from the Basement Key search zone and gate opening; detection continues during rests and GuardPath collision checks are retained. A dropped Master Key's broad minimap zone follows the dropped item; Load restores its authored location.
- Validation: production build passes (Vite main bundle advisory), automated tests pass 11/11, and `git diff --check` passes. Browser confirmed B1 map/marker rendering and keypad unlock using a synthetic pointer-lock shim. Native Pointer Lock is unavailable in the embedded browser, so a continuous browser-controlled Escape ending and live L1/L2 post-pickup/save-load map playthrough remain UNKNOWN. Details in [handoff](./HANDOFF.md).
- Next: desktop browser run with native Pointer Lock, verify all key hint state changes through Save/Load, and complete Escape to ending.

## Gameplay refinement · 15 December 2026

Two guards now use ground probes and capsule collision. Husband covers L2, L1 and the yard. B1 stair gate, three locked rooms, key ring, relocated pickups, porch support, sprint stepping, darker lighting and footfalls are in place. Build and 40 tests passed. Assisted Chrome reached Escape after Save, reload, Load and L2 respawn. See [QA and screenshots](REFINEMENT_QA.md) for coverage, the bundle warning and manual checks still outstanding.

## Fix — gamepad focus recovery, 2026-12-15

- Reset held gamepad buttons and navigation state when the page loses focus or Gamepad API access fails, and surface API exceptions in the console. Keypad focus cleanup now tolerates lightweight DOM mocks.
- Build passes; focused controller/keypad tests pass 6/6. Full suite is 38/39 due to the existing Ghost position assertion in `tests/Prison.test.mjs`. No physical controller test.
- See [HANDOFF.md](./HANDOFF.md) for verified scope and next steps. Committed locally on `mekanik/game`; not pushed.

## Current — archive puzzle and Escape QA, 2026-12-15

[Audit and eight Chromium captures](ARCHIVE_GAMEPLAY_QA.md) · [Roadmap](ROADMAP.md)

- B1 prison → 8714 → courtyard → L1 → red chair on L2 landing → Master Key → upper east study → locked archive → Fuse on crate → L1 panel → courtyard gate. Kitchen optional. Both archive entrances require the existing key from outside. Earlier saves keep collected items. D4 and its B2 branch are disabled at runtime. Artist GLB unchanged.
- 25 hinged room doors with moving collision, relocated L1 hiding cabinet, four slots with persisted selection, adjusted flashlight, proximity-based lamp dips and audio, loading preview from WebGL. The cell gate and ending still use one-shot interactions.
- Chromium reached Escape with all four items and three lives, including denial before collecting the key, opening and closing the study, same-page Save/Load and two Ghost warnings. Assisted aiming, simulated pointer lock, fixed steps and skipped intermediate renders. Separate position tests confirmed B2 fallback and L1 locker entry, exit and movement. See report for interrupted attempts and coverage.
- Verified with `npm run build`, `npm test` (9 files passed), and `git diff --check`. Vite still warns about the main bundle exceeding 500 kB.
- Next run `npm run dev` and record manual Escape via the other archive entrance with a chase and a reload. Full prop clearance, audio balance and target hardware performance remain UNKNOWN. Release awaits Director review.

## Previous — mansion access and Escape, 2026-12-15

- [Audit, evidence and verification](MANSION_ACCESS_QA.md) · [Roadmap](ROADMAP.md). Active GLB unchanged. Corrected clue frames, handheld pickups, bathroom cabinet and collision filters. Removed runtime yard door. Main Exit Door now binds the artist's iron gate at z 34. Added 25 sliding doors and saved open state. Archive requires Master Key from outside and is optional. Kitchen remains optional. Master Key is on the L2 red chair. Fuse is beside the L1 console plant.
- Build, 9 test files and diff check passed. Chromium completed two automated Escape runs, including one page reload at CP2. Assisted camera, simulated pointer lock and skipped intermediate rendering limit these results. Separate WebGL captures show the new objects and door states. No release certification.
- Changed src/core/Game.ts, src/systems/{Ambience,Collision,GameSave,GhostAI,Interaction}.ts, src/world/{MansionAccess,MansionAtmosphere,MansionInteriorBuilder,MansionModelLoader,Scene}.ts, tests/{CollisionSystem,GameSave,GameplayBlockerRegression,Interaction,Prison,StairTraversal}.test.mjs, MANSION_ACCESS_QA, screenshots/access, ROADMAP, HANDOFF and DEVELOPMENT_STATUS. No commit.
- Next run `npm run dev` and record a manual key-first Escape including side rooms, archive, Ghost chase and reload. B2, thin decorative meshes, rail edges, audio quality and device FPS remain open. Verify with `npm run build`, `npm test` and `git diff --check`.

## Previous — Play Mode camera and gameplay audit

See [audit and before/after evidence](PLAY_MODE_AUDIT.md) and [roadmap](ROADMAP.md). Pre-load mouse input could leave roll in the XYZ camera after spawn and invalidate pitch on Save. Player now uses YXZ, resets the full view and moves by yaw. Also updated pointer capture, recovery below the map, Ghost pursuit and hiding, lamp transitions, latch audio and UI.

Build, 9 test files and diff check passed. Chromium with normal frames and automated input reached the corridor from the cell via 8714. Assisted tests covered Save/Load in-page, three hiding places and respawn. Full Escape, rapid mouse recapture, B2, side collisions, real chase, audio and device performance remain open. Next run `npm run dev` and record the complete route from spawn via B1 crossing to the courtyard, L1, L2 and Escape, then repeat with reload. Verify using `npm run build`, `npm test` and `git diff --check`.

Changed in this audit — src/core/Game.ts, src/game/{Player,Controls}.ts, src/systems/{GhostAI,Ambience}.ts, src/world/MansionAtmosphere.ts, src/ui/InteractionPrompt.ts, src/style.css, tests/{GameplayBlockerRegression,StairTraversal,Prison}.test.mjs, PLAY_MODE_AUDIT, ROADMAP, HANDOFF, DEVELOPMENT_STATUS and screenshots/upright. Existing uncommitted prison integration retained. No GLB or GDD changes. No commit.

## Previous project phase — prison start and atmosphere

- Partner GLB active. MC starts in a B1 cell. Local flicker, fog, cold moonlight, Web Audio and progression bindings implemented. Placement remains provisional pending artist and Director review.
- Build, 9 test files and diff check passed. Chromium evidence covers assisted views, flashlight, keypad, same-page Save/Load and Escape. Full manual playthrough, chase, all optional spaces and subjective audio quality remain UNKNOWN.
- See [integration and QA report](TASK16_1_GAMEPLAY_REFINEMENT_REPORT.md) and [current roadmap](ROADMAP.md). Next, record an unassisted run from the cell to the courtyard and mansion.

## Historical status through TASK 16

## TASK 16 — Critical Gameplay Blocker Investigation & Fix

- **Status:** source fixes, targeted regressions, build, and full tests pass; browser acceptance remains UNKNOWN.
- Flashlight: `Controls` already delivered `KeyF`; the actual failure was the camera-mounted SpotLight hierarchy not being attached to the rendered scene, plus no first-person flashlight model existed. Added `FlashlightRig`, put the camera in the scene graph, show the model when owned, and keep the beam toggled by F. Inventory restore sets ownership; flashlight on/off remains transient.
- Stairs: prior tests started directly on stair flights and did not cover Bedroom A or the north landing approach. `MansionInteriorBuilder` Floor 2/3 north stair screen openings at `z=-0.8` faced the shaft cut; shifted them to `z=-1.9` on the walkable north landing. Added visible-tread count and Bedroom A → hallway → north landing → Floor 1 descent coverage. Browser visibility/discovery remains unverified.
- Hiding: Bedroom Wardrobe exit used `x+1` and landed in the bed. Repositioned all three current hiding exits and added `CollisionSystem.isModelPositionClear()` against the production player capsule. A blocked exit keeps player hidden and reports feedback. Old Bedroom A position is tested as blocked; all new positions are tested clear.
- Keypad: door unlock, puzzle update, and collision removal were already synchronous; only the 150 ms success-close/input lock delayed player control. Success now closes synchronously; `8714` and feedback through the existing Game message are preserved.
- Files changed for TASK 16: `src/game/FlashlightRig.ts`, `src/core/Game.ts`, `src/systems/Collision.ts`, `src/world/MansionInteriorBuilder.ts`, `src/ui/KeypadUI.ts`, `tests/GameplayBlockerRegression.test.mjs`, `tests/StairTraversal.test.mjs`, this report, HANDOFF, and DEVELOPMENT_STATUS.
- Verification: `npm run build` PASS (670.40 kB chunk-size advisory); `npm test` PASS (8 files, 0 failures); `git diff --check` PASS. Targeted flashlight/hide/keypad tests and headless stair route/traversal passed.
- No browser automation or browser executable was available. Actual rendered flashlight beam/model placement, in-browser stair visibility and controls, live keypad response, and hiding movement remain unverified. No commit created.
- Report: `docs/ai/TASK16_GAMEPLAY_BLOCKER_FIX_REPORT.md`.
- **Next:** complete the manual browser walkthrough detailed in TASK16 report, recording screenshots and console state before declaring gameplay blockers resolved in browser.

## TASK 15 — Final Mansion GLB Integration Readiness

- **Status:** documentation complete; final GLB absent and not integrated.
- Audited `MansionModelLoader.ts`, `Scene.ts`, `MansionInteriorBuilder.ts`, `Collision.ts`, `Player.ts`, `Interaction.ts`, gameplay registration in `Game.ts`, current GLB paths, and relevant GDD/runtime contract.
- Added `docs/ai/FINAL_MANSION_INTEGRATION_GUIDE.md` and `docs/ai/BLENDER_EXPORT_CHECKLIST.md`; updated HANDOFF.
- Repository contains only the active legacy GLB `public/assets/models/files/The_Last_Night_Mansion_HD.glb` at 14,730,708 bytes. Its loader branch applies asset-specific scale/offset and exterior adaptation; the playable interior is built at runtime. Final model path, transforms, hierarchy, bounds, rooms, openings, anchor markers, and completeness are UNKNOWN.
- Current code recognizes legacy names and `userData` contracts; a general `ANCHOR_*` resolver is not present. Recommended marker names are future integration requirements, not implemented features.
- No source, asset, collision, movement, or gameplay changes were made. No commit was created. Build and tests were not run because this task changed documentation only; `git diff --check` passes.
- **Next:** when the final file is delivered, add it separately from the legacy GLB and measure hierarchy, transforms, bounds, floor elevations, openings, and marker completeness before selecting an integration strategy.

## Project phase at TASK 16

TASK 16 source blockers addressed and automated checks pass; final MVP status remains **NOT PLAYABLE / not certified** from TASK 13 until browser playthrough and final-mansion integration. Actual flashlight render, visual stair access, normal browser controls, campaign, and final teammate mansion remain unverified.

## TASK 14 status — Gameplay Blocker Investigation & Fix

- Root cause for the slow-feeling keypad: the Bedroom Door callback already unlocked synchronously and no door animation existed, but the keypad remained open/input-locked 900 ms after success. Reduced this confirmation delay to 150 ms; added a guard against submissions once solved. `8714` and callback flow are unchanged.
- Confirmed stair blockers: the collidable Floor 1 foyer-return wall sealed the lower landing; Bedroom C/E beds and nightstands intersected the lower landing approach; full box tread risers stopped the capsule before the existing surface snap could reach the next tread.
- `src/world/MansionInteriorBuilder.ts`: cut a 1.24 m lower stair opening in the Floor 1 wall; shifted Bedroom C/E bed/nightstand footprints within their room bounds; kept visible treads but excluded box sides from capsule collision and added top-face walkable probes; made existing stair rails collision eligible.
- `src/game/Player.ts`: added a 0.38 m forward probe limited to stair top surfaces, using existing walkable-surface following and step/fall bounds. No global movement speed/gravity change or new movement system.
- `tests/StairTraversal.test.mjs`: builds runtime interior and runs production Player/CollisionSystem capsule traversal; all three flights pass up and down. Floor 2/3 ascent also traverses authored hall and bedroom openings into the lower landing.
- Verification: `npm run build` PASS (668.42 kB Vite advisory), `npm test` PASS (7 files, 0 failures), `git diff --check` PASS. Browser visual/gameplay checks unavailable.
- No GLB or final-team mansion asset was modified. Revalidate these local prototype adjustments against the final mansion; do not carry coordinates across without testing.
- Full report: `docs/ai/TASK14_GAMEPLAY_BLOCKER_REPORT.md`.

## Previous QA status — TASK 13 Final QA & Playable Demo

- Audited movement, collision, interaction, mansion/floors, keypad/clues, inventory/items, flashlight/stun, Ghost AI/hiding, Fuse/Key/panel/exit, checkpoint/respawn, save/load/New Game, and Escape ending using source plus available prior reports and GDD v5.0.
- No source/gameplay change was made: no bug was proven at sufficient confidence to justify a Task 13 fix. No assets/configuration were changed.
- Progression is supported by source and focused tests, but a complete `New Game → Escape` session was not run. Three stair traversals, reachability of the objectives, live UI/input, checkpoint behavior, and ending rendering remain unverified.
- Confirmed GDD gap: the app starts directly into gameplay and has no dedicated six-slot inventory UI/I or Tab panel. Inventory currently appears as text in the HUD. GDD also specifies difficulty selection; it is not exposed in the active UI.
- Save/load tests exercise schema/store using in-memory storage, not actual browser localStorage reload or applying data to a live Game instance. Corrupt/old-version rejection is unit-tested.
- No browser executable/automation package was available; no screenshot, console review, FPS, load-time, or visual QA result is claimed. Prior exterior preview is not a runtime screenshot.
- `npm run build` — PASS; Vite warns that the 667.60 kB minified chunk exceeds the 500 kB advisory threshold.
- `npm test` — PASS; 6 test files, 0 failures.
- `git diff --check` — PASS.
- Detailed evidence, limits, and manual acceptance sequence: `docs/ai/TASK13_FINAL_QA_REPORT.md`.

## Previous implementation status — TASK 12

TASK 12 — Ending System & Save/Load implemented; browser UI/reload verification pending.

### Audit findings and implementation

- No prior save layer or reusable ending system existed. `Game` already held inventory, Fuse status, lives, checkpoint, and an inline Escape overlay/callback. `PuzzleSystem` exported solved/clue progress; door and collision state lived in runtime Three.js objects.
- GDD v5.0 section 3.3 specifies one main MVP ending and explicitly excludes multiple endings. No alternate trigger/story condition is present in the runtime. Only Escape was implemented; alternate ending remains subject to Game Director approval.
- `src/systems/Ending.ts`: one-way, idempotent Escape result requiring Fuse and Master Key.
- `src/systems/GameSave.ts`: version 1 schema under `the-last-night.save`; localStorage access is guarded; JSON, version, ranges, inventory IDs, progression consistency, door state, and Escape requirements are validated before restore.
- HUD now provides Save, Load, New Game. Save is manual except for a single write when Escape completes. Load is explicit, not automatic. New Game confirms, clears the key, and reloads.
- Persisted plain data: safe player position/rotation, inventory, Fuse/Master Key, difficulty, keypad solved/clues/attempt count, checkpoint ID, lives, stun charges, both door states, ending status, version, and timestamp. Checkpoint IDs map back to current runtime vectors. No Three.js objects are serialized.
- Position restores only if not hiding, inside mansion bounds, and raycast finds a walkable floor/stair surface; otherwise player returns to the selected checkpoint. Loading resets transient movement and AI; ghost active state derives from puzzle solved status. Door and collision meshes are restored through existing systems.
- Corrupt/unsupported saves return UI feedback without mutating game state. Temporary keypad buffer, active lockout duration, hiding state, flashlight toggle, and transient AI state are intentionally not persisted.

### Verification

- `npm run build` — PASS. Vite emitted the 667.60 kB minified bundle advisory above 500 kB.
- `npm test` — PASS, all 6 test files.
- `git diff --check` — PASS.
- Save tests write to an in-memory storage adapter and load with a new store instance; they check inventory, objectives, puzzle/clues/attempts, checkpoint, door and ending data. They also test malformed JSON, unsupported schema, inconsistent ownership, unsafe coordinates, unavailable storage, and clear.
- Ending tests reject incomplete exit requirements and confirm completion cannot repeat. Door collision tests cover restoring blocking after the door was opened.
- No browser executable or automation package is installed. Actual localStorage across page reload, HUD button use, Game state application, ending overlay, and normal-control progression remain unverified manually.

### Manual verification

Follow `docs/ai/TASK12_ENDING_SAVE_REPORT.md`: save progress, change state, reload and Load; confirm inventory/puzzle/checkpoint/Fuse/Key/door restoration; inject corrupt and version-0 saves in DevTools; satisfy exit requirements and verify one-time Escape, frozen gameplay, ending restore, and New Game clearing. This browser sequence is pending.

## Previous task status

TASK 11 — Bedroom Exit & Keypad Interaction Debug implemented; browser verification pending.

### Root cause and changes

- The active loader supplied a separate runtime `Keypad` group, but `Game.registerModelInteractions()` registered only doors. Interaction raycasts only registered object roots. The keypad was also mounted at `x=-1.13`, behind the closed leaf from Bedroom A's viewpoint. The door-leaf callback was wired; the screenshot does not prove whether the reticle was on the leaf and in range, so the exact reported failed press cannot be reproduced without browser input.
- `KeypadUI` handled Escape but had no keyboard digit or Enter handling. Numeric entry and submission were available only through its on-screen buttons.
- `src/core/Game.ts` now registers the Keypad group and routes both Keypad and Bedroom Door interaction to the existing keypad/puzzle callback. Both targets show `Press E to Use Keypad`. `src/world/MansionInteriorBuilder.ts` moves the keypad to `x=-1.38`, on the bedroom side of the leaf, to make it visible and targetable before unlock.
- `src/ui/KeypadUI.ts` now accepts numeric keys, Enter, Backspace, Delete, and Escape while open. `src/systems/Puzzle.ts` adds `KeypadEntry.removeLast()` for Backspace.
- Puzzle code `8714`, invalid-code feedback, clue/inventory/checkpoint logic, ghost activation callback, door-opening callback, and collision implementation were preserved.
- Bedroom A runtime coordinates: spawn `(-3.55,4.75,-2.65)`, door group `(-1.25,3.1,-3.35)`, keypad moved from `(-1.13,4.45,-3.35)` to `(-1.38,4.45,-3.35)`. The door collider is the door mesh in the model Octree and is removed through the existing `removeDoorFromModelCollision()` path after correct entry.

### Verification

- `npm run build` — PASS. Vite emitted the 658.96 kB minified bundle advisory above 500 kB.
- `npm test` — PASS, all 4 test files.
- `tests/Interaction.test.mjs` raycasts the actual built Bedroom A keypad from the bedroom side within interaction range, verifies its prompt/callback, and checks out-of-range behavior.
- `tests/CollisionSystem.test.mjs` moves a capsule from Bedroom A, verifies the closed door blocks it, removes the door from the model Octree, and verifies it can then clear the doorway.
- Puzzle tests confirm `8714` and incorrect-code handling. No browser automation package or Chromium/Chrome/Firefox executable is installed; keyboard events, rendered modal, and a full normal-control playthrough remain unverified.

### Manual verification still required

Run `npm run dev`; click the canvas to lock the pointer, approach and target the keypad, press E, enter `0000` and confirm incorrect feedback, then enter `8714` and confirm success, door opening, and hallway traversal. Also verify clues, items, ghost activation, checkpoint, and pointer/movement behavior. Exact steps: `docs/ai/TASK11_INTERACTION_DEBUG_REPORT.md`.

## Previous task status

TASK 10 — Lighting overhaul and Floor 1 visual prototype implemented; browser visual and gameplay sign-off pending.

### Changes

- `src/world/Scene.ts`: raised hemisphere fill from 1.25 to 1.4 with a more neutral sky tint; reduced directional moonlight intensity from 2.1 to 1.25 and widened its shadow camera bounds. This keeps the global fill readable while local practicals define room zones.
- `src/core/Renderer.ts`: raised ACES exposure from 1.12 to 1.2.
- `src/core/Game.ts`: flashlight intensity/range changed from 26/15 to 32/17, with a narrower beam and slightly higher penumbra. Toggle and inventory gating are unchanged.
- `src/world/MansionInteriorBuilder.ts`: kept the existing one-practical-per-floor system and added six non-shadow-casting PointLights with visible fixtures on Floor 1 (Kitchen, Dining, Bathroom, Family Room, hall, stair). Extended the existing brass jamb/lintel treatment from Kitchen and Dining openings to Bathroom, Family Room, and both stair-hall openings. Moved the Kitchen island 0.17 m away from the west wall; shifted Dining chairs to reduce overlap with table/adjacent chairs; moved only the Floor 1 Family Room side cabinet inward. The file also contains the earlier Bedroom A fix, which predates TASK 10.
- Kitchen remains optional story/exploration content; no Storage gate or progression change was introduced. Floors 2–4 room geometry/furniture was not redesigned. GLB and object IDs were not changed.

### Verification

- `npm run build` — PASS. Vite reports the 658.30 kB minified JavaScript chunk exceeds its 500 kB advisory threshold.
- `npm test` — PASS, 3 files / 3 tests / 0 failures.
- `git diff --check` — PASS.
- Browser availability check — no Chromium, Chrome, Firefox, Playwright, or installed browser automation package found. No runtime render, screenshot, room traversal, flashlight comparison, or visual success is claimed.

### Unresolved

- Actual readability of rooms, fixtures, door frames, and flashlight off/on must be inspected in a browser. No BEFORE capture is available in this task workspace, and no AFTER screenshot could be captured.
- Runtime window openings remain unresolved; this task retained the existing perimeter construction. Visual alignment with the exterior shell, stair traversal, and target-device frame time remain UNKNOWN.
- The six extra first-floor point lights do not cast shadows, but their GPU/browser cost has not been profiled.

## Previous verified task status

TASK 04 — Fix Bedroom A hallway blockage: implemented and verified through build, focused tests, and an in-memory traversal simulation using generated mansion geometry and the actual `CollisionSystem` Octree.

### Change

In `src/world/MansionInteriorBuilder.ts`, only the writing desk for the `start` bedroom style (Bedroom A) moved. The desk remains in the room and remains collision eligible. No room layout, other room furniture, GLB, or movement/collision implementation was changed.

The generated desk bounds are `x = [-2.975, -1.925]` and `z = [-2.70, -2.20]`. The Bedroom A opening is on `x = -1.25`, spans `z = [-3.97, -2.73]`, and is `1.24 m` wide. With player radius `0.24 m`, the opening supports a `0.76 m` center path. The moved desk stays clear of the doorway crossing while remaining collision enabled.

### Verification

- `npm run build` — PASS. Vite emitted a chunk-size warning for the 657.01 kB minified JavaScript bundle (above the 500 kB advisory threshold); build completed successfully.
- `node --test tests/CollisionMath.test.mjs tests/Puzzle.test.mjs` — PASS, 2 test files.
- Runtime geometry/collision simulation — PASS. Built the actual runtime interior, confirmed the desk bounds/collision flag, unlocked the Bedroom Door through the collision system, and moved a `0.24 m` radius player capsule from Bedroom A through the doorway to the hallway.
- Puzzle/progression geometry check — PASS. `Keypad`, `Note`, `Photograph`, `Calendar`, `Fuse`, `Master Key`, and `Fuse Panel` still generate; Bedroom Door remains initially locked.
- `npm test` — PASS after repairing `CollisionSystem.test.mjs` module URL mappings and adding the Bedroom A doorway regression test. All 3 test files passed, 0 failures.
- Browser traversal/visual inspection — NOT RUN. No Chromium, Chrome, Firefox, Playwright, or Puppeteer executable/package was available in the environment.

## Known unresolved work

- Confirm the Bedroom A route in a real browser using normal player controls and inspect whether the moved desk looks natural.
- Stair traversal remains unverified; see the P1 risk in `docs/ai/RUNTIME_MANSION_AUDIT.md`.
- Ghost path collision, runtime window treatment, full scene visual quality, and target-device performance remain unverified or unresolved as documented in the runtime audit.
- Browser traversal/visual inspection remains the principal outstanding verification for this fix; the in-memory Octree simulation does not render the scene or use browser pointer controls.

## Exact next recommended action

Run the browser game and verify the full keypad flow from clue inspection through unlocking Bedroom Door and walking into the hallway; inspect the relocated desk in context. Then test the three stair flights separately. Do not claim visual/playthrough readiness from the current headless collision simulation.

## Files changed by TASK 04

- `src/world/MansionInteriorBuilder.ts`
- `tests/CollisionSystem.test.mjs`
- `docs/ai/RUNTIME_MANSION_AUDIT.md`
- `docs/ai/DEVELOPMENT_STATUS.md`
- `docs/ai/HANDOFF.md`
