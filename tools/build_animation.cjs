"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const sharp = require("sharp");

const at = (root,file) => path.resolve(root,file);
const read = async file => JSON.parse(await fs.readFile(file,"utf8"));
const gestures = {
  "wave-rise": [[8, 5], [13, 0]],
  "wave-open": [[10, 3], [13, -13]],
  "wave-flick": [[10, 3], [19, -11]],
  "tap-ready": [[5, 8], [10, 4]],
  "tap-reach": [[10, 5], [17, 1]],
  "tap-contact": [[13, 4], [23, -1]],
};
const frameKey = (direction,pose) => `${direction}/${pose}`;

function validate(spec, catalog) {
  if (!Array.isArray(spec.poses) || !spec.poses.includes("idle") ||
      spec.poses.some(p=>!p || !/^[a-z0-9-]+$/.test(p)) ||
      new Set(spec.poses).size!==spec.poses.length) throw new Error("Pose IDs must be unique and include idle.");
  if (!spec.animations?.idle) throw new Error("An idle clip is required.");
  for (const [name,clip] of Object.entries(spec.animations)) {
    if (!clip.frames?.length || !Array.isArray(clip.durationsMs) ||
        clip.frames.length!==clip.durationsMs.length ||
        clip.frames.some(p=>!spec.poses.includes(p)) ||
        clip.durationsMs.some(ms=>!Number.isFinite(ms) || ms<=0) ||
        typeof clip.loop!=="boolean") throw new Error(`Invalid clip ${name}.`);
  }
  if (spec.procedural) {
    const {legStart,sole,poses}=spec.procedural;
    if (!Number.isInteger(legStart) || !Number.isInteger(sole) ||
        legStart<0 || sole<=legStart || sole>=catalog.frame[1]) throw new Error("Invalid leg range.");
    for (const name of spec.poses) {
      const pose=poses?.[name];
      if (!pose || !Number.isInteger(pose.bob) || Math.abs(pose.bob)>8 ||
          (pose.lean!==undefined && (!Number.isInteger(pose.lean) || Math.abs(pose.lean)>8)) ||
          (pose.gesture!==undefined && !Object.hasOwn(gestures,pose.gesture)) ||
          [pose.a,pose.b].some(pair=>!Array.isArray(pair) || pair.length!==2 ||
            pair.some(n=>!Number.isInteger(n) || Math.abs(n)>16) || pair[1]<0))
        throw new Error(`Invalid procedural offsets for ${name}.`);
    }
  }
  if (!spec.procedural && !spec.tracks) throw new Error("Specify authored tracks or procedural poses.");
  if (!catalog.poses.includes("idle")) throw new Error("Source catalog must have an idle pose.");
}

async function readPixels(png,width,height) {
  const {data, info}=await sharp(png).raw().toBuffer({resolveWithObject:true});
  if (info.width!==width || info.height!==height || info.channels!==4)
    throw new Error(`Expected an RGBA image of ${width}×${height}: ${png}`);
  return data;
}
function copyPixel(from,to,i,j,shade) {
  if (shade===1) from.copy(to,j,i,i+4);
  else {
    for(let c=0;c<3;c++) to[j+c]=Math.round(from[i+c]*shade);
    to[j+3]=from[i+3];
  }
}

function animatePose(input,w,h,originX,direction,pose,limits,canDrawLegs) {
  const result=Buffer.alloc(input.length);
  const side=direction==="left" || direction==="right";
  const facing=direction==="left"?-1:1;
  const {legStart,sole}=limits;
  const legs=[pose.a,pose.b];

  // Shift every layer together above the hips so sleeve and bag seams align.
  // Side views have one visible leg in the still. Paint a shaded second leg behind it.
  function paint(rows,offset,shade,whichHalf) {
    for(let y=rows[0];y<rows[1];y++) for(let x=0;x<w;x++) {
      if (whichHalf!==null && Number(x>=originX)!==whichHalf) continue;
      const i=(y*w+x)*4;
      if (!input[i+3]) continue;
      const t=Math.max(0,Math.min(1,(y-legStart)/(sole-legStart)));
      const lean=Math.round((pose.lean||0)*(1-t)*facing);
      const dx=lean+(side?Math.round(offset[0]*t*facing):Math.round(offset[0]*t/4));
      const dy=Math.round(pose.bob*(1-t)-offset[1]*t);
      if (x+dx>=0 && x+dx<w && y+dy>=0 && y+dy<h)
        copyPixel(input,result,i,((y+dy)*w+x+dx)*4,shade);
    }
  }
  if (side && canDrawLegs && (pose.a[0]!==pose.b[0] || pose.a[1]!==pose.b[1]))
    paint([legStart,h],legs[1],0.78,null);
  paint([0,legStart],[0,0],1,null);
  if (side) paint([legStart,h],legs[0],1,null);
  else {
    paint([legStart,h],legs[0],1,0);
    paint([legStart,h],legs[1],1,1);
  }
  if (pose.gesture && canDrawLegs) addGesture(result,w,h,originX,direction,pose);
  return result;
}

function addGesture(frame,w,h,cx,direction,pose) {
  const side=direction==="left" || direction==="right";
  const sign=direction==="left" || direction==="back" ? -1 : 1;
  const y=69+pose.bob;
  let edge=cx;
  for (let x=0;x<w;x++) {
    if (frame[(y*w+x)*4+3]>=200 && sign*(x-edge)>0) edge=x;
  }
  const x=edge-sign*4;
  const [elbow,hand]=gestures[pose.gesture];
  const ex=x+sign*elbow[0], ey=y+elbow[1];
  const hx=x+sign*hand[0], hy=y+hand[1];
  const sample=(px,py)=>frame.subarray((py*w+px)*4,(py*w+px)*4+3);
  const sleeve=sample(x,y);
  let skin=[188,139,104];
  // Use an exposed part of this identity's head or hand to pick its complexion.
  let count=0, color=[0,0,0];
  for(let sy=45;sy<=101;sy++) for(let sx=cx-24;sx<=cx+24;sx++) {
    const offset=(sy*w+sx)*4;
    const [r,g,b,a]=frame.subarray(offset,offset+4);
    if(a<220 || r<120 || r-g<18 || g-b<12 || r-b>105 || (sy<57 && side)) continue;
    color[0]+=r;color[1]+=g;color[2]+=b;count++;
  }
  if(count) skin=color.map(value=>Math.round(value/count));
  function line(x1,y1,x2,y2,radius,rgb) {
    const steps=Math.max(Math.abs(x2-x1),Math.abs(y2-y1),1);
    for(let i=0;i<=steps;i++){
      const px=Math.round(x1+(x2-x1)*i/steps), py=Math.round(y1+(y2-y1)*i/steps);
      for(let dy=-radius;dy<=radius;dy++) for(let dx=-radius;dx<=radius;dx++){
        if(dx*dx+dy*dy>radius*radius || px+dx<0 || px+dx>=w || py+dy<0 || py+dy>=h) continue;
        frame.set([...rgb,255],((py+dy)*w+px+dx)*4);
      }
    }
  }
  const outline=[43,42,46];
  line(x,y,ex,ey,4,outline);
  line(ex,ey,hx,hy,3,outline);
  line(x,y,ex,ey,3,sleeve.some(Boolean)?sleeve:[104,108,102]);
  line(ex,ey,hx,hy,2,skin);
  if(pose.gesture.startsWith("tap-")){
    line(hx+sign,hy-2,hx+sign*3,hy-1,2,[39,53,55]);
    line(hx+sign,hy-2,hx+sign*3,hy-1,1,[120,167,151]);
  }
}

async function build(specFile,out) {
  const spec=await read(specFile);
  const specRoot=path.dirname(specFile);
  const sourceFile=at(specRoot,spec.catalog);
  const sourceRoot=path.dirname(sourceFile);
  const catalog=await read(sourceFile);
  validate(spec,catalog);
  const [w,h]=catalog.frame;
  const directions=catalog.directions;
  const remapped={...catalog,poses:spec.poses,animations:spec.animations};
  const actorLimits=new Map();
  for (const [id,actor] of Object.entries(spec.fixedActors||{})) {
    const fitId=`npc-${id}`;
    if (!/^[a-z0-9-]+$/.test(id) || Object.hasOwn(catalog.fits,fitId) ||
        Object.hasOwn(catalog.items,fitId) || typeof actor.file!=="string")
      throw new Error(`Invalid fixed actor: ${id}`);
    const file=at(specRoot,actor.file);
    if (actor.legStart!==undefined && (!spec.procedural || !Number.isInteger(actor.legStart) ||
        actor.legStart<0 || actor.legStart>=spec.procedural.sole))
      throw new Error(`Invalid leg start: ${id}`);
    if (spec.procedural) actorLimits.set(file,{...spec.procedural,legStart:actor.legStart??spec.procedural.legStart});
    catalog.fits[fitId]={name:actor.name,defaults:{body:fitId},required:["body"],tracks:{}};
    catalog.items[fitId]={name:actor.name,slot:"body",fits:[fitId],tracks:{base:file}};
  }
  const references=new Map();
  for (const value of Object.values(catalog.fits))
    for (const file of Object.values(value.tracks)) references.set(file,true);
  for (const value of Object.values(catalog.items))
    for (const file of Object.values(value.tracks))
      references.set(file,Boolean(references.get(file) || value.slot==="body"));

  const validFrames=new Set(directions.flatMap(direction=>spec.poses.map(pose=>frameKey(direction,pose))));
  for (const [file, overrides] of Object.entries(spec.tracks||{})) {
    if (!references.has(file)) throw new Error(`Unknown layer in the frame import: ${file}`);
    for (const key of Object.keys(overrides))
      if (!validFrames.has(key)) throw new Error(`Unknown frame in the frame import: ${file} ${key}`);
  }
  const temporary=await fs.mkdtemp(path.join(path.dirname(out),".animation-"));
  try {
    await fs.mkdir(path.join(temporary,"atlases"));
    const files=new Map();
    for (const [index,[file,body]] of [...references].entries()) {
      const output=`atlases/${String(index).padStart(2,"0")}-${path.basename(file)}`;
      const frames=[];
      const overrides=spec.tracks?.[file];
      let idle;
      if (spec.procedural) idle=await sharp(at(sourceRoot,file)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
      if (idle && (idle.info.width!==w*catalog.poses.length || idle.info.height!==h*directions.length))
        throw new Error(`Source layer dimensions do not match the catalog: ${file}`);
      for (const [row,direction] of directions.entries()) {
        let base;
        if (idle) {
          base=Buffer.alloc(w*h*4);
          const col=catalog.poses.indexOf("idle");
          for(let y=0;y<h;y++) {
            const start=((row*h+y)*idle.info.width+col*w)*4;
            idle.data.copy(base,y*w*4,start,start+w*4);
          }
        }
        for (const [col,pose] of spec.poses.entries()) {
          const key=frameKey(direction,pose);
          let data;
          if (Object.hasOwn(overrides||{},key)) {
            data=overrides[key]===null?Buffer.alloc(w*h*4):await readPixels(at(specRoot,overrides[key]),w,h);
          } else if (spec.procedural) {
            data=pose==="idle"?base:animatePose(base,w,h,catalog.origin[0],direction,spec.procedural.poses[pose],actorLimits.get(file)||spec.procedural,body);
          } else {
            throw new Error(`Missing frame: ${file} ${key}. Use null only for intentionally invisible layers.`);
          }
          const input=await sharp(data,{raw:{width:w,height:h,channels:4}}).png().toBuffer();
          frames.push({input,left:col*w,top:row*h});
        }
      }
      await sharp({create:{width:w*spec.poses.length,height:h*directions.length,channels:4,background:"#00000000"}})
        .composite(frames).png().toFile(at(temporary,output));
      files.set(file,output);
    }
    const tracks=entry=>({...entry,tracks:Object.fromEntries(Object.entries(entry.tracks).map(([track,file])=>[track,files.get(file)]))});
    remapped.fits=Object.fromEntries(Object.entries(catalog.fits).map(([id,fit])=>[id,tracks(fit)]));
    remapped.items=Object.fromEntries(Object.entries(catalog.items).map(([id,item])=>[id,tracks(item)]));
    require("../assets/characters/commuter-reference/rig.js")(remapped);
    await fs.writeFile(at(temporary,"catalog.json"),JSON.stringify(remapped,null,2)+"\n");
    await fs.mkdir(out,{recursive:true});
    await fs.mkdir(path.join(out,"atlases"),{recursive:true});
    for (const file of files.values()) await fs.rename(at(temporary,file),at(out,file));
    await fs.rename(at(temporary,"catalog.json"),at(out,"catalog.json"));
    console.log(`Exported ${files.size} layered atlases × ${directions.length} directions × ${spec.poses.length} poses.`);
  } finally {
    await fs.rm(temporary,{recursive:true,force:true});
  }
}

const [, , specFile,out]=process.argv;
if (!specFile || !out) {
  console.error("Usage: node tools/build_animation.cjs <animation.json> <output-directory>");
  process.exitCode=1;
} else {
  const target=path.resolve(out);
  fs.mkdir(path.dirname(target),{recursive:true})
    .then(()=>build(path.resolve(specFile),target))
    .catch(error=>{console.error(error.message);process.exitCode=1});
}
