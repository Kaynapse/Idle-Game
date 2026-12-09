# Sprites

Hand-built pixel art as code. `pixkit.py` holds the drawing kit (regions, 4-tone ramps lit from the top-left, selective outlines) plus Leo and the weapon icons; `pixaliens.py` holds the alien roster and bosses.

Run `python tools/sprites/build.py` from the repo root to rebuild everything in `assets/sprites/` (Leo's sheet, icons, every alien and boss in the normal, glow and void act palettes, and `sprites.json` with frame sizes, counts and anchors). Needs Pillow (`pip install pillow`); the game itself only loads the PNGs and JSON.

Art changes (colours, shapes, new frames) are made here and approved in chat first; then rebuild and commit the PNGs together with the script change.
