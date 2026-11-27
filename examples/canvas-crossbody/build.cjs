"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const sharp = require("sharp");
const root = path.resolve(__dirname, "../../assets/characters/commuter-reference");
const catalog = require(path.join(root,"catalog.json"));
const placement = require("./placement.json");

async function extractPouch(source, crop, maxSize) {
  return sharp(source).extract(crop).resize(...maxSize,
    { fit:"inside", kernel:"nearest" }).ensureAlpha().png().toBuffer();
}

async function composeTrack(track, source) {
  const [width,height] = catalog.frame;
  const rows = catalog.directions.length;
  const layers = [];
  for (const [row, direction] of catalog.directions.entries()) {
    const spec = placement[direction];
    if (track !== spec.track) continue;
    const strap = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><path d="${spec.strap}" fill="none" stroke="#44372e" stroke-width="3" stroke-linecap="round"/><path d="${spec.strap}" fill="none" stroke="#82705c" stroke-width="1" stroke-linecap="round"/></svg>`);
    const pouch = await extractPouch(source,spec.crop,spec.maxSize);
    layers.push({input:strap,left:0,top:row*height});
    layers.push({input:pouch,left:spec.position[0],top:row*height+spec.position[1]});
  }
  await sharp({create:{width,height:height*rows,channels:4,background:{r:0,g:0,b:0,alpha:0}}})
    .composite(layers).png().toFile(path.join(root,"layers",`canvas-crossbody-${track}.png`));
}

async function main() {
  const source=path.join(__dirname,"canvas-crossbody-source.png");
  await Promise.all(["front","rear"].map(track=>composeTrack(track,source)));
}

main().catch(error=>{console.error(error);process.exitCode=1});
