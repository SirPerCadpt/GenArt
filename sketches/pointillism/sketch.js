/**
 * Pointillism: rebuilds an image from dots of a few pure colours, which blend when seen from afar.
 * Each dot picks one of two paint colours, so that the dots average out to the image's colour.
 * Pairs of similar paints are preferred, because very different pairs look noisy.
 */
import { runFrame } from '../../shared/frames.js';
import { createStudio } from '../../shared/studio.js';

const FPS = 30;
const FRAME_BUDGET_MS = 24;
const MIX_NOISE = 0.5; // How strongly to avoid mixing very different paints.
const MIN_DOT_PX = 1.5;

// Paints similar to those in Seurat's palette, and a brighter set with more contrast.
const PALETTES = {
  seurat: [
    '#fbf6e9', '#f4dc5e', '#f0a830', '#d9572b', '#c23b48', '#e98aa2', '#8a5aa8', '#3b4ba8',
    '#2f7fc4', '#7cc3d9', '#2f8f5b', '#9cc34a', '#1e4d3b', '#8b5a2b', '#232235',
  ],
  bright: [
    '#ffffff', '#ffe100', '#ff8a00', '#ff2d2d', '#ff3d9a', '#9b30ff', '#2d4bff', '#00b7ff',
    '#00d18f', '#7ee000', '#5a3a1a', '#000000',
  ],
};

const seurat = {
  size: 0.45, spacing: 0.9, palette: 'seurat', shape: 'round', variation: 8, background: '#f3ecdc', seconds: 12,
};

function createRenderer({ p, source, params }) {
  const { width, height, pixels } = source;
  const context = p.drawingContext;
  const radius = Math.max(MIN_DOT_PX, (params.size * Math.max(width, height)) / 100);
  // Dots overlap their neighbours slightly, so the canvas is covered.
  const gap = radius * 1.4 * params.spacing;
  const columns = Math.ceil(width / gap);
  const rows = Math.ceil(height / gap);
  const order = p.shuffle(Array.from({ length: columns * rows }, (_, i) => i));
  const paints = PALETTES[params.palette]?.map((hex) => p.color(hex).levels) ?? null;
  const background = p.color(params.background).levels;
  let drawn = 0;
  let progress = 0;

  p.background(params.background);

  /**
   * Finds the two paints whose mix is closest to the colour, and how much of the second one
   * the mix needs. Choosing the second paint that often makes the dots average out.
   */
  function choosePaint(color) {
    let best = null;
    let bestDistance = Infinity;
    for (let i = 0; i < paints.length; i += 1) {
      for (let j = i; j < paints.length; j += 1) {
        const a = paints[i];
        const b = paints[j];
        const lengthSquared = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (b[2] - a[2]) ** 2;
        const along = lengthSquared === 0 ? 0 : Math.min(1, Math.max(0,
          ((color[0] - a[0]) * (b[0] - a[0]) + (color[1] - a[1]) * (b[1] - a[1])
            + (color[2] - a[2]) * (b[2] - a[2])) / lengthSquared));
        const distance = (a[0] + (b[0] - a[0]) * along - color[0]) ** 2
          + (a[1] + (b[1] - a[1]) * along - color[1]) ** 2
          + (a[2] + (b[2] - a[2]) * along - color[2]) ** 2
          + MIX_NOISE * along * (1 - along) * lengthSquared;
        if (distance < bestDistance) {
          bestDistance = distance;
          best = [a, b, along];
        }
      }
    }
    const [a, b, along] = best;
    return p.random() < along ? b : a;
  }

  function placeDot(cell) {
    const x = Math.min(width - 1, ((cell % columns) + p.random()) * gap);
    const y = Math.min(height - 1, (Math.floor(cell / columns) + p.random()) * gap);

    const i = (Math.floor(y) * width + Math.floor(x)) * 4;
    const alpha = pixels[i + 3] / 255;
    const color = [0, 1, 2].map((c) => pixels[i + c] * alpha + background[c] * (1 - alpha)
      + p.random(-params.variation, params.variation));
    const [r, g, b] = paints ? choosePaint(color) : color;
    const size = radius * p.random(0.75, 1.25);
    context.fillStyle = `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
    context.beginPath();
    if (params.shape === 'dash') {
      context.ellipse(x, y, size * 1.6, size * 0.6, p.random(-0.5, 0.5), 0, p.TWO_PI);
    } else {
      context.arc(x, y, size, 0, p.TWO_PI);
    }
    context.fill();
  }

  return {
    step() {
      const perFrame = Math.ceil(order.length / (params.seconds * FPS));
      const end = Math.min(order.length, drawn + perFrame);
      const deadline = performance.now() + FRAME_BUDGET_MS;
      // The time limit changes how much is drawn per frame, never the finished artwork.
      do {
        placeDot(order[drawn]);
        drawn += 1;
      } while (drawn < end && (drawn % 256 !== 0 || performance.now() < deadline));
      progress = drawn / order.length;
      return progress;
    },
  };
}

createStudio({
  id: 'pointillism',
  title: 'Pointillism',
  summary: 'Rebuilds an image from dots of pure colour that blend when seen from afar.',
  presets: {
    Seurat: seurat,
    Bright: { ...seurat, palette: 'bright', background: '#ffffff', variation: 4 },
    'Fine dashes': { ...seurat, size: 0.3, spacing: 0.8, shape: 'dash' },
    'True colour': { ...seurat, palette: 'image', size: 0.35, variation: 14 },
  },
  controls: [
    {
      key: 'size', label: 'Dot size (% of longest side)', type: 'range', min: 0.15, max: 2, step: 0.05, value: 0.45,
      hint: 'Smaller dots show more detail but take longer.',
    },
    { key: 'spacing', label: 'Spacing', type: 'range', min: 0.5, max: 1.5, step: 0.05, value: 0.9 },
    {
      key: 'palette', label: 'Paints', type: 'select', value: 'seurat',
      options: [
        { value: 'seurat', label: 'Seurat-like palette' },
        { value: 'bright', label: 'Bright palette' },
        { value: 'image', label: 'Image colours' },
      ],
      hint: 'Palettes mix a few pure colours. Image colours use the exact colour of each dot.',
    },
    {
      key: 'shape', label: 'Dot shape', type: 'select', value: 'round',
      options: [{ value: 'round', label: 'Round' }, { value: 'dash', label: 'Short dashes' }],
    },
    { key: 'variation', label: 'Colour variation', type: 'range', min: 0, max: 40, step: 1, value: 8 },
    { key: 'background', label: 'Canvas colour', type: 'color', value: '#f3ecdc' },
    {
      key: 'seconds', label: 'Drawing time (s)', type: 'range', min: 3, max: 60, step: 1, value: 12,
      hint: 'Large images may take longer.',
    },
  ],
  createRenderer,
});
