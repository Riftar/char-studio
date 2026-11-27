"use strict";

const catalog=globalThis.fitCatalog;
const rig=globalThis.createCommuterFitRig(catalog);
const fit="commuter-straight-v1";
const person=document.querySelector("#person");
const shirt=document.querySelector("#shirt");
const bag=document.querySelector("#bag");
const status=document.querySelector("#status");
const images = new Map();
const props=[["shade-tree.png",-10,0],["kos.png",55,-39],["toko.png",169,-37],["concrete-planter.png",27,65],["galon.png",251,93]];
function readImage(key, src) {
  const image=new Image();
  image.src=globalThis.fitInlineAssets?.[key] || src;
  return image.decode().then(()=>images.set(key,image));
}
function look(){
  return {fit,items:{body:person.value,top:shirt.value,bag:bag.value || null}};
}
function box(ctx,fill,x,y,w,h) {
  ctx.fillStyle=fill;
  ctx.fillRect(x,y,w,h);
}
function drawActor(ctx,direction,x,y,size){
  const [ox,oy]=catalog.origin;
  ctx.fillStyle="#38474047";
  ctx.beginPath();
  ctx.ellipse(x,y,19*size,5*size,0,0,Math.PI*2);
  ctx.fill();
  for(const {file,sourceRect} of rig.resolve(look(),direction,"idle")){
    const [,,w,h]=sourceRect;
    ctx.drawImage(images.get(file),...sourceRect,
      Math.round(x-ox*size),Math.round(y-oy*size),Math.round(w*size),Math.round(h*size));
  }
}
function render(){
  const t=document.querySelector("#turntable").getContext("2d");
  t.imageSmoothingEnabled=false;
  catalog.directions.forEach((dir,i)=>{
    box(t,i%2 ? "#a1aaa0":"#adb0a0",i*192,0,192,193);
    box(t,"#899486",i*192+31,155,130,1);
    drawActor(t,dir,i*192+96,153,1);
  });
  const s=document.querySelector("#scene").getContext("2d");
  s.setTransform(3,0,0,3,0,0);
  s.imageSmoothingEnabled=false;
  for(let y=0;y<120;y+=16) for(let x=0;x<300;x+=16){
    const tones=["#b0a895","#b7b09e","#a8a38f","#b9b09d"];
    box(s,tones[((x/16)*(y/16)+x/16+y/16)%4],x,y,16,16);
    box(s,"#a09b8c",x,y+15,16,1);
    box(s,"#a09b8c",x,y,1,15);
  }
  props.forEach(([name,x,y])=>s.drawImage(images.get(name),x,y));
  drawActor(s,"back",130,114,1/3);
  drawActor(s,"right",212,115,1/3);
}
async function start(){
  const layers = new Set([
    ...Object.values(catalog.fits).flatMap(item=>Object.values(item.tracks)),
    ...Object.values(catalog.items).flatMap(item=>Object.values(item.tracks))
  ]);
  await Promise.all([...layers].map(file=>readImage(file,"../"+file))
    .concat(props.map(([file])=>readImage(file,file))));
  bag.add(new Option("No bag",""));
  for(const [id,item] of Object.entries(catalog.items)){
    if(!item.fits.includes(fit)) continue;
    if(item.slot==="body") person.add(new Option(item.name,id));
    if(item.slot==="top") shirt.add(new Option(item.name,id));
    if(item.slot==="bag") bag.add(new Option(item.name,id));
  }
  for(const select of [person,shirt,bag]) select.addEventListener("change",render);
  document.querySelector("#reset").addEventListener("click",()=>{
    person.value=catalog.fits[fit].defaults.body;
    shirt.value=catalog.fits[fit].defaults.top;bag.value="";render();
  });
  render();
  status.textContent="";
  document.documentElement.dataset.ready="true";
}
start().catch(err=>{status.textContent="Could not load the fit catalog or a sprite layer.";console.error(err);});
