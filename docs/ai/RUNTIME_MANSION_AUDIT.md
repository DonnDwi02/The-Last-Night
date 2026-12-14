# Runtime Mansion Deep Audit

Audit date: 2026-12-13
Scope: runtime mansion construction and its player, collision, interaction, enemy, lighting, and GLB integration paths.
Method: static source inspection only. No source, GLB, or configuration files were changed. No browser/gameplay test or build was run.

## Executive assessment

The active exterior-only GLB path builds a four-level interior in `MansionInteriorBuilder`, attaches a walkable-surface list in `Scene`, and uses the model Octree for player collision. The room plan is broadly connected through the central hall and stair core, and several gameplay items/clues/hiding spots are created and registered by `Game`.

The original static audit found a likely P0 route blocker: Bedroom A's solid writing-desk box overlapped the only hallway doorway. TASK 04 moved that desk and verified the generated geometry with the active Octree collision system in a deterministic traversal simulation; the current code no longer has the audited overlap. This was not a browser/visual play test. Stair climbability remains a high-risk unverified path because the player has no explicit step-up mechanic while each tread/riser is collidable. Enemy movement follows a waypoint graph but does not collide with the mansion and falls back to direct movement toward the player, so wall/door clipping is structurally possible.

**The Mansion is not cleared as playable based on this audit.** Doorway clearance, stairs, collision response, exterior/interior alignment, visuals, and browser performance still require gameplay or visual testing.

## Findings

### P0 — Blocks or can block the game

#### Bedroom A writing desk obstructs the only exit doorway

- **Location:** `src/world/MansionInteriorBuilder.ts`, `buildMansionInterior()` and `furnishBedroom()`; `src/systems/Collision.ts`, `rebuildModelOctree()`.
- **Evidence:** The Bedroom A wall at `x = -1.25` has its hallway opening centered at `z = -3.35`, width `1.24 m` (`MansionInteriorBuilder.ts`, lines 145, 159, 261–270). Bedroom A is furnished with center `(-3.0, -4.7)` and style `start` (line 154). `furnishBedroom()` places its writing desk at `(x + 1.3, z + 1.25)`, dimensions `1.05 × 0.78 × 0.5 m` (lines 384–387). That puts the desk at `x = -1.7`, `z = -3.45`, occupying `x = [-2.225, -1.175]` and `z = [-3.70, -3.20]`. The door opening spans `z = [-3.97, -2.73]`. The desk reaches through the wall plane and occupies most of that opening. Its collision is enabled by the default `box()` behavior (lines 56–75); the active Octree includes collision-eligible runtime meshes (`Collision.ts`, lines 128–167).
- **Impact:** With a player radius of `0.24 m`, the remaining side clearances are narrower than a player diameter. The Bedroom Door can be unlocked, but the furniture may still prevent leaving Bedroom A, blocking all subsequent exploration and the objective chain.
- **Status at TASK 03:** Geometric overlap and collision eligibility were proven from code; player traversal had not yet been tested.
- **TASK 04 follow-up:** The desk was moved for the `start` bedroom style. Its generated bounds are now `x = [-2.975, -1.925]`, `z = [-2.70, -2.20]`; it remains collision eligible. A generated-interior simulation using the actual `CollisionSystem` Octree, the unlocked Bedroom Door, and player radius `0.24 m` passed from the Bedroom A spawn through the doorway to the hallway. This verifies the source geometry/collision path in the simulation, not a browser session.
- **Recommendation:** Confirm the same route visually and through normal player controls in a browser when a browser runtime is available.

### P1 — Damages quality, fairness, or gameplay confidence

#### Stair risers may prevent player traversal

- **Location:** `src/world/MansionInteriorBuilder.ts`, stair loop; `src/game/Player.ts`, `update()` and `followWalkableSurface()`; `src/systems/Collision.ts`, `movePlayerInModel()`.
- **Evidence:** Each flight uses 14 solid box treads with approximately `0.175 m` rise and `0.35 m` run, plus separate collidable geometry, spanning three floor transitions (`MansionInteriorBuilder.ts`, lines 192–219). `Player` applies gravity and collision before snapping to a surface; `MAX_STEP_UP = 0.32` is only used by the downward raycast after movement (`Player.ts`, lines 11, 86–105, 125–155). There is no explicit step-up or stair-ramp movement in `Player`.
- **Impact:** If the capsule solver blocks on a vertical riser, player cannot reach upper floors, which prevents reaching the Fuse, Master Key, and exit route. Static code alone cannot establish how `Octree.capsuleIntersect()` resolves the stair edges.
- **Status:** Risk inferred from the movement/collider design; not a confirmed stair failure.
- **Recommendation:** Walk each flight up and down at normal and sprint speeds, including landings, with collision active. Record stalls, snapping, fall-through, and vertical camera changes before declaring vertical traversal ready.

#### Enemy waypoint movement is not collision constrained

- **Location:** `src/systems/GhostAI.ts`, `move()`, `followRoute()`, and `buildWaypoints()`; wired in `src/core/Game.ts` when the model loads.
- **Evidence:** The AI moves its root directly toward waypoint positions with `root.position.addScaledVector()` (lines 162–168); it does not query the player collision Octree. In Chase, when there is no remaining route node, it targets `playerPosition` directly (lines 123–129). Waypoint edges are hard-coded from a generic hall graph rather than derived from open doors or actual collision geometry (roughly lines 270–337).
- **Impact:** The enemy can take straight-line shortcuts through walls, furniture, or a closed/locked door. This undermines pursuit fairness and the intended rule that the ghost follows valid paths. It can also miss/overshoot a target around doorway corners.
- **Status:** Lack of physical collision/navigation checks is proven; actual clipping outcomes depend on the chosen waypoint/player positions and need runtime observation.
- **Recommendation:** Verify patrol and chase across each floor, through the stairwell, around furniture, and at locked/open doors. Align the graph/path segments with walkable openings and add collision-aware movement if clipping occurs.

#### Runtime windows are glow panels in front of solid perimeter walls

- **Location:** `src/world/MansionInteriorBuilder.ts`, `addPerimeter()`.
- **Evidence:** Side perimeter walls are full-height solid boxes at `x = ±4.87` and rear wall is solid (lines 280–284). For upper-level front walls, the code also adds a single full wall box, then places emissive glass-colored boxes in front of it; side “window glow” boxes are likewise placed just inside solid wall boxes (lines 287–304). No perimeter wall segments are omitted to create window apertures.
- **Impact:** The shapes can read as glowing wall panels rather than windows; exterior windows do not provide an actual interior opening or sightline. This weakens mansion/exterior coherence and can create visual occlusion or an artificial glow treatment.
- **Status:** Solid-wall/window-panel geometry is proven. The rendered appearance and whether the exterior shell hides or doubles these elements require visual inspection.
- **Recommendation:** Inspect representative front and side rooms from both inside and outside; decide whether actual window apertures, interior frames, or intentionally opaque boarded windows match the art direction.

#### Furniture can penetrate room boundaries and narrow circulation

- **Location:** `src/world/MansionInteriorBuilder.ts`, `furnishBedroom()` and bedroom placements.
- **Evidence:** All ordinary `box()` meshes are collision eligible unless explicitly opted out (lines 56–75). Bedroom A's dresser derives position `x + 1.5, z - 1.15`; for Bedroom A this is `(-1.5, -5.85)` and its `0.82 × 0.42 m` footprint crosses the `x = -1.25` boundary and the rear `z = -5.85` perimeter. Bedroom C and Bedroom E use the same compact placement with `x = 3.15`, so their dresser reaches `x = 5.06`, beyond the room's `x = 4.85` perimeter (lines 154, 158, 176–177, 376–387). The bedroom desk overlap at the Bedroom A doorway is classified P0 above.
- **Impact:** Furniture may clip through walls, overlap shell geometry, or introduce unexpected Octree barriers. Other narrow room openings and hiding-spot exit positions may also intersect props; these have not been exhaustively proven by a runtime walk-through.
- **Status:** The listed footprint overlaps are coordinate-derived. Their rendered visibility and exact collision behavior need visual/gameplay checks.
- **Recommendation:** Validate prop bounds against room bounds and doorway clearance, then inspect clipping and navigate the tightest rooms with collision enabled.

#### Active integration contains two materially different interior implementations

- **Location:** `src/world/MansionModelLoader.ts`, exterior-only branch and `addInterior()` legacy branch; `src/world/MansionInteriorBuilder.ts`.
- **Evidence:** The current mansion GLB takes `buildMansionInterior()` (loader lines 53–65). A GLB with expected named floor meshes takes the separate `addInterior()` route (loader lines 66–68, 374 onward), with different floor heights, stair geometry/orientation, partitions, furniture, clues, and doors. The active builder's levels are `[0.65, 3.1, 5.55, 8.0]` (MansionInteriorBuilder line 9); the alternate branch uses `[0.65, 3.45, 5.55, 7.75]` (MansionModelLoader around line 374).
- **Impact:** Replacing/updating the exterior GLB so it matches the loader's floor-name expectations can silently switch layouts and gameplay mapping. The two implementations can diverge in alignment, room access, and object registration.
- **Status:** The branch difference is proven. The active source GLB currently selects the exterior-only builder.
- **Recommendation:** Keep asset replacement behind a compatibility check and compare both paths deliberately; avoid assuming the alternate branch is equivalent to the active runtime layout.

#### Practical lights and Octree costs are unprofiled

- **Location:** `src/world/MansionInteriorBuilder.ts`, `addLevelLighting()` and `box()`; `src/world/Scene.ts`, `addLighting()`; `src/systems/Collision.ts`, `rebuildModelOctree()`; `src/core/Renderer.ts`.
- **Evidence:** The active builder adds one point light per floor, intensity `4.4`, range `9.5` (MansionInteriorBuilder around lines 321–330). The scene also uses hemisphere light and a shadow-casting directional light; renderer enables soft shadow maps and caps pixel ratio at 1.5 (`Scene.ts`, lines 118–128; `Renderer.ts`). Collision Octree traverses each eligible mesh and adds each triangle in both windings (Collision.ts, lines 128–167). Furniture defaults to collision-eligible.
- **Impact:** Lighting may leak across room walls because practical point lights do not enable shadows in the builder. Building a double-sided triangle Octree from walls, floors, stairs, furniture, and shell may add load-time and memory cost. Actual light leaks, frame rate, and build time are unknown.
- **Status:** Configuration and algorithm are proven; quality/performance impacts are hypotheses until visual profiling.
- **Recommendation:** Inspect light containment and profile model-ready time, frame time, and memory on a representative browser/device. Simplify collision geometry only if measurements or observed movement justify it.

### P2 — Visual/detail refinements

#### Room passages are generally open frames, not doors

- **Location:** `src/world/MansionInteriorBuilder.ts`, `addDoorwayFrame()` and room construction.
- **Evidence:** Room boundaries are split around `1.24 m` openings; `addDoorwayFrame()` adds non-colliding brass jambs/lintels only (lines 261–270, 439–445). In the active builder, the only leaf groups added are Bedroom Door and Main Exit Door (lines 240–254).
- **Impact:** Rooms remain traversable, but most have no door/closure state, door interaction, or sound/visibility gating. This limits stealth/horror beats that depend on doors.
- **Status:** Proven from generated-object code. Whether open passageways fit the intended design requires level-design review.
- **Recommendation:** Decide which transitions need actual door behavior based on the gameplay specification; preserve plain openings where flow and visibility are intentional.

#### Rooftop edge protection and concealment are incomplete by construction

- **Location:** `src/world/MansionInteriorBuilder.ts`, rooftop parapet/railing and hide-spot builders.
- **Evidence:** The rooftop has a parapet height of `0.82 m` and one stair guard assembly (lines 182–190, 431–436); rails/planters opt out of collision in several helper paths. Hiding spots are solid boxes with fixed hide/exit coordinates and no local enter/exit clearance test (lines 514–523).
- **Impact:** Falls, visual gaps, or a hide exit landing in/near furniture are possible. The Bedroom Wardrobe exit coordinate is placed at `x + 1` from its center; for the Bedroom A placement, this is over the bed's footprint. Capsule collision may push the player clear, but it may also cause an abrupt reposition.
- **Status:** Coordinates and collision flags are proven; actual fall/hide behavior is UNKNOWN.
- **Recommendation:** Visually inspect the rooftop boundary and test every hide enter/exit position with collision active, including respawn and enemy proximity.

#### Runtime clue/objective support is selective, not general furniture interaction

- **Location:** `src/core/Game.ts`, `registerModelInteractions()`; `src/systems/Puzzle.ts`; `src/world/MansionInteriorBuilder.ts`.
- **Evidence:** Current registered interaction categories are doors, three clue nodes, Fuse/Master Key/Flashlight/Stun Device, Fuse Panel, and three named hiding spots (`Game.ts`, around lines 218–323). Furniture meshes are not generally registered. Puzzle state stores examined clue IDs in memory and exposes progress methods (`Puzzle.ts`); Game HUD presents only the clue count and the clue overlay supplies content.
- **Impact:** Exploration props are scenery unless explicitly included in the interaction registry. Clue progress exists during the current game session, but durable save/load across browser sessions is not established by this mansion path.
- **Status:** Proven scope of registered runtime interactions. Player-facing discoverability and persistence behavior need gameplay review.
- **Recommendation:** Test every registered object in place and compare only the required interactions to the GDD; do not label unregistered furniture interactive.

## Gameplay-readiness matrix

| Gameplay need | Static implementation evidence | Audit status |
| --- | --- | --- |
| Exploration | Four levels, room partitions, shared hall corridors, central stair core, exterior yard surfaces. | Intended topology is present; Bedroom A doorway has a likely P0 furniture obstruction; full circulation is unverified. |
| Object interaction | Raycast interaction system and explicit registration for selected generated objects. | Selected interactions are implemented in code; in-world reachability/targeting not verified. |
| Puzzle | Bedroom A note/photo/calendar and 8714 keypad flow; keypad submission triggers door unlock/ghost activation. | Content and callbacks are present; route past the desk is likely blocked after solve. Runtime usability unverified. |
| Clue tracking | `PuzzleSystem` tracks examined clue IDs and exposes count/progress; `Game` shows clue feedback and count. | In-session tracking exists. Persistent save across reload/session is not established. |
| Hiding | Bedroom Wardrobe, Hallway Cabinet, Storage Cover; Game freezes player movement while hidden and teleports to fixed exit position on E. | Mechanic exists; concealment, safe exit coordinates, and enemy behavior require testing. |
| Enemy navigation | Fixed four-floor waypoint graph with room links, patrol/investigate/chase/search/return state flow. | Navigation intent exists; graph is not collision-aware and direct pursuit can cross geometry. Fairness unverified. |

## Other level-design checks

- **Scale:** Runtime house interior bounds are roughly `9.7 × 11.7 m`; floor elevations are `[0.65, 3.1, 5.55, 8.0]`, a `2.45 m` floor-to-floor interval. Wall height is `2.42 m`; nominal ceiling underside is about `2.39 m` above each floor. These are plausible residential proportions, but the overlap between each ceiling slab and the next floor slab, head clearance at stairs, and final shell alignment need visual inspection.
- **Connections:** Partition helper creates `1.24 m` openings at intended room-to-hall points. The layout is broadly connected on paper, but collision geometry (notably Bedroom A desk) determines actual reachability.
- **Exterior integration:** `MansionModelLoader` scales/translates the shell, clips source triangles for the entry and roof, creates a rear wing, and nests the runtime builder with inverse X/Z scale compensation. The transform logic is deliberate; assembled alignment can only be confirmed in a running scene.
- **Horror atmosphere:** Dark rough materials, a tiled floor canvas, practical amber/neutral lights, a moonlight/hemisphere setup, fog, and a flickering porch lantern are implemented. Whether the scene reads clearly enough for navigation while remaining atmospheric is a visual/art-direction judgment.

## Verification boundary

**Verified by static inspection:** geometry definitions, dimensions/positions cited above, default collision flags, registered interaction categories, player movement/collision flow, waypoint movement flow, lighting setup, and the active/alternate loader branches.

**Not verified:** actual game build, successful doorway passage, up/down stair traversal, player collision response, enemy wall clipping in a specific encounter, furniture appearance/clipping, rendered window treatment, hide safety, shell/interior alignment, final material/light look, frame time, GPU memory, and complete playthrough.

## Recommended next action

The desk obstruction has been addressed in TASK 04. Next, run a focused browser play test from spawn through the opened Bedroom Door and up/down all three stair flights. These are mandatory progression routes; the Octree-backed simulation verified the door route in code, but normal controls and the stairs remain untested. Record actual reachability before moving to broader art/performance polish.

## TASK 04 follow-up — 2026-12-13

- The P0 desk obstruction was fixed by changing only the writing desk placement for `style === 'start'`; other bedroom furniture, the room, and global movement/collision code were left unchanged.
- Verified the built desk bounds and `collisionEligible` flag, then simulated movement from the Bedroom A spawn through the opened door using the generated runtime geometry and actual `CollisionSystem` Octree. The player cleared the doorway.
- Verified the generated `Keypad`, `Note`, `Photograph`, `Calendar`, `Fuse`, `Master Key`, and `Fuse Panel` nodes still exist and Bedroom Door still starts locked.
- `npm run build` passed. `npm test` initially exposed a `CollisionSystem.test.mjs` harness issue: bare `three` imports were unresolved from its generated `data:` module. The test harness was updated to use resolved module URLs and now passes, including the new Bedroom A doorway regression case.
- Final `npm test` result: all 3 test files passed (CollisionMath, CollisionSystem, Puzzle); 0 failures.
- Browser traversal and visual inspection were unavailable; three stair flights, scene alignment, and furniture appearance remain unverified.
- Next action: perform the Bedroom A route and broader stair traversal in a browser when one is available.
