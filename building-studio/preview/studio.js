"use strict";

const {kit,recipes,places,catalog,existing,images}=globalThis.buildingStudioData;
const studio=globalThis.buildingRecipe;
const $=id=>document.getElementById(id);
const imageCache=new Map();
const tintCache=new Map();
const groundColors=["#bdb2a0","#b3aa99","#b9ae9c","#c0b7a8"];
const depth={ground:0,object:1,overhead:2};
const names={"melawai-ramen":"Melawai ramen ruko","blok-m-thrift":"Blok M thrift and records","blok-m-venue":"Blok M creative venue","blok-m-mrt":"Blok M MRT entrance",bakery:"Bakery",repair:"Repair shop",recycling:"Bank sampah",hall:"Balai warga",none:"None",plaque:"Blank sign",ac:"AC unit",awning:"Market awning",teal:"Teal double door",timber:"Timber door",shutter:"Roller shutter",glazed:"Glazed display",louvered:"Louvers",grille:"Security grille",original:"Original"};
let lastRecipe,lastPlan;
const choices={width:"width",height:"height",window:"window",door:"door",roof:"roof","roof-profile":"roofProfile",walls:"walls",trim:"trim"};

function cap(id){return names[id]||id[0].toUpperCase()+id.slice(1);}
function choose(id, choices, empty){
  $(""+id).replaceChildren(...(empty?[new Option("From seed","")]:[]),
    ...choices.map(key=>new Option(cap(key),key)));
}
function tintLayer(layer){
  const bitmap=imageCache.get(layer.file);
  if(!layer.color) return bitmap;
  const key=[layer.file,layer.color.join(",")].join(":");
  if(tintCache.has(key)) return tintCache.get(key);
  const tile=document.createElement("canvas");
  tile.width=bitmap.width;tile.height=bitmap.height;
  const ctx=tile.getContext("2d",{willReadFrequently:true});
  ctx.drawImage(bitmap,0,0);
  const data=ctx.getImageData(0,0,tile.width,tile.height);
  data.data.set(studio.tint(data.data,layer.color,layer.target));
  ctx.putImageData(data,0,0);
  tintCache.set(key,tile);
  return tile;
}

function renderBuilding(){
  const family=$("family").value;
  const overrides=Object.fromEntries(Object.entries(choices).map(([id,key])=>[key,$(id).value||null]));
  lastRecipe=studio.make(kit,{family,seed:$("seed").value,...overrides});
  lastPlan=studio.plan(kit,lastRecipe);
  const canvas=$("builder");
  [canvas.width,canvas.height]=lastPlan.size;
  const ctx=canvas.getContext("2d");
  ctx.imageSmoothingEnabled=false;
  for(const layer of lastPlan.layers) ctx.drawImage(tintLayer(layer),...layer.position,...layer.size);
  $("resolved").textContent=`${lastPlan.size.join(" × ")} px · ${cap(lastRecipe.width)} width · ${cap(lastRecipe.height)} walls · ${cap(lastRecipe.window)} windows · ${cap(lastRecipe.door)} · ${cap(lastRecipe.roof)} / ${cap(lastRecipe.roofProfile)} roof · ${cap(lastRecipe.walls)} paint · ${cap(lastRecipe.trim)}`;
  if($("live-place").checked) renderPlace();
}

function selectFamily(recipe){
  const spec=kit.families[$("family").value];
  choose("width",Object.keys(kit.dimensions.width),true);
  choose("height",Object.keys(kit.dimensions.height),true);
  choose("window",spec.windows,true);
  choose("door",spec.doors,true);
  choose("roof",spec.roofs,true);
  choose("roof-profile",Object.keys(spec.roofProfiles),true);
  choose("walls",spec.walls,true);
  choose("trim",spec.trim,true);
  if(recipe) for(const [id,key] of Object.entries(choices)) $(id).value=recipe[key]??"";
  renderBuilding();
}

function ground(ctx,w,h){
  for(let y=0;y<h;y+=16) for(let x=0;x<w;x+=16){
    const i=((x/16)*7+(y/16)*11+(x*y/256)*3)%4;
    ctx.fillStyle=groundColors[i];ctx.fillRect(x,y,16,16);
    ctx.fillStyle="#a49c8d";ctx.fillRect(x,y+15,16,1);ctx.fillRect(x,y,1,15);
  }
  ctx.fillStyle="#848a83";ctx.fillRect(0,h-13,w,13);
  ctx.fillStyle="#d3c9b1";ctx.fillRect(0,h-15,w,2);
}

function renderPlace(){
  const place=places[$("place").value];
  const appearance=place.variants?.[$("state").value];
  const canvas=$("scene");
  [canvas.width,canvas.height]=place.canvas;
  const ctx=canvas.getContext("2d");ctx.imageSmoothingEnabled=false;
  ground(ctx,...place.canvas);
  const replacements=new Map((appearance?.replace||[]).map(({index,id})=>[index,id]));
  const objects=place.objects.map(([id,x,y],i)=>[replacements.get(i)||id,x,y]);
  for(const object of appearance?.add||[]) objects.push(object);
  const live=$("live-place").checked && lastRecipe;
  let previewed=false;
  const placed=objects.map(([ref,x,y])=>{
    const [group,id]=ref.split(":");
    const item=(group==="new"?catalog:existing).sprites[id];
    if(live && group==="new" && recipes[id]?.family===lastRecipe.family){
      previewed=true;
      return {item:{...item,anchor:lastPlan.anchor},image:$("builder"),x,y};
    }
    const prefix=group==="new"?"game-export":"reference";
    return {item,image:imageCache.get(prefix+"/"+item.file),x,y};
  }).sort((a,b)=>depth[a.item.layer]-depth[b.item.layer]||a.y-b.y);
  for(const {item,image,x,y} of placed) ctx.drawImage(image,x-item.anchor[0],y-item.anchor[1]);
  if($("points").checked){
    ctx.setLineDash([3,3]);ctx.strokeStyle="#304f46";ctx.lineWidth=1;
    for(const [a,b] of place.links){
      ctx.beginPath();ctx.moveTo(...place.points[a]);ctx.lineTo(...place.points[b]);ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.font="8px system-ui";ctx.textAlign="center";
    for(const [label,[x,y]] of Object.entries(place.points)){
      ctx.fillStyle="#ffeead";ctx.fillRect(x-2,y-2,5,5);
      ctx.strokeStyle="#15362c";ctx.strokeRect(x-2,y-2,5,5);
      ctx.fillStyle="#18362c";ctx.fillText(label,x,y+13);
    }
  }
  const hint=live ? (previewed?" Live edit preview. Saved layout data stays fixed.":" Choose a family present in this place to preview it here.") : "";
  $("hook").textContent=place.missionHook+hint;
}

function selectPlace(){
  $("state").replaceChildren(new Option("Everyday",""),...Object.keys(places[$("place").value].variants||{}).map(k=>new Option(cap(k.replace("-"," ")),k)));
  $("state").disabled=$("state").options.length===1;
  renderPlace();
}

function download(blob,name){
  const url=URL.createObjectURL(blob);
  const link=document.createElement("a");link.href=url;link.download=name;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

async function start(){
  await Promise.all(Object.entries(images).map(async([name,uri])=>{
    const image=new Image();image.src=uri;await image.decode();imageCache.set(name,image);
  }));
  $("place").replaceChildren(...Object.entries(places).map(([key,place])=>new Option(place.name,key)));
  $("place").value="blok-m-melawai-strip";
  choose("family",Object.keys(kit.families),false);
  $("family").value="melawai-ramen";
  $("place").addEventListener("change",selectPlace);
  $("family").addEventListener("change",()=>selectFamily());
  for(const id of ["state","points","live-place"]) $(id).addEventListener("change",renderPlace);
  $("seed").addEventListener("input",renderBuilding);
  for(const id of Object.keys(choices)) $(id).addEventListener("change",renderBuilding);
  $("shuffle").addEventListener("click",()=>{
    $("seed").value="block-"+crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
    renderBuilding();
  });
  $("png").addEventListener("click",()=>$("builder").toBlob(blob=>{
    if(blob) download(blob,lastRecipe.family+".png");
  }));
  $("json").addEventListener("click",()=>{
    const {size,anchor,footprint,sockets}=lastPlan;
    const data={kitVersion:kit.version,recipe:lastRecipe,size,anchor,footprint,sockets,
      overrides:Object.fromEntries(Object.entries(choices).map(([id,key])=>[key,$(id).value||null]))};
    download(new Blob([JSON.stringify(data,null,2)+"\n"],{type:"application/json"}),lastRecipe.family+".json");
  });
  $("load").addEventListener("click",()=>$("recipe-file").click());
  $("recipe-file").addEventListener("change",async event=>{
    const file=event.target.files[0];
    if(!file) return;
    try{
      const saved=JSON.parse(await file.text());
      if(saved.kitVersion!==kit.version && saved.kitVersion!==1) throw new Error("This recipe belongs to another kit version.");
      const legacy=saved.kitVersion===1?{width:"standard",height:"standard",door:"original",window:"original"}:{};
      const request={...legacy,...saved.recipe,...saved.overrides};
      if(typeof request.seed!=="string") throw new Error("This recipe is missing its seed.");
      studio.make(kit,request);
      $("family").value=request.family;
      $("seed").value=request.seed;
      selectFamily(request);
      $("status").textContent="";
    }catch(error){ $("status").textContent=error.message; }
    finally{event.target.value="";}
  });
  selectPlace();selectFamily();
  $("status").textContent="";
  document.documentElement.dataset.ready="true";
}
start().catch(error=>{$("status").textContent=error.message;console.error(error);});
