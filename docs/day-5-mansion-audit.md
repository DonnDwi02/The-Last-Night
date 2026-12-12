# Day 5 Mansion integration audit

## Status

The runtime integration now loads `/assets/models/The_Last_Night_Mansion.glb` with `GLTFLoader`. The original GLB is never edited. The former six-room `House` visual is no longer instantiated by the game. If the file is absent, the scene logs a clear warning and does not silently replace the partner mansion with the old greybox.

## Audit findings

- The project already had modular movement, raycast interaction, wall collision, Bedroom keypad logic, and six room IDs in `HouseLayout`.
- The project did not previously load GLB assets.
- The supplied GLB is now present at `public/assets/models/The_Last_Night_Mansion.glb`: 1,202 nodes/meshes and 21 materials; no embedded texture images were identified in its metadata.
- The model contains Bedroom bed/desk/wardrobe, Living Room sofa, Kitchen counters/sink, Storage shelves/boxes, family photograph, electrical panel, stairs, and two named entrance door leaves. No keypad, note, calendar, fuse, or master-key nodes are named in the GLB.
- Its authored coordinates span approximately X `-7.4..7.4`, Y `-0.21..14.55`, Z `-5..5`; the Bedroom interior node is on the upper entry level around Y `3.48`, while the house includes multiple storeys. The player now spawns in the Bedroom and follows named floor/stair surfaces.
- The runtime mansion is scaled 1.25× vertically to improve room clearance on floors 2–4; the horizontal floor plan is unchanged. Spawn and generated stair heights are derived from the scaled floor slabs. The GLB file itself is not rewritten.
- Runtime collision uses a double-sided triangle Octree and a capsule for the complete GLB, so one-sided wall/facade meshes block movement from either side. Horizontal movement is subdivided and resolved per axis to reduce tunneling at corners. `HouseLayout` remains only for compatibility unit tests.
- The GLB floors were solid slabs, the 2→3 and 3→4 stairs did not meet the slabs, and the ground→Bedroom flight was absent. Runtime now creates a connected shaft, floor cutouts, and 15-step flights between all four authored floor levels. The Bedroom chair is shifted 0.5 m away from the shaft for clearance. These are gameplay adaptations only; the source GLB remains unchanged and the designer should replace them with authored Blender geometry.

## Ready / pending

Ready: modular loader using the workspace asset path, material preservation, model-first scene, full triangle collision, floor/stair support, runtime openings and 15-step connections between the four storeys, entrance door keypad interaction, Bedroom keypad rules, clue state persistence, and clue feedback.

Pending: the designer should review the generated shaft position against furniture, add/name the Bedroom door and required clue/objective props (note, calendar, keypad, fuse, master key), and confirm whether the multi-storey layout is intentional for GDD v5.0, whose gameplay map is specified as one floor. The runtime stairs/openings should be replaced by authored Blender geometry when the designer revises the source.

The keypad and clue objects are therefore not claimed as final GLB assets until their names and positions are confirmed by the designer.
