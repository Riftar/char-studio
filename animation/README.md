# Character animation tools

This pipeline adds movement poses to the Jabodetabek character catalog. It keeps one clock, facing direction, and frame origin for the body and every selected wearable. The game supplies elapsed time and the actor's world position.

## Try the workbench

From the repository root, run:

```sh
npm ci
npm run build:animation
npm run verify:animation
```

Open `examples/walk/generated/workbench.html` locally. Choose a commuter, ojek courier, or toko galon shopkeeper and try a clip from all four directions. In the two swappable commuters, change the shirt and bag while it plays. Click a frame in the timeline to stop on that pose. Turn off street travel to see how the body and outfit align at a fixed point.

The built-in walk is a **procedural draft** from the existing idle art. It uses coordinated upper-body bobbing, alternating foot offsets, and a shaded second leg in side views. The three new NPCs retain their fixed outfits. The two fit-kit commuters share the animated clothing tracks. For final character art, use authored contact and passing frames, including arm movement, shoe contact, and any needed changes to occlusion.

## Included clips

| Clip | Playback | Where to use it |
| --- | --- | --- |
| Idle | Still pose | Standing or starting another action |
| Walk | Loop | Travel around the neighborhood |
| Waiting idle | Loop | In a queue or on a KRL platform |
| Greeting wave | One-shot | Acknowledging a neighbor |
| Ticket-gate tap | One-shot | Presenting a card at a reader |

The greeting and tap are procedural gesture drafts on the shared frame grid. They settle back into idle and can be replayed. The ticket reader in the workbench reacts to the contact pose. A game can look for entry into `tap-contact` to trigger reader feedback once. Actual fare handling belongs to the game's interaction code.

## Bring your own frames

1. Keep every source PNG in the approved **96 × 144 RGBA** frame with a texture-space origin at **[48,132]**. Draw hands, sleeves, bags, and shoes in corresponding positions across tracks. An item with front and rear tracks supplies each independently. Keep fully transparent padding for stable placement.
2. Start from [the walk specification](../examples/walk/animation.json). Its `poses` list gives atlas-column order. The source catalog gives direction-row order. Each clip lists pose IDs, per-frame durations in milliseconds, and a loop flag. A one-shot ends on its last frame.
3. For each authored layer, key `tracks` by the source catalog's layer filename. Map `direction/pose` to a transparent PNG relative to the spec file. Use `null` deliberately for a layer that is invisible on that frame. For a fully authored pack, remove `procedural` and provide every layer and frame. During cleanup you can keep the procedural section and override individual poses until the draft has been replaced.

Example fragment for replacing one back-facing walk pose in the existing draft:

```json
{
  "tracks": {
    "layers/commuter-base.png": {
      "back/contact-a": "frames/body/back-contact-a.png"
    },
    "layers/shirt-moss.png": {
      "back/contact-a": "frames/moss-shirt/back-contact-a.png"
    }
  }
}
```

4. Compile using `node tools/build_animation.cjs path/to/animation.json path/to/output`. The compiler checks clip timing, layer keys, missing frames, alpha, and frame dimensions. Put the exported catalog and its `atlases/` directory together.
5. In the workbench, check an outfit at walking speed and one frame at a time. Keep the same ground pivot for every frame. Check feet during contact and bags over shoulders, especially in profile. Review fixed-outfit NPCs individually if their skirts, long hems, or apron need distinct movement.

## Wire it into the game

```js
const catalog = require("./examples/walk/generated/catalog.json");
const makeRig = require("./assets/characters/commuter-reference/rig.js");
const makePlayer = require("./animation/player.js");

const rig = makeRig(catalog);
const player = makePlayer(catalog, { direction: "right" });
const outfit = {
  fit: "commuter-straight-v1",
  items: { body: "commuter-01", top: "shirt-moss", bag: "canvas-crossbody" }
};
player.play("walk");
player.setDirection("front");
const {direction, pose, finished} = player.advance(1 / 60);
const drawCommands = rig.resolve(outfit, direction, pose);
// Draw the commands in order relative to the character's ground anchor.
```

Use `player.play("idle")` when movement input stops. Calling `play` on the active clip preserves its position. Changing direction or clothes preserves the current pose. A one-shot can report `finished` so the caller can return to idle or advance a job. Travel speed stays under game control. The workbench's travel toggle is an independent preview of that movement.

## Export game sprite sheets

Run `npm run build:animation` followed by `npm run export:game`. The exporter uses [the cast file](../examples/walk/game-cast.json) to select the outfit for each character. It composites the wardrobe tracks into one transparent PNG per character, retaining the animation rows, pose columns, and ground pivot.

Copy the resulting `examples/walk/generated/game/` directory into the game. Its manifest contains the sprite filenames, frame geometry, and clip timing. With these exports the game needs only its normal sprite-sheet player. To change a baked outfit, edit the cast file and export again.
