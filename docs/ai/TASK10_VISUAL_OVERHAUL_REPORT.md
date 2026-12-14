# TASK 10 — Lighting & Floor 1 Visual Overhaul Prototype

Date: 2026-12-13  
Status: **source changes implemented; browser visual/gameplay validation pending**

## Summary

Implemented a targeted lighting pass and a bounded visual prototype for the runtime first floor. The game director's report that lighting changes were barely visible is treated as user-reported context, not as an independently verified before/after observation. This environment has no browser executable or automation package, so the rendered result is **not verified** and no game screenshot was captured.

## Cause of the weak lighting setup

The active builder in `src/world/MansionInteriorBuilder.ts` supplied one 4.4-intensity PointLight with a 9.5-unit range per floor, positioned near the central hall. Room partitions and walls separate that source from the Kitchen, Dining Room, Bathroom, and Family Room; the builder had no room-specific practical fixtures. The global scene had a HemisphereLight at intensity 1.25 and a DirectionalLight at 2.1, which provide broad fill but do not define individual room shapes. The flashlight used intensity 26 and distance 15. These source facts explain why the setup could lack local readability; exact prior luminance and perceived appearance were not measured.

## Implemented changes

### Active scene and flashlight lighting

- `src/world/Scene.ts`: HemisphereLight intensity `1.25 → 1.4`, tint adjusted toward neutral; directional moonlight intensity `2.1 → 1.25`, with shadow-camera bounds widened to cover the mansion. Shadow resolution remains 1024² and the scene still uses one shadow-casting directional light.
- `src/core/Renderer.ts`: ACES tone-mapping exposure `1.12 → 1.2`.
- `src/core/Game.ts`: flashlight intensity/range `26/15 → 32/17`; beam narrowed to `Math.PI / 8`, penumbra changed to `0.48`. The existing flashlight ownership and `F` toggle behavior remain unchanged.

### Floor 1 visual prototype

- `src/world/MansionInteriorBuilder.ts`: added six room-local PointLights and visible emissive fixtures for Kitchen, Dining Room, Bathroom, Family Room, the hall, and stair area. They use no shadow maps; existing per-floor lighting remains in place.
- Extended the existing brass jamb/lintel treatment from Kitchen and Dining openings to the Bathroom, Family Room, and both stair-hall openings, strengthening their visual edges from the hall.
- Moved the Kitchen island center 0.17 m inward from the west wall.
- Shifted Dining chair centers to reduce intersections with the table edge and neighboring chairs.
- Moved the Family Room side cabinet inward by 0.5 m relative to the room center, keeping that adjustment limited to the Floor 1 room.
- Existing runtime perimeter/window construction was retained; this prototype does not claim to fix or validate actual window apertures or exterior alignment.

No GLB, asset, room layout outside Floor 1, movement/collision implementation, interaction logic, inventory, puzzle progression, enemy AI, checkpoint, or gameplay object identity was intentionally changed. The moved furniture keeps the existing mesh collision behavior, so its associated collider bounds move with it. Kitchen remains exploration/story content and is not a prerequisite to Storage. Floors 2–4 were not redesigned.

## Files changed for TASK 10

- `src/world/Scene.ts`
- `src/core/Renderer.ts`
- `src/core/Game.ts`
- `src/world/MansionInteriorBuilder.ts`
- `docs/ai/TASK10_VISUAL_OVERHAUL_REPORT.md`
- `docs/ai/HANDOFF.md`
- `docs/ai/DEVELOPMENT_STATUS.md`

`MansionInteriorBuilder.ts` and the working tree also contain changes from the earlier Bedroom A task. Those pre-existing changes were preserved and are not attributed to TASK 10. No commit was created.

## Verification and runtime evidence

- `npm run build` — **PASS**. TypeScript check and Vite production build completed. Vite emitted its existing style of advisory because the minified JavaScript chunk is 658.30 kB, above the 500 kB threshold.
- `npm test` — **PASS**, 3 test files, 3 tests, 0 failures.
- `git diff --check` — **PASS**.
- Browser check — `chromium`, `chromium-browser`, `google-chrome`, `firefox`, and `playwright` executables were not found; installed top-level dependencies contain no browser automation package.
- Screenshot evidence — **none**. No rendered BEFORE capture was available, and this environment could not produce an AFTER capture. Build/test results do not verify visual appearance.

## Performance and gameplay notes

The prototype adds six first-floor PointLights without shadows, so it avoids six additional shadow maps. These lights still add fragment-lighting work; performance has not been profiled on a target browser/device. Widening the existing directional shadow camera changes coverage but not shadow-map resolution. Global exposure and ambient/directional balance affect all floors, so floors 2–4 require a regression visual check even though their geometry was not changed.

Gameplay preservation is supported by code scope review and passing existing tests, not by a browser playthrough. No gameplay object names, callbacks, IDs, gates, or progression conditions were edited. First-floor navigation and stairs still require manual traversal.

## Remaining work and manual review

Run `npm run dev` and inspect the actual game in a browser. From the same camera position and exposure, capture:

1. Entry/foyer toward the hall and stair opening.
2. Kitchen and Dining Room, including the island/table/chair clearances.
3. Bathroom and Family Room from their openings.
4. The stair transition from the first-floor hall.
5. Matching hallway and room frames with flashlight OFF and ON (the player must have the Flashlight item).
6. A quick pass on Floors 2–4 to detect unintended global exposure changes.

Record whether room shapes, furniture, doorways, and stair edges are legible, whether any props intersect or block the player, and whether the exterior shell hides the runtime interior. Do not treat these instructions as completed tests.

### Priority follow-up

- **P0:** none established from source/build; browser gameplay status remains unknown, so this is not a claim that no blocker exists.
- **P1:** obtain browser screenshots and traverse Floor 1; verify lighting off/on, doorway/furniture clearance, stair approach, and shell alignment before approving the prototype.
- **P2:** after visual review, tune practical intensity/color and materials; separately plan a measured window-aperture fix if the runtime walls obscure the exterior windows.

Do not redesign Floors 2–4 until the Game Director reviews the Floor 1 prototype in a browser and approves the next step.
