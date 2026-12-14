# Four-Floor Staircase & Navigation Audit

Audit date: 2026-12-13  
Scope: active exterior-only GLB path, generated runtime stairs, player movement/surface following, model Octree, floor spawn/checkpoint wiring, and the separately authored ghost waypoint graph.  
Method: source inspection plus `npm run build` and `npm test`. No source, geometry, movement, or configuration files were changed. No browser was available. The existing tests do not exercise stair traversal; no up/down stair traversal simulation was run.

## Executive assessment

The active `MansionInteriorBuilder` creates three matching stair flights between elevations 0.65→3.1, 3.1→5.55, and 5.55→8.0 m. Each flight has 14 collidable tread boxes, split floor slabs/ceilings, and walkable tread surfaces. The active builder does not create separate riser meshes; the previously noted risk of “treads plus separate risers” does not describe this active path. A separate legacy `MansionModelLoader.addInterior()` branch exists and is not the active exterior-only GLB path.

Static geometry and code wiring show an intended connection between all four floors, but do not prove capsule traversal. No live or headless stair ascent/descent, landing transition, fall-through, or clearance trial was conducted. Therefore the Mansion's vertical traversal remains **UNKNOWN**, and no P0 failure is confirmed. Browser visual/gameplay readiness is also **UNKNOWN**.

## Stair inventory and geometry

| Transition | World Y | Flight geometry | Intended landings |
| --- | --- | --- | --- |
| Floor 1 → 2 | 0.65 → 3.10 m | 14 treads, 2.45 m total rise | Lower at z≈3.38; upper at z≈−1.17 |
| Floor 2 → 3 | 3.10 → 5.55 m | Same 14 tread geometry and placement | Lower at z≈3.38; upper at z≈−1.17 |
| Floor 3 → 4 | 5.55 → 8.00 m | Same 14 tread geometry and placement | Lower at z≈3.38; upper at z≈−1.17 |

Evidence: `src/world/MansionInteriorBuilder.ts`, `LEVELS` and `STAIR` constants (lines 9–14), split floor/ceiling slabs (93–117), stair construction (192–219), and stair hall openings on floors 2 and 3 (149–150, 168–170). Floor 1 uses the corresponding stair hall openings in the level-one partition around line 131. The walkable floor slabs leave a 2.0×4.75 m stairwell footprint (`x=[2.35,4.35]`, `z=[−1.2,3.55]`). The flight centerline is x=3.35 m.

Each tread is 1.42 m wide, 0.30 m deep, and 0.105 m thick; centers are spaced 0.35 m along z. That gives nominal 0.175 m rise per step and 0.05 m between adjacent tread depth extents. Total tread run is 4.55 m for 2.45 m rise (about 28° overall). These are dimensions derived from the geometry declarations, not measurements from rendered output. Rails are positioned near both tread edges; the rails are created with collision disabled (`addStairRail()` helper, around lines 534–544), so their visual presence is not a physical guard in the model Octree.

Landing frames/openings are placed at z=3.25 and z=−0.8 for each flight (lines 216–219). The west stair screens at x=2.35 have openings centered on those same z positions; the east wall at x=4.35 is continuous. A player route between successive flights is designed to leave through the upper west opening, follow the shared hall, then return through the lower west opening on the next floor. It is not a single continuous switchback staircase.

## Collision, movement, and navigation evidence

- `src/world/MansionInteriorBuilder.ts:201–209` marks every tread `collisionEligible=true`, adds it to `runtimeInteriorColliders`, and includes it in `walkableSurfaces`. The split floor slabs are also collision eligible and walkable. The active exterior-only builder therefore supplies both Octree collision triangles and floor-ray targets for the stairs.
- `src/systems/Collision.ts:122–167` traverses collision-eligible meshes under an `exteriorOnly` root and adds their triangles to a Three.js `Octree`; it adds triangles in both windings. `movePlayerInModel()` uses a capsule with default radius 0.24 m and runs penetration resolution up to six passes. It subdivides displacement into increments no larger than 0.08 m, but does not implement an explicit step-up impulse or stair ramp.
- `src/game/Player.ts:11–16, 67–107` uses 1.65 m standing eye/body height, gravity, and Octree capsule movement. `MAX_STEP_UP=0.32` is used by `followWalkableSurface()` as the upper bound for a downward walkable-surface ray hit (`Player.ts:125–155`); it is not a dedicated stair climbing solver. Tread risers are 0.175 m high, below that bound, but the capsule's contact response against tread edges and the 0.05 m gaps has not been tested.
- Clearance: floors are separated by 2.45 m, ceilings are split around the stairwell, and the next floor slab is at the upper landing elevation. This leaves nominal headroom over the open flight; the stairwell ceiling, landing approach, and collision clearance have not been measured in a rendered scene or capsule traversal.
- `src/core/Game.ts:86–106` loads the generated walkable surfaces, applies the single `playerSpawnPosition`, then builds model collision. The active builder defines the initial spawn on floor 2 (`(-3.55,4.75,-2.65)`) and a Storage checkpoint on floor 3 (`(-2.85,7.20,0.55)`). There are no separate spawn markers for floors 1 and 4. This is consistent with one campaign start plus a checkpoint, but does not establish how a player respawns after a fall or whether every landing can be reached.
- `src/core/Game.ts:330–344` only changes checkpoint to Storage when player enters its room bounds. It does not establish per-floor respawn points.
- `src/systems/GhostAI.ts:276–311` creates a separate hard-coded graph with 14 nodes per flight and links the upper/lower landing labels. These nodes are not derived from collision geometry and do not establish that the player or enemy can physically traverse the route. Ghost collision-constrained movement is outside this audit's proven scope.
- The four floors share one stair core and no second staircase/elevator is declared in the active builder. This appears to be the only vertical route. Whether the level design requires an alternate route is a design decision; no task specification found in the read project docs establishes that it is required.

## Findings

### P0 — Stair cannot be traversed

**No P0 issue confirmed.** No actual stair climb or descent was executed, so the stairs cannot be declared passable. This priority remains unassessed rather than passed.

### P1 — Traversal confidence and physical protection are unresolved

#### Capsule response on stepped tread geometry is unverified

- **Location:** `src/world/MansionInteriorBuilder.ts:192–214`; `src/game/Player.ts:67–107,125–155`; `src/systems/Collision.ts:45–83,128–177`.
- **Evidence:** 14 discrete solid collidable treads are spaced at 0.35 m, each rising 0.175 m, with 0.30 m depth. Player movement has capsule collision and a 0.32 m downward surface snap allowance but no stair-specific step-up handling.
- **Impact:** The dimensions are compatible with the configured snap threshold in principle, but collision resolution can still stall at tread faces, fail to catch the next tread, or produce uncomfortable vertical motion. Descent can also leave the tread sequence or snap to an unintended lower surface.
- **Status:** Risk inferred from implementation. Neither failure nor successful traversal has been demonstrated.
- **Recommendation:** In a running browser, walk and sprint up and down each flight with normal controls. Record position/height at each tread and both landings; repeat with crouch if stairs are meant to support it. Add a deterministic traversal regression only after the actual route and intended movement behavior are settled.

#### Stairwell rails do not participate in collision

- **Location:** `src/world/MansionInteriorBuilder.ts`, stair rail creation (211–214) and `addStairRail()` helper (around 534–544); Octree filtering in `src/systems/Collision.ts:137–143`.
- **Evidence:** Rail builder marks rail meshes `collisionEligible:false`; the active exterior-only Octree excludes them. Top-floor protection is also partial: the builder creates one rooftop stair guard assembly (line 190), while the parapet builder constructs the terrace boundary.
- **Impact:** A visible handrail does not stop the player capsule from crossing it. Whether the surrounding stair opening lets the player fall, and whether the rooftop guard leaves an unsafe edge, requires testing against the actual flight and parapet geometry.
- **Status:** Non-collision flag is proven; a fall route is not proven.
- **Recommendation:** Test lateral movement and edge recovery near every flight, both landings, and rooftop stair arrival. Decide whether rails are intended as decoration or safety barriers, then make visuals and collision behavior agree if testing shows a gameplay hazard.

#### Landing transitions need a route test

- **Location:** `src/world/MansionInteriorBuilder.ts:149–150,168–170,216–219`; `src/systems/Collision.ts`.
- **Evidence:** Each flight endpoint aligns nominally with the floor elevation, while hall access uses west-screen openings centered at z=−0.8 and z=3.25. The player must exit to the shared hall and reverse direction to reach the next flight. No alternate vertical route is present in the active builder.
- **Impact:** Misalignment between tread edge, slab height, opening, frame, or nearby wall could make an otherwise climbable flight unusable at its endpoint. A blocked/failed transition would isolate all floors above or below it.
- **Status:** Static coordinates show intended alignment; capsule clearance and route continuity are UNKNOWN.
- **Recommendation:** Test floor1→2→3→4 and 4→3→2→1, explicitly walking from each top landing through the hall to the next flight. Also test the central hall approach at each elevation and verify no fall or floor penetration.

### P2 — Level-design and visual review

#### One stair core is the sole floor connection

- **Location:** `src/world/MansionInteriorBuilder.ts:14,192–219`; no second connection is defined in the active builder.
- **Evidence:** Three flights share one right-side stair core; floor slabs leave openings only around that core. No elevator or second staircase is declared.
- **Impact:** The stair core is a single choke point for exploration and enemy movement. It may be intentional for horror pacing, but gives no alternate route if occupied or blocked.
- **Status:** Topology is proven; whether an alternate route is needed is UNKNOWN and depends on the intended game design.
- **Recommendation:** Confirm the single-core constraint against the level design goals. If it is intentional, playtest enemy pressure and player retreat on all landings before deciding whether another route is warranted.

#### Flight proportions and head clearance need visual comfort review

- **Location:** `src/world/MansionInteriorBuilder.ts:9–14,107–117,192–214`.
- **Evidence:** Each flight has 2.45 m rise, 4.55 m tread-center run, nominal 0.175 m rises and 0.30 m tread depths. Ceilings are omitted over the shaft opening and exist only over the surrounding floor quadrants.
- **Impact:** Dimensions are plausible as a compact stair in code, but the tread gaps, visible side rails, head clearance, camera motion, and overlap with landings cannot be judged from source dimensions alone.
- **Status:** Visual inspection NOT PERFORMED; comfort is UNKNOWN.
- **Recommendation:** Inspect from player eye height while climbing and descending, especially beneath ceiling edges and at the floor 3/4 landing. Judge proportions and horror readability in the rendered asset rather than relying on the nominal geometry.

## Verification performed

- `npm run build` — **PASS**. TypeScript check and Vite production build completed. Vite reported the existing 657.01 kB minified bundle exceeds its 500 kB advisory threshold.
- `npm test` — **PASS**, 3 test files, 0 failures. Current tests cover collision math, Bedroom A doorway collision, and puzzle behavior; they contain no stair traversal case.
- Browser availability — **NOT AVAILABLE** in this environment (no Chromium/Chrome/Firefox or Playwright/Puppeteer runtime found during this task). No browser session was run.
- Stair traversal — **NOT RUN**. No headless traversal simulation was run either. Build/tests are not evidence of up/down stair passability.
- Source/geometry/movement changes — **NONE**.

## Recommended next action

Run a browser gameplay pass that traverses each of the three stair flights up and down, including the hallway reversal and all six landing transitions; record capsule stalls, snapping, fall-through, ceiling contact, and lateral falls. Keep visual proportion/headroom observations separate from the movement result. Do not mark the four-floor navigation verified until that pass succeeds.
