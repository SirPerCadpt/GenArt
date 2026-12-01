---
name: genart-new-sketch
description: Add a new generative art sketch or image effect to GenArt. Use when the user asks for a new sketch, style, effect or p5.js project, or wants to bring an existing p5.js sketch into GenArt. Also use it to decide whether an idea should be a preset, a setting or a new sketch.
---

# Add a GenArt sketch

## 1. Choose the right type

- **Preset:** existing settings can already create the look.
- **Setting:** it's a small change to how an existing sketch draws. Use `genart-image-processing`.
- **New sketch:** it draws in a fundamentally different way.

Planned sketches are in `docs/TODO.md`, in the order to build them. If the user asks for the next one, build the first one that isn't ticked.

Never copy a sketch folder to make a variation. For a new sketch, read `docs/ARCHITECTURE.md`, then look at the closest example:

- `sketches/pollock/sketch.js` adds marks to the canvas and never redraws them.
- `sketches/bubbles/sketch.js` simulates shapes and redraws them in every frame.
- `sketches/oil-paint/sketch.js` uses a generator to spread different kinds of work over many frames.

Check "Shared drawing code" in `docs/ARCHITECTURE.md` before writing your own helpers.

## 2. Create it

1. Choose a short `<id>` using lowercase letters, numbers and hyphens.
2. Copy only the page file, `sketches/pollock/index.html`, to `sketches/<id>/index.html`. Change its title.
3. Create `sketches/<id>/sketch.js` from this example:

```js
/** Dots: rebuilds an image from dots in random places. */
import { createStudio } from '../../shared/studio.js';

const FRAME_BUDGET_MS = 24;
const DOTS_PER_FRAME = 200;

const classic = { count: 20000, size: 6, background: '#ffffff' };

function createRenderer({ p, source, params }) {
  const { width, height, pixels } = source;
  let drawn = 0;

  p.background(params.background);
  p.noStroke();

  function drawDot() {
    const x = p.random(width);
    const y = p.random(height);
    const i = (Math.floor(y) * width + Math.floor(x)) * 4;
    p.fill(pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]);
    p.circle(x, y, params.size);
  }

  return {
    step() {
      const end = Math.min(params.count, drawn + DOTS_PER_FRAME);
      const deadline = performance.now() + FRAME_BUDGET_MS;
      do {
        drawDot();
        drawn += 1;
      } while (drawn < end && performance.now() < deadline);
      return drawn / params.count;
    },
  };
}

createStudio({
  id: 'dots',
  title: 'Dots',
  summary: 'Rebuilds an image from coloured dots.',
  defaultSource: 'lisboa1.jpg',
  presets: { Classic: classic },
  controls: [
    { key: 'count', label: 'Dots', type: 'range', min: 1000, max: 100000, step: 1000, value: 20000 },
    { key: 'size', label: 'Dot size (px)', type: 'range', min: 1, max: 40, step: 1, value: 6 },
    { key: 'background', label: 'Background', type: 'color', value: '#ffffff' },
  ],
  createRenderer,
});
```

4. Follow `docs/CODE-RULES.md`. The first preset must set every control, and each preset value must be one its control allows. Use relative links and imports, so the sketch also works when hosted in a subfolder. Don't add image loading, downloads or other page features to the sketch.

If you're bringing in an existing sketch, write down what gives it its look first: formulas, drawing order, colours, background and canvas size. Keep those, and replace global p5 calls, `preload()`, `get()`, `saveCanvas()` and its own key controls with the studio's features.

## 3. Add it to the project

1. Add a card to `index.html`, following `docs/UI-UX.md`. Add a 360 × 360 px JPG to `assets/previews/`. Use a picture the user has approved, because it becomes public when the app is hosted.
2. Add the page to the first test in `tests/server.test.mjs`.
3. Add the sketch to the tables in `README.md` and `docs/RUNNING.md`.

## 4. Check it

Use `genart-verify`. Test every preset, the lowest and highest values of settings that affect speed, and a small and a large image. If the sketch is in `docs/TODO.md`, tick it off when everything passes.
