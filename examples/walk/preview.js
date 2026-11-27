"use strict";

const {catalog,images}=globalThis.walkDemoData;
const rig=globalThis.createCommuterFitRig(catalog);
const player=globalThis.createCharacterAnimationPlayer(catalog,{clip:"walk",direction:"right"});
const $=selector=>document.querySelector(selector);
const actor=$("#person"), shirt=$("#top"), bag=$("#bag"), clip=$("#clip"), direction=$("#direction");
const street=$("#street").getContext("2d"), grid=$("#turntable").getContext("2d");
const timeline=$("#timeline"), toggle=$("#toggle"), travel=$("#travel");
const sprites=new Map();
const clipLabels={idle:"Idle",walk:"Walk",wait:"Waiting idle",wave:"Greeting wave","ticket-tap":"Ticket-gate tap"};
let running=!matchMedia("(prefers-reduced-motion: reduce)").matches, previous=null, offset=0;
let frameButtons=[];

function options(select,entries,value){
  select.replaceChildren(...entries.map(([id,label])=>new Option(label,id)));
  if (value!=null) select.value=value;
}
function outfit(){
  const fitId=catalog.items[actor.value].fits[0];
  const shared=fitId==="commuter-straight-v1";
  return {fit:fitId,items:{body:actor.value,...(shared?{top:shirt.value,bag:bag.value||null}:{})}};
}
function wardrobe(){
  const look=outfit();
  const items=slot=>Object.entries(catalog.items).filter(([,i])=>i.slot===slot && i.fits.includes(look.fit))
    .map(([id,i])=>[id,i.name]);
  const shared=look.fit==="commuter-straight-v1";
  const oldTop=shirt.value,oldBag=bag.value;
  options(shirt,shared?items("top"):[["","Fixed outfit"]],shared&&items("top").some(([id])=>id===oldTop)?oldTop:null);
  options(bag,shared?[["","No bag"],...items("bag")]:[["","Fixed outfit"]],shared?oldBag:null);
  shirt.disabled=bag.disabled=!shared;
}
function rect(ctx,color,x,y,w,h){
  ctx.fillStyle=color;ctx.fillRect(x,y,w,h);
}
function backdrop(){
  street.setTransform(3,0,0,3,0,0);
  street.imageSmoothingEnabled=false;
  for(let y=0;y<144;y+=16)for(let x=0;x<384;x+=16){
    const slot=((x/16)*13+(y/16)*9+(x*y/256)*7)%4;
    rect(street,["#b6af9f","#b0a995","#b5ab9a","#bdb3a1"][slot],x,y,16,16);
    rect(street,"#a79f8d",x,y+15,16,1);rect(street,"#a79f8d",x,y,1,15);
  }
  rect(street,"#858d87",0,133,384,11);rect(street,"#d2c7b0",0,132,384,2);
  for(const [name,x,y] of [["shade-tree.png",5,-5],["kos.png",102,-47],["toko.png",242,-47],["concrete-planter.png",80,57],["galon.png",317,83]])
    street.drawImage(sprites.get(name),x,y);
}
function draw(ctx,look,dir,pose,x,y,scale){
  const [ox,oy]=catalog.origin;
  ctx.fillStyle="#41484042";ctx.beginPath();ctx.ellipse(x,y,16*scale,4*scale,0,0,Math.PI*2);ctx.fill();
  for (const {file,sourceRect} of rig.resolve(look,dir,pose)){
    const [,,w,h]=sourceRect;
    ctx.drawImage(sprites.get(file),...sourceRect,Math.round(x-ox*scale),Math.round(y-oy*scale),
      Math.round(w*scale),Math.round(h*scale));
  }
}
function render(now){
  backdrop();
  const look=outfit(), density=catalog.pixelsPerWorldUnit;
  let x=190,y=121;
  if (travel.checked && now.clip==="walk"){
    if (["left","right"].includes(now.direction)) x=now.direction==="right"?24+(offset%336):360-(offset%336);
    else y=now.direction==="front"?108+(offset%22):130-(offset%22);
  }
  if (now.clip==="ticket-tap") {
    const readerX=x+(["left","back"].includes(now.direction)?-17:17);
    const readerY=y-21;
    rect(street,"#444e4c",readerX-4,readerY,8,20);
    rect(street,"#788684",readerX-3,readerY+5,5,14);
    rect(street,"#2d4141",readerX-5,readerY-3,10,6);
    rect(street,now.pose==="tap-contact"?"#a5e393":"#708f83",readerX-3,readerY-2,6,2);
  }
  draw(street,look,now.direction,now.pose,x,y,1/density);
  grid.imageSmoothingEnabled=false;
  for (const [index,dir] of catalog.directions.entries()){
    rect(grid, now.direction===dir?"#a9ad9c":"#899a90",index*144,0,144,166);
    rect(grid,"#6c8277",index*144+19,147,106,1);
    draw(grid,look,dir,now.pose,index*144+72,146,1);
  }
  frameButtons.forEach((button,index)=>button.setAttribute("aria-pressed",String(index===now.index)));
}
function setRunning(next){
  running=next;
  toggle.setAttribute("aria-pressed",String(next));
  toggle.textContent=next?"Pause":"Play";
}
function rebuildTimeline(){
  timeline.replaceChildren();
  frameButtons=catalog.animations[clip.value].frames.map((pose,index)=>{
    const button=document.createElement("button");
    button.type="button";
    button.textContent=pose;
    button.addEventListener("click",()=>{
      setRunning(false);render(player.seek(index));
    });
    timeline.append(button);
    return button;
  });
}
function tick(timestamp){
  const dt=previous===null?0:Math.min((timestamp-previous)/1000,0.05);
  previous=timestamp;
  if(running){
    const now=player.advance(dt);
    offset+=dt*Number($("#speed").value)*44;
    render(now);
    if(now.finished) setRunning(false);
  }
  requestAnimationFrame(tick);
}
async function start(){
  await Promise.all(Object.entries(images).map(async([key,uri])=>{
    const image=new Image(); image.src=uri; await image.decode(); sprites.set(key,image);
  }));
  options(actor,Object.entries(catalog.items).filter(([,item])=>item.slot==="body").map(([id,item])=>[id,item.name]),"commuter-01");
  options(clip,Object.keys(catalog.animations).map(id=>[id,clipLabels[id]||id]),"walk");
  options(direction,catalog.directions.map(id=>[id,id[0].toUpperCase()+id.slice(1)]),"right");
  wardrobe();
  options(bag,[...bag.options].map(entry=>[entry.value,entry.text]),"canvas-crossbody");
  rebuildTimeline();
  actor.addEventListener("change",()=>{wardrobe();render(player.current());});
  for(const control of [bag,shirt,travel]) control.addEventListener("change",()=>render(player.current()));
  clip.addEventListener("change",()=>{
    player.play(clip.value);
    offset=0;
    rebuildTimeline();
    setRunning(!matchMedia("(prefers-reduced-motion: reduce)").matches);
    render(player.current());
  });
  direction.addEventListener("change",()=>{offset=0;player.setDirection(direction.value);render(player.current());});
  $("#speed").addEventListener("input",()=>{
    const speed=Number($("#speed").value);
    player.setRate(speed);
    $("#speed-value").value=speed+"×";
  });
  toggle.addEventListener("click",()=>{
    if(!running && player.current().finished) player.play(clip.value,{restart:true});
    setRunning(!running);
  });
  setRunning(running);
  $("#status").textContent="";
  render(player.current());
  document.documentElement.dataset.ready="true";
  requestAnimationFrame(tick);
}
start().catch(error=>{$("#status").textContent="Could not load the animation pack.";console.error(error);});
