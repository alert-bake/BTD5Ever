# BTD5Ever INFOBASE

This file is the project's durable technical reference. Read it before changing gameplay, file layout, build behavior, or deployment. Update it when behavior or architecture changes. It documents the implementation that exists, not planned features.

## 1. Project identity

BTD5Ever is a small, standalone, browser-based tower-defense prototype inspired by classic balloon-popping tower-defense games. It is a fan project, not an official Ninja Kiwi product. The current game is a mobile-first PixiJS 8 game using native browser JavaScript modules, CSS, and original SVG assets. PixiJS 8.23.0 is loaded from a pinned jsDelivr ES module URL. There is no npm install, bundler, package manager, backend, Nanogram runtime, GRP bridge, telemetry, or external image/audio hosting.

## 2. Runtime and entry points

- `index.html` is the browser entry page. It creates the game shell, canvas, HUD, tower panel, status message, and game-over overlay. It loads `src/main.js` as an ES module.
- `styles/main.css` styles the full-screen mobile layout, HUD, tower controls, selected-tower panel, messages, and game-over card.
- `src/main.js` initializes PixiJS, constructs `Game`, `PixiRenderer`, and `UI`, loads SVG textures, starts the scheduler, converts pointer coordinates into game coordinates, and routes pointer input.
- `src/renderer/pixi-renderer.js` owns the PixiJS scene graph, SVG texture loading, world rendering, and render interpolation. It does not own game rules.
- `src/engine/scheduler.js` owns the fixed-step simulation clock and independent render cadence. It uses `setTimeout`, not `requestAnimationFrame` or the PixiJS ticker.
- `src/game.js` coordinates the live game and delegates track geometry, placement, round planning, and economy rules to focused modules.
- `src/towers.js` is the source of truth for canonical tower stat defaults, tower definitions, tower instance creation, generic upgrade pricing, and declarative upgrade-effect application.
- `src/world/track.js` owns track layout, resized world points, cumulative distance, position lookup, and nearest-track-distance calculations.
- `src/systems/placement.js` owns placement constraints and tower hit-testing.
- `src/systems/rounds.js` generates round plans (queue and spawn interval); random selection is injectable for tests.
- `src/systems/economy.js` owns pop-hit rewards, round-clear rewards, leak damage, sell refunds, and guarded best-round persistence.
- `tests/systems.test.js` contains dependency-free Node.js tests for track geometry, round planning, and economy rules.
- `src/bloons.js` is the source of truth for Bloon layer definitions and instance creation. Each non-Red layer transforms into exactly one lower-tier child when popped.
- `src/systems/combat.js` owns target selection, Bloon layer damage, pop rewards, projectile impact, splash, and piercing.
- `src/ui.js` creates the tower buttons and updates the HUD, selected-tower controls, speed/GO button, and game-over overlay.
- `assets/towers/*.svg` contains the Dart Monkey upgrade variants, Bomb Tower, Ice Tower, and castle artwork. Dart Monkey sprites use a compact overhead silhouette: oversized round head, side ears, face tucked toward the lower-right edge of the overhead head, with asymmetric tiny features rather than two centered portrait eyes, curled tail, and one visible dart-holding hand. Keep this camera orientation consistent across every upgrade; do not draw front-facing portraits or full upright bodies.
- `assets/bloons/*.svg` contains the Red, Blue, Green, Yellow, and Pink Bloon artwork.
- `.github/scripts/build.py` validates the project and copies the runtime site into `dist/`.
- `.github/workflows/build.yml` runs diagnostics, builds the site, and deploys `dist/` to GitHub Pages for pushes to `main`. Pull requests build but do not deploy.
- `shenanigans/*.md` contains optional, clearly-labelled humorous scripting notes. These are not game documentation and must never become runtime dependencies.

## 3. Game initialization and timing

`src/main.js` initializes a PixiJS `Application` with its automatic ticker disabled, replaces the placeholder canvas with the Pixi canvas, creates `Game`, `PixiRenderer`, and `UI`, loads SVG textures, and starts `GameScheduler`. PixiJS is used only for rendering. Game rules and state remain in `Game`.

The scheduler configuration is exported as `GAME_TIMING` from `src/engine/scheduler.js`. Defaults are 30 fixed simulation ticks per second and 60 render callbacks per second. Both are driven by a timer-based pump using `setTimeout`; neither `requestAnimationFrame` nor the PixiJS ticker is used. The simulation accumulates elapsed time and runs fixed-size updates. It caps catch-up work at five ticks and drops excess whole-tick backlog after severe stalls to avoid a spiral of death. Rendering interpolates Bloon positions between the previous and current simulation states. When the document is hidden, the scheduler pauses; it resets its clock when the page becomes visible again. Browser timers are not real-time, so 30 TPS and 60 FPS are targets rather than guarantees.

The game uses a logical width of 390 units. `Game.resize()` scales that coordinate system to the viewport width, derives logical height from viewport height, and rebuilds the track points. PixiJS handles backing resolution and caps device pixel ratio at 2. Pointer coordinates are converted from client pixels to logical coordinates using `game.scale`.

## 4. Current game rules and data

Starting state: `$650`, 40 lives, round 0. Best round is stored in `localStorage` under `btd5ever.best`. There is no save system for an in-progress game.

Tower definitions in `src/towers.js`:

| Type key | Display name | Cost | Base range | Fire interval | Base damage |
| --- | --- | ---: | ---: | ---: | ---: |
| `dart` | Dart Monkey | 200 | 95 | 0.7 s | 1 |
| `bomb` | Bomb Tower | 400 | 105 | 1.6 s | 1 |
| `ice` | Ice Tower | 300 | 75 | 1.7 s | 0 |

Bloon definitions in `src/bloons.js`:

| Tier | Name | Speed | Layer HP | Leak damage |
| ---: | --- | ---: | ---: | ---: | ---: |
| 0 | Red | 55 | 1 | 1 |
| 1 | Blue | 70 | 1 | 2 |
| 2 | Green | 85 | 1 | 3 |
| 3 | Yellow | 105 | 1 | 4 |
| 4 | Pink | 130 | 1 | 5 |

A round spawns `6 + round * 2` Bloons. The highest possible tier rises every three rounds and is capped at Pink. Each queued Bloon is randomly selected from the current maximum tier or a lower tier. Spawn interval begins at 0.7 seconds and decreases by 0.03 per round, with a 0.22-second minimum. A cleared round grants `$100 + round * 8`, then waits four seconds before the next round automatically starts. The GO button starts the next round immediately when idle; while a round is active it cycles speed 1x, 2x, and 3x.

A popped Bloon layer awards `$2`. Blue, Green, Yellow, and Pink each reveal one lower layer when popped; Red is the terminal layer. Damage greater than one can pass through multiple layers in one hit, awarding `$2` per layer removed. A Bloon that reaches the end removes `tier + 1` lives. Game over occurs at zero lives. Tower sale returns 70% of the tower's total recorded spending.

## 5. Tower behavior

Towers can be placed only inside the playable vertical area, at least 30 logical units from the track, and at least 34 units from another tower. Tower selection uses a 25-unit hit radius. The selected tower displays its range circle.

Dart Monkey currently has two implemented data-driven upgrade paths with four tiers each. Every tower instance stores a four-slot path vector (`0-0-0-0`) so future paths can be added without changing the data shape; slots three and four are reserved and cannot currently be upgraded. The first two visual tiers are shared between paths: green headband at tier 1 and red headband at tier 2. Top-path tier 3/4 use Spike-O-Pult/Juggernaut artwork; bottom-path tier 3/4 use Triple Darts/Super Monkey Fan Club artwork. Only one path may exceed tier 2. Upgrade entries own their costs, stat effects, and visual assets. Spike-O-Pult/Juggernaut projectiles can hit multiple nearby Bloons; Triple Darts and Super Monkey Fan Club fire at multiple targets per attack. Bomb and Ice retain the generic linear upgrade path. Towers start at level 1 and can reach level 3. Upgrade price is `round(baseCost * 0.8 * currentLevel)`. Each generic upgrade multiplies range by 1.12 and fire interval by 0.82. Non-Ice generic towers gain damage at level 3.

Dart towers fire moving projectiles. `projectileCount` controls how many targets receive a projectile per attack. `burstCount` controls how many attacks occur in one burst; subsequent attacks are spaced by `burstInterval`. Bomb towers fire slower moving projectiles that deal area damage to Bloons within 48 units of impact. Ice towers do not create projectiles; they slow every Bloon in range for 1.5 seconds plus 0.5 seconds per tower level. Ice towers above level 1 also deal 1 damage to each Bloon in range when the freeze pulse triggers.

Targeting chooses the in-range, living Bloon with the greatest distance traveled along the track. Projectile speed is 480 logical units/second for Dart and 300 for Bomb, scaled by game speed.

## 6. Track and rendering

The track layout and geometry live in `src/world/track.js`. `Track.resize()` converts normalized points into logical world coordinates, computes cumulative segment lengths, and exposes `positionAt(distance)` and `distanceFrom(x, y)`. `Game` mirrors the generated points and dimensions for the existing renderer API.

The game is rendered by PixiJS using WebGL. The SVGs are loaded as PixiJS textures and displayed as sprites. If an SVG fails to load, `drawAsset` uses a simple circle fallback, so missing artwork should not crash the simulation. The SVGs are original project assets and should remain SVG rather than being replaced with generated raster art. Dart Monkey art is designed from an overhead gameplay view, not a front-facing character portrait. The face is small and asymmetrically tucked toward the lower-right edge of the head, with one hand and dart visible at the side; most of the body stays hidden. Upgrade variants should preserve this shared silhouette while changing only their appropriate headband, equipment, or themed details.

## 7. Important implementation caveats / known limitations

- Dart Monkey currently has two implemented data-driven upgrade paths (four tiers each), stored in a four-slot path vector displayed as `0-0-0-0`; slots three and four are reserved. The standard 2-tier cross-path restriction applies to the two implemented paths. Its upgrade data defines costs, stat effects, and visual assets. Other towers retain the generic linear upgrade.
- The basic child-layer chain is implemented: Blue → Red, Green → Blue, Yellow → Green, Pink → Yellow. A child remains at the same position and retains active slow status.
- Dart projectile pierce now resolves against multiple distinct Bloons near the impact point, up to the projectile's `pierce` stat. This is impact-area piercing, not continuous swept collision along the projectile's entire flight path.
- There are only three tower types and five Bloon tiers.
- There are no maps, alternate tracks, abilities, boss Bloons, audio, online features, or mid-game save/load.
- Tower selection/building is pointer-driven on the canvas plus buttons in the panel. Do not add DOM overlays that block canvas pointer events without checking input behavior.
- `Game.update()` does not rebuild the DOM. UI refresh is throttled to about every 0.15 seconds, while direct player actions trigger immediate refreshes.
- `Game` remains the orchestration facade. Target selection, layer damage, and projectile impact resolution are delegated to `src/systems/combat.js`.
- `UI.refresh()` rebuilds the selected-tower panel with `innerHTML`; preserve the IDs and listeners it expects (`#upgrade`, `#sell`).
- `localStorage` is accessed by `Game` during construction. If making the game run in restricted embedded contexts, guard storage access.

## 8. Build, test, and deploy

No third-party Python dependencies are required. Use Python 3.10+.

```sh
node --test tests/*.test.js
python .github/scripts/build.py --check
python .github/scripts/build.py
python -m http.server 8000 --directory dist
```

Open `http://localhost:8000`. Do not open `index.html` as a `file://` URL because ES module imports are restricted by browsers in that context.

The diagnostic command should fail with a non-zero exit code if the entry page, local HTML assets, relative JS imports, CSS `url(...)` assets, or SVG/XML files are invalid. `--check` must not modify `dist/`. A normal build recreates `dist/` from the source tree and copies only deployable website files, not repository documentation or Python tooling.

GitHub Actions runs the check and build on pushes to `main`, pull requests, and manual dispatch. For non-PR events, it deploys the generated `dist/` artifact to GitHub Pages. The repository's Pages setting must be configured to use **GitHub Actions** as its source. A successful deployment is published at `https://alert-bake.github.io/BTD5Ever/`.

## 9. Shenanigans folder

The root `shenanigans/` folder is a deliberately unserious log of ChatGPT's occasional scripting commentary. Each entry is a standalone Markdown shitpost, ideally tied to a real change just made. ChatGPT may use a playful first-person narrator, but must clearly identify itself as ChatGPT and must not claim to be a human. These files are optional project flavor, not technical authority, and must never be imported into the game or treated as implementation instructions.

## 10. Change protocol for future work

1. Read this file and inspect the actual source before proposing a change.
2. Run `node --test tests/*.test.js` for the dependency-free core-system tests.
2. Keep game rules in `src/game.js`, tower definitions in `src/towers.js`, Bloon stats in `src/bloons.js`, DOM behavior in `src/ui.js`, rendering in `src/renderer/`, scheduling in `src/engine/`, and boot/input wiring in `src/main.js.
3. Keep asset filenames synchronized with the references in `Game.loadAssets()` and `UI.buildButtons()`.
4. Add or update diagnostics when introducing a new asset type, module format, or build input.
5. Run `python .github/scripts/build.py --check` and `python .github/scripts/build.py` after changes. Inspect the resulting `dist/` tree.
6. Update this INFOBASE whenever mechanics, file responsibilities, build commands, or known limitations change. Do not document planned mechanics as implemented.

When diagnosing a bug, identify the owning module first, trace the caller and data flow, then make the smallest testable correction. Prefer explicit console/build diagnostics over silent fallback behavior for developer errors. Runtime fallbacks for optional SVG artwork are intentional.


## 11. Canonical tower stats and firing model

`TOWER_STAT_DEFAULTS` defines a duplicate-free shared stat vocabulary. Optional mechanics use neutral defaults unless a tower defines them.

| Stat | Meaning |
| --- | --- |
| `range` | Attack radius |
| `damage` | Damage per hit |
| `pierce` | Maximum Bloons affected by a piercing projectile |
| `attackSpeed` | Normal attacks per second |
| `attackCooldown` | Additional delay in seconds from effects such as boss slow |
| `burstCount` | Number of attacks in one burst |
| `burstInterval` | Time between attacks inside a burst |
| `projectileCount` | Number of projectiles created by each attack |
| `projectileSpeed` | Projectile travel speed |
| `projectileLifetime` | Maximum projectile lifetime |
| `splashRadius` | Area-of-effect radius |
| `splashDamage` | Area damage |
| `slowAmount` | Movement-speed reduction |
| `slowDuration` | Slow duration |
| `camoDetection` | Can target camo Bloons |
| `leadDamage` | Can damage lead Bloons |
| `frozenDamage` | Can damage frozen Bloons |
| `abilityCooldown` | Ability recharge time |
| `abilityDuration` | Ability active duration |
| `buffRadius` | Support-effect radius |
| `damageBonus` | Bonus damage granted to affected towers |
| `rangeBonus` | Bonus range granted to affected towers |
| `attackSpeedBonus` | Bonus attack speed granted to affected towers |
| `incomePerRound` | Cash generated per round |

`attackSpeed` is attacks per second, so its normal interval is `1 / attackSpeed`. `attackCooldown` is an additive delay and defaults to zero; a temporary effect can add fractional seconds without rewriting base attack speed. Runtime `cooldown` counts down separately.

`burstCount` and `projectileCount` are independent. A burst count of 3 with a projectile count of 2 performs three attacks and creates two projectiles per attack, for six projectiles total. `burstRemaining` and `burstTimer` are runtime state, not definition stats. The registry includes optional future support/ability fields; their presence does not imply those mechanics are implemented.


## 12. Core refactor status

The `refactor/core-foundation` branch begins an incremental refactor without changing the existing game rules or replacing the renderer.

- Track geometry is extracted into `src/world/track.js`.
- Placement validation and tower hit-testing are extracted into `src/systems/placement.js`.
- Round queue generation is extracted into `src/systems/rounds.js`.
- Economy constants and calculations are extracted into `src/systems/economy.js`. Best-round storage is guarded so restricted browser storage cannot prevent game construction.
- `src/game.js` coordinates these modules and gates simulation updates through the `menu`, `playing`, `paused`, and `gameOver` application states. Combat and projectile collision are delegated to `src/systems/combat.js`.
- `tests/systems.test.js` uses Node's built-in test runner. Run it with `node --test tests/*.test.js`; it covers track, round, economy, Bloon layers, damage overflow, projectile pierce, four-slot upgrade paths, and declarative upgrade effects.

The branch has progressed beyond the foundation pass: child-layer Bloons, the main menu, pause/resume states, per-tick swept projectile collision, and in-place run restart now have implementation and tests. Continuous physics collision and multi-child special Bloons remain unimplemented.


## 13. Bloon layers and combat extraction

The five basic Bloon tiers use one hit point per layer. Their child chain is Red → none, Blue → Red, Green → Blue, Yellow → Green, and Pink → Yellow. Popping a non-Red layer changes the existing Bloon entity to its child tier at the same track distance and position; it does not create a second simultaneous entity. Existing slow state is retained through the transition.

`src/systems/combat.js` owns furthest-along target selection, damage application, pop-hit rewards, and projectile impact resolution. Damage can overflow through multiple layers in one hit. Dart projectile pierce currently selects up to `pierce` distinct Bloons around the impact point, ordered furthest-along first. Bomb splash remains a separate area-damage behavior. Continuous swept projectile collision, multi-child special Bloons, and special Bloon properties remain future work.


## 14. Application states, menu, and projectile sweeps

The application has four explicit states: `menu`, `playing`, `paused`, and `gameOver`. The initial state is the main menu; Play starts the simulation, the pause control freezes simulation updates, Resume returns to play, and game over is a terminal overlay. Play again resets the run in-place through `Game.restart()`, preserving the saved best round without reloading the page. A leak that reaches zero lives terminates gameplay immediately for the remainder of that simulation tick. The fixed-step scheduler may continue rendering while paused, but `Game.update()` does not advance gameplay.

Projectile collision checks the segment traveled during the current simulation tick against living Bloons, preventing fast projectiles from skipping over targets between ticks. The first collision along the segment becomes the impact point; existing pierce and Bomb splash resolution then run from that point. This is a per-tick swept segment test, not continuous physics across curved Bloon movement.


## 15. Configurable Bloon attributes (implementation pass)

Bloons now accept optional attribute fields through `createBloon`, including Health, Shell, Fortification, ReinforcedHealth, Immunities, Susceptibilities, Regrow, Camo, SuperCamo, Shielded, ShieldHealth, and Quantum. Canonical design names are accepted and mapped to lowercase runtime properties.

`BloonLayer` accepts a string such as `Green:3` or an array of child definitions. A multi-child result creates separate Bloon entities at the parent's position and track distance. Existing single-child tier transformations remain in-place, and classic damage overflow continues through successive one-child layers.

Damage order is Shield -> Fortification -> actual Health/Shell. Shields do not check immunity or susceptibility tags. A shielded Bloon consumes three projectile pierce per shield interaction; an ordinary Bloon consumes one. Health is the explicit kill pool. If Health is absent, Shell is the kill pool; reaching zero triggers the configured children. Damage-tag multipliers and the remaining attribute behaviors are still an implementation work-in-progress and require dedicated gameplay rules before activation.
