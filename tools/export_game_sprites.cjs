"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const sharp = require("sharp");
const createRig = require("../assets/characters/commuter-reference/rig.js");

async function readJson(file) {
  return JSON.parse(await fs.readFile(file, "utf8"));
}

async function exportSprites(catalogPath, castPath, out) {
  const catalog = await readJson(catalogPath);
  const cast = await readJson(castPath);
  const rig = createRig(catalog);
  const [width, height] = catalog.frame;
  const columns = catalog.poses.length;
  const rows = catalog.directions.length;
  const sheets = {};
  const validated = new Set();

  await fs.mkdir(out, { recursive: true });
  for (const [id, look] of Object.entries(cast)) {
    if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`Invalid character ID: ${id}`);
    const frames = [];
    for (const [row, direction] of catalog.directions.entries()) {
      for (const [column, pose] of catalog.poses.entries()) {
        const parts = rig.resolve(look, direction, pose);
        if (!parts.some(part => part.track === "base")) {
          throw new Error(`Missing base sprite for ${id} ${direction}/${pose}`);
        }
        const layers = [];
        for (const { file, sourceRect } of parts) {
          const input = path.resolve(path.dirname(catalogPath), file);
          if (!validated.has(input)) {
            const info = await sharp(input).metadata();
            if (info.width !== width * columns || info.height !== height * rows || !info.hasAlpha) {
              throw new Error(`Invalid animation layer: ${file}`);
            }
            validated.add(input);
          }
          const [left, top, w, h] = sourceRect;
          const png = await sharp(input).extract({ left, top, width: w, height: h }).png().toBuffer();
          layers.push({ input: png, left: 0, top: 0 });
        }
        const transparent = { r: 0, g: 0, b: 0, alpha: 0 };
        const input = await sharp({ create: { width, height, channels: 4, background: transparent } })
          .composite(layers).png().toBuffer();
        frames.push({ input, left: column * width, top: row * height });
      }
    }
    const file = `${id}.png`;
    await sharp({
      create: { width: width * columns, height: height * rows, channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 } }
    }).composite(frames).png().toFile(path.join(out, file));
    sheets[id] = file;
  }
  const manifest = {
    format: 1,
    frame: catalog.frame,
    origin: catalog.origin,
    pixelsPerWorldUnit: catalog.pixelsPerWorldUnit,
    sampling: "nearest",
    directions: catalog.directions,
    poses: catalog.poses,
    animations: catalog.animations,
    sheets
  };
  await fs.writeFile(path.join(out, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(`Exported ${Object.keys(sheets).length} flattened character sheets.`);
}

const [, , catalog, cast, out] = process.argv;
if (!catalog || !cast || !out) {
  console.error("Usage: node tools/export_game_sprites.cjs <catalog.json> <cast.json> <output-directory>");
  process.exitCode = 1;
} else {
  exportSprites(path.resolve(catalog), cast, out).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
