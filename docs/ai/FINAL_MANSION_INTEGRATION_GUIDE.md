# Final Mansion GLB Integration Guide

Date: 2026-12-14  
Status: **readiness documentation only; final GLB not present or integrated**

## 1. Scope and verified state

This document prepares the existing Three.js runtime for a later mansion replacement. It does not certify visual fit or gameplay readiness. The repository currently contains one mansion GLB: `public/assets/models/files/The_Last_Night_Mansion_HD.glb` (14,730,708 bytes). `src/world/MansionModelLoader.ts` exports this path as `MANSION_MODEL_URL`, and `src/world/Scene.ts` passes it to the loader. The final teammate GLB, its path, bounds, hierarchy, transforms, material/texture budget, and gameplay markers are **UNKNOWN**.

The configured GLB is the active legacy shell, not proof of the final model. The loader detects whether it contains all four named interior slabs. If not, it sets `root.userData.exteriorOnly = true`, applies a uniform horizontal scale of `10 / 8.24`, shifts Z by `6 - 2.78 * scale`, cuts the front entry and rooftop using source geometry/name assumptions, adds a rear wing, and calls `buildMansionInterior()`. That runtime builder currently authors a four-floor interior, doors, objectives, furniture, hiding spots, and walkable surfaces. Do not stack a new complete interior on top of it.

## 2. Current loading and scene contract

### GLB loading

- `MansionModelLoader.load(url)` uses Three.js `GLTFLoader`; it loads the scene graph asynchronously and updates world matrices.
- `createPlayableStairwells()` searches for the exact source floor names `Ground floor interior`, `Upper floor bedroom interior`, `Third floor interior slab`, and `Fourth floor interior slab`. Missing any of these selects the exterior-only branch. In the non-exterior branch it adds runtime entrance/interior geometry and furniture.
- In the exterior-only branch, the loader scales the shell, opens the front entry and roof by editing/adding geometry based on the legacy asset, adds a rear wing, and builds the runtime interior with inverse X/Z scaling and Z offset compensation. Existing assumptions are asset-specific and must not be reused blindly for the new shell.
- `Scene.loadPartnerModel()` attaches the returned root to the Three.js scene and publishes `modelDoors`, `modelColliders`, and `walkableSurfaces` in `root.userData`; it also adds a runtime yard.
- Load failure logs a warning and returns `false`. Current code does not silently replace the missing model with a new placeholder mansion.

### Transform and coordinate measurements

- The GLB root starts with its imported/default transform; in the exterior-only branch the loader applies scale `10/8.24` horizontally (approximately `1.2136`), leaves Y scale at `1`, and applies Z translation approximately `+2.626`.
- The runtime interior counter-scales X/Z and offsets Z to align with this shell. Runtime floor bases are `[0.65, 3.1, 5.55, 8.0]` meters and wall height is `2.42` meters in the builder's design coordinates.
- These are verified legacy implementation values, not approved final-model dimensions. The final GLB's root transform, dimensions, floor elevations, front direction, pivot/origin, and fit are **UNKNOWN** until it is received and measured.
- Existing legacy measurements found candidate embedded floor elevations around `[0.62, 3.54, 5.56, 7.76]`; the exterior-only path hides/does not use those interior slabs. Treat these as legacy audit data, not final-model requirements.

### Materials, shadows, roof, and mesh filtering

- `GLTFLoader` supplies mesh materials/textures from the GLB. The mansion loader does not implement a general PBR material conversion or texture compression step.
- Every traversed mesh is assigned `receiveShadow = true`. `castShadow` is enabled by a world-bounds size heuristic (largest dimension over `0.8`, height over `0.3`) with name exclusions for grass, branches, pickets, windows, stains, trim, and rails.
- Lights named `WindowGlow_*` and `Moonlight` are hidden by the loader. Scene also looks for a `PorchLantern` light and `Entrance_MAT_Lantern_Flame` material for flicker effects. These exact-name hooks are legacy-specific.
- In the exterior-only branch, only meshes already marked `userData.collisionEligible === true` or named `Walls_*` / `Entrance_*` are admitted to model collision. Roof cuts and front-entry edits use source-specific mesh naming/geometry assumptions; there is no generic roof-removal contract for arbitrary new hierarchy.
- A new GLB should be inspected for glTF node extras/userData survival before relying on custom collision flags. Name-based mapping may be more dependable unless the export/load round trip is verified.

### Collision, navigation, interaction, and runtime interior

- `CollisionSystem.rebuildModelOctree()` walks mesh triangles and admits layer-0 meshes. When the root has `userData.exteriorOnly`, it further requires `mesh.userData.collisionEligible === true`. Door opening marks descendant meshes `collisionIgnore` and rebuilds the Octree.
- Capsule radius in model collision is `0.24 m`; the player body height is supplied by `Player`. The code uses triangle mesh collision, so a render mesh should not automatically become a collider.
- `InteractionSystem` raycasts only registered roots from the camera center, recursively, to a default range of `2.5 m`. Merely placing a named node in the GLB does not make it interactable.
- `Game.registerModelInteractions()` currently expects `modelDoors` with names `Bedroom Door` and `Main Exit Door`; finds `Keypad`, clues by note/photo/calendar naming, and items by exact names `Fuse`, `Master Key`, `Flashlight`, `Stun Device`, plus `Fuse Panel` and known hiding-spot names. The gameplay IDs, callback wiring, and progression must remain stable.
- Current root metadata also includes `playerSpawnPosition`, `checkpoints`, `roomBounds`, `floorHeights`, `runtimeInteriorColliders`, and `walkableSurfaces`. Save/load relies on stable checkpoint IDs and reconstructed vectors, not raw Three.js objects.
- Anchors described below are a recommended content contract, not functionality already implemented. Current code does not resolve `ANCHOR_*` markers into these properties automatically. Add/validate a narrow resolver in the loader/scene integration when the final GLB is available; do not claim anchors are consumed until code and tests demonstrate it.

## 3. Gameplay anchor contract

Use stable, unique, empty transform nodes (glTF nodes/Blender Empties) for positions and directions. Keep gameplay interactables and their IDs in the existing gameplay layer; anchors locate them and should not replace IDs or callbacks. Use a consistent convention: local +Y is up; marker forward should be documented and tested (Three.js camera/game conventions may depend on the chosen yaw). Store positions in meters and export them under the same mansion root as the geometry.

| Contract purpose | Recommended node name | Required placement / integration meaning |
|---|---|---|
| Root | `MANSION_ROOT` | Stable top-level parent; target transform is unit scale, zero rotation, ground datum at Y=0 where feasible. |
| Player start / Bedroom A | `ANCHOR_PLAYER_SPAWN_BEDROOM_A` | Clear capsule-sized space inside Bedroom A, facing toward the keypad/door; map to existing spawn property. |
| Bedroom A bounds/identity | `ROOM_BEDROOM_A` | Optional room grouping node; not a collision or gameplay ID by itself. |
| Keypad approach / device | `ANCHOR_KEYPAD_BEDROOM_A` | Bedroom side, visible and raycastable from a valid approach; actual keypad interaction remains registered through existing puzzle callback. |
| Bedroom door | `DOOR_BEDROOM_A` | Separate frame and leaf; future resolver must bind/alias to existing ID/name `Bedroom Door`, preserve locked state and unlock callback. |
| Main hall | `ROOM_HALLWAY_FLOOR_01` and `ROOM_HALLWAY_FLOOR_02` etc. | Optional room bounds references; ensure continuous paths to stair landing. |
| Stair flights | `STAIRCASE_01_02`, `STAIRCASE_02_03`, `STAIRCASE_03_04` | Separate flight groups; landings/openings must align with adjacent floor slabs. |
| Stair landing markers | `ANCHOR_STAIR_F01_LANDING_LOWER`, `ANCHOR_STAIR_F01_LANDING_UPPER` (repeat F02/F03) | Clear capsule locations and floor transitions. Not a substitute for continuous stair collision. |
| Kitchen | `ROOM_KITCHEN` | Exploration/story room; must not gate Storage access. |
| Living Room | `ROOM_LIVING_ROOM` | Room containing Fuse gameplay location in current progression. |
| Fuse | `ANCHOR_ITEM_FUSE` | Map to existing Fuse interactable/ID, with a reachable interaction point. |
| Storage | `ROOM_STORAGE` | Freely accessible through hall/stairs per Game Director decision; no Kitchen prerequisite. |
| Master Key | `ANCHOR_ITEM_MASTER_KEY` | Map to existing Master Key interactable/ID. |
| Fuse Panel | `ANCHOR_FUSE_PANEL` | Reachable front interaction point; preserve existing panel callback and progression. |
| Main exit | `DOOR_MAIN_EXIT`, `ANCHOR_MAIN_EXIT_INTERACT` | Separate leaf/threshold and interaction point; map to existing `Main Exit Door` ID/conditions. |
| Checkpoint 1 | `ANCHOR_CHECKPOINT_CP1_BEDROOM_A` | If retained by the final design, map to stable save/checkpoint ID `bedroom`; do not serialize the marker object. |
| Checkpoint 2 | `ANCHOR_CHECKPOINT_CP2_STORAGE` | Map to existing stable ID `storage`. |
| Hiding places | `ANCHOR_HIDING_BEDROOM_WARDROBE`, `ANCHOR_HIDING_HALLWAY_CABINET`, `ANCHOR_HIDING_STORAGE` | Provide entry, hidden pose, and exit clearance. Keep existing hide-spot IDs/names or define explicit aliases in code. |
| Doors / windows | `DOOR_*`, `WINDOW_*` | Unique stable names; separate frame, leaf/glass, and wall aperture geometry. |

The final exact room roster, anchor positions, and checkpoint placement remain subject to comparison with the approved final layout. In particular, node names are recommended and are not evidence that the final GLB contains these nodes.

## 4. Collision and interaction strategy

1. **Keep render and collision responsibilities distinct.** Render meshes provide materials/detail. Use simple, named wall/floor/prop collision proxies where needed; avoid triangle collision for every decorative detail. Reuse `CollisionSystem` and its Octree/filtering behavior. Map proxies to the existing collision eligibility mechanism in the loader after confirming exported metadata behavior.
2. **Avoid broad collision by default.** Static walls and floor surfaces block/floor appropriately; clutter, curtains, glass, trim, and small decor should not enter the blocking Octree unless a gameplay test requires it. Furniture that should block movement should have a simple proxy and be tested with the real capsule.
3. **Stairs need traversable collision.** Keep visible treads/rails separate from their navigation collision. Provide continuous, measured step surfaces or a suitable walkable slope representation, landings, head clearance, and floor openings. Do not assume a visually complete stair mesh is traversable. Re-run all three up/down capsule traversals and browser tests after integration.
4. **Doors preserve existing gameplay.** Separate fixed frame from moving leaf; put leaf origin at hinge; expose stable mapping to `Bedroom Door` and `Main Exit Door`. The existing callback must toggle leaf visibility/state and remove only its blocking collision. Avoid a frame-wide collider that seals the doorway after unlock. Keypad remains a separately targetable surface/node within `2.5 m` and keeps code `8714` and existing callback.
5. **Windows must be real apertures when intended.** Do not place a visual window panel over a solid wall and call it an opening. Split the wall mesh/proxy around the aperture; decide separately whether glass blocks the player. Keep exterior and interior frames aligned and avoid duplicate shell walls that close the opening.
6. **Keep anchors stable across visual revisions.** Bind anchors to gameplay runtime data once during scene/model setup. Runtime interactables can be positioned from marker transforms, but their established IDs/callbacks stay in `Game`, `Puzzle`, inventory, checkpoint, and save systems. Validate missing/duplicate anchors with clear diagnostics and safe failure; do not silently fall back to stale coordinates.
7. **Respect storage access decision.** Kitchen is exploration/story content. Storage remains available by stair/hall and must not gain a Kitchen gate.

## 5. Likely future integration files and invariants

Likely files to review/change after receipt of the final GLB:

- `src/world/MansionModelLoader.ts` — asset URL, hierarchy validation, transform policy, old name-based cuts/filtering, anchor/proxy discovery, material/shadow adjustments only when measured evidence justifies them.
- `src/world/Scene.ts` — scene root setup, metadata publication, exterior/environment relationship, and any anchor resolver output.
- `src/world/MansionInteriorBuilder.ts` — likely disable or selectively replace duplicate geometry only after the matching GLB geometry and gameplay anchor mapping are proven. Preserve gameplay objects/callbacks until explicitly migrated and regression tested.
- `src/systems/Collision.ts` — only if the existing collision filter cannot consume validated final-model proxy metadata/names without a minimal mapping adaptation.
- `src/core/Game.ts` — only if needed to map final anchors to existing interactables while preserving current IDs and callbacks.
- Tests under `tests/` — add/adjust asset hierarchy and anchor contract coverage; preserve existing system tests.

Systems that should remain unchanged absent a demonstrated incompatibility: player movement and capsule dimensions, `InteractionSystem` behavior/range, puzzle code and clue progression, inventory IDs, Fuse/Master Key/Fuse Panel/Main Exit conditions, checkpoint IDs (`bedroom`, `storage`), save schema, Ghost AI contract, Ending system, and Kitchen→Storage decision.

## 6. Integration safety and rollback

- Keep the old GLB intact and add the teammate asset at a new, explicit path. Never overwrite the old file as the only copy.
- Record asset filename, byte size, source/revision, and hash after receipt. Measure hierarchy, transforms, world-space bounds, floor heights, openings, and anchor uniqueness before editing integration code.
- Integrate in small slices: load/measure shell; validate transform and visual shell; bind anchors; configure collision proxies; retire duplicate runtime geometry; then run gameplay regression. Gate any incomplete replacement so the known old path remains recoverable during development.
- Preserve a file-level diff of loader/scene/builder changes. If integration fails, restore the previous asset URL/loader branch and matching builder behavior together; do not leave new shell geometry paired with stale runtime cuts or transformed interior.
- No integration has been performed as part of TASK 15. No source, GLB, gameplay configuration, or commit was changed.

## 7. Required regression and acceptance checks when the GLB arrives

Automated checks to run from repository root:

```sh
npm run build
npm test
git diff --check
```

Specifically retain/verify current coverage in `tests/CollisionSystem.test.mjs`, `tests/Interaction.test.mjs`, `tests/Puzzle.test.mjs`, `tests/GameSave.test.mjs`, `tests/Ending.test.mjs`, and `tests/StairTraversal.test.mjs`. Confirm locked/open Bedroom A door collision, keypad target/range and `8714`, clue/item IDs, save/load checkpoint reconstruction, door restoration, ending one-shot behavior, and all three stair flights up/down.

Then perform a real browser walkthrough: new game spawn and Bedroom A exit; explore all floors; reach Fuse and Storage/Master Key without a Kitchen gate; operate Fuse Panel and Main Exit; verify hiding and enemy movement; save/load and checkpoint behavior; capture exterior plus each floor. Check browser console, missing GLB resources, draw/performance behavior on a representative target. Headless collision tests do not establish visual fit, browser controls, light quality, enemy navigation, or target-device performance.

## 8. Assumptions and unknowns

- Final GLB file/path and availability: **UNKNOWN (not present in `public/assets` at this audit)**.
- Final asset authoring scale, axis/front orientation, origin/pivot, floor elevations, room layout, exterior dimensions, wall openings, door hinges, window holes, texture sizes/formats, material count, polygon count, and anchor names: **UNKNOWN**.
- Whether final GLB replaces the entire interior or only the exterior shell: **UNKNOWN**. Confirm with the asset author before deciding whether to retire `MansionInteriorBuilder` output.
- Whether Blender custom properties become usable Three.js `userData` after export and loader traversal: **UNKNOWN**; verify on the delivered GLB.
- Visual alignment and browser performance: **UNKNOWN** until the model is loaded and rendered.

## 9. Recommended next action

When the teammate delivers the final GLB, first add it beside the old asset without overwriting anything, inventory its hierarchy and world bounds, and produce a measured anchor/opening/floor-height comparison against the current runtime contract. Do not disable the old runtime interior or change gameplay until that comparison confirms the new model's scope and missing anchors are known.
