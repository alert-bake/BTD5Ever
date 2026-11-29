# BTD5Ever

A standalone, browser-based tower-defense prototype. The game source and original SVG assets are bundled in `BTD5Ever-project.zip`; `build.py` validates the archive and builds the static site.

## Build and diagnose

Requires Python 3.10+ and no third-party packages.

```sh
python build.py --check
python build.py
python -m http.server 8000 --directory dist
```

Open `http://localhost:8000`.

The build checks archive integrity, the HTML entry point, local HTML references, JavaScript imports, and CSS asset paths. It exits with a non-zero status when it finds a problem.

## Layout

- `BTD5Ever-project.zip`: modular game source, CSS, and hand-authored SVG assets
- `build.py`: validation and static build pipeline
- `.github/workflows/pages.yml`: automated build and GitHub Pages deployment

The prototype currently has three tower types and five basic Bloon tiers. Three-path upgrades, child-spawning Bloon hierarchy, and true projectile pierce are not implemented yet.

BTD5Ever is an independent fan project and is not affiliated with or endorsed by Ninja Kiwi.