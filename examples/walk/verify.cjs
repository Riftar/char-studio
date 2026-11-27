"use strict";

const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const os=require("node:os");
const path=require("node:path");
const {spawnSync}=require("node:child_process");
const sharp=require("sharp");
const catalog=require("./generated/catalog.json");
const createPlayer=require("../../animation/player.js");
const rig=require("../../assets/characters/commuter-reference/rig.js")(catalog);

async function main(){
  const clock=createPlayer(catalog,{clip:"walk",direction:"right"});
  assert.equal(clock.current().pose,"contact-a");
  assert.equal(clock.advance(0.1).pose,"down-a");
  clock.setDirection("left");
  assert.equal(clock.current().pose,"down-a");
  clock.setRate(0.5);
  assert.equal(clock.advance(0.2).pose,"pass-a");
  clock.seek(5);
  assert.equal(clock.current().pose,"pass-b");
  assert.equal(clock.advance(0.21).pose,"contact-a");
  clock.play("idle");
  assert.equal(clock.current().pose,"idle");
  assert.throws(()=>clock.setDirection("diagonal"),/Unknown direction/);

  const one = {...catalog,animations:{...catalog.animations, tap:{frames:["contact-a","down-a"],durationsMs:[70,80],loop:false}}};
  const once=createPlayer(one,{clip:"tap"});
  assert.deepEqual([once.advance(0.2).pose,once.current().finished],["down-a",true]);
  once.play("tap",{restart:true});
  assert.equal(once.current().finished,false);

  clock.setRate(1);

  for (const name of ["wave","ticket-tap"]) {
    clock.play(name,{restart:true});
    const {durationsMs}=catalog.animations[name];
    const total=durationsMs.reduce((sum,ms)=>sum+ms,0)/1000;
    assert.equal(clock.advance(total-0.01).finished,false);
    assert.deepEqual([clock.advance(0.02).finished,clock.current().pose],[true,"idle"]);
  }
  clock.play("wait",{restart:true});
  assert.equal(clock.advance(1.1).pose,"wait-breathe");
  assert.equal(clock.advance(30).finished,false);

  const refs=new Set();
  for (const [fit,config] of Object.entries(catalog.fits)){
    const opts=fit==="commuter-straight-v1"?{bag:"canvas-crossbody",top:"shirt-moss"}:{};
    const look={fit,items:{body:config.defaults.body,...opts}};
    for(const direction of catalog.directions) for(const pose of catalog.poses){
      const parts=rig.resolve(look,direction,pose);
      assert.equal(parts.filter(p=>p.track==="base").length,1);
      const expected=[catalog.poses.indexOf(pose)*96,catalog.directions.indexOf(direction)*144,96,144];
      for(const part of parts){
        assert.deepEqual(part.sourceRect,expected);
        refs.add(part.file);
      }
    }
  }
  for(const file of refs){
    const info=await sharp(path.join(__dirname,"generated",file)).metadata();
    assert(info.hasAlpha && info.width===96*catalog.poses.length && info.height===144*4,file);
  }
  await validateFrameImport();
  console.log("Verified timeline, layered poses, one-shot completion and authored-frame export.");
}

async function validateFrameImport(){
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),"jabodetabek-animation-"));
  try{
    const w=96,h=144;
    const pixels=await sharp({create:{width:w,height:h,channels:4,background:{r:40,g:60,b:80,alpha:1}}}).png().toBuffer();
    await fs.writeFile(path.join(tmp,"frame.png"),pixels);
    const input={
      frame:[w,h],origin:[48,132],pixelsPerWorldUnit:3,poses:["idle"],directions:["back"],
      slots:["body"],order:["base"],fits:{test:{defaults:{body:"test"},required:["body"],tracks:{}}},
      items:{test:{slot:"body",fits:["test"],tracks:{base:"unused.png"}}}
    };
    await fs.writeFile(path.join(tmp,"source.json"),JSON.stringify(input));
    const spec={
      catalog:"source.json",poses:["idle","reach"],
      animations:{idle:{frames:["idle"],durationsMs:[100],loop:true},reach:{frames:["reach"],durationsMs:[200],loop:false}},
      tracks:{"unused.png":{"back/idle":"frame.png","back/reach":"frame.png"}}
    };
    async function run(){
      const file=path.join(tmp,"animation.json");
      await fs.writeFile(file,JSON.stringify(spec));
      return spawnSync(process.execPath,[path.resolve(__dirname,"../../tools/build_animation.cjs"),file,path.join(tmp,"output")],{encoding:"utf8"});
    }
    const good=await run();
    assert.equal(good.status,0,good.stderr);
    const art=await sharp(path.join(tmp,"output/atlases/00-unused.png")).raw().toBuffer({resolveWithObject:true});
    assert.deepEqual([art.info.width,art.info.height],[192,144]);
    assert.deepEqual([...art.data.subarray(96*4,96*4+4)],[40,60,80,255]);
    delete spec.tracks["unused.png"]["back/reach"];
    const bad=await run();
    assert.notEqual(bad.status,0);
    assert.match(bad.stderr,/Missing frame/);
  }finally{await fs.rm(tmp,{recursive:true,force:true});}
}

main().catch(error=>{console.error(error);process.exitCode=1});
