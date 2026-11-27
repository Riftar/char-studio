"use strict";
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const sharp = require(process.env.FIT_SHARP_MODULE || "sharp");
const root = path.resolve(__dirname, "../assets/characters/commuter-reference");
const W = 96, H = 144;
const poses = ["idle"];
const directions = ["back","front","left","right"];
const palette = { navy: [77,101,125], moss: [103,118,83] };

async function acquireFrames(source){
  const {data,info:{width,height,channels}} = await sharp(source).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  assert.equal(channels,4);
  const cells = JSON.parse(fs.readFileSync(path.join(root,"source/crops.json"),"utf8"));
  return Promise.all(directions.map(async dir=>{
    const [left,top,w,h]=cells[dir];
    assert(left>=0 && top>=0 && left+w<=width && top+h<=height);
    let out = await sharp(data,{raw:{width,height,channels:4}})
      .extract({left,top,width:w,height:h}).resize({height:120,kernel:"nearest"}).raw()
      .toBuffer({resolveWithObject:true});
    const frame=Buffer.alloc(W*H*4);
    const startX=48-Math.floor(out.info.width/2), startY=133-out.info.height;
    for (let y=0;y<out.info.height;y++) out.data.copy(frame,
      ((startY+y)*W+startX)*4, y*out.info.width*4, (y+1)*out.info.width*4);
    return frame;
  }));
}

function separateFabric(frame, dir) {
  const neutral=Buffer.from(frame);
  const top=Buffer.alloc(frame.length);
  for(let y=57;y<102;y++) for(let x=21;x<76;x++){
    const i=(y*W+x)*4;
    const [r,g,b,a]=frame.subarray(i,i+4);
    // Keep ink edges and exclude warm skin. This prototype segments cream fabric only.
    const safeY = dir==="left" || dir==="right" ? y>=59 && y<=98 : y>=61 && y<=99;
    const visibleFabric = safeY && a && b>=104 && r>109 && g>105 && r-b<57 && r-g<37;
    if (!visibleFabric) continue;
    frame.copy(top,i,i,i+4);
    // Each source pixel belongs to exactly one of the two output layers.
    neutral.fill(0,i,i+4);
  }
  return { neutral, top };
}

function uniformTint(mask, tone){
  const result=Buffer.from(mask);
  for(let i=0;i<mask.length;i+=4){
    if(!mask[i+3]) continue;
    const value=(mask[i]*0.25+mask[i+1]*0.55+mask[i+2]*0.2)/192;
    for(let j=0;j<3;j++) result[i+j]=Math.min(255,Math.round(tone[j]*value));
  }
  return result;
}

function backpack(dir, track){
  const d = {
    back:{front:`<path d="M38 67L42 61Q48 59 54 63L60 69L62 93L59 99L38 98L34 93L35 74Z" fill="#374958" stroke="#232b38" stroke-width="2"/>
      <path d="M36 75L39 66L45 63L49 64L45 70L40 84L39 95L35 91Z" fill="#576a79"/>
      <path d="M38 83L57 81L59 85L58 93L39 95L37 91Z" fill="#455969" stroke="#303c48" stroke-width="1.5"/>
      <path d="M40 84L52 83L55 84" fill="none" stroke="#72808b" stroke-width="1.5"/><path d="M51 85h2v3h-2z" fill="#c0a578"/>`},
    front:{front:`<path d="M35 66L33 72L34 85M59 66L62 73L61 85" fill="none" stroke="#303744" stroke-width="3"/>
      <path d="M34 70L35 76M60 70L61 76" stroke="#657381" stroke-width="1.1"/>`},
    left:{rear:`<path d="M57 66L62 63L67 65L72 70L74 92L71 97L60 97L56 92Z" fill="#435663" stroke="#28303a" stroke-width="2"/>
      <path d="M63 66L67 68L69 77L70 92L66 94L69 93L69 76Z" fill="#637681"/>
      <path d="M65 82L72 82L72 89L66 91Z" fill="#364756" stroke="#293645" stroke-width="1.2"/>`,
      front:`<path d="M51 67L56 68L58 76L57 87" fill="none" stroke="#303744" stroke-width="2.5"/>`},
    right:{rear:`<g transform="translate(96 0) scale(-1 1)"><path d="M57 66L62 63L67 65L72 70L74 92L71 97L60 97L56 92Z" fill="#394c5b" stroke="#28303a" stroke-width="2"/>
      <path d="M63 66L67 68L69 77L70 92L66 94L69 93L69 76Z" fill="#566a79"/>
      <path d="M65 82L72 82L72 89L66 91Z" fill="#344455" stroke="#293645" stroke-width="1.2"/></g>`,
      front:`<path d="M45 67L40 68L38 76L39 87" fill="none" stroke="#303744" stroke-width="2.5"/>`},
  };
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${d[dir][track]||""}</svg>`))
    .ensureAlpha().raw().toBuffer();
}

function olderCommuter(body) {
  const result=Buffer.from(body);
  for (let y=13;y<105;y++) for (let x=21;x<76;x++) {
    const i=(y*W+x)*4;
    const [r,g,b,a]=body.subarray(i,i+4);
    if (!a) continue;
    if (y<59 && r>=39 && r<=114 && b>=r-4 && g<=r+13) {
      const change=Math.round((r-30)*0.27)+7;
      result[i]=r+change;
      result[i+1]=g+change;
      result[i+2]=b+change-2;
    } else if (y>=47 && r>=128 && r-g>=14 && r-b>=28) {
      result[i]=r-24;
      result[i+1]=g-28;
      result[i+2]=b-27;
    }
  }
  return result;
}

async function atlas(name, frames){
  const raw=Buffer.concat(frames);
  await sharp(raw,{raw:{width:W,height:H*directions.length,channels:4}}).png().toFile(path.join(root,"layers",name+".png"));
  return "layers/"+name+".png";
}
async function main(){
  const input=path.join(root,"source","approved-turnaround.png");
  const frames=await acquireFrames(input);
  const parts=frames.map((frame,i)=>separateFabric(frame,directions[i]));
  const masks=parts.map(p=>p.top);
  masks.forEach(mask=>assert(mask.some((v,i)=>i%4===3&&v>0)));
  const torsoless=await atlas("commuter-base", parts.map(p=>p.neutral));
  const older=await atlas("commuter-gray-hair",parts.map(p=>olderCommuter(p.neutral)));
  const layers={
    cream:await atlas("shirt-cream",masks),
    navy:await atlas("shirt-navy",masks.map(m=>uniformTint(m,palette.navy))),
    moss:await atlas("shirt-moss",masks.map(m=>uniformTint(m,palette.moss))),
    rear:await atlas("backpack-rear",await Promise.all(directions.map(d=>backpack(d,"rear")))),
    front:await atlas("backpack-front",await Promise.all(directions.map(d=>backpack(d,"front"))))
  };
  const catalog={
    format:1, style:"jabodetabek-overhead-v1", frame:[W,H], origin:[48,132], pixelsPerWorldUnit:3, directions, poses,
    slots:["body","bottom","shoes","top","outer","hair","headwear","facewear","bag","handheld"],
    order:["bag-rear","hair-rear","base","bottom","shoes","top","outer","hair-front","headwear","facewear","bag-front","handheld"],
    fits:{"commuter-straight-v1":{tracks:{},defaults:{body:"commuter-01",top:"shirt-cream"},required:["body","top"]}},
    items:{
      "commuter-01":{name:"Commuter 01",slot:"body",fits:["commuter-straight-v1"],tracks:{base:torsoless}},
      "commuter-02":{name:"Gray-haired commuter",slot:"body",fits:["commuter-straight-v1"],tracks:{base:older}},
      "shirt-cream":{name:"Cream shirt",slot:"top",fits:["commuter-straight-v1"],tracks:{top:layers.cream}},
      "shirt-navy":{name:"Navy shirt",slot:"top",fits:["commuter-straight-v1"],tracks:{top:layers.navy}},
      "shirt-moss":{name:"Moss shirt",slot:"top",fits:["commuter-straight-v1"],tracks:{top:layers.moss}},
      "day-backpack":{name:"Day backpack",slot:"bag",fits:["commuter-straight-v1"],tracks:{"bag-rear":layers.rear,"bag-front":layers.front}}
    }
  };
  const extra = JSON.parse(fs.readFileSync(path.join(root,"items.extra.json"),"utf8"));
  for (const [id,item] of Object.entries(extra)) {
    if (Object.hasOwn(catalog.items,id)) throw new Error(`Duplicate item ID ${id}`);
    for (const file of Object.values(item.tracks)) {
      if (!/^layers\/[a-z0-9-]+\.png$/.test(file)) throw new Error(`${id}: invalid layer filename`);
      const image = await sharp(path.join(root,file)).metadata();
      if (image.width!==W*poses.length || image.height!==H*directions.length || !image.hasAlpha) {
        throw new Error(`${id}: expected an RGBA atlas on the shared frame grid`);
      }
    }
    catalog.items[id]=item;
  }
  require(path.join(root,"rig.js"))(catalog);
  fs.writeFileSync(path.join(root,"catalog.json"),JSON.stringify(catalog,null,2)+"\n");
  fs.writeFileSync(path.join(root,"preview/catalog.js"),"globalThis.fitCatalog = "+JSON.stringify(catalog)+";\n");
}
main().catch(error=>{console.error(error);process.exitCode=1});
