# Blender Export Checklist — Final Mansion GLB

Use this checklist for the teammate's final mansion handoff. It describes the target contract; it does not certify an asset that is not yet in the repository.

## Scene and transforms

- [ ] Export a single, clearly named root `MANSION_ROOT` with stable hierarchy.
- [ ] Work in metric units; one Blender unit represents one meter. Final scale and footprint are currently **UNKNOWN** and must be reported with the delivery.
- [ ] Apply mesh rotation and scale (`Ctrl+A`) before export. Keep intentional object origins/pivots; do not indiscriminately apply away door hinge pivots.
- [ ] Put the root at the agreed ground datum, ideally ground floor Y=0. Keep root scale `(1,1,1)` and rotation `(0,0,0)` unless a measured exception is documented.
- [ ] Confirm glTF export coordinate conversion and test front-facing direction in Three.js. Do not rely on an undocumented axis convention.
- [ ] Place all rooms, floors, stairs, doors, windows, and anchor markers in the same root coordinate space.
- [ ] Report world-space bounding box, floor elevations, overall dimensions, front direction, and any non-identity transforms.

## Naming and hierarchy

- [ ] Use stable uppercase names with underscores; avoid ambiguous names and Blender `.001` duplicate suffixes.
- [ ] Include `FLOOR_01` … `FLOOR_04` and room groups such as `ROOM_BEDROOM_A`, `ROOM_KITCHEN`, `ROOM_LIVING_ROOM`, and `ROOM_STORAGE` where applicable.
- [ ] Name stair groups `STAIRCASE_01_02`, `STAIRCASE_02_03`, and `STAIRCASE_03_04`; make each flight and landing distinguishable.
- [ ] Name doors `DOOR_BEDROOM_A`, `DOOR_MAIN_EXIT`, etc.; keep frame and moving leaf as separate nodes.
- [ ] Name windows `WINDOW_<ROOM>_<INDEX>` and ensure the wall mesh itself has an actual opening where one is intended.
- [ ] Add uniquely named Empty markers for the contract in `FINAL_MANSION_INTEGRATION_GUIDE.md`, especially `ANCHOR_PLAYER_SPAWN_BEDROOM_A`, `ANCHOR_KEYPAD_BEDROOM_A`, stair landing markers, Fuse, Master Key, Fuse Panel, Main Exit, checkpoints, and hiding positions.
- [ ] Do not encode gameplay ID changes in Blender names. Existing IDs/callbacks remain owned by runtime code; the integration layer will map markers to them.
- [ ] Check for duplicate names across the entire scene, not only siblings.

## Origin, pivot, and access

- [ ] Place door leaf origins at their hinge axis and export the frame separately and fixed.
- [ ] Ensure a door's open pose does not leave frame geometry/collision closing the opening.
- [ ] Set anchor orientation deliberately and document forward direction. Spawn/keypad/hiding markers need standing clearance and an exit path.
- [ ] Keep stairs continuous between landings, with floor slab openings and sufficient head clearance; do not use visual overlap to hide a physical gap.
- [ ] Keep gameplay markers out of walls/furniture and within reasonable interaction distance. Current interaction ray range is 2.5 m.

## Materials and textures

- [ ] Use glTF PBR-compatible Principled BSDF materials and validate base color, metallic, roughness, normal, and alpha behavior in a glTF viewer/Three.js.
- [ ] Pack or reference textures in a way supported by GLB; verify all images are embedded and no external paths are missing.
- [ ] Use sensible texture resolution and report image count, dimensions, and total GLB size. Project target-device budget is **UNKNOWN**; avoid assuming unlimited GPU memory.
- [ ] Avoid unnecessary material duplication. Keep transparent materials limited and test sorting/opacity.
- [ ] Do not bake lighting/shadows into materials where runtime lights must affect the surface.
- [ ] Verify texture color spaces and normal map orientation after export.

## Mesh organization and performance

- [ ] Separate meshes by function where runtime needs independent visibility, movement, collision, or interaction: door leaves, glass, frames, gameplay props, collision proxies, major static room sections.
- [ ] Combine static meshes only when doing so does not prevent collision filtering, room visibility management, or useful material batching.
- [ ] Remove hidden/unreferenced geometry and unused datablocks, but preserve required interior/exterior surfaces and gameplay anchors.
- [ ] Keep decorative detail from becoming a high-poly collision surface. Do not create a collider for every visible object.
- [ ] Avoid excessive object/material count and realtime-shadow-heavy small geometry; exact draw-call and triangle budgets are **UNKNOWN** until target profiling.
- [ ] Inspect face normals, non-manifold openings, duplicate/overlapping surfaces, floating meshes, and scale consistency.

## Collision proxy conventions

- [ ] Keep collision proxies simple, closed where appropriate, named clearly (`COLLISION_WALL_*`, `COLLISION_FLOOR_*`, `COLLISION_STAIR_*`, `COLLISION_FURNITURE_*`).
- [ ] Separate proxies from render meshes so runtime can exclude visual-only details.
- [ ] Ensure floor and stair surfaces are continuous for a capsule, and that rails do not seal the walk lane.
- [ ] Leave real door apertures in wall proxies; use a separate door-leaf proxy that can be disabled when unlocked.
- [ ] Split wall proxies around windows. Decide/document whether glass is traversable, blocking, or only visual.
- [ ] Export Blender custom properties only if the delivery proves they survive into Three.js `userData`; otherwise provide a name mapping. The current loader's exterior filter requires `userData.collisionEligible === true` or legacy `Walls_*` / `Entrance_*` names, so the new naming convention needs an explicit runtime mapping before it can be used.
- [ ] Validate all proxies against the actual 0.24 m model capsule and runtime stair approach tests after integration.

## Gameplay contract markers

- [ ] Player spawn in Bedroom A, keypad/Bedroom A door, hallway, each stair flight and landing.
- [ ] Kitchen and Living Room; Storage accessible from stair/hall with no Kitchen prerequisite.
- [ ] Fuse and Master Key locations, Fuse Panel, Main Exit interaction point.
- [ ] Checkpoint markers for stable IDs `bedroom` and `storage` if those points are retained.
- [ ] Every intended hiding spot has hidden pose and exit position/clearance.
- [ ] Markers are Empty nodes with unique names, not baked into floor/wall meshes.
- [ ] Provide a marker inventory (name, purpose, floor, coordinates) with the asset delivery.

## Export and handoff

- [ ] Export as `.glb` using the glTF 2.0 exporter, with required meshes, materials, and images selected.
- [ ] Re-import the exported GLB into a clean Blender file and verify hierarchy, transforms, images, pivots, and marker names.
- [ ] Open it in a glTF viewer or Three.js test scene; confirm appearance, orientation, transparency, and room openings.
- [ ] Report Blender/exporter version, filename, byte size, SHA-256, dimensions, floor elevations, polygon/material/texture counts, and any known omissions.
- [ ] Deliver the final file at a new repository path; do not overwrite `The_Last_Night_Mansion_HD.glb`.
- [ ] State explicitly whether the GLB contains full interior, exterior only, collision proxies, gameplay markers, and movable door leaves.

## Current unknowns

Final asset path and all asset-specific measurements remain **UNKNOWN** until the GLB is delivered and inspected. Completion of this checklist must be confirmed by inspecting the exported file, not by the Blender scene alone.
