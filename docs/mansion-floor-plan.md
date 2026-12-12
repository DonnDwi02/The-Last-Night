# Four-floor mansion plan

The supplied image is the spatial reference. Each level has an external footprint of 10 × 12 m, a central corridor, and a straight stair run along the east side. The floor slabs are split around the stair shaft so the openings stay clear.

| Floor | Main spaces | GDD gameplay mapping |
| --- | --- | --- |
| 1 | Kitchen, Dining Room, Bathroom, Family Room, Hallway, Main Exit | Fuse panel and final exit |
| 2 | Bedrooms A–C, Bathroom, Study, Hallway, stairs | Bedroom A is spawn, keypad, clues, flashlight, CP1 |
| 3 | Living Room, Master Bedroom, Storage Room, Bedrooms D–E, Hallway | Fuse in Living Room; Master Key and CP2 in Storage |
| 4 | Rooftop Terrace, Lounge, stair landing | Exploration landmark and vertical route endpoint |

The 8714 puzzle, Fuse, Master Key, three Normal-mode lives, CP1/CP2, final exit gate, and ghost state machine retain their GDD roles. The gameplay route now uses the stairs and shared hallways. That changes the GDD's original single-floor adjacency: Storage is reached from the Floor 3 hall after exploring the Kitchen on Floor 1.

The Blender archive is used as a design guide: real-world dimensions, modular wall and floor pieces, worn low-key materials, practical lights, and reused low-poly geometry. The current workspace has no Blender binary, so these additions are built procedurally at runtime and the source GLB remains unchanged.
