# Refined commuter fit kit

Open [the offline fit test](preview/index.html) to swap two appearances, three shirt colors, and a backpack on the same overhead four-view fit. Use the [character authoring guide](CHARACTER-AUTHORING-GUIDE.md) and [JSON brief template](asset-brief.template.json) for future art.

## Rebuild and extend

Run `node tools/build_commuter_reference.cjs` from the repository root with `sharp` installed. You can set `FIT_SHARP_MODULE` to an installed Sharp module path. The builder reads the frozen source PNG and crop definitions, aligns pixels to the shared grid, exports the separate layers and updates the catalog. It performs no image generation.

Put an authored, aligned transparent item atlas in `layers/`, add a catalog entry to [items.extra.json](items.extra.json), and rebuild. Existing layers are reused and compatible bodies, tops, and bags show up in the offline preview. The [resolver](rig.js) reads the catalog and returns ordered atlas draw commands for an outfit, direction, and pose. The checked-in pilot is one idle pose per direction. See the guide for the rules on adding cuts, body shapes, and movement poses.
