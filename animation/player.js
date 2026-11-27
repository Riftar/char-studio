/* Animation clock shared by every layer of a character. Call with elapsed seconds. */
(function (factory) {
  if (typeof module === "object" && module.exports) module.exports = factory;
  else globalThis.createCharacterAnimationPlayer = factory;
})(function createCharacterAnimationPlayer(catalog, initial = {}) {
  const clips = catalog.animations;
  let direction = initial.direction || catalog.directions[0];
  let clip = initial.clip || "idle";
  let seconds = 0;
  let playbackRate = 1;

  function setDirection(next) {
    if (!catalog.directions.includes(next)) throw new RangeError(`Unknown direction: ${next}`);
    direction = next;
  }
  function play(next, { restart = false } = {}) {
    if (!Object.hasOwn(clips, next)) throw new RangeError(`Unknown clip: ${next}`);
    if (clip !== next || restart) seconds = 0;
    clip = next;
  }
  function setRate(rate) {
    if (!Number.isFinite(rate) || rate < 0) throw new RangeError("Playback rate must be non-negative");
    playbackRate = rate;
  }
  function current() {
    const {frames, durationsMs, loop} = clips[clip];
    const total = durationsMs.reduce((sum, duration) => sum + duration, 0);
    const elapsed = Math.min(Number.MAX_SAFE_INTEGER, seconds * 1000);
    let time = loop ? elapsed % total : Math.min(elapsed, total);
    let index = 0;
    while (index < frames.length-1 && time >= durationsMs[index]) {
      time -= durationsMs[index++];
    }
    return {clip,direction,pose:frames[index],index,finished:!loop && elapsed>=total};
  }
  function advance(dt) {
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError("Delta must be non-negative seconds");
    seconds += dt * playbackRate;
    return current();
  }
  function seek(index) {
    const durations = clips[clip].durationsMs;
    if (!Number.isInteger(index) || index < 0 || index >= durations.length) throw new RangeError("Unknown frame");
    seconds = (durations.slice(0,index).reduce((sum,value)=>sum+value,0) + 1e-6)/1000;
    return current();
  }
  setDirection(direction);
  play(clip);
  return {advance,current,play,seek,setDirection,setRate};
});
