/* Resolves immutable, fit-specific assets to back-to-front draw commands. */
(function (createRig) {
  if (typeof module === "object" && module.exports) module.exports = createRig;
  else globalThis.createCommuterFitRig = createRig;
})(function createRig(catalog) {
  const knownTracks = new Set(catalog.order);
  const slots = new Set(catalog.slots);

  for (const [id, item] of Object.entries(catalog.items)) {
    if (!slots.has(item.slot)) throw new Error(`${id}: unknown slot ${item.slot}`);
    if (!item.fits.length || item.fits.some(fit => !Object.hasOwn(catalog.fits, fit))) {
      throw new Error(`${id}: add at least one known fit`);
    }
    for (const track of Object.keys(item.tracks)) {
      if (!knownTracks.has(track)) throw new Error(`${id}: unknown track ${track}`);
    }
    if ((item.hides || []).some(track => !knownTracks.has(track))) {
      throw new Error(`${id}: unknown occlusion track`);
    }
  }

  function resolve(look, direction, pose) {
    if (!Object.hasOwn(catalog.fits, look.fit)) throw new Error("Unknown body fit");
    const fit = catalog.fits[look.fit];
    const column = catalog.poses.indexOf(pose);
    const row = catalog.directions.indexOf(direction);
    if (column < 0 || row < 0) throw new Error("Unsupported direction or pose");

    const selection = { ...fit.defaults, ...look.items };
    const picked = [];
    for (const [slot, id] of Object.entries(selection)) {
      if (!slots.has(slot)) throw new Error(`Unknown slot ${slot}`);
      if (id == null) {
        if (fit.required.includes(slot)) throw new Error(`The ${slot} slot is required`);
        continue;
      }
      const item = catalog.items[id];
      if (!Object.hasOwn(catalog.items, id) || item.slot !== slot || !item.fits.includes(look.fit)) {
        throw new Error(`${id} is incompatible with ${look.fit} in ${slot}`);
      }
      picked.push(item);
    }
    const hidden = new Set(picked.flatMap(item => item.hides || []));
    const [w, h] = catalog.frame;
    const sourceRect = [column * w, row * h, w, h];
    return catalog.order.flatMap(track => {
      if (hidden.has(track)) return [];
      const entries = [fit.tracks[track], ...picked.map(item => item.tracks[track])].filter(Boolean);
      return entries.map(file => ({ file, sourceRect, track }));
    });
  }

  return { resolve };
});
