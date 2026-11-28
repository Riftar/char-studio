"use strict";

const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const sharp = require(process.env.BUILDING_SHARP_MODULE || "sharp");
const studio = require("../recipe.js");
const root = path.resolve(__dirname,"..");
const kit = require("../kit.json");
const catalog = require("../game-export/catalog.json");
const places = require("../game-export/places.json");
const recipes = require("../export-recipes.json");
const spec = require("../spec.json");
const placeSources = require("../places.json");
const hash = file => createHash("sha256").update(fs.readFileSync(file)).digest("hex");

async function verify() {
  const exports = fs.readdirSync(path.join(root,"game-export"));
  const files = exports.map(file=>path.join(root,"game-export",file));
  const before = files.map(hash);
  const rebuilt = spawnSync(process.execPath,[path.join(__dirname,"build.cjs")],{encoding:"utf8"});
  assert.equal(rebuilt.status,0,rebuilt.stderr);
  assert.deepEqual(before,files.map(hash));
  for(const [id, family] of Object.entries(kit.families)){
    const requests = Array.from({length:60},(_,index)=>({family:id,seed:"sample-"+index}));
    const recipes = requests.map(request=>studio.make(kit,request));
    assert.deepEqual(recipes,requests.map(request=>studio.make(kit,request)));
    assert(new Set(recipes.map(r=>r.roof)).size>1,id);
    assert.equal(new Set(recipes.map(r=>r.roofProfile)).size,2,id);
    assert.throws(()=>studio.make(kit,{family:id,seed:"0",trim:"invalid"}),/Incompatible/);
    const standard=studio.make(kit,{family:id,seed:"qa",width:"standard",height:"standard",door:"original",window:"original"});
    const base=studio.plan(kit,standard);
    const door=family.doors.find(id=>id!=="original")??"original";
    const window=family.windows.find(id=>id!=="original")??"original";
    const changed=studio.plan(kit,studio.make(kit,{...standard,width:"wide",height:"tall",door,window}));
    assert(changed.size[0]>base.size[0]&&changed.size[1]>base.size[1],id);
    assert(changed.footprint[2]>base.footprint[2],id);
    assert.equal(base.footprint[3],changed.footprint[3],id+" facade height does not change footprint depth");
    for(const [slot,variant] of Object.entries({door,window})){
      if(variant!=="original") assert(
        changed.layers.filter(layer=>layer.file===kit.openingModules[slot][variant]).length===family.openings[slot].length,id);
    }
    for(const r of [...recipes,standard])
      for(const layer of studio.plan(kit,r).layers){
        const [x,y]=layer.position,[w,h]=layer.size;
        const [bw,bh]=studio.plan(kit,r).size;
        assert(x>=0&&y>=0&&w>0&&h>0&&x+w<=bw&&y+h<=bh,id+" layer inside canvas");
      }
    for(const roof of Object.values(family.roofProfiles)){
      const info = await sharp(path.join(root,roof.file)).metadata();
      assert.equal(roof.position[1]+info.height,family.wallPosition[1],id+" roof joins walls");
    }
  }
  for(const [id, item] of Object.entries(catalog.sprites)){
    const file = path.join(root,"game-export",item.file);
    const {width,height,hasAlpha} = await sharp(file).metadata();
    assert.deepEqual([width,height],item.size,id);
    assert(hasAlpha,id);
    const bounds=await sharp(file).extract({left:0,top:0,width:1,height:1}).raw().toBuffer();
    assert.equal(bounds[3],0,id);
  }
  assert.deepEqual(Object.keys(catalog.sprites).sort(),[...Object.keys(recipes),...Object.keys(spec.objects)].sort());
  assert.deepEqual(places,placeSources);
  console.log(`Verified deterministic recipes and exports, roof seams, and ${Object.keys(catalog.sprites).length} transparent sprites.`);
}

verify().catch(error=>{console.error(error);process.exitCode=1});
