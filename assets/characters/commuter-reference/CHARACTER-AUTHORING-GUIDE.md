# Jabodetabek character authoring guide

Build new people using the [street scene](source/street-style-board.png) as the style reference and the [refined commuter turnaround](source/approved-turnaround.png) as the starting fit reference. The street board sets the camera, silhouette, and amount of detail. The turnaround gives you four concrete views to match. Use ImageGen to propose new art, then align and save the accepted layers. Generation can vary between runs. The game reuses the saved layers every time.

## 1. Choose what to make

| You want to add | Reuse | Art you need |
| --- | --- | --- |
| Another person with the same fit | Camera, body geometry, pivot, pose grid, existing clothes | Change hair, face, skin tone, or age cues inside the fit template. Export a new body track or separate identity layers. |
| A garment for an existing fit | Four accepted views of that fit and an existing garment | Draw the garment to the same shoulders, elbows, waist, or feet for each pose and direction. Export only its pixels. |
| A cosmetic colorway | Approved garment or accessory | Recolor its saved mask or use the exact alpha and silhouette for a new texture. |
| An accessory | Fit and a matching on-body example | Draw the visible front and rear parts separately where the body changes what is visible. |
| A new body shape | Camera and world scale | Freeze another fit. Make matching clothes for it, or explicitly test and declare compatibility for an existing item. |

A fit is a contract for body proportions, view, and motion. Multiple people can share a fit. Change the fit ID when the shoulders, neck, limbs, waist, or other clothing contact points move enough to affect alignment. Different clothing cuts can share a fit after their coverage and layering have been checked.

## 2. Lock the art direction

- Match the small back-facing figure in the dry left panel. Use a pronounced three-quarter overhead orthographic camera. Let the hair crown and tops of shoulders read. Keep the face quiet and legs foreshortened. Check the result beside a shop door at gameplay scale.
- Use muted warm cloth, charcoal edges, and cool blue-gray shadow clusters. Light comes from upper left in world space. Keep shoes, hands, folds, and eye detail restrained. Avoid outline-heavy portrait shading.
- Give each view the same proportions and scale. Export transparent artwork without feet shadows, pavement, signs, labels, or loose props. Ground shadows are separate.
- For a new person on an existing fit, keep the neck, shoulder width, sleeves, waist, hips, shoes, and body positions fixed. Change identity through visible areas or compatible attachments. Use a new fit for a new silhouette.
- For one new garment or accessory, use the existing frame as an edit target. Ask for just the item aligned to the fit. If the generator returns a dressed person, isolate the item before export and compare it over the accepted base. A whole generated outfit is useful for deciding the look and checking coverage.

## 3. Copy the prompt and brief

Keep [the JSON brief template](asset-brief.template.json) with each commissioned asset. Set its purpose to `new-look`, `wearable`, or `new-fit`. Attach the street board for style and the relevant fit or garment frame for geometry. Generate one item or identity at a time when registration matters.

```text
Project: Sehari di Jabodetabek. Street reference A defines the visual style.
Match the small back-facing figure in the dry left panel: pronounced overhead
orthographic game view, visible crown and shoulder tops, foreshortened legs,
quiet facial detail, thin charcoal edge, muted warm cloth and cool shadows.

Fit reference B defines geometry and is the edit target. Preserve the camera,
body length, pose, shoulder / waist / foot locations, and feet baseline.
Use the same person and fit in each requested view.

Task: [new person on this fit / one wearable / new fit turnaround].
Change only: [identity details, garment, or accessory].
Keep fixed: [unaffected anatomy, slots, pose, and proportions].
Coverage or depth: [for example, bag body goes behind the person in profile;
straps sit over the front of the shirt; back panel is visible from behind].
Views in reading order: [back, front, left, right].
Pose: [idle, or list the specific approved motion frames being targeted].

Deliver separate silhouettes with real transparency and generous gutters.
Use no ground plane, shadow, text, multicolor matte, or unrelated objects.
For one wearable, return only its visible parts. If exact registration is
ambiguous, also show the item on an unchanged fit as an alignment reference.
```

See the actual [first trial prompt](source/FIRST-TRIAL-PROMPT.md) and [refinement prompt](source/REFINEMENT-PROMPT.md) for ImageGen examples. The frames from both trials are stored as original source art. The output of later generations should be judged against the reference at native gameplay size.

## 4. Export and register

The current shared grid is **96 × 144 texture pixels**, equivalent to **32 × 48 world units**. The ground pivot is **[48,132] texture pixels** from the top-left. Use nearest-neighbor sampling. Never trim final layers independently or recenter a hat, sleeve, or bag within the frame.

- **Rows** are back, front, left, right. **Columns** are poses. The fit test has one column for idle, so an atlas is 96 × 576 px. Transparent padding and invisible tracks are expected. Match the existing grid rather than expanding it inside one item.
- Register an item in [items.extra.json](items.extra.json), with its stable ID, slot, supported fits, and transparent atlas paths. The loader checks slot and fit compatibility. The builder checks atlas size and alpha on extra items. The preview reads compatible persons, tops, and bags from the catalog automatically. New slots can be equipped through the resolver.
- To add another person on the same fit, register a `body` item using track `base`. The clothes on the selected look stay equipped. A new person must have matching gaps or clean underlayers beneath each replaceable region, so the same apparel can fit.
- Order tracks using the [catalog](catalog.json). For instance, a backpack can contribute `bag-rear` and `bag-front`. Register the hair itself with distinct tracks before relying on a cap's `hides` entry. Outerwear that hides a shirt needs coverage in all its supported frames. The pilot head and legs are part of the body image.
- Render by subtracting the pivot from the actor's ground position. Keep world placement, collision, and movement independent of clothing. Save the character's fit and item IDs in its loadout.

Example addition to `items.extra.json` after its atlas has been authored and dropped under `layers/`.

```json
{
  "commuter-lunch-tote": {
    "name": "Lunch tote",
    "slot": "bag",
    "fits": ["commuter-straight-v1"],
    "tracks": {
      "bag-front": "layers/commuter-lunch-tote.png"
    }
  }
}
```

Example saved look.

```json
{
  "fit": "commuter-straight-v1",
  "items": {
    "body": "commuter-02",
    "top": "shirt-navy",
    "bag": "day-backpack"
  }
}
```

## 5. Check it before accepting

- Compare all four views over the fixed fit. The feet should stay on the same ground pivot.
- Swap at least two bodies, two tops, and the item under test. Check wrists, neckline, waist, and bag straps. Hidden hair and arms need explicit depth tracks or masks when those slots are introduced.
- Check true alpha on light and dark backgrounds. Zoom with nearest-neighbor sampling, then zoom back to gameplay scale beside the toko and kos.
- For every new motion, build all affected layers for those frames before adding that motion to the fit. Reject an item that has an unapproved frame or cannot be aligned.
- Keep the untouched generation, prompt, crop/registration metadata, and accepted layer PNGs. Rebuilding from those files should not trigger any new image generation.

The fit test verifies **two identities on one fit**, three short-sleeve shirt colorways, and one separately attached backpack in four idle directions. The shirt variants share a fabric mask. A different shirt cut needs its own complete garment and a clean undershirt/arm layer for any area it reveals. Walk poses and further clothing slots still need authored frames. The [kit README](README.md) has rebuild instructions.
