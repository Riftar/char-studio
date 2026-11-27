"use strict";

const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"../..");
const asset=path.join(root,"assets/characters/commuter-reference");
const built=path.join(__dirname,"generated");
const catalog=require(path.join(built,"catalog.json"));
const out=process.argv[2] || path.join(built,"workbench.html");
const image=file=>"data:image/png;base64,"+fs.readFileSync(file).toString("base64");
const files=new Set([...Object.values(catalog.fits),...Object.values(catalog.items)]
  .flatMap(entry=>Object.values(entry.tracks)));
const images=Object.fromEntries([...files].map(file=>[file,image(path.join(built,file))]));
for(const file of ["shade-tree.png","kos.png","toko.png","concrete-planter.png","galon.png"])
  images[file]=image(path.join(asset,"preview",file));
const script=[
  "globalThis.walkDemoData="+JSON.stringify({catalog,images})+";",
  fs.readFileSync(path.join(asset,"rig.js"),"utf8"),
  fs.readFileSync(path.join(root,"animation/player.js"),"utf8"),
  fs.readFileSync(path.join(__dirname,"preview.js"),"utf8")
].join("\n");
const html=fs.readFileSync(path.join(__dirname,"preview.html"),"utf8")
  .replace("<!-- inline-workbench -->",()=>"<script>\n"+script+"\n</script>");
fs.writeFileSync(out,html);
console.log(`Open ${out} in a browser.`);
