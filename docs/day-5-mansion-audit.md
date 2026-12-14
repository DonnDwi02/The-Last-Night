# Mansion integration audit

## Runtime layout

- Loads `The_Last_Night_Mansion_HD.glb` from `public/assets/models/files`. The GLB stays unchanged; entry and roof cuts, the rear extension, interiors, and set dressing are generated at runtime.
- Scales the facade uniformly to a 10 m width and extends the rear shell so each of the four floors measures 10 × 12 m externally. Clear interior dimensions are approximately 9.7 × 11.7 m.
- Removes the reversed source entrance stairs, opens the front entry, removes the pitched roof, and creates a walkable rooftop terrace.
- Follows the attached four-floor plan: Floor 1 has Kitchen, Dining Room, Bathroom, Family Room, Hallway and Main Exit; Floor 2 has Bedrooms A–C, Bathroom, Study, Hallway and stairs; Floor 3 has Living Room, Master Bedroom, Storage Room, Bedrooms D–E and Hallway; Floor 4 has Rooftop Terrace and Lounge.
- Maps the GDD start and objectives onto the plan: Bedroom A/keypad and CP1 on Floor 2, Fuse in the Floor 3 Living Room, Master Key and CP2 in Floor 3 Storage, and fuse panel/Main Exit on Floor 1. The stair graph links all four floors for the player and ghost.
- Adds furniture landmarks, room-specific props, tile and wood surfaces, wainscoting, window glow, practical lighting, planters, low-poly stair treads, and rails. Design direction follows real-world scale, modular layout, dark/gritty wear, restrained practical lights, and repeated-geometry optimization from the supplied skill archive.
- Normal mode retains three lives, the 8714 bedroom puzzle, flashlight, hiding spots, and three stun charges. Ghost states remain Patrol, Investigate, Chase, Search, and Return.

## GDD layout adaptation

GDD v5.0 describes a six-area one-floor gameplay blockout. The supplied image describes four 10 × 12 m floors, so the room adjacency changes to follow that image. The escape objectives, keypad sequence, two checkpoints, lives, room themes, and ending remain mapped into the new vertical plan. Storage is reached from the Floor 3 hallway/stair route because the image places it on a different floor from Kitchen.

## Verification and asset limits

`npm run build` passes and `git diff --check` is clean. Blender and a browser renderer are unavailable in this environment, so the supplied GLB was not edited and the finished scene could not be visually inspected in-browser. The generated interior is TypeScript/Three.js runtime geometry.

The exterior GLB groups geometry by material. Roof and entry cuts use the authored mesh names and coordinates, so replacing the exterior asset will require a new geometry review.
