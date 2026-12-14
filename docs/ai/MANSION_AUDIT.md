# Mansion Technical Audit

Audit date: 2026-12-13  
Scope: `public/assets/models/files/The_Last_Night_Mansion_HD.glb` and its current Three.js integration.  
Read first: `AGENTS.md` and `docs/ai/HANDOFF.md`. The requested `PROJECT_CONTEXT.md`, `ARCHITECTURE.md`, and `DEVELOPMENT_STATUS.md` were not present in the checkout.

## Executive summary

The current GLB is a textured exterior showcase. It does not contain the four-floor playable interior, semantic gameplay objects, or animated doors. This matches the current architecture: `MansionModelLoader` detects that the source has no expected interior floor meshes, marks it `exteriorOnly`, and `MansionInteriorBuilder` constructs the playable floors, rooms, furnishings, stairs, and gameplay props at runtime. `Game` then attaches collision and registers interactions for selected runtime nodes.

The asset is structurally loadable through the project's Three.js `GLTFLoader`, and the checked-in integration has an explicit exterior-only path. No proven P0 blocker to that existing integration was found from static inspection. Visual correctness, actual player traversal, GPU/CPU performance, and material appearance in the running app remain unverified because no browser runtime inspection or profiling was performed.

## Findings by priority

### P0 — Must fix before integration

No P0 issue was proven in this audit. The exterior-only nature of the GLB is handled by the current integration path; it should not be mistaken for authored interior coverage.

### P1 — Important for quality

1. **Runtime interior, not GLB, is the playable mansion.** Proven by the asset structure (68 nodes, one root with 67 direct children; 58 meshes) and loader fallback: expected named floor meshes are absent, so `exteriorOnly` is set and `buildMansionInterior()` is called. Any workflow that replaces the runtime interior with this GLB alone would leave gameplay rooms, doors, and access paths missing. The current code does not do that.
2. **Source asset has no gameplay-ready semantics.** The 58 source mesh names are grouped by broad material/role prefixes such as `Walls_`, `Roof_`, `Windows_`, `Entrance_`, and `Props_`; nodes do not represent individual named furniture or gameplay items. There are no skins or animations. The game registers selected runtime-created objects (doors, clues, objectives, panel, hiding spots) in `Game.registerModelInteractions()`; the source GLB's mere inclusion of facade props does not make them interactive.
3. **Asset transfer and scene cost need runtime measurement.** The GLB is 14,730,708 bytes (about 14.7 MB) and embeds 40 JPEG/PNG images, 40 textures, 24 materials, and 58 meshes. This is measurable download and decode work for a browser game. Actual GPU memory, frame time, and target-device impact are UNKNOWN; no browser profile or texture dimension audit was performed. Runtime interior geometry and lights add further cost beyond the GLB.
4. **Asset-specific geometry edits depend on source names and coordinates.** `MansionModelLoader` cuts the front entry and roof using triangle-centroid tests and authored name/coordinate ranges, then adds a rear wing and interior. The audit doc already records this dependency. A replacement/re-export can silently invalidate those edits; re-audit dimensions and openings after any asset change.
5. **PBR appearance is not validated in the game renderer.** The GLB contains glTF metallic-roughness materials with base-color, normal, and packed metallic-roughness/occlusion textures on many materials. Many material factors specify `metallicFactor: 1`; the packed texture channels determine the final effective result, so this is not by itself proof of incorrect authoring. Material color-space/channel interpretation and appearance under the app's ACES tone mapping and lighting need browser visual inspection.

### P2 — Additional refinement

1. **Hierarchy is shallow and geometry is consolidated.** The scene has one root and 67 direct children; individual meshes are generally grouped by material rather than room/object. This is adequate for rendering and the current broad shell cuts, but makes per-object editing, selective collision, and semantic interaction difficult from the asset itself.
2. **Doors, windows, and room openings are not a traversable floor plan in the source asset.** The preview shows exterior facade windows and an entrance, but the GLB has no authored four-floor interior room graph or gameplay door nodes. Current interior partitions and openings are procedural. Door operability, window collision, and clearance must therefore be validated against the runtime build, not inferred from the preview.
3. **Vertical navigation is runtime-authored and needs visual/play testing.** The four-level room plan and stair treads are created in `MansionInteriorBuilder`; walkable surfaces are passed to the player and collision uses a Three.js Octree over eligible runtime meshes. Static code shows intended support, not successful traversal. Stair comfort, head clearance, floor openings, collision seams, and fall recovery need in-browser inspection.
4. **Scene lighting budget is not profiled.** The scene uses hemisphere and directional moonlight, shadow mapping, plus runtime point lights per level and an exterior lantern effect. This is plausible for the intended dark setting, but shadow cost and the combined lighting result on integrated GPUs are UNKNOWN.

## Category audit

| Area | Evidence from repository / asset | Assessment |
| --- | --- | --- |
| GLB structure and hierarchy | glTF 2.0; 68 nodes; 58 meshes; 24 materials; 40 textures/images; one root with 67 children; no skins or animations | Valid exterior scene organization for the current loader; not semantically organized for gameplay objects. |
| Transform and placement | Mesh positions are baked into geometry; child nodes generally have no explicit transforms. Source bounds and runtime scaling/cuts are handled with authored coordinates in `MansionModelLoader`. | Static integration is deliberate; replacement-asset compatibility is fragile. Final assembled dimensions/alignment need visual verification. |
| Materials and PBR textures | glTF metallic-roughness materials with embedded JPEG/PNG textures; texture maps include base color, normal, and packed metallic-roughness/occlusion on many materials. | Structurally present. Correct channel interpretation and perceived material response are UNKNOWN until rendered. |
| Doors, windows, room openings | Source is an exterior shell. Loader removes triangles for front entry/rear opening and removes roof; runtime builder creates interior partitions and gameplay doors. | No authored room door/window traversal system in GLB. Runtime openings need visual and collision checks. |
| Stairs and floor access | Source lacks the expected named interior floor meshes. Runtime builder creates four floors, stair flights, landings, and walkable surfaces. | Architecture supports intended vertical access; actual traversal is unverified. |
| Interactive furniture/props | Source mesh names are broad grouped categories. Runtime objects with names such as `Bedroom Door`, `Fuse`, `Master Key`, and hiding spots are created separately; selected ones are registered by `Game`. | Do not treat source furniture/props as interactive. Runtime interaction coverage is selective by design and requires functional play test. |
| Collision and player navigation | Exterior collision is restricted to eligible shell meshes; runtime interior meshes opt into collision. Player uses capsule/Octree movement and downward surface raycasts. | Static setup exists. Clearance, collision seams, door blocking/removal, and floor transitions are UNKNOWN until run in-game. |
| Lighting and browser performance | Renderer caps pixel ratio at 1.5, enables soft shadows and low-power preference. Scene uses hemisphere/directional light and runtime point lights. GLB is 14.7 MB with 40 embedded images. | No measured browser/GPU performance. Profile on target hardware and inspect lighting in scene. |
| Three.js integration readiness | Project loads the asset with `GLTFLoader` from `/assets/models/files/The_Last_Night_Mansion_HD.glb`; repository has a separate explicit exterior-only fallback and runtime interior build. | Ready for the current facade-plus-generated-interior integration path. Not ready as a standalone playable interior without that runtime layer. |

## Proven facts, hypotheses, and visual checks

- **Proven from files/static inspection:** file format and byte size; glTF counts, hierarchy, images, materials, absence of skins/animations; preview depicts an exterior; loader fallback and geometry adaptations; runtime interior/interaction/collision code paths exist.
- **Reasonable concerns, not proven defects:** 14.7 MB may affect initial load on constrained connections; high metallic factors may produce unwanted appearance depending on packed channels; geometry cuts may be brittle after asset re-export; combined dynamic lighting may be expensive.
- **Requires a running visual/interactive inspection:** facade-to-runtime-interior alignment, material look under the actual renderer, roof cut/terrace, doorway and window clearances, all four stair transitions, player/ghost collision and navigation, frame rate, GPU memory, and load/decode time on target hardware.

## Recommended next task

Run the game in a browser and conduct a focused four-floor traversal/profile pass using the current GLB plus generated interior. Record screenshots or observations for shell/interior alignment, each stair landing, doors and windows, collision boundaries, and objective interaction; measure initial load and frame time on a representative browser/device. This is the next step because static inspection confirms the architecture's intended path but cannot establish that the assembled mansion is visually aligned, traversable, or within browser performance targets.

## Verification performed for this audit

- Read the available instructions, handoff, model README, floor plan, mansion audit, and relevant loader, builder, game, scene, player, renderer, and collision modules.
- Parsed the GLB header and JSON chunk read-only; inspected node/mesh/material/image/texture counts and names.
- Inspected the checked-in preview image.
- No source code or game asset was changed. No build, automated test, browser run, or performance profile was performed for this audit.
