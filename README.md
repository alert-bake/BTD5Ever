# BTD5Ever

A standalone, mobile-first browser tower-defense game built with PixiJS 8, native JavaScript modules, CSS, and original SVG assets.

## Live site

Once GitHub Pages is enabled for this repository with **Source: GitHub Actions**, every successful push to `main` builds and deploys the site:

https://alert-bake.github.io/BTD5Ever/

Pull requests run diagnostics and build the site but do not deploy it. The workflow can also be started manually from the Actions tab.

## Build and diagnose locally

Requires Python 3.10+ and no third-party packages.

```sh
python .github/scripts/build.py --check
python .github/scripts/build.py
python -m http.server 8000 --directory dist
```

Open `http://localhost:8000`.

The diagnostic pass checks the HTML entry point, local HTML references, relative JavaScript imports, CSS asset paths, and SVG/XML validity. It exits with a non-zero status when it finds a problem. A normal build recreates `dist/` with only the files needed to run the game.

## Project layout

- `index.html`: browser entry point and game UI shell
- `styles/main.css`: responsive mobile-first styling
- `src/main.js`: PixiJS initialization, scheduler wiring, and pointer input
- `src/renderer/pixi-renderer.js`: PixiJS scene, SVG textures, and rendering
- `src/engine/scheduler.js`: fixed-step simulation and independent timer-driven rendering
- `src/game.js`: game state, rounds, track, towers, Bloon movement, combat, and fixed-step updates
- `src/towers.js`: canonical tower stat defaults, tower definitions, and creation/upgrades
- `src/bloons.js`: Bloon definitions and creation
- `src/ui.js`: main menu, HUD, pause/resume, tower controls, and game-over UI
- `assets/`: original SVG game artwork
- `.github/scripts/build.py`: Python standard-library build and diagnostics
- `.github/workflows/build.yml`: automated build and Pages deployment
- `shenanigans/`: clearly-labelled ChatGPT scripting notes and shitposts

PixiJS 8.23.0 is loaded as a pinned browser ES module from jsDelivr. There are no npm, bundler, or build-time dependencies. The game targets 30 simulation ticks per second and 60 render callbacks per second using `setTimeout`; browser throttling means these are targets, not hard real-time guarantees.

Tower firing separates `attackSpeed` (attacks per second), additive `attackCooldown`, `burstCount` (attacks per burst), and `projectileCount` (projectiles per attack). The shared defaults live in `src/towers.js`.

The prototype currently has three tower types and five basic Bloon tiers. The application includes a main menu, pause/resume states, child-layer Bloons, and per-tick swept projectile collision. Three-path upgrades, child-spawning special Bloons, and continuous physics collision remain unimplemented.

BTD5Ever is an independent fan project and is not affiliated with or endorsed by Ninja Kiwi.
