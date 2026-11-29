# BTD5Ever

A standalone, mobile-first browser tower-defense prototype built with HTML Canvas, native JavaScript modules, CSS, and original SVG assets.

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
- `src/main.js`: initialization, animation loop, and pointer input
- `src/game.js`: game state, rounds, track, towers, Bloon movement, combat, and Canvas rendering
- `src/towers.js`: tower definitions and creation/upgrades
- `src/bloons.js`: Bloon definitions and creation
- `src/ui.js`: HUD, tower controls, and game-over UI
- `assets/`: original SVG game artwork
- `.github/scripts/build.py`: Python standard-library build and diagnostics
- `.github/workflows/build.yml`: automated build and Pages deployment
- `shenanigans/`: clearly-labelled ChatGPT scripting notes and shitposts

The prototype currently has three tower types and five basic Bloon tiers. Three-path upgrades, child-spawning Bloon hierarchy, and true projectile pierce are not implemented yet.

BTD5Ever is an independent fan project and is not affiliated with or endorsed by Ninja Kiwi.
