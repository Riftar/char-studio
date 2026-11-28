/* The CLI and the offline studio share seeded selection, geometry and palettes. */
(function (factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else globalThis.buildingRecipe = factory();
})(function () {
  function hash(value) {
    let state = 2166136261;
    for (const char of String(value)) state = Math.imul(state ^ char.codePointAt(0), 16777619);
    return state >>> 0;
  }

  function make(kit, {family, seed, roof, roofProfile, walls, trim, width, height, window, door}) {
    if (!Object.hasOwn(kit.families, family)) throw new Error("Unknown building family: "+family);
    const base = kit.families[family];
    const pick = (slot, values, override) => {
      if (override != null && !values.includes(override)) throw new Error("Incompatible "+slot+": "+override);
      return override ?? values[hash([family,seed,slot].join("/")) % values.length];
    };
    return {
      family, seed: String(seed),
      width: pick("width", Object.keys(kit.dimensions.width), width),
      height: pick("height", Object.keys(kit.dimensions.height), height),
      roof: pick("roof", base.roofs, roof),
      roofProfile: pick("roofProfile", Object.keys(base.roofProfiles), roofProfile),
      walls: pick("walls", base.walls, walls),
      window: pick("window", base.windows, window),
      door: pick("door", base.doors, door),
      trim: pick("trim", base.trim, trim)
    };
  }

  function tint(rgba, color, target) {
    if (!color) return rgba;
    const result = new Uint8Array(rgba);
    for (let i=0;i<result.length;i+=4) {
      const [r,g,b,a] = rgba.subarray(i,i+4);
      if (!a) continue;
      if (target==="walls" && (r<112 || g<104 || b<85 || Math.max(r,g,b)-Math.min(r,g,b)>77)) continue;
      const amount = target==="walls" ? 0.32 : 0.42;
      const value = (r*0.24+g*0.64+b*0.12)/160;
      for (let channel=0;channel<3;channel++){
        result[i+channel]=Math.round(rgba[i+channel]*(1-amount)+Math.min(255,color[channel]*value)*amount);
      }
    }
    return result;
  }

  function plan(kit, recipe) {
    const f=kit.families[recipe.family];
    const width=kit.dimensions.width[recipe.width],height=kit.dimensions.height[recipe.height];
    const seam=f.wallPosition[1];
    const x=value=>Math.round(value*width);
    const y=value=>value<=seam ? value : seam+Math.round((value-seam)*height);
    const point=([left,top])=>[x(left),y(top)];
    const bounds=([left,top,w,h])=>({
      position:[x(left),y(top)],
      size:[x(left+w)-x(left),y(top+h)-y(top)]
    });
    const placed=({file,position:[left,top],size:[w,h]}, color, target)=>({
      file,...bounds([left,top,w,h]),color,target
    });
    const anchor=point(f.anchor);
    const [fx,fy,fw,fh]=f.footprint;
    const collisionLeft=x(f.anchor[0]+fx)-anchor[0];
    const collisionRight=x(f.anchor[0]+fx+fw)-anchor[0];
    const [openingX,openingY]=point(f.anchor.map((value,i)=>value+f.threshold[i]));
    const stack=[
      placed({file:f.wallFile,position:f.wallPosition,size:f.wallSize},kit.palettes.walls[recipe.walls],"walls"),
      placed(f.roofProfiles[recipe.roofProfile],kit.palettes.roof[recipe.roof],"roof")
    ];
    for(const slot of ["window","door"]){
      const id=recipe[slot];
      if(id==="original") continue;
      const file=kit.openingModules[slot][id];
      for(const box of f.openings[slot]) stack.push({file,...bounds(box)});
    }
    const trim=f.sockets[recipe.trim];
    if(trim) stack.push(placed(trim,null));
    const awningY=y(f.sockets.awning.position[1])-anchor[1];
    return {
      layers:stack,
      size:point(f.size),
      anchor,
      footprint:[collisionLeft,fy,collisionRight-collisionLeft,fh],
      sockets:{door:[openingX-anchor[0],openingY-anchor[1]],awning:[0,awningY]}
    };
  }

  return {make,tint,plan};
});
