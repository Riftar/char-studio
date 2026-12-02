# Char Studio

A modular 2D character kit for [Sehari di Jabodetabek](https://github.com/Riftar/sim-game). The approved overhead style follows the small back-facing character in the original Jakarta neighborhood reference.

The first fit supports two commuter appearances, three shirt colorways, a removable backpack, and a canvas crossbody in four idle views. The same clothes fit both people because their bodies share a pose grid and ground pivot.

![Refined commuter fit preview](assets/characters/commuter-reference/preview/swap-preview.png)

## Use the kit

- [Character authoring guide](assets/characters/commuter-reference/CHARACTER-AUTHORING-GUIDE.md) covers reference matching, prompts, fit geometry, layering, and approval checks.
- [JSON brief template](assets/characters/commuter-reference/asset-brief.template.json) specifies a new identity, wearable, or fit for an art pass.
- Open [the offline preview](assets/characters/commuter-reference/preview/index.html) from a local clone to try the swaps. The checked-in PNGs and catalog are enough to run it.
- [Original source art and prompts](assets/characters/commuter-reference/source) records the ImageGen trial and refinement. You can rebuild the kit from the saved source without calling ImageGen.

## Building Studio

The [Building Studio](building-studio/README.md) uses a seed and compatible parts to compose editable Jakarta exteriors. The Blok M set includes a ramen ruko, a thrift and record shop, an M Bloc–inspired creative venue, and an MRT stair entrance. Open the [standalone preview](building-studio/preview/studio.html) from a local checkout to edit or export buildings.

From this repository root, install dependencies with `npm ci`, then run `npm run build:buildings` and `npm run verify:buildings`. The studio exports PNGs and layout data for [sim-game](https://github.com/Riftar/sim-game/tree/main/assets/game/places).

## City layout assets

The [City Layout inputs](city-layout/README.md) include independently generated fictional districts for offline compiler tests and optional [Jakarta Pusat and Jakarta Selatan layers](city-layout/examples/jakarta-pusat-selatan/README.md) for geographically recognizable game scenes. The original regional source archive and older Blok M source sample have been removed. The city fixture tools and map viewers run with Python and browser APIs. See [licensing and provenance](DATA-LICENSES.md) for the MIT code licence and ODbL geographic data.

## Animation

The [animation tools](animation/README.md) compile authored sprite frames or a procedural draft into fit-compatible atlases. Run `npm run build:animation` to build the offline workbench, then `npm run verify:animation` to check playback and frame import. Run `npm run export:game` to bake the cast into sprite sheets and a timing manifest for the game.

## Sample accessory

The [canvas crossbody sample](examples/canvas-crossbody/README.md) shows an accessory going from ImageGen source to fitted layers and a catalog entry. Run `npm run build:sample` to rebuild it and `npm run verify` to check its fit across both people, all three shirts, and all four directions.

## Tools and game integration

The **sprite builder** aligns saved artwork to the shared frame grid and exports transparent layers and a versioned catalog. To add an authored item, put the PNG in `layers/`, register its slot, fit, and tracks in [items.extra.json](assets/characters/commuter-reference/items.extra.json), and rebuild. The builder checks dimensions and alpha.

```sh
npm ci
npm run build
```

The **wardrobe resolver** is dependency-free JavaScript. It accepts a fit, item selections, facing, and pose and returns ordered atlas draw commands. Engines can call it directly in JavaScript or port it using the same JSON schema.

```js
const catalog = require("./assets/characters/commuter-reference/catalog.json");
const rig = require("./assets/characters/commuter-reference/rig.js")(catalog);
const layers = rig.resolve({
  fit: "commuter-straight-v1",
  items: { body: "commuter-02", top: "shirt-navy", bag: "day-backpack" }
}, "left", "idle");
// Draw each file and sourceRect in order at the actor's ground position,
// offset by catalog.origin / catalog.pixelsPerWorldUnit.
```

The fit kit handles wardrobe compatibility, depth, and sprite-frame selection. Movement, animation timing, and gameplay live in the game. Additional poses and clothing cuts require aligned artwork before they can be equipped.

## Optional 3D rendering

[Three.js r187](www/vendor/README.md) is bundled locally for future 3D scenes and weather effects. Its core runtime is 2.13 MB with local imports. Verify it using `python3 tools/verify_three.py`. The current city viewers use Canvas.

## Licence

Repository-authored software is MIT-licensed. Geographic data retains ODbL 1.0. See [data and asset licensing](DATA-LICENSES.md).
