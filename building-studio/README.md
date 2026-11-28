# Jabodetabek Building Studio

An offline authoring tool for building exteriors and neighborhood layouts in *Sehari di Jabodetabek*. Open `preview/studio.html` in a browser to compose buildings. Pick a family and type a seed to update the preview immediately. Set any control to **From seed** to vary it with the seed or choose a value to hold it fixed. Toggle **Preview edits in a matching building** to see the result in a place without editing that place’s layout. Save a flattened PNG and a recipe with placement data. Use **Load recipe** to restore a saved design.

The studio includes eight structural families. The Blok M set adds a three-storey Melawai ramen ruko, a two-storey thrift and record ruko, a low creative venue, and an MRT stair entrance alongside the Depok, Bekasi, and Manggarai families. The transit entrance keeps an open stairway. Width, wall height, windows, paint, and roof still vary on that family. The same seed and kit version choose the same compatible parts. A family defines the camera, floor count, and layout of door and window openings. The generator varies the width and wall height, swaps roof pieces, fits shared door and window inserts into named slots, and applies palette and fitting variants. The standard and low roofs share the same seam with the walls. The height control resizes the facade within the existing storey count. Width updates the collision span and door offset. The footprint keeps the same depth when wall height changes.

## Rebuild

Run from the studio folder:

```sh
npm ci
npm run build
npm run verify
```

The build slices manually approved regions from the saved ImageGen PNGs, writes roof and wall modules, bakes sixteen sample exteriors, and packages the browser preview. It checks place references, waypoints, and route centerlines for each shown state. Rebuilding uses the saved art and does not call ImageGen. The browser and the CLI use the same recipe and palette calculations. Their PNG encoders may produce different bytes.

## Extend the kit

1. Keep the refined street board and adjacent module visible while generating a new family. Follow the [original prompts](source/IMAGEGEN.md). Approve a front-facing orthographic shell at gameplay scale with a clear threshold.
2. Register generated source cells, fitting positions, and door and window rectangles in `spec.json`. Use a sealed roof-to-wall seam and integer coordinates. In `openingModules`, a module can reference a crop from a family or a saved PNG under `source/`. Match the style and provide artwork that fully covers the original opening. Add the module ID to the compatible families’ `doors` or `windows` lists. Add a new family for a different number of storeys, opening arrangement, or base geometry.
3. Add a named build in `export-recipes.json`. A recipe saved from the browser has a resolved `recipe` object ready to copy into that file. A saved recipe from v1 loads with the original openings and standard dimensions. Keep seed and kit version with approved assets. Source properties and module dimensions belong in this studio.
4. Add a location in `places.json` using anchor-based sprite placements and explicit interaction points. Use a state override for an event instead of moving the ordinary building. Preview route and interaction points. Test actual actor clearance and movement in the game.
5. Copy the finished PNGs and JSON from `game-export/` to the game assets. The game pack uses the existing object catalog for previously released assets.

The place previews use a simple test surface. They provide exterior layouts, placement data, and mission entry points. Interiors, NPC behavior, and playable missions are separate game work.

The [Blok M source brief](source/BLOK-M-IMAGEGEN.md) records the local references and exact generation prompt for the four new shells. The Blok M layout uses a composite street with everyday and creative-market states.
