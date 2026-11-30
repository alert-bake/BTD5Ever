# BTD5Ever TO-DO

This is the development backlog for work ChatGPT proposes to tackle with the project owner. It is a plan, not a claim that these features already exist. Keep it current as work is completed or priorities change.

Status labels:
- **NEXT** — the most useful immediate work.
- **PLANNED** — agreed direction, not implemented.
- **LATER** — worthwhile, but blocked by earlier systems or design decisions.
- **NEEDS DECISION** — requires the project owner's design choice.

## NEXT: make the current prototype more coherent

- **NEXT — Audit the live game against `INFOBASE.md`.** Verify actual behavior and correct stale or contradictory documentation before building on it.
- **NEXT — Integrate the uploaded Dart Monkey PNG tiers.** Hook `dart_monkey-0-0-0-0.png`, `dart_monkey-1-1-1-1.png`, and `dart_monkey-2-2-2-2.png` into the PixiJS asset loader and tower asset mapping. Preserve shared T1/T2 textures across paths. Keep the existing SVGs until the PNG mapping is verified.
- **NEXT — Improve tower asset resolution.** Stop assuming every tower asset is an SVG; support explicit file extensions so PNG and SVG assets can coexist.
- **NEXT — Add tests around asset mapping.** Catch missing files, incorrect tier mappings, and extension mismatches before deployment.
- **NEXT — Verify the mobile interaction loop.** Test placement, selection, deselection, pause/resume, restart, and the selected-tower panel at phone-sized viewports.

## Core gameplay

- **PLANNED — Finish the four-path upgrade data model.** Keep the canonical four-slot notation, such as `0-0-0-0`, everywhere. The current implementation only supports two Dart Monkey paths; paths three and four are reserved.
- **PLANNED — Implement the remaining Dart Monkey upgrade tiers and cross-path rules.** Preserve the existing two-path behavior while expanding deliberately.
- **PLANNED — Give Bomb and Ice their own real upgrade paths.** Replace generic linear upgrades with tower-specific upgrade definitions and assets.
- **PLANNED — Add the remaining planned tower types and their projectiles/effects.** Keep tower definitions data-driven and avoid duplicating combat logic.
- **PLANNED — Implement special Bloon properties and multi-child Bloons.** Keep child spawning, layer damage, and rewards covered by tests.
- **PLANNED — Add maps / track selection.** Separate map data from track geometry so additional maps do not require rewriting the game loop.
- **PLANNED — Add audio and game feedback.** Include sound settings and respect mobile browser audio activation rules.
- **PLANNED — Add persistent progression and save/load.** Define a versioned save format before storing more than the best round.

## Advanced tower progression

These are design plans discussed with the project owner. They are not current game features, and their exact stats/prices still need balancing.

- **PLANNED — Add T5 upgrades.** T5 names are borrowed from BTD6; use the project's chosen four-slot path notation.
- **PLANNED — Add Tetronic T6 upgrades.** Each T6 evolves a corresponding T5. To create it, sacrifice that T5 plus 2–6 additional T4 towers from the same path; the required count depends on the tower and its pricing.
- **PLANNED — Design individual T6 identities.** Current examples: Ultra Juggernaut → **Omni Dreadnaut**; Plasma Monkey Fan Club → **Saint of the Sun**.
- **PLANNED — Implement Saint of the Sun's transformation ability.** Its ability temporarily turns nearby Dart Monkeys into Sun Avatars. During the ability, Saint of the Sun also gains its own special laser attack. The discussed "Evaporation" combo example uses ten nearby `0-0-0-0` Dart Monkeys, producing ten Sun Avatars plus the Saint's laser attack.
- **PLANNED — Define ability duration, cooldown, radius, transformation rules, and whether transformed towers retain any original upgrades.** Prevent recursive transformations unless explicitly designed otherwise.
- **PLANNED — Add Normal Paragons.** Fusion system using the four T6 evolutions for that tower family.
- **PLANNED — Add Transcendental Paragons.** A higher Paragon tier requiring T6s. Exact recipe and whether it consumes an existing Normal Paragon still need a design decision.
- **NEEDS DECISION — Finalize T6 pricing and sacrifice pricing.** Saint of the Sun was tentatively discussed at about $400,000 total before adding the cost of six T4 sacrifices. Verify source-game prices and difficulty modifiers before treating any estimate as canonical.
- **LATER — Add a dedicated Paragon/Tetronic balance model.** Compare total purchase and sacrifice cost, temporary ability output, uptime, and opportunity cost.

## Engineering quality

- **PLANNED — Keep gameplay systems modular.** Game rules belong in game/system modules, tower definitions in `src/towers.js`, rendering in `src/renderer/`, UI behavior in `src/ui.js`, and input wiring in `src/main.js`.
- **PLANNED — Expand automated tests with every mechanic.** Cover tower upgrades, targeting, projectiles, abilities, sacrifices, economy, round progression, and save migration.
- **PLANNED — Improve diagnostics.** Validate asset references, upgrade definitions, tower stat shapes, and build output.
- **PLANNED — Keep the build dependency-light.** Preserve the no-bundler browser-module setup unless a concrete need justifies changing it.
- **PLANNED — Run the full verification sequence after changes.** `node --test tests/*.test.js`, `python .github/scripts/build.py --check`, then `python .github/scripts/build.py`.
- **PLANNED — Update `INFOBASE.md` whenever implemented behavior or architecture changes.** Keep planned features in this backlog, not in the implementation reference.

## Working rules

1. Inspect the current source and relevant tests before editing.
2. Make focused changes that preserve existing behavior unless a deliberate redesign is requested.
3. Add or update tests with gameplay changes.
4. Run diagnostics and the build before calling a change complete.
5. Do not mark a planned feature complete until it exists in the code and has been verified.
6. Treat owner-provided art as the source of truth. Do not replace it with generated artwork.
