# TASK 13 — Final QA & Playable Demo

Date: 2026-12-14  
Status: **NOT PLAYABLE (MVP release readiness not demonstrated)**

This status means the requested end-to-end MVP acceptance has not been demonstrated. It does not claim that a specific full-playthrough blocker was reproduced. No browser was available, and the stair routes, live UI flow, and complete progression through Escape remain unverified. No confirmed P0 source defect was found during this audit.

## Scope and method

Read `AGENTS.md`, `docs/ai/HANDOFF.md`, `docs/ai/DEVELOPMENT_STATUS.md`, the available mansion/runtime/staircase/Bedroom A/visual/TASK 10–12 reports, `docs/gdd.md` (GDD v5.0), and `docs/mansion-floor-plan.md`. The repository does not contain separate TASK 01–03 reports or the requested `PROJECT_CONTEXT.md` and `ARCHITECTURE.md`; those are UNKNOWN/unavailable. Existing reports and current source were used instead of prior conversation claims.

Inspected the active code paths in `Game`, `Player`, `Controls`, `CollisionSystem`, `InteractionSystem`, `PuzzleSystem`, `GameSaveStore`, `EndingSystem`, `GhostAI`, `Scene`, `MansionModelLoader`, and `MansionInteriorBuilder`, plus the relevant tests. Re-ran the requested build, tests, and diff whitespace check. Checked for Chromium, Chrome, Firefox, Playwright, and installed top-level browser automation packages; none were available.

## System audit

| System | Repository evidence | QA result and boundary |
| --- | --- | --- |
| Movement, sprint, crouch, mouse look | `Controls` handles WASD, Shift, C, pointer lock; `Player` applies movement, crouch height, gravity and collision. | Source/build verified. No live input or pointer-lock test in a browser. |
| Collision | Runtime `CollisionSystem` builds an Octree from collision-eligible meshes and moves a capsule. | Bedroom A open-door path passes an existing geometry/Octree test. General mansion and all-floor collision are not end-to-end verified. |
| Interaction | Center-camera raycast, 2.5 m max range, registered object roots, E action and prompt are wired. | Interaction unit tests pass, including runtime Bedroom A keypad raycast/range. Actual prompt and keyboard event delivery remain unverified. |
| Mansion / floor transitions | Runtime builder creates four levels, three 14-tread flights and landings; the exterior-only GLB path adds runtime interior. | Static layout is present. Up/down traversal, fall-through, shell alignment and room clearance remain UNKNOWN. The stair audit has no traversal test. |
| Keypad 8714 / clues | Note, Photograph and Calendar are registered; their content supports 8714; successful entry unlocks Bedroom Door, removes its collider and activates the Ghost. | Puzzle and interaction tests pass. Full clue-to-keypad UI use was not performed. |
| Inventory / items | Four allowlisted IDs are collected into a `Set`; HUD lists items; flashlight requires its pickup; stun requires the device and charges. | Source path and save serialization tests pass. GDD's six-slot inventory screen, item descriptions/use panel, and I/Tab UI are absent. This is a documented GDD gap; browser usability was not assessed. |
| Ghost AI | Patrol/Investigate/Chase/Search/Return and graph waypoints are implemented; keypad solve activates it, stun pauses it, catch reduces lives and respawns. | Code inspected; no automated GhostAI tests or browser pursuit/hiding tests. Waypoint movement does not use the collision Octree, so wall clipping/navigation quality remain unresolved. |
| Hiding spots | Bedroom Wardrobe, Hallway Cabinet and Storage Cover teleport the camera to authored positions and mark the player hidden. | Registration/source only. Access, exit clearance and enemy search behavior are not gameplay-tested. |
| Fuse / Master Key / Fuse Panel | Fuse and Key pickups are registered; Fuse Panel checks Fuse ownership; Main Exit checks installed Fuse plus Master Key ownership. | Conditions and locations are source-confirmed. No complete pickup-to-exit route was played. Runtime checks Key ownership; it does not consume/use the key through a separate lock interaction. |
| Checkpoint / respawn | Bedroom start checkpoint; Storage bounds activate CP2; caught player loses a life and returns to checkpoint while collected inventory/puzzle state stays in memory. | Source-confirmed, but checkpoint activation and respawn are not tested in live gameplay. |
| Save / Load / New Game | Version-1 localStorage store validates plain data and restores inventory, puzzle, doors, checkpoint, safe pose and terminal ending; HUD exposes explicit controls. | Store/schema tests pass with an in-memory storage adapter. Real browser localStorage reload, Game restoration and button use remain UNKNOWN. |
| Escape ending | Main Exit requires Fuse + Master Key, records one-way Escape, freezes normal game updates, locks gameplay input and saves terminal state. | Ending-system tests pass for requirements/idempotency. Overlay, actual exit route, control freeze and full run to Escape are not browser-tested. Alternate ending is intentionally absent per GDD MVP scope. |

## Progression test matrix

| Requested step | Evidence available | Status |
| --- | --- | --- |
| New Game | HUD confirmation clears the save key and reloads the page. | Store clear behavior tested in memory; actual reload/UI UNKNOWN. |
| Spawn Bedroom A | Builder defines `playerSpawnPosition`; Game applies it after model load. | Source-confirmed; spawn was not observed in browser. |
| Find clues | Three clue meshes are present and puzzle tests cover clue examination/content. | Subsystem-tested; physical reachability/readability UNKNOWN. |
| Solve keypad and leave Bedroom A | 8714 puzzle test; keypad raycast test; Octree route test proves capsule passage after door collider removal. | Headless geometry/subsystem coverage PASS; live keyboard/UI traversal UNKNOWN. |
| Explore mansion / use stairs | Four-floor geometry and waypoints are authored. | NOT TESTED; stair audit explicitly records no up/down traversal simulation. |
| Find Fuse / Master Key | Runtime objects and registrations exist at Living Room / Storage positions. | Source-confirmed only; reachability and pickup in play UNKNOWN. |
| Install Fuse | Panel requires Fuse and sets `fuseInstalled`. | Source-confirmed; live interaction UNKNOWN. |
| Meet Main Exit requirements | Handler checks Fuse installed and Master Key ownership. | Source-confirmed; no integration test of Game handler. |
| Trigger Escape | Ending unit test validates requirements and one-time state. | System test PASS; full gameplay path and rendered ending UNKNOWN. |

**End-to-end result:** NOT RUN. No campaign playthrough was performed or simulated as an integrated `Game` session. Existing unit/headless tests do not prove that all objectives are reachable in normal controls.

## Regression test matrix

| Check | Result |
| --- | --- |
| Save then reload | Plain-data round-trip through a fresh store instance with in-memory adapter passes. Actual browser reload/localStorage persistence NOT TESTED. |
| Load progress | Validation covers inventory, puzzle/clues/attempts, checkpoint, door and ending fields. Applying a save to a live Game instance NOT TESTED. |
| Corrupt/old-version save | Malformed JSON and unsupported version are rejected by tests without throwing. |
| New Game | Storage-key clear is tested; confirmation and browser reload are NOT TESTED. |
| Checkpoint respawn / inventory | Handler preserves in-memory inventory and puzzle state on catch by inspection. No automated/live catch-respawn test. |
| Ending does not repeat / controls stop | Ending state idempotency tested. Game-loop freeze and input lock only source-inspected. |

## Visual QA and performance

- **No game screenshot or rendered scene was captured.** No browser executable or automation package was available. Visual QA for lighting, furniture clipping, doors/windows, stairs, exterior/interior alignment, HUD, inventory and ending is **NOT PERFORMED**.
- Earlier `MANSION_VISUAL_VERIFICATION.md` and TASK 10 report likewise contain no in-game screenshot. Their source findings are not visual proof.
- Browser console errors, FPS, load time, and target-device performance were not measured.
- The production build reports a 667.60 kB minified JavaScript chunk, above Vite's 500 kB advisory threshold (176.35 kB gzip). Build succeeds; runtime performance impact is UNKNOWN.

## Findings and remaining risks

### Confirmed scope gaps

1. GDD v5.0 calls for a main menu/difficulty selection and a dedicated inventory interface; current app starts `Game` directly and shows inventory as HUD text. This is a confirmed GDD implementation gap, though not shown to block the tested code-level Escape conditions.
2. Save/load and New Game are integrated into the current Game HUD, but only the storage layer has automated round-trip coverage. Actual browser persistence and restored scene state are UNKNOWN.

### Unverified high-impact risks

1. Three staircase flights are the only vertical route. Player capsule traversal, landing reversals and falling safety have not been tested; see `docs/ai/STAIRCASE_AUDIT.md`.
2. Ghost waypoints are not collision constrained. Patrol/chase pathing, wall clipping, hiding and recoverability are untested.
3. Full objective reachability, Storage checkpoint, Main Exit alignment and the Escape overlay have not had an end-to-end playthrough.
4. Mansion readability, lighting, windows, clipping, exterior/interior alignment, and browser performance have no render evidence.
5. GDD describes using the Master Key at the Main Exit; runtime currently gates on possession and completes Escape immediately. This contract difference is present in code and needs design/acceptance confirmation, although it is not a known lockout.

No bug was sufficiently proven during this audit to justify a gameplay/source fix. No source code, assets, GLB, or configuration were changed for TASK 13.

## Verification run

- `npm run build` — **PASS**; TypeScript check and Vite production build succeeded, with the chunk-size advisory above.
- `npm test` — **PASS**; 6 test files, 0 failures (CollisionMath, CollisionSystem, Ending, GameSave, Interaction, Puzzle).
- `git diff --check` — **PASS**.
- Browser availability — **NOT AVAILABLE** (`chromium`, `chromium-browser`, `google-chrome`, `firefox`, and `playwright` not found; no browser automation package in top-level dependencies).
- No commit created.

## Final status and next action

**NOT PLAYABLE — release readiness not demonstrated.** This is a QA gate because the requested first-to-Escape browser playthrough and stair traversal are missing, and GDD-required UI elements are incomplete. There is no confirmed P0 gameplay defect from the available source and headless evidence; the actual playability outcome remains UNKNOWN until the manual run is completed.

Next action: run the game in a desktop browser and record one uninterrupted New Game → Bedroom A clues/keypad → each floor/stair → Fuse/Storage Key → Fuse Panel → Main Exit → Escape pass, then execute save/load, corrupt-save, New Game, checkpoint respawn, ending freeze, and visual screenshot checks. Record failures with screenshots and exact reproduction steps before changing source.
