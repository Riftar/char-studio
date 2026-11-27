# Canvas crossbody sample

This sample adds a different bag silhouette to the same commuter fit. Both people can wear it with any of the three existing shirts. Try it by choosing **Canvas crossbody** in the wardrobe preview.

The [ImageGen source](canvas-crossbody-source.png) includes four pouch views. The [placement data](placement.json) records each crop, final size, waist placement, and fitted strap path. The sample builder writes two transparent PNGs for front and rear drawing. Its item entry in [items.extra.json](../../assets/characters/commuter-reference/items.extra.json) registers the accessory; the resolver and preview use their existing catalog logic.

From the repository root, run:

```sh
npm ci
npm run build:sample
npm run verify
```

The check covers two bodies, three shirt colors, and four idle facings. It verifies that changing the bag preserves the existing body and shirt draw commands.

![Canvas crossbody fitted to the gray-haired commuter](preview.png)
