---
name: genart-image-processing
description: Change or fix how a GenArt sketch turns image pixels into artwork. Use for changes to drawing methods, presets, colours, shapes, brush strokes, randomness or seeds, and for slow drawing, frozen pages, artwork that never finishes, or poor image or video quality.
---

# Change GenArt image processing

Read "Renderer" in `docs/ARCHITECTURE.md` and "Drawing" in `docs/CODE-RULES.md` first.

## 1. Record the current result

Before changing anything, draw with a fixed image, preset and seed. Take a screenshot, record the pixel hash using the script in `genart-verify`, and note how long it takes. If you aren't meant to change the look, the new pixels should match exactly. If you are, show the user the old and new images side by side.

Changing the number or order of `p.random()` calls changes the artwork for every existing seed. If you need to do that, tell the user.

## 2. Make the change

**Reading colours:** round positions down, keep them inside the image, then use:

```js
const i = (Math.floor(y) * width + Math.floor(x)) * 4;
const [r, g, b, a] = pixels.subarray(i, i + 4);
```

In code that runs very often, read `pixels[i]` directly. Decide how to handle transparent pixels: Pollock uses their transparency, while Bubbles ignores it. JPG can't store transparency, so paint a solid background.

**Looks:** add a preset or a setting instead of changing an existing preset, unless the user asked for that. The default value of a new setting should keep the current look. Add it to the base preset that the others copy.

**Size:** sizes in pixels look smaller on larger images. Say "(px)" in the label, or scale them with the image if the look should stay the same.

## 3. Fix slow drawing

Measure first, using the browser's performance tools or `performance.now()`. Then check these in order:

1. Calls to `get()` or `loadPixels()` for each shape: read `source.pixels` instead.
2. Comparing every shape with every other shape: use a grid, as Bubbles does. Cells must be at least as wide as the longest distance being checked, **including gaps**. If not, collisions will be missed.
3. Redrawing shapes that haven't changed: draw each one once if they don't move or overlap. Bubbles redraws because its shapes grow.
4. Many slow p5 calls: use `p.drawingContext` directly. Put `save()` and `restore()` around any canvas settings you change.
5. Too much work in one frame: split it across `step()` calls with a time limit. Always do at least one piece of work.

Don't lower the quality to make drawing faster without asking.

## 4. Check it

Use `genart-verify`, and always include its repeatability check. Remove any timing code you added.
