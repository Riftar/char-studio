"use strict";

const fs=require("node:fs/promises");
const path=require("node:path");
const assert=require("node:assert/strict");
const sharp=require(process.env.BUILDING_SHARP_MODULE || "sharp");
const studio=require("../recipe.js");
const root=path.resolve(__dirname,"..");
const at=(...parts)=>path.join(root,...parts);
const read=async file=>JSON.parse(await fs.readFile(at(file),"utf8"));
const json=(file,value)=>fs.writeFile(at(file),JSON.stringify(value,null,2)+"\n");
const transparent={r:0,g:0,b:0,alpha:0};
const canvas=(width,height)=>sharp({create:{width,height,channels:4,background:transparent}});

async function sheet(name){
  const file=at("source",name);
  const raw=await sharp(file).raw().toBuffer({resolveWithObject:true});
  assert.equal(raw.info.channels,4,"Expected transparent PNG: "+name);
  return {file,...raw};
}

function alphaCrop({data,info},cell,id) {
  const {left,top,width,height}=cell;
  let x0=left+width,y0=top+height,x1=-1,y1=-1;
  for(let y=top;y<top+height;y++) for(let x=left;x<left+width;x++){
    if(data[(y*info.width+x)*4+3]<128) continue;
    x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);
  }
  assert(x0>left && y0>top && x1<left+width-1 && y1<top+height-1 && x1>x0 && y1>y0,
    id+" does not have a transparent gutter: "+JSON.stringify({cell,bounds:[x0,y0,x1,y1]}));
  return {left:x0,top:y0,width:x1-x0+1,height:y1-y0+1};
}

async function sprite(source, index, grid, entry, id) {
  const col=index%grid,row=Math.floor(index/grid),w=source.info.width,h=source.info.height;
  const left=Math.floor(col*w/grid),top=Math.floor(row*h/grid);
  const cell=entry.cell || {left,top,width:Math.floor((col+1)*w/grid)-left,height:Math.floor((row+1)*h/grid)-top};
  const crop=alphaCrop(source,cell,id);
  const {data,info}=await sharp(source.file).extract(crop)
    .resize(...(entry.size||[entry.width,entry.height]),{fit:"inside",kernel:"nearest"})
    .raw().toBuffer({resolveWithObject:true});
  // Source transparency sometimes includes a faint matte outside the art.
  for(let pixel=0;pixel<data.length;pixel+=4)
    if(data[pixel+3]<112) data.fill(0,pixel,pixel+4);
  return sharp(data,{raw:{width:info.width,height:info.height,channels:4}})
    .png().toBuffer({resolveWithObject:true});
}

async function paint(kit, recipe) {
  const plan=studio.plan(kit,recipe);
  const [w,h]=plan.size;
  const stack=[];
  for (const layer of plan.layers){
    const {data,info}=await sharp(at(layer.file)).raw().toBuffer({resolveWithObject:true});
    const input=await sharp(studio.tint(data,layer.color,layer.target),
      {raw:{width:info.width,height:info.height,channels:4}})
      .resize(...layer.size,{fit:"fill",kernel:"nearest"}).png().toBuffer();
    stack.push({input,left:layer.position[0],top:layer.position[1]});
  }
  return canvas(w,h).composite(stack).png().toBuffer();
}

function validatePlaces(places,catalogs) {
  for (const [id,place] of Object.entries(places)){
    const [w,h]=place.canvas;
    for(const [name,[x,y]] of Object.entries(place.points))
      assert(x>=0 && x<w && y>=0 && y<h,`${id}/${name} is outside the map`);
    for(const link of place.links) for(const point of link)
      assert(Object.hasOwn(place.points,point),`${id}: missing route point ${point}`);
    const lookup=key=>{
      const [group,asset]=key.split(":");
      const item=catalogs[group]?.sprites[asset];
      assert(item,`${id}: missing sprite ${key}`);
      return item;
    };
    for(const [state,variant] of Object.entries({everyday:{},...place.variants})){
      const entries=place.objects.map(entry=>[...entry]);
      for(const {index,id:replacement} of variant.replace||[]){
        assert(entries[index],"Invalid replacement index");
        const original=lookup(entries[index][0]);
        const next=lookup(replacement);
        assert.deepEqual(next.footprint,original.footprint,`${id}/${state}: replacement footprint shifts`);
        assert.deepEqual(next.sockets.door,original.sockets.door,`${id}/${state}: replacement door shifts`);
        entries[index][0]=replacement;
      }
      entries.push(...(variant.add||[]));
      for(const [key,x,y] of entries){
        const item=lookup(key);
        assert(x>=0&&x<w&&y>=0&&y<h,`${id}: invalid position for ${key}`);
        if(!item.footprint) continue;
        const [dx,dy,fw,fh]=item.footprint, left=x+dx, top=y+dy;
        for(const [from,to] of place.links){
          const [ax,ay]=place.points[from],[bx,by]=place.points[to];
          const steps=Math.max(Math.abs(bx-ax),Math.abs(by-ay),1)*2;
          for(let i=0;i<=steps;i++){
            const px=ax+(bx-ax)*i/steps,py=ay+(by-ay)*i/steps;
            assert(!(px>=left&&px<left+fw&&py>=top&&py<top+fh),
              `${id}/${state}: ${from} → ${to} crosses ${key}`);
          }
        }
      }
    }
  }
}

async function build(){
  const spec=await read("spec.json");
  const recipes=await read("export-recipes.json");
  const places=await read("places.json");
  const existing=await read("reference/catalog.json");
  for(const folder of ["modules","game-export","preview"]) await fs.mkdir(at(folder),{recursive:true});
  const propSource=await sheet(spec.objectSource);
  const objects={};
  for(const [index,[id,entry]] of Object.entries(spec.objects).entries()){
    const {data,info}=await sprite(propSource,index,3,entry,id);
    const file=id+".png";
    await fs.writeFile(at("game-export",file),data);
    objects[id]={file,size:[info.width,info.height],anchor:[Math.floor(info.width/2),info.height-1],kind:"prop",layer:entry.layer,footprint:entry.footprint,sockets:{}};
  }
  const sources=new Map([[spec.buildingSource,await sheet(spec.buildingSource)]]);
  const kit={version:spec.version,palettes:spec.palettes,dimensions:spec.dimensions,families:{},openingModules:{}};
  const shells={};
  for(const [index,[id,entry]] of Object.entries(spec.buildings).entries()){
    const source=entry.source??spec.buildingSource;
    if(!sources.has(source)) sources.set(source,await sheet(source));
    const {data,info}=await sprite(sources.get(source),entry.cellIndex??index,2,entry,id);
    const {width:w,height:h}=info;
    shells[id]={data,w,h};
    const cut=entry.roofCut;
    assert(cut>0 && cut<h,id+" roof split outside building");
    const roofFile=`modules/${id}-roof.png`,wallFile=`modules/${id}-walls.png`;
    // Keep a common canvas and exact integer seams on both retained modules.
    const size=[w+8,h+13], offset=[4,7];
    for(const [file,y,height] of [[roofFile,0,cut],[wallFile,cut,h-cut]]){
      await sharp(data).extract({left:0,top:y,width:w,height}).png().toFile(at(file));
    }
    const lowRoof=`modules/${id}-roof-low.png`;
    const lowHeight=cut-Math.max(4,Math.round(cut*.18));
    await sharp(at(roofFile)).resize(w,lowHeight,{fit:"fill",kernel:"nearest"}).png().toFile(at(lowRoof));
    const anchor=[Math.floor(w/2)+offset[0],h+offset[1]-1];
    const plaque="game-export/blank-plaque.png",ac="game-export/ac-condenser.png";
    const antenna="game-export/roof-antenna.png";
    const awning="reference/market-awning.png";
    const awningSize=entry.awningSize??existing.sprites["market-awning"].size;
    kit.families[id]={
      size,anchor,wallFile,wallPosition:[offset[0],cut+offset[1]],wallSize:[w,h-cut],
      openings:entry.openings,doors:entry.doors,windows:entry.windows,
      roofProfiles:{
        standard:{file:roofFile,position:offset,size:[w,cut]},
        low:{file:lowRoof,position:[offset[0],offset[1]+cut-lowHeight],size:[w,lowHeight]}
      },
      roofs:Object.keys(spec.palettes.roof),walls:Object.keys(spec.palettes.walls),trim:entry.trim,
      footprint:[-Math.floor(w*.42),-24,Math.floor(w*.84),24],
      threshold:entry.threshold,
      sockets:{
        plaque:{file:plaque,size:objects["blank-plaque"].size,position:[anchor[0]-Math.floor(objects["blank-plaque"].size[0]/2)+(entry.plaqueX||0),entry.plaqueY??cut+10]},
        awning:{file:awning,size:awningSize,position:[Math.floor((size[0]-awningSize[0])/2),entry.awningY??cut+12]},
        ac:{file:ac,size:objects["ac-condenser"].size,position:[size[0]-objects["ac-condenser"].size[0]-12,entry.acY??cut+12]},
        antenna:{file:antenna,size:objects["roof-antenna"].size,position:[size[0]-objects["roof-antenna"].size[0]-27,0]}
      }
    };
  }

  for(const [slot,entries] of Object.entries(spec.openingModules)){
    kit.openingModules[slot]={};
    for(const [id,module] of Object.entries(entries)){
      const file=`modules/${slot}-${id}.png`;
      if(module.file){
        const bytes=await fs.readFile(at("source",module.file));
        assert((await sharp(bytes).metadata()).hasAlpha, file+" must have transparency support");
        await sharp(bytes).png().toFile(at(file));
      } else {
        const [x,y,width,height]=module.box;
        const crop={left:x-4,top:y-7,width,height};
        const {data,info}=await sharp(shells[module.source].data).extract(crop)
          .ensureAlpha().raw().toBuffer({resolveWithObject:true});
        await sharp(studio.tint(data,module.tint,"roof"),{raw:{width:info.width,height:info.height,channels:4}})
          .png().toFile(at(file));
      }
      kit.openingModules[slot][id]=file;
    }
  }
  for(const [id,request] of Object.entries(recipes)){
    const recipe=studio.make(kit,request),file=id+".png";
    const {size,anchor,footprint,sockets}=studio.plan(kit,recipe);
    await fs.writeFile(at("game-export",file),await paint(kit,recipe));
    objects[id]={file,size,anchor,kind:"building",layer:"object",footprint,sockets};
  }
  const catalog={format:1,grid:16,sampling:"nearest",sprites:objects};
  validatePlaces(places,{"new":catalog,existing});
  await Promise.all([json("kit.json",kit),json("game-export/catalog.json",catalog),json("game-export/places.json",places)]);
  const images={};
  const paths=new Set();
  for(const family of Object.values(kit.families)){
    for(const profile of Object.values(family.roofProfiles)) paths.add(profile.file);
    paths.add(family.wallFile);
    for(const config of Object.values(family.sockets)) paths.add(config.file);
  }
  for(const group of Object.values(kit.openingModules))
    for(const file of Object.values(group)) paths.add(file);
  for(const [prefix,group] of [["reference",existing],["game-export",catalog]])
    for(const item of Object.values(group.sprites)) paths.add(`${prefix}/${item.file}`);
  for(const name of paths) images[name]="data:image/png;base64,"+(await fs.readFile(at(name))).toString("base64");
  const html=(await fs.readFile(at("preview/index.html"),"utf8")).replace("<!-- STUDIO -->",()=>[
    "<script>",
    inlineScript({kit,recipes,places,catalog,existing,images}),
    "</script>"
  ].join("\n"));
  await fs.writeFile(at("preview/studio.html"),html);
  console.log(`Built ${Object.keys(recipes).length} buildings, ${Object.keys(spec.objects).length} props, and ${Object.keys(places).length} places.`);
}
const [recipeSource,previewSource]=[
  require("node:fs").readFileSync(at("recipe.js"),"utf8"),
  require("node:fs").readFileSync(at("preview/studio.js"),"utf8")
];
function inlineScript(data){
  return "globalThis.buildingStudioData = "+JSON.stringify(data)+";\n"+recipeSource+"\n"+previewSource;
}
build().catch(error=>{console.error(error);process.exitCode=1});
