"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const sharp = require("sharp");
const root = path.resolve(__dirname, "../../assets/characters/commuter-reference");
const catalog = require(path.join(root, "catalog.json"));
const rig = require(path.join(root, "rig.js"))(catalog);
const id = "canvas-crossbody";
const bag = catalog.items[id];
const fit = "commuter-straight-v1";

async function main() {
  const [w,h] = catalog.frame;
  const atlas = {};
  for (const file of Object.values(bag.tracks)) {
    const {data,info} = await sharp(path.join(root,file)).raw().toBuffer({resolveWithObject:true});
    assert.deepEqual([info.width,info.height,info.channels],[w,h*catalog.directions.length,4]);
    atlas[file] = data;
  }
  let combinations = 0;
  for (const body of ["commuter-01","commuter-02"]) {
    for (const top of ["shirt-cream","shirt-navy","shirt-moss"]) {
      for (const [row,direction] of catalog.directions.entries()) {
        const look = {fit,items:{body,top,bag:id}};
        const withBag = rig.resolve(look,direction,"idle");
        const withoutBag = rig.resolve({fit,items:{body,top,bag:null}},direction,"idle");
        assert.deepEqual(withBag.filter(part=>!part.track.startsWith("bag-")),withoutBag);
        const wear = withBag.filter(part=>part.track.startsWith("bag-"));
        assert.deepEqual(wear.map(part=>part.track),["bag-rear","bag-front"]);
        assert(wear.every(part=>part.sourceRect[1]===row*h));
        const seen = wear.some(part=>{
          const data = atlas[part.file];
          const start = row*w*h*4;
          for (let p=start+3;p<start+w*h*4;p+=4) if (data[p]>128) return true;
          return false;
        });
        assert(seen,`Missing visible bag for ${direction}`);
        combinations++;
      }
    }
  }
  console.log(`Canvas crossbody verified across ${combinations} body, shirt, and direction combinations.`);
}

main().catch(error=>{console.error(error);process.exitCode=1});
