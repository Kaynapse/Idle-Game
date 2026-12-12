# Sprites

Hand-built pixel art as code. `pixkit.py` holds the drawing kit (regions, 4-tone ramps lit from the top-left, selective outlines) plus Leo and the weapon icons; `pixaliens.py` holds the alien roster and bosses; `pixplanets.py` holds the map art (the Earth and Mars surfaces with their chapter spots, the small planets, card icons, the sun and the star field).

Run `python tools/sprites/build.py` from the repo root to rebuild everything in `assets/sprites/` (Leo's sheet, icons, every alien and boss in the normal, glow and void act palettes, the map art in `map/`, and `sprites.json` with frame sizes, counts, anchors and the map's chapter spots). Needs Pillow (`pip install pillow`); the game itself only loads the PNGs and JSON. A PNG is only rewritten when its pixels change, so a rebuild leaves unchanged art alone. `--out DIR` writes the whole set under DIR instead (the tests use it to check a rebuild gives the same files).

Art changes (colours, shapes, new frames) are made here and approved in chat first; then rebuild and commit the PNGs together with the script change.
