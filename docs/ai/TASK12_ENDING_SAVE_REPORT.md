# TASK 12 — Ending System & Save/Load

Date: 2026-12-14  
Status: **implemented; build and automated tests pass; browser UI verification pending**

## Audit and implementation plan

Existing systems found before implementation:

- `Game` already owned inventory, Fuse-installed status, lives, checkpoint name/position, and an `ended` guard.
- The Main Exit interactable already required the Fuse and Master Key, removed its collision mesh, and displayed a `YOU ESCAPED` overlay. The ending had no reusable state class and was not persisted.
- `PuzzleSystem` already exposed solved/clue progress, fixed code `8714`, difficulty, and keypad attempt state. There was no localStorage integration.
- Checkpoint locations are already exposed as plain runtime `Vector3`s on the mansion. They can be restored from stable checkpoint IDs rather than serializing Three.js instances.
- No pause/menu or save/load UI, save schema, or storage layer existed.
- `docs/ai/PROJECT_CONTEXT.md` and `docs/ai/ARCHITECTURE.md` are absent in the repository. `AGENTS.md`, handoff, development status, GDD v5.0, floor plan, and the TASK 11 report were used as the available project context.

Plan: keep the current Game/interaction/puzzle progression; add a small idempotent Escape ending state and a versioned plain-data localStorage store; expose manual Save/Load/New Game controls in the existing HUD; test storage validation and state invariants without introducing a second game loop or replacing existing gameplay systems.

## Ending behavior

### Ending A — Escape

- Existing Main Exit interaction still checks `fuseInstalled` and inventory ownership of `Master Key` before completion.
- `EndingSystem` records a one-way `escape` result only when both requirements are true. Repeated completion attempts return false.
- On completion, the Main Exit leaf is hidden and removed from the collision Octree, the ending overlay is shown, controls are locked, and the game loop stops updating player/ghost gameplay state.
- The completed ending is written once to the save slot. Loading it restores the completed exit and ending overlay.

### Ending B — Alternate

Not implemented. GDD v5.0 section 3.3 says the MVP has one main ending and explicitly excludes multiple endings. Current runtime mechanics also provide no authored alternate trigger or approved story condition. Adding one would invent story/progression. Plan: keep the trigger unset; if an alternate is wanted later, have the Game Director define its story condition using approved existing gameplay state, then add and test that ending after approval.

## Save/load behavior

- Storage key: `the-last-night.save`; schema version: `1`.
- Save writes on explicit **Save** click, plus the single critical Escape completion event. There is no frequent autosave.
- Save data is plain JSON: position (nullable), pitch/yaw, allowlisted inventory IDs, Fuse and Master Key status, puzzle difficulty/solved/clues/attempt count, checkpoint ID, lives, stun charges, bedroom/main-exit door flags, ending, and timestamp/version.
- Three.js objects, AI waypoint/transient state, hidden state, active keypad digits, cooldown timers, and flashlight visibility are not serialized. Checkpoint IDs resolve to current runtime checkpoint vectors after model load.
- Player position is only saved/restored when not hiding, inside mansion bounds, and a downward ray finds a nearby walkable floor/stair surface. Otherwise the selected checkpoint is used. Camera angles are finite/range checked and yaw normalized.
- Loading validates schema, ranges, allowed inventory/clue IDs, key ownership consistency, puzzle/door consistency, and Escape requirements before changing runtime state. Malformed JSON, unsupported versions, inaccessible storage, and missing saves return UI feedback rather than throwing.
- Door leaves and collision are restored through the existing collision system. The door blocking helper now re-enables its mesh layer when restoring a closed save, so a load after opening a door reconstructs collision correctly.
- **Load** is explicit; the game does not silently auto-load on startup. **New Game** confirms, removes the save key, then reloads into fresh in-memory state. “Play Again” and “Retry” use that same reset behavior.

## Files changed for TASK 12

- `src/systems/Ending.ts` — one-way Escape ending state.
- `src/systems/GameSave.ts` — versioned schema, validation, and guarded localStorage operations.
- `src/core/Game.ts` — HUD controls, save/load/restore integration, ending persistence and gameplay freeze.
- `src/systems/Collision.ts` — restores collision layers when a saved closed door is loaded after it was opened in the current session.
- `src/systems/Puzzle.ts` — exports/restores keypad attempt count with solved/clue progress.
- `src/game/Player.ts` — clears transient vertical/crouch movement state after load.
- `src/systems/GhostAI.ts` — restores active/inactive ghost state from puzzle progression.
- `src/style.css` — makes the HUD save controls clickable and styled.
- `tests/GameSave.test.mjs`, `tests/Ending.test.mjs` — save/reload data, progression, invalid/corrupt/versioned save, clear behavior, storage failure, ending conditions/idempotency.
- `tests/Puzzle.test.mjs`, `tests/CollisionSystem.test.mjs` — attempt persistence and door collider block/restore regression.
- `docs/ai/TASK12_ENDING_SAVE_REPORT.md`, `docs/ai/HANDOFF.md`, `docs/ai/DEVELOPMENT_STATUS.md`.

Some source/test files also contain changes from TASK 10 and TASK 11. This list describes TASK 12 work only; those earlier changes were preserved. No commit was created.

## Verification

- `npm run build` — **PASS**. TypeScript and Vite build succeed. Vite emits a bundle advisory at 667.60 kB minified (500 kB threshold).
- `npm test` — **PASS**, 6 test files, 0 failures.
- `git diff --check` — **PASS**.
- Automated persistence test writes JSON to a shared in-memory storage adapter and reads it using a fresh store instance. It checks inventory, Master Key, Fuse, puzzle/clues/attempts, checkpoint, and door progress.
- Corrupt JSON, schema version 0, inconsistent key ownership, invalid coordinates, storage access failure, and New Game clearing are tested. Escape requirements and duplicate ending completion are tested.
- Browser executable/package check found no Chromium, Chrome, Firefox, Playwright, or Puppeteer. Real localStorage across a real page reload, button behavior, visual ending, and gameplay restoration have **not** been browser-tested.

## Potential limitations

- Browser `localStorage` is per browser profile/origin and can be disabled or cleared; Save/Load report storage failure, and New Game will not reload if it cannot clear the old save.
- The save schema rejects unknown/old versions rather than migrating them. The current app has no previous save format to migrate.
- If position is outside the safe mansion bounds, on a non-walkable point, or the game is saved while crouched/falling, load uses the saved checkpoint instead of that position.
- The temporary keypad input buffer and active 10-second lockout timer are not persisted. Solved state, clues, difficulty, and incorrect-attempt count are persisted; loading during an active lockout restores attempts but restarts the lockout timer.
- Enemy AI resumes from a valid patrol state near the restored checkpoint when the keypad is solved; exact AI chase/stun state is not saved.
- The ending reveal remains the existing brief `YOU ESCAPED` message. GDD story-document content is not implemented by this task.
- Alternate ending remains unimplemented pending story/design approval.

## Manual verification instructions

1. Run `npm run dev`, open the printed URL, and start a new game. The HUD should show **Save**, **Load**, and **New Game**.
2. Examine one Bedroom A clue, collect an item, solve the keypad, and move to a safe location. Click **Save** and confirm the “Game Saved” notice.
3. Change location and collect another item; click **Load**. Confirm saved position/rotation (if on a walkable surface), inventory, clue count, solved door state, attempt count, and checkpoint are restored.
4. For full progression coverage, collect the Fuse and Master Key, activate Storage checkpoint, install the Fuse, save, alter location, then Load. Confirm Fuse panel state, Master Key ownership, CP2, and room/door access persist.
5. In browser DevTools, set `localStorage['the-last-night.save']` to malformed text and press **Load**. Confirm an error notice appears and the running game does not crash or partially mutate. Repeat with a JSON object whose `version` is `0`.
6. Meet both exit requirements and interact with Main Exit. Confirm the escape overlay appears once, movement/enemy gameplay stops, and the ending is saved. Reload, click **Load**, and confirm the completed ending returns. Automated tests verify the ending state is idempotent.
7. Click **New Game**, accept confirmation, and verify the save key is removed and the game restarts with empty inventory, unsolved keypad, and closed doors.

The steps above are pending manual browser work; they were not run in this environment.
